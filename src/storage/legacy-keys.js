/* The bridge between the old saved format (about twenty "ta2-" text values) and the record model.

   readLegacy(db, key)             -> the text the old app would have found under that key, built from records
   writeLegacy(db, key, text, ctx) -> updates records from that text
   migrateLegacy(values, ctx)      -> a new db built from a whole set of old values (first run, or an old backup file)

   The app's screens still read and write through these until each screen is moved onto records directly.
   ctx = { now(): ISO string, newId(prefix), exerciseIndex, isGoalPlate(no), touch(collection, id), relink, report } */
import { parseTarget, formatTarget, parseSets, parseEffort, formatEffort, parseRest, formatRest } from '../engine/prescription-text.js';
import { resolveExercise, normName } from '../engine/resolve-exercise.js';
import { emptyDb, makeRecord, live, SECTION_KEYS, SCHEMA_VERSION } from './records.js';

/* Order matters for migration: the plan must exist before the things that hang off it. */
export const LEGACY_KEYS = ['ta2-draft-plan', 'ta2-committed', 'ta2-plan-prefs', 'ta2-practice-plan', 'ta2-tests', 'ta2-units',
  'ta2-last-visit', 'ta2-lens-chosen', 'ta2-start-choice', 'ta2-dismissed', 'ta2-baseline-dismissed', 'ta2-previous-week',
  'ta2-height-in', 'ta2-height-cm', 'ta2-ols-leg', 'ta2-walk-route', 'ta2-test-sound', 'ta2-test-safety',
  'ta2-gym-state', 'ta2-last-backup', 'ta2-effort-display', 'ta2-moved-dismissed'];

/* Plain values kept on the athlete record: [legacy key, group, field, kind] */
const ATHLETE_FIELDS = {
  'ta2-units': ['', 'units', 'text'],
  'ta2-effort-display': ['', 'effortDisplay', 'text'],
  'ta2-moved-dismissed': ['ui', 'movedDismissed', 'text'],
  'ta2-last-visit': ['ui', 'lastVisit', 'text'],
  'ta2-lens-chosen': ['ui', 'lensChosen', 'text'],
  'ta2-start-choice': ['ui', 'startChoice', 'text'],
  'ta2-baseline-dismissed': ['ui', 'baselineDismissed', 'text'],
  'ta2-dismissed': ['ui', 'dismissed', 'json'],
  'ta2-plan-prefs': ['', 'schedule', 'json'],
  'ta2-height-in': ['tests', 'heightIn', 'text'],
  'ta2-height-cm': ['tests', 'heightCm', 'text'],
  'ta2-ols-leg': ['tests', 'olsLeg', 'text'],
  'ta2-walk-route': ['tests', 'walkRoute', 'text'],
  'ta2-test-sound': ['tests', 'sound', 'text'],
  'ta2-test-safety': ['tests', 'safetyAck', 'text']
};
const KV_FIELDS = { 'ta2-gym-state': 'gymState', 'ta2-previous-week': 'previousWeek', 'ta2-last-backup': 'lastBackupAt' };

const one = coll => live(coll)[0] || null;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function athlete(db, ctx) {
  let a = one(db.athletes);
  if (!a && ctx) {
    a = makeRecord({ id: ctx.newId('ath'), units: null, schedule: null, effortDisplay: null, smallChange: 'load-and-reps',
      increments: { lb: 5, kg: 2.5 }, tests: {}, ui: {} }, ctx.now());
    db.athletes[a.id] = a; ctx.touch('athletes', a.id);
  }
  return a;
}
function plan(db, ctx) {
  let p = one(db.plans);
  if (!p && ctx) {
    const now = ctx.now(), a = athlete(db, ctx);
    const s = makeRecord({ id: ctx.newId('season'), planId: null, name: 'Season 1', startedAt: now, endedAt: null }, now);
    p = makeRecord({ id: ctx.newId('plan'), athleteId: a.id, name: 'My plan', plates: [], committed: false, mode: 'week', perWeek: null,
      seasonId: s.id, blockId: null }, now);
    s.planId = p.id;
    db.seasons[s.id] = s; db.plans[p.id] = p; ctx.touch('seasons', s.id); ctx.touch('plans', p.id);
  }
  return p;
}
function change(db, ctx, coll, rec, fields) {
  const next = Object.assign({}, rec, fields);
  if (same(next, rec)) return rec;
  next.updatedAt = ctx.now();
  db[coll][rec.id] = next; ctx.touch(coll, rec.id);
  return next;
}

