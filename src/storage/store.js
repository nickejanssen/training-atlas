/* The one place saved data lives while the app runs.
   Everything is held in memory (store.db), so screens read it instantly. A change is recorded with touch(),
   and touched records are written to the backend shortly after, in one batch. */
import { emptyDb, COLLECTIONS } from './records.js';

/* backend = { kind: 'idb' | 'local' | 'memory', load(), write(ops, getDb), replaceAll(db) }
   ops = [{ store, key, value }]   value === undefined means delete */
export function createStore(backend, opts) {
  const delay = opts && opts.delay !== undefined ? opts.delay : 300;
  const setTimer = (opts && opts.setTimeout) || setTimeout, clearTimer = (opts && opts.clearTimeout) || clearTimeout;
  let db = emptyDb();
  let pending = new Map(), timer = null, writing = null, lastSavedAt = null, error = null;
  const listeners = [];
  const notify = () => listeners.slice().forEach(fn => { try { fn(status()); } catch (e) { /* a listener must never break saving */ } });

  function status() {
    return { kind: backend.kind, saved: pending.size === 0 && !writing && !error, pending: pending.size, lastSavedAt, error };
  }
  function touch(collection, id) {
    pending.set(collection + '\u0000' + id, [collection, id]);
    if (timer === null) timer = setTimer(() => { timer = null; flush(); }, delay);
    notify();
  }
  function touchAll() {
    for (const c of COLLECTIONS) for (const id of Object.keys(db[c])) pending.set(c + '\u0000' + id, [c, id]);
    for (const k of Object.keys(db.kv)) pending.set('kv\u0000' + k, ['kv', k]);
    if (timer === null) timer = setTimer(() => { timer = null; flush(); }, delay);
    notify();
  }
  /* Writes everything touched so far. Returns a promise that settles when the backend has it. */
  function flush() {
    if (timer !== null) { clearTimer(timer); timer = null; }
    if (writing) return writing.then(flush);
    if (!pending.size) return Promise.resolve(status());
    const batch = pending; pending = new Map();
    const ops = [];
    for (const [collection, id] of batch.values()) {
      const value = collection === 'kv' ? db.kv[id] : db[collection][id];
      ops.push({ store: collection, key: id, value: value === null ? undefined : value });
    }
    const done = () => { writing = null; lastSavedAt = Date.now(); error = null; notify(); return status(); };
    const failed = e => {
      writing = null; error = e || new Error('write failed');
      for (const [k, v] of batch) if (!pending.has(k)) pending.set(k, v);   // keep them for the next try
      notify(); return status();
    };
    let result;
    try { result = backend.write(ops, () => db); } catch (e) { return Promise.resolve(failed(e)); }
    if (result && typeof result.then === 'function') { writing = result.then(done, failed); notify(); return writing; }
    return Promise.resolve(done());
  }
  /* Replace everything (restore from a backup, or reload after another tab saved). */
  function setDb(next, opts2) {
    db = next;
    for (const c of COLLECTIONS) if (!db[c]) db[c] = {};
    if (!db.kv) db.kv = {};
    pending = new Map();
    if (opts2 && opts2.persist) {
      let r; try { r = backend.replaceAll(db); } catch (e) { error = e; notify(); return Promise.resolve(status()); }
      const ok = () => { lastSavedAt = Date.now(); error = null; notify(); return status(); };
      if (r && typeof r.then === 'function') return r.then(ok, e => { error = e; notify(); return status(); });
      return Promise.resolve(ok());
    }
    notify();
    return Promise.resolve(status());
  }
  return {
    get db() { return db; },
    kind: backend.kind,
    touch, touchAll, flush, setDb, status,
    onChange(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i > -1) listeners.splice(i, 1); }; }
  };
}

/* Nothing is kept: used when the browser refuses every kind of storage. */
export function memoryBackend() {
  return { kind: 'memory', load() { return null; }, write() {}, replaceAll() {} };
}

/* The whole database as one text value in localStorage. Used when IndexedDB is not available.
   Loading is immediate, which also makes it the backend the page-level tests run on. */
export function localBackend(storage, key) {
  const KEY = key || 'ta3-db';
  return {
    kind: 'local',
    load() { const s = storage.getItem(KEY); if (!s) return null; try { return JSON.parse(s); } catch (e) { return null; } },
    write(ops, getDb) { storage.setItem(KEY, JSON.stringify(getDb())); },
    replaceAll(db) { storage.setItem(KEY, JSON.stringify(db)); }
  };
}
