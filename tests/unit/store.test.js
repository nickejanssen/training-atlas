import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { createStore, memoryBackend, localBackend } from '../../src/storage/store.js';
import { idbBackend } from '../../src/storage/backend-idb.js';
import { bootStorage } from '../../src/storage/boot.js';
import { buildExerciseIndex } from '../../src/engine/resolve-exercise.js';
import { emptyDb, live } from '../../src/storage/records.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));
const PLATES = JSON.parse(fs.readFileSync('data/atlas/plates.json', 'utf8'));
const WHY = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const NICO = JSON.parse(fs.readFileSync('tests/fixtures/nico-backup-2026-09-30.json', 'utf8')).data;
const deps = { exerciseIndex: buildExerciseIndex(LIB), isGoalPlate: no => WHY.has(no) };

function fakeStorage(initial, broken) {
  const m = Object.assign({}, initial);
  return { getItem: k => { if (broken) throw new Error('blocked'); return k in m ? m[k] : null; }, setItem: (k, v) => { if (broken) throw new Error('blocked'); m[k] = String(v); },
    removeItem: k => { delete m[k]; }, _all: m };
}
function recordingBackend() {
  const writes = []; let fail = false;
  return { kind: 'local', writes, failNext() { fail = true; }, load: () => null,
    write(ops) { if (fail) { fail = false; return Promise.reject(new Error('disk full')); } writes.push(ops); return Promise.resolve(); }, replaceAll() { return Promise.resolve(); } };
}
/* timers under the test's control */
function manualTimers() { const q = []; return { setTimeout: fn => { q.push(fn); return q.length; }, clearTimeout: id => { q[id - 1] = null; }, runAll() { q.splice(0).forEach(fn => fn && fn()); }, get count() { return q.filter(Boolean).length; } }; }
const rec = (id, extra) => Object.assign({ id, createdAt: 'a', updatedAt: 'a', deleted: false }, extra);

describe('store', () => {
  it('reads come from memory straight away', () => {
    const s = createStore(memoryBackend());
    s.db.sessions.s1 = rec('s1', { name: 'A' });
    expect(s.db.sessions.s1.name).toBe('A');
  });
  it('batches touched records into one write, each record once', async () => {
    const b = recordingBackend(), t = manualTimers(), s = createStore(b, t);
    s.db.sessions.s1 = rec('s1'); s.db.sessions.s2 = rec('s2');
    s.touch('sessions', 's1'); s.touch('sessions', 's2'); s.touch('sessions', 's1');
    expect(b.writes.length).toBe(0);
    expect(s.status().saved).toBe(false);
    expect(t.count).toBe(1);
    t.runAll(); await s.flush();
    expect(b.writes.length).toBe(1);
    expect(b.writes[0].map(o => o.store + ':' + o.key).sort()).toEqual(['sessions:s1', 'sessions:s2']);
    expect(s.status().saved).toBe(true);
    expect(typeof s.status().lastSavedAt).toBe('number');
  });
  it('flush writes at once, without waiting for the timer', async () => {
    const b = recordingBackend(), t = manualTimers(), s = createStore(b, t);
    s.db.kv.gymState = '{"sid":"s1"}'; s.touch('kv', 'gymState');
    await s.flush();
    expect(b.writes.length).toBe(1);
    expect(b.writes[0]).toEqual([{ store: 'kv', key: 'gymState', value: '{"sid":"s1"}' }]);
  });
  it('writes a removed single value as a delete', async () => {
    const b = recordingBackend(), s = createStore(b, manualTimers());
    s.db.kv.gymState = null; s.touch('kv', 'gymState');
    await s.flush();
    expect(b.writes[0]).toEqual([{ store: 'kv', key: 'gymState', value: undefined }]);
  });
  it('tells listeners when saving starts and when it is done', async () => {
    const b = recordingBackend(), s = createStore(b, manualTimers());
    const seen = []; s.onChange(st => seen.push(st.saved));
    s.db.sessions.s1 = rec('s1'); s.touch('sessions', 's1');
    await s.flush();
    expect(seen[0]).toBe(false);
    expect(seen[seen.length - 1]).toBe(true);
  });
  it('keeps the changes and reports the error when a write fails, then succeeds on the next try', async () => {
    const b = recordingBackend(), s = createStore(b, manualTimers());
    s.db.sessions.s1 = rec('s1'); s.touch('sessions', 's1');
    b.failNext();
    const st = await s.flush();
    expect(st.saved).toBe(false);
    expect(String(st.error.message)).toBe('disk full');
    expect(st.pending).toBe(1);
    const again = await s.flush();
    expect(again.saved).toBe(true);
    expect(again.error).toBeNull();
    expect(b.writes.length).toBe(1);
  });
  it('a listener that throws does not stop saving', async () => {
    const b = recordingBackend(), s = createStore(b, manualTimers());
    s.onChange(() => { throw new Error('bad listener'); });
    s.db.sessions.s1 = rec('s1'); s.touch('sessions', 's1');
    await s.flush();
    expect(b.writes.length).toBe(1);
  });
});