/* ---------- rows: one exercise inside a session ---------- */
function customExerciseId(db, ctx, name) {
  const key = normName(name);
  let c = live(db.customExercises).find(x => normName(x.name) === key);
  if (!c) {
    c = makeRecord({ id: ctx.newId('cx'), name: String(name).trim(), muscles: null, pattern: null, equipment: null }, ctx.now());
    db.customExercises[c.id] = c; ctx.touch('customExercises', c.id);
    if (ctx.report) ctx.report.custom.push(c.name);
  }
  return c.id;
}
function linkExercise(db, ctx, row, where) {
  if (!ctx.relink && row.ex && ctx.exerciseIndex.byId[row.ex]) return { exerciseId: row.ex, customExerciseId: null };
  const r = resolveExercise(row, ctx.exerciseIndex);
  if (r.exerciseId) {
    if (r.relinked && ctx.report) ctx.report.relinked.push({ where, name: row.name, was: row.ex || null, now: r.exerciseId });
    return { exerciseId: r.exerciseId, customExerciseId: null };
  }
  return { exerciseId: null, customExerciseId: customExerciseId(db, ctx, r.customName) };
}
function itemToPrescription(db, ctx, item, where, prev) {
  const link = linkExercise(db, ctx, item, where);
  const target = parseTarget(item.reps), rest = parseRest(item.rest);
  const targetRaw = target === null && item.reps ? String(item.reps) : null;
  const restRaw = rest === null && item.rest ? String(item.rest) : null;
  if (ctx.report) {
    if (targetRaw !== null) ctx.report.unparsed.push({ where, name: item.name, field: 'reps', text: targetRaw });
    if (restRaw !== null) ctx.report.unparsed.push({ where, name: item.name, field: 'rest', text: restRaw });
  }
  const keep = prev || {};
  const p = { id: item.id, exerciseId: link.exerciseId, customExerciseId: link.customExerciseId, name: item.name,
    sets: parseSets(item.sets), target, targetRaw, effort: parseEffort(item.eff), rest, restRaw,
    load: keep.load || null, tempo: keep.tempo || null, progression: keep.progression || null, notes: keep.notes || '', weeks: keep.weeks || {},
    group: item.g !== undefined ? (item.g || null) : (keep.group || null) };
  if (item.baseline) p.baseline = item.baseline;
  return p;
}
export function prescriptionToItem(p) {
  const item = { id: p.id, ex: p.exerciseId || null, name: p.name, sets: String(p.sets),
    reps: p.targetRaw !== null && p.targetRaw !== undefined ? p.targetRaw : formatTarget(p.target),
    eff: formatEffort(p.effort),
    rest: p.restRaw !== null && p.restRaw !== undefined ? p.restRaw : formatRest(p.rest), act: '' };
  if (p.baseline) item.baseline = p.baseline;
  if (p.customExerciseId) item.cx = p.customExerciseId;
  if (p.group) item.g = p.group;
  return item;
}

/* ---------- logged sets ---------- */
function setToRecord(db, ctx, s, where) {
  const link = linkExercise(db, ctx, { ex: s.ex, name: s.name }, where);
  const r = { exerciseId: link.exerciseId, customExerciseId: link.customExerciseId, name: s.name, i: s.i, set: s.set, kind: s.kind, t: s.t,
    prescribed: s.prescribed || null, effort: s.effort || null, durationSec: s.durationSec === undefined ? null : s.durationSec, sec: s.sec || null };
  if (s.kind === 'reps') { r.load = s.load === undefined ? null : s.load; r.reps = s.reps === undefined ? null : s.reps; r.unit = s.unit || 'lb'; }
  else r.target = s.target || '';
  return r;
}
function recordToSet(r) {
  const key = r.exerciseId ? 'ex:' + r.exerciseId : 'nm:' + String(r.name || '').trim().toLowerCase();
  const s = { key, name: r.name, ex: r.exerciseId || null, i: r.i, set: r.set, kind: r.kind, t: r.t };
  if (r.kind === 'reps') { s.load = r.load; s.reps = r.reps; s.unit = r.unit; } else s.target = r.target;
  if (r.effort) s.effort = r.effort;
  if (r.prescribed) s.prescribed = r.prescribed;
  if (r.durationSec !== null && r.durationSec !== undefined) s.durationSec = r.durationSec;
  if (r.sec) s.sec = r.sec;
  return s;
}
const logSig = l => String(l.date) + '|' + String(l.sessionId);

