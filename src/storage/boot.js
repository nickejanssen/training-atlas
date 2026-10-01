/* Starts storage: picks a backend, loads what is saved, and on a first run converts the old localStorage data.
   Calls start(store, ls) once the data is in memory. With IndexedDB that is a moment after the page loads;
   with the localStorage fallback it is immediate. */
import { createStore, memoryBackend, localBackend } from './store.js';
import { idbBackend } from './backend-idb.js';
import { migrateLegacy, readLegacy, writeLegacy, LEGACY_KEYS } from './legacy-keys.js';
import { newId } from './records.js';

/* Values that stay in plain localStorage: the theme has to be known before the first paint. */
const PASS_THROUGH = { 'ta2-theme': 1 };

function usableLocalStorage(win) {
  try { const s = win.localStorage; s.setItem('ta2-storage-check', '1'); const ok = s.getItem('ta2-storage-check') === '1'; s.removeItem('ta2-storage-check'); return ok ? s : null; }
  catch (e) { return null; }
}
function oldValues(storage) {
  const out = {};
  if (!storage) return out;
  for (const k of LEGACY_KEYS) { try { const v = storage.getItem(k); if (v !== null) out[k] = v; } catch (e) { /* skip */ } }
  return out;
}

/* The old storage interface (getItem, setItem, removeItem), now backed by records.
   Screens that have not been moved onto records yet keep using this. */
export function createLegacyLS(store, win, deps) {
  const plain = usableLocalStorage(win);
  let cache = {};
  const ctx = () => ({ now: () => new Date().toISOString(), newId, exerciseIndex: deps.exerciseIndex, isGoalPlate: deps.isGoalPlate, touch: store.touch, relink: false });
  return {
    get usingMemory() { return store.kind === 'memory'; },
    get failed() { return !!store.status().error; },
    getItem(k) {
      if (PASS_THROUGH[k]) { try { return plain ? plain.getItem(k) : null; } catch (e) { return null; } }
      if (!(k in cache)) cache[k] = readLegacy(store.db, k);
      return cache[k];
    },
    setItem(k, v) {
      if (PASS_THROUGH[k]) { try { if (plain) plain.setItem(k, String(v)); } catch (e) { /* theme is a convenience */ } return; }
      writeLegacy(store.db, k, String(v), ctx()); cache = {};
      if (k === 'ta2-gym-state') store.flush();          // a set just logged must not wait for the batch
    },
    removeItem(k) {
      if (PASS_THROUGH[k]) { try { if (plain) plain.removeItem(k); } catch (e) { /* ignore */ } return; }
      writeLegacy(store.db, k, null, ctx()); cache = {};
      if (k === 'ta2-gym-state') store.flush();
    },
    keys() { return LEGACY_KEYS.concat(Object.keys(PASS_THROUGH)); },
    invalidate() { cache = {}; }
  };
}

export function bootStorage(win, deps, start) {
  const plain = usableLocalStorage(win);
  const ctx = { now: () => new Date().toISOString(), newId, exerciseIndex: deps.exerciseIndex, isGoalPlate: deps.isGoalPlate };
  function begin(backend, data) {
    const store = createStore(backend);
    if (data) store.setDb(data);
    else {                                              // nothing saved in this backend yet: bring the old data across
      const { db } = migrateLegacy(oldValues(plain), ctx);
      store.setDb(db); store.touchAll(); store.flush();
    }
    const ls = createLegacyLS(store, win, deps);
    const reload = () => Promise.resolve(backend.load()).then(db => { if (db) { store.setDb(db); ls.invalidate(); } });
    start(store, ls, reload);
  }
  const fallback = () => { const b = plain ? localBackend(plain) : memoryBackend(); begin(b, b.load()); };
  let factory = null; try { factory = win.indexedDB || null; } catch (e) { factory = null; }
  if (!factory) { fallback(); return; }
  const idb = idbBackend(factory);
  idb.load().then(data => begin(idb, data), fallback);
  try { if (win.navigator.storage && win.navigator.storage.persist) win.navigator.storage.persist().catch(() => {}); } catch (e) { /* optional */ }
}

/* Tell other tabs when this one has saved, and call onOtherTabSaved when another one has. */
export function watchOtherTabs(win, store, onOtherTabSaved) {
  if (typeof win.BroadcastChannel !== 'function') return;
  const chan = new win.BroadcastChannel('training-atlas-store');
  let last = null;
  store.onChange(st => {
    if (st.saved && st.lastSavedAt && st.lastSavedAt !== last) { last = st.lastSavedAt; chan.postMessage({ type: 'saved', at: st.lastSavedAt }); }
  });
  chan.onmessage = e => { if (e && e.data && e.data.type === 'saved') onOtherTabSaved(); };
}
