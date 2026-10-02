/* The shape of the saved data. Every record has id, createdAt, updatedAt and deleted. */

export const SCHEMA_VERSION = 1;

/* Collections of records, keyed by id. */
export const COLLECTIONS = ['athletes', 'plans', 'seasons', 'goals', 'blocks', 'sessions', 'logs', 'customExercises',
  'testEntries', 'customTests', 'groups', 'activities', 'adjustments'];

export const SECTION_KEYS = ['warmup', 'skill', 'main', 'acc', 'cond', 'cool'];

export function emptyDb() {
  const db = { kv: {} };
  for (const c of COLLECTIONS) db[c] = {};
  return db;
}

/* Unique across devices, so two devices can create records without colliding once sync exists. */
export function newId(prefix) {
  const c = globalThis.crypto;
  const u = c && c.randomUUID ? c.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  return prefix ? prefix + '-' + u : u;
}

export function makeRecord(fields, nowIso) {
  return Object.assign({ id: fields.id, createdAt: nowIso, updatedAt: nowIso, deleted: false }, fields);
}

export function live(collection) {
  return Object.values(collection).filter(r => !r.deleted);
}

/* Change some fields of one record. t = { db, touch, now }. Returns the record, or null when there is none.
   Nothing is written when nothing changed. */
export function patchRecord(t, collection, id, fields) {
  const cur = t.db[collection][id];
  if (!cur) return null;
  const next = Object.assign({}, cur, fields);
  if (JSON.stringify(next) === JSON.stringify(cur)) return cur;
  next.updatedAt = t.now();
  t.db[collection][id] = next; t.touch(collection, id);
  return next;
}

export function addRecord(t, collection, fields) {
  const r = makeRecord(fields, t.now());
  t.db[collection][r.id] = r; t.touch(collection, r.id);
  return r;
}