/* ---------- read ---------- */
export function readLegacy(db, key) {
  if (key in ATHLETE_FIELDS) {
    const a = one(db.athletes); if (!a) return null;
    const [group, field, kind] = ATHLETE_FIELDS[key];
    const v = group ? (a[group] || {})[field] : a[field];
    if (v === null || v === undefined) return null;
    return kind === 'json' ? JSON.stringify(v) : String(v);
  }
  if (key in KV_FIELDS) { const v = db.kv[KV_FIELDS[key]]; return v === null || v === undefined ? null : String(v); }
  const p = one(db.plans);
  if (key === 'ta2-draft-plan') return p && p.plates.length ? JSON.stringify(p.plates) : null;
  if (key === 'ta2-committed') return p && p.committed ? '1' : null;
  if (key === 'ta2-tests') {
    const byOrder = (a, b) => a.order - b.order;
    const entries = live(db.testEntries).sort(byOrder), custom = live(db.customTests).sort(byOrder);
    if (!entries.length && !custom.length) return null;
    const strip = r => { const o = Object.assign({}, r); delete o.createdAt; delete o.updatedAt; delete o.deleted; delete o.order; delete o.athleteId; return o; };
    return JSON.stringify({ custom: custom.map(strip), entries: entries.map(strip) });
  }
  if (key === 'ta2-practice-plan') {
    const b = p && p.blockId ? db.blocks[p.blockId] : null; if (!b || b.deleted) return null;
    const sessions = {};
    live(db.sessions).filter(s => s.blockId === b.id).sort((x, y) => x.order - y.order).forEach(s => {
      const items = {}; SECTION_KEYS.forEach(k => { items[k] = (s.sections[k] || []).map(prescriptionToItem); });
      sessions[s.id] = { id: s.id, name: s.name, type: s.type, int: s.int, min: s.min, format: s.format, rx: s.rx, notes: s.notes, items };
      if (s.plates) sessions[s.id].plates = s.plates;
    });
    const log = live(db.logs).sort((x, y) => (x.date < y.date ? 1 : (x.date > y.date ? -1 : y.order - x.order))).map(l => Object.assign({
      sessionId: l.sessionId, dayIdx: l.dayIdx, date: l.date, week: l.week, block: l.blockNumber, name: l.name, dur: l.dur, sets: l.sets.map(recordToSet) }, l.status ? { status: l.status } : {}));
    const pp = { createdAt: b.startedAt, weeks: b.weeks, days: b.days, sessions, log, tray: b.tray, cycle: b.cycle, cursor: b.cursor, mode: p.mode, block: b.number };
    if (p.perWeek !== null && p.perWeek !== undefined) pp.perWeek = p.perWeek;
    return JSON.stringify(pp);
  }
  return null;
}

