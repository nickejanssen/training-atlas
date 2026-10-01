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