describe('IndexedDB backend', () => {
  it('loads null when nothing was ever saved', async () => {
    expect(await idbBackend(new IDBFactory()).load()).toBeNull();
  });
  it('saves records and single values, and loads them back in a new session', async () => {
    const factory = new IDBFactory();
    const s = createStore(idbBackend(factory), manualTimers());
    s.db.kv.schemaVersion = 1; s.db.kv.gymState = '{"sid":"s1"}';
    s.db.sessions.s1 = rec('s1', { name: 'A' }); s.db.logs.l1 = rec('l1', { sets: [{ reps: 5 }] });
    s.touchAll(); await s.flush();
    const loaded = await idbBackend(factory).load();
    expect(loaded.sessions.s1.name).toBe('A');
    expect(loaded.logs.l1.sets).toEqual([{ reps: 5 }]);
    expect(loaded.kv.gymState).toBe('{"sid":"s1"}');
    expect(loaded.kv.schemaVersion).toBe(1);
  });
  it('updates one record without rewriting the others, and deletes a single value', async () => {
    const factory = new IDBFactory();
    const s = createStore(idbBackend(factory), manualTimers());
    s.db.kv.schemaVersion = 1; s.db.kv.gymState = 'x';
    s.db.sessions.s1 = rec('s1', { name: 'A' }); s.db.sessions.s2 = rec('s2', { name: 'B' });
    s.touchAll(); await s.flush();
    s.db.sessions.s2 = rec('s2', { name: 'B2' }); s.touch('sessions', 's2');
    s.db.kv.gymState = null; s.touch('kv', 'gymState');
    await s.flush();
    const loaded = await idbBackend(factory).load();
    expect(loaded.sessions.s1.name).toBe('A');
    expect(loaded.sessions.s2.name).toBe('B2');
    expect('gymState' in loaded.kv).toBe(false);
  });
  it('replaceAll leaves only what it was given', async () => {
    const factory = new IDBFactory();
    const s = createStore(idbBackend(factory), manualTimers());
    s.db.kv.schemaVersion = 1; s.db.sessions.old = rec('old'); s.touchAll(); await s.flush();
    const next = emptyDb(); next.kv.schemaVersion = 1; next.sessions.fresh = rec('fresh');
    await s.setDb(next, { persist: true });
    const loaded = await idbBackend(factory).load();
    expect(Object.keys(loaded.sessions)).toEqual(['fresh']);
    expect(s.db.sessions.fresh.id).toBe('fresh');
  });
});

describe('localStorage fallback backend', () => {
  it('keeps the whole database as one value and loads it immediately', async () => {
    const storage = fakeStorage();
    const s = createStore(localBackend(storage), manualTimers());
    s.db.kv.schemaVersion = 1; s.db.sessions.s1 = rec('s1', { name: 'A' }); s.touchAll(); await s.flush();
    expect(localBackend(storage).load().sessions.s1.name).toBe('A');
  });
  it('reports a full or blocked storage as an error and keeps the data in memory', async () => {
    const storage = fakeStorage({}, true);
    const s = createStore(localBackend({ getItem: () => null, setItem: storage.setItem }), manualTimers());
    s.db.sessions.s1 = rec('s1'); s.touch('sessions', 's1');
    const st = await s.flush();
    expect(st.saved).toBe(false);
    expect(s.db.sessions.s1.id).toBe('s1');
  });
});

