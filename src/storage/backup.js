/* Backup files: write the current format (version 2, all records) and read both formats.
   Reading validates before anything is replaced: a bad file changes nothing. Pure: no DOM, no storage. */
import { COLLECTIONS, SCHEMA_VERSION, SECTION_KEYS, emptyDb } from './records.js';
import { migrateLegacy } from './legacy-keys.js';

/* The values a version 1 backup may carry. Anything else in the file is ignored. */
export const V1_KEYS = ['ta2-draft-plan', 'ta2-committed', 'ta2-last-visit', 'ta2-lens-chosen', 'ta2-plan-prefs', 'ta2-practice-plan',
  'ta2-start-choice', 'ta2-theme', 'ta2-dismissed', 'ta2-previous-week', 'ta2-units', 'ta2-tests', 'ta2-height-in', 'ta2-height-cm',
  'ta2-ols-leg', 'ta2-walk-route', 'ta2-test-sound', 'ta2-test-safety', 'ta2-baseline-dismissed'];

/* Single values that belong in a backup. A session in progress, the last-backup time, and the kept copy of the
   old data stay out: they describe this device, not the person's training. */
const KV_IN_BACKUP = ['schemaVersion', 'previousWeek', 'migratedAt'];

export function exportBackup(db, opts) {
  const out = { kv: {} };
  for (const c of COLLECTIONS) out[c] = db[c] || {};
  for (const k of KV_IN_BACKUP) if (db.kv[k] !== null && db.kv[k] !== undefined) out.kv[k] = db.kv[k];
  return JSON.stringify({ app: 'training-atlas', version: 2, schemaVersion: SCHEMA_VERSION, exportedAt: opts.now, theme: opts.theme || null, db: out });
}

const NOT_READABLE = 'That is not a readable backup. Paste the whole text, from the first { to the last }.';
const NOT_OURS = 'That is not a Training Atlas backup.';
const EMPTY = 'That backup is empty.';
const damaged = what => ({ error: 'The backup has an entry that looks damaged (' + what + ').' });
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
/* Ids the app makes (newId, uid, plate numbers) are letters, digits and a few marks. Anything else in a backup is refused,
   so a crafted file can never put markup into a screen through an id. */
const ID_RE = /^[A-Za-z0-9_.:-]{1,100}$/;
const isId = v => typeof v === 'string' && ID_RE.test(v);
const isStr = v => typeof v === 'string';
/* A link from a session row to its group: null, or three plain ids. */
const goodLink = g => g === undefined || g === null || (isObj(g) && isId(g.id) && isId(g.rowId) && isId(g.inst));
/* Every list of rows (a session's sections, a group's rows): objects with a plain id. */
const goodRows = list => Array.isArray(list) && list.every(r => isObj(r) && isId(r.id) && goodLink(r.group));