/* ---------- write ---------- */
export function writeLegacy(db, key, text, ctx) {
  const gone = text === null || text === undefined;
  if (key in ATHLETE_FIELDS) {
    const a = athlete(db, ctx), [group, field, kind] = ATHLETE_FIELDS[key];
    let v = null;
    if (!gone) { if (kind === 'json') { try { v = JSON.parse(text); } catch (e) { return; } } else v = String(text); }
    if (group) change(db, ctx, 'athletes', a, { [group]: Object.assign({}, a[group], { [field]: v }) });
    else change(db, ctx, 'athletes', a, { [field]: v });
    return;
  }
  if (key in KV_FIELDS) { db.kv[KV_FIELDS[key]] = gone ? null : String(text); ctx.touch('kv', KV_FIELDS[key]); return; }
  if (key === 'ta2-draft-plan') {
    let nos = [];
    if (!gone) { try { nos = JSON.parse(text); } catch (e) { return; } if (!Array.isArray(nos)) return; }
    if (!nos.length && !one(db.plans)) return;
    const p = change(db, ctx, 'plans', plan(db, ctx), { plates: nos.map(String) });
    const goalNos = p.plates.filter(ctx.isGoalPlate), have = {};
    live(db.goals).forEach(g => { if (g.seasonId === p.seasonId) have[g.plate] = g; });
    goalNos.forEach((no, i) => {
      if (have[no]) { change(db, ctx, 'goals', have[no], { rank: i + 1 }); delete have[no]; }
      else { const g = makeRecord({ id: ctx.newId('goal'), seasonId: p.seasonId, plate: no, rank: i + 1, target: null, date: null }, ctx.now()); db.goals[g.id] = g; ctx.touch('goals', g.id); }
    });
    Object.values(have).forEach(g => change(db, ctx, 'goals', g, { deleted: true }));
    return;
  }
  if (key === 'ta2-committed') {
    if (gone && !one(db.plans)) return;
    change(db, ctx, 'plans', plan(db, ctx), { committed: !gone && String(text) === '1' });
    return;
  }
  if (key === 'ta2-tests') {
    let t = { custom: [], entries: [] };
    if (!gone) { try { t = JSON.parse(text); } catch (e) { return; } if (!t || !Array.isArray(t.entries)) return; }
    const a = athlete(db, ctx);
    const sync = (coll, list, prefix) => {
      const seen = {};
      list.forEach((item, order) => {
        const id = item.id || ctx.newId(prefix); seen[id] = 1;
        const fields = Object.assign({}, item, { id, athleteId: a.id, order, deleted: false });
        if (db[coll][id]) change(db, ctx, coll, db[coll][id], fields);
        else { db[coll][id] = makeRecord(fields, ctx.now()); ctx.touch(coll, id); }
      });
      live(db[coll]).forEach(r => { if (!seen[r.id]) change(db, ctx, coll, r, { deleted: true }); });
    };
    sync('testEntries', t.entries, 'te'); sync('customTests', Array.isArray(t.custom) ? t.custom : [], 'ct');
    return;
  }
  if (key === 'ta2-practice-plan') {
    if (gone) {   // the old app only removes this just before a restore writes a new one
      const p0 = one(db.plans);
      if (p0 && p0.blockId && db.blocks[p0.blockId]) change(db, ctx, 'blocks', db.blocks[p0.blockId], { deleted: true });
      live(db.sessions).forEach(x => change(db, ctx, 'sessions', x, { deleted: true }));
      live(db.logs).forEach(l => change(db, ctx, 'logs', l, { deleted: true }));
      return;
    }
    let pp; try { pp = JSON.parse(text); } catch (e) { return; }
    if (!pp || typeof pp !== 'object' || !pp.sessions || !pp.days) return;
    let p = plan(db, ctx);
    const number = pp.block || 1, now = ctx.now(), a = athlete(db, ctx);
    let b = p.blockId ? db.blocks[p.blockId] : null;
    const layout = { startedAt: pp.createdAt || now, weeks: pp.weeks || 8, days: pp.days, tray: Array.isArray(pp.tray) ? pp.tray : [],
      cycle: Array.isArray(pp.cycle) ? pp.cycle : [], cursor: pp.cursor || 0 };
    if (b && b.number === number) b = change(db, ctx, 'blocks', b, Object.assign({ deleted: false }, layout));
    else {
      const prev = b && !b.deleted ? b : null;
      if (prev) change(db, ctx, 'blocks', prev, { endedAt: now });
      b = makeRecord(Object.assign({ id: ctx.newId('block'), seasonId: p.seasonId, number, weekKinds: prev && prev.weekKinds ? prev.weekKinds : {} }, layout), now);
      db.blocks[b.id] = b; ctx.touch('blocks', b.id);
    }
    // The season was made before the plan was read, so it starts at the first write. If this is the first block of the season
    // and it started earlier, the season started then. A season start never moves later, and a season with more blocks is left alone.
    const season = db.seasons[p.seasonId];
    if (season && !season.deleted && live(db.blocks).filter(x => x.seasonId === p.seasonId).length === 1
        && Date.parse(b.startedAt) < Date.parse(season.startedAt)) change(db, ctx, 'seasons', season, { startedAt: b.startedAt });
    p = change(db, ctx, 'plans', p, { blockId: b.id, mode: pp.mode === 'rotation' ? 'rotation' : 'week', perWeek: typeof pp.perWeek === 'number' ? pp.perWeek : null });
    // sessions: update, create, or mark deleted. A deleted session keeps its record, so undo and history still find it.
    const seen = {};
    Object.keys(pp.sessions).forEach((id, order) => {
      const s = pp.sessions[id]; seen[id] = 1;
      const sections = {};
      const old = {}; if (db.sessions[id]) SECTION_KEYS.forEach(k => { (db.sessions[id].sections[k] || []).forEach(r => { old[r.id] = r; }); });
      SECTION_KEYS.forEach(k => { sections[k] = ((s.items || {})[k] || []).map(it => itemToPrescription(db, ctx, it, s.name, old[it.id])); });
      // A linked copy this write breaks (one of its rows gone, or now a different exercise) no longer follows its group:
      // every row of that copy stands on its own, the same rule as saving some rows of a copy as a new group.
      // A write that only moves rows or changes their numbers or notes keeps the link. The check reads what was sent, not the
      // converted rows: converting looks a custom exercise up by name again, which can find a library exercise of the same name.
      const sent = {}; SECTION_KEYS.forEach(k => ((s.items || {})[k] || []).forEach(it => { sent[it.id] = it; }));
      const broken = new Set();
      Object.values(old).forEach(r => { if (!r.group) return; const inc = sent[r.id]; if (!inc || (inc.ex || null) !== (r.exerciseId || null) || inc.name !== r.name) broken.add(r.group.inst); });
      if (broken.size) SECTION_KEYS.forEach(k => sections[k].forEach(r => { if (r.group && broken.has(r.group.inst)) r.group = null; }));
      const fields = { id, blockId: b.id, order, name: s.name, type: s.type, int: s.int, min: s.min, format: s.format, rx: s.rx, notes: s.notes,
        plates: Array.isArray(s.plates) ? s.plates : null, sections, deleted: false };
      if (db.sessions[id]) change(db, ctx, 'sessions', db.sessions[id], fields);
      else { db.sessions[id] = makeRecord(fields, now); ctx.touch('sessions', id); }
    });
    live(db.sessions).forEach(s => { if (!seen[s.id]) change(db, ctx, 'sessions', s, { deleted: true }); });
    // logs: history is its own store. Entries are matched by when they happened and which session they were.
    const have = {}; Object.values(db.logs).forEach(l => { have[logSig(l)] = l; });
    const kept = {}, list = Array.isArray(pp.log) ? pp.log : [];
    list.forEach((l, i) => {
      const sig = logSig(l); kept[sig] = 1;
      const fields = { athleteId: a.id, sessionId: l.sessionId, dayIdx: l.dayIdx, date: l.date, week: l.week, blockNumber: l.block || 1, name: l.name, dur: l.dur,
        order: list.length - i, status: l.status || null, sets: (l.sets || []).map(s => setToRecord(db, ctx, s, l.name)), deleted: false };
      if (have[sig]) change(db, ctx, 'logs', have[sig], fields);
      else { const r = makeRecord(Object.assign({ id: ctx.newId('log') }, fields), now); db.logs[r.id] = r; ctx.touch('logs', r.id); }
    });
    live(db.logs).forEach(l => { if (!kept[logSig(l)]) change(db, ctx, 'logs', l, { deleted: true }); });
  }
}

/* ---------- first run, and old backup files ---------- */
export function migrateLegacy(values, ctx) {
  const db = emptyDb();
  const report = { relinked: [], custom: [], unparsed: [], skipped: [] };
  const c = Object.assign({ touch() {} }, ctx, { relink: true, report });
  for (const key of LEGACY_KEYS) {
    if (!(key in values) || values[key] === null || values[key] === undefined) continue;
    const before = JSON.stringify(db);
    writeLegacy(db, key, values[key], c);
    if (JSON.stringify(db) === before && !/^(\[\]|)$/.test(String(values[key]))) report.skipped.push(key);
  }
  db.kv.schemaVersion = SCHEMA_VERSION;
  db.kv.migratedAt = ctx.now();
  db.kv.migrationReport = report;
  db.kv.legacySnapshot = Object.assign({}, values);   // the old data, untouched, so a migration can be rerun
  return { db, report };
}
