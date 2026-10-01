/* IndexedDB backend: one object store per collection (records keyed by id), plus "kv" for single values. */
import { COLLECTIONS, emptyDb } from './records.js';

const DB_NAME = 'training-atlas', DB_VERSION = 1;
const req = r => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
const txDone = tx => new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('transaction aborted')); });

export function idbBackend(factory, name) {
  let dbp = null;
  function open() {
    if (!dbp) dbp = new Promise((resolve, reject) => {
      const r = factory.open(name || DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const c of COLLECTIONS) if (!d.objectStoreNames.contains(c)) d.createObjectStore(c, { keyPath: 'id' });
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('database is blocked by another tab'));
    });
    return dbp;
  }
  return {
    kind: 'idb',
    /* Resolves to the saved database, or null when nothing has been saved here yet. */
    async load() {
      const d = await open();
      const tx = d.transaction(COLLECTIONS.concat('kv'), 'readonly');
      const out = emptyDb();
      const jobs = COLLECTIONS.map(c => req(tx.objectStore(c).getAll()).then(list => { for (const rec of list) out[c][rec.id] = rec; }));
      const kv = tx.objectStore('kv');
      jobs.push(Promise.all([req(kv.getAllKeys()), req(kv.getAll())]).then(([keys, values]) => { keys.forEach((k, i) => { out.kv[k] = values[i]; }); }));
      await Promise.all(jobs);
      return out.kv.schemaVersion === undefined ? null : out;
    },
    async write(ops) {
      if (!ops.length) return;
      const d = await open();
      const names = Array.from(new Set(ops.map(o => o.store)));
      const tx = d.transaction(names, 'readwrite');
      for (const o of ops) {
        const s = tx.objectStore(o.store);
        if (o.value === undefined) s.delete(o.key);
        else if (o.store === 'kv') s.put(o.value, o.key);
        else s.put(o.value);
      }
      await txDone(tx);
    },
    async replaceAll(db) {
      const d = await open();
      const tx = d.transaction(COLLECTIONS.concat('kv'), 'readwrite');
      for (const c of COLLECTIONS) { const s = tx.objectStore(c); s.clear(); for (const rec of Object.values(db[c] || {})) s.put(rec); }
      const kv = tx.objectStore('kv'); kv.clear();
      for (const k of Object.keys(db.kv || {})) if (db.kv[k] !== null && db.kv[k] !== undefined) kv.put(db.kv[k], k);
      await txDone(tx);
    }
  };
}