function readV1(o, ctx) {
  if (!isObj(o.data)) return { error: NOT_OURS };
  const values = {}; let n = 0;
  for (const k of V1_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(o.data, k)) continue;
    const v = o.data[k];
    if (typeof v !== 'string' || v.length > 2000000) return damaged(k);
    try {
      if (k === 'ta2-draft-plan') { const a = JSON.parse(v); if (!Array.isArray(a) || a.some(x => !isId(x))) return damaged(k); }
      else if (k === 'ta2-practice-plan') {
        const pp = JSON.parse(v);
        if (!isObj(pp) || !isObj(pp.sessions) || !isObj(pp.days) || !Array.isArray(pp.log)) return damaged(k);
        for (const sid of Object.keys(pp.sessions)) {
          const s = pp.sessions[sid];
          if (!isId(sid) || !isObj(s) || (s.id !== undefined && !isId(s.id))) return damaged(k);
          if (isObj(s.items) && Object.keys(s.items).some(sec => Array.isArray(s.items[sec]) && s.items[sec].some(it => !isObj(it) || !isId(it.id)))) return damaged(k);
        }
        if ((pp.cycle !== undefined && (!Array.isArray(pp.cycle) || pp.cycle.some(x => typeof x !== 'string'))) ||
            (pp.mode !== undefined && pp.mode !== 'week' && pp.mode !== 'rotation') ||
            (pp.perWeek !== undefined && typeof pp.perWeek !== 'number') ||
            (pp.block !== undefined && typeof pp.block !== 'number')) return damaged(k);
      }
      else if (k === 'ta2-tests') {
        const t = JSON.parse(v);
        if (!isObj(t) || !Array.isArray(t.entries) || t.entries.some(e => !e || typeof e.test !== 'string' || typeof e.value !== 'number' || typeof e.date !== 'string' || typeof e.unit !== 'string') ||
            (t.custom !== undefined && (!Array.isArray(t.custom) || t.custom.some(c => !c || typeof c.id !== 'string' || typeof c.name !== 'string' || typeof c.unit !== 'string')))) return damaged(k);
      }
      else if (k === 'ta2-plan-prefs') { const q = JSON.parse(v); if (!isObj(q)) return damaged(k); }
    } catch (e) { return damaged(k); }
    values[k] = v; n++;
  }
  if (!n) return { error: EMPTY };
  const theme = values['ta2-theme'] || null; delete values['ta2-theme'];
  const { db, report } = migrateLegacy(values, ctx);
  return { db, theme, version: 1, count: n, report };
}

function readV2(o) {
  if (typeof o.schemaVersion !== 'number' || !isObj(o.db)) return { error: NOT_OURS };
  if (o.schemaVersion > SCHEMA_VERSION) return { error: 'This backup was made by a newer version of Training Atlas. Update the app, then try again.' };
  const db = emptyDb(); let n = 0;
  for (const c of COLLECTIONS) {
    const coll = o.db[c];
    if (coll === undefined) continue;
    if (!isObj(coll)) return damaged(c);
    for (const id of Object.keys(coll)) {
      const r = coll[id];
      if (!isObj(r) || r.id !== id || !isId(id) || typeof r.createdAt !== 'string' || typeof r.updatedAt !== 'string' || typeof r.deleted !== 'boolean') return damaged(c);
      if (c === 'sessions' && (!isObj(r.sections) || Object.keys(r.sections).some(k => !goodRows(r.sections[k])))) return damaged(c);
      if (c === 'groups' && (!isStr(r.name) || SECTION_KEYS.indexOf(r.section) < 0 || !goodRows(r.rows))) return damaged(c);
      if (c === 'goals' && (!isId(r.plate) || typeof r.rank !== 'number')) return damaged(c);
      if (c === 'activities' && (!isStr(r.name) || !isStr(r.date))) return damaged(c);
      if (c === 'seasons' && !isStr(r.startedAt)) return damaged(c);
      if (c === 'logs' && !Array.isArray(r.sets)) return damaged(c);
      if (c === 'blocks' && (!isObj(r.days) || typeof r.number !== 'number')) return damaged(c);
      if (c === 'plans' && !Array.isArray(r.plates)) return damaged(c);
      if (c === 'testEntries' && (typeof r.test !== 'string' || typeof r.value !== 'number')) return damaged(c);
      db[c][id] = r; n++;
    }
  }
  if (!n) return { error: EMPTY };
  if (isObj(o.db.kv)) for (const k of KV_IN_BACKUP) if (o.db.kv[k] !== undefined) db.kv[k] = o.db.kv[k];
  db.kv.schemaVersion = SCHEMA_VERSION;
  return { db, theme: typeof o.theme === 'string' ? o.theme : null, version: 2, count: n };
}

/* text -> { error } or { db, theme, version, count }.  ctx is what migrateLegacy needs, for version 1 files. */
export function parseBackup(text, ctx) {
  let o;
  try { o = JSON.parse(text); } catch (e) { return { error: NOT_READABLE }; }
  if (!isObj(o) || o.app !== 'training-atlas') return { error: NOT_OURS };
  if (o.version === 1) return readV1(o, ctx);
  if (o.version === 2) return readV2(o);
  return { error: NOT_OURS };
}