describe('starting up', () => {
  const win = (extra) => Object.assign({ navigator: {} }, extra);
  const started = (w) => new Promise(resolve => bootStorage(w, deps, (store, ls) => resolve({ store, ls })));

  it('first run with IndexedDB: converts the old localStorage data and saves it', async () => {
    const factory = new IDBFactory(), storage = fakeStorage(NICO);
    const { store, ls } = await started(win({ indexedDB: factory, localStorage: storage }));
    expect(store.kind).toBe('idb');
    expect(live(store.db.sessions).length).toBe(6);
    expect(ls.getItem('ta2-committed')).toBe('1');
    await store.flush();
    expect(Object.keys((await idbBackend(factory).load()).sessions).length).toBe(6);
  });
  it('leaves the old localStorage data where it was', async () => {
    const storage = fakeStorage(NICO);
    const { store } = await started(win({ indexedDB: new IDBFactory(), localStorage: storage }));
    await store.flush();
    expect(storage._all['ta2-practice-plan']).toBe(NICO['ta2-practice-plan']);
  });
  it('second run: loads what was saved and does not convert again', async () => {
    const factory = new IDBFactory(), storage = fakeStorage(NICO);
    const first = await started(win({ indexedDB: factory, localStorage: storage }));
    first.ls.setItem('ta2-units', 'kg'); await first.store.flush();
    storage.setItem('ta2-units', 'lb');                 // the old copy changes: it must be ignored now
    const second = await started(win({ indexedDB: factory, localStorage: storage }));
    expect(second.ls.getItem('ta2-units')).toBe('kg');
    expect(live(second.store.db.sessions).length).toBe(6);
  });
  it('without IndexedDB it uses localStorage and starts immediately', () => {
    let got = null;
    bootStorage(win({ localStorage: fakeStorage(NICO) }), deps, (store, ls) => { got = { store, ls }; });
    expect(got).not.toBeNull();                         // start was called before bootStorage returned
    expect(got.store.kind).toBe('local');
    expect(got.ls.usingMemory).toBe(false);
    expect(live(got.store.db.sessions).length).toBe(6);
  });
  it('with no storage at all it runs from memory and says so', () => {
    let got = null;
    bootStorage(win({ localStorage: fakeStorage({}, true) }), deps, (store, ls) => { got = { store, ls }; });
    expect(got.store.kind).toBe('memory');
    expect(got.ls.usingMemory).toBe(true);
    got.ls.setItem('ta2-units', 'kg');
    expect(got.ls.getItem('ta2-units')).toBe('kg');     // still works for this visit
  });
  it('a brand new person gets an empty, versioned database', () => {
    let got = null;
    bootStorage(win({ localStorage: fakeStorage() }), deps, (store, ls) => { got = { store, ls }; });
    expect(got.store.db.kv.schemaVersion).toBe(1);
    expect(got.ls.getItem('ta2-practice-plan')).toBeNull();
  });
});

describe('the old storage interface on top of records', () => {
  const start = (initial) => { let got = null; const storage = fakeStorage(initial); bootStorage({ navigator: {}, localStorage: storage }, deps, (store, ls) => { got = { store, ls, storage }; }); return got; };
  it('reads back what was written', () => {
    const { ls } = start();
    ls.setItem('ta2-plan-prefs', '{"days":3,"minutes":45}');
    expect(ls.getItem('ta2-plan-prefs')).toBe('{"days":3,"minutes":45}');
    ls.removeItem('ta2-plan-prefs');
    expect(ls.getItem('ta2-plan-prefs')).toBeNull();
  });
  it('keeps the theme in plain localStorage, where the page can read it before it draws', () => {
    const { ls, storage } = start();
    ls.setItem('ta2-theme', 'dark');
    expect(storage._all['ta2-theme']).toBe('dark');
    expect(ls.getItem('ta2-theme')).toBe('dark');
  });
  it('writes a session in progress at once, not on the batch timer', async () => {
    const { ls, store, storage } = start();
    await store.flush();
    ls.setItem('ta2-gym-state', '{"sid":"s1","i":2}');
    expect(JSON.parse(storage._all['ta3-db']).kv.gymState).toBe('{"sid":"s1","i":2}');
  });
});
