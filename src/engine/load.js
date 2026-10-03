/* The load engine: what a plan, or what was logged, asks of the body.
   Sets per muscle, sets per movement, sessions per muscle, and endurance time and distance.
   The counting rules are conventions, stated in the comments and shown to the person on screen. Nothing here is advice.
   Pure: no DOM, no storage. */
import { effortLevel } from './prescription-text.js';
import { sessionForWeek } from './week-view.js';

/* The sections whose sets are working sets: the same two the review counts. */
export const WORK_SECTIONS = ['main', 'acc'];
/* A set counts one for a main muscle and this much for a helper muscle. A counting convention, not a research finding. */
export const HELPER_WEIGHT = 0.5;

const KM = { m: 0.001, km: 1, mi: 1.609344 };
const INT_LEVEL = { easy: 'easy', moderate: 'moderate', hard: 'hard' };
const round2 = v => Math.round(v * 100) / 100;

/* row or logged set -> { primary, secondary, pattern }, or null when the exercise is not known. */
export function exerciseOf(row, byId, custom) {
  const x = row.exerciseId ? byId[row.exerciseId] : null;
  if (x) return { primary: x.primaryMuscles && x.primaryMuscles.length ? x.primaryMuscles : null, secondary: x.secondaryMuscles || [], pattern: x.pattern || null };
  const c = row.customExerciseId && custom ? custom[row.customExerciseId] : null;
  if (c && !c.deleted) return { primary: c.primaryMuscles && c.primaryMuscles.length ? c.primaryMuscles : null, secondary: c.secondaryMuscles || [], pattern: c.pattern || null };
  return null;
}

function emptyLoad() { return { sets: 0, muscles: {}, patterns: {}, endurance: { easy: 0, moderate: 0, hard: 0, minutes: 0, km: 0 }, uncounted: [] }; }
function muscle(out, id) { return out.muscles[id] || (out.muscles[id] = { sets: 0, direct: 0, helper: 0, sessions: 0, rows: [] }); }
function credit(out, id, n, part, src) {
  const m = muscle(out, id);
  m.sets += n; m[part === 'main' ? 'direct' : 'helper'] += n;
  const same = m.rows.find(r => r.key === src.key && r.part === part);
  if (same) same.sets += n; else m.rows.push({ key: src.key, sessionId: src.sessionId, session: src.session, name: src.name, sets: n, part });
}
/* n sets of one exercise. hit collects the muscles this session trained as a main muscle. */
function addSets(out, x, n, src, hit) {
  if (x && x.pattern) out.patterns[x.pattern] = (out.patterns[x.pattern] || 0) + n;
  if (!x || !x.primary) { out.uncounted.push({ sessionId: src.sessionId, session: src.session, rowId: src.rowId, name: src.name, sets: n, why: x ? 'no-muscles' : 'unknown' }); return; }
  out.sets += n;
  for (const m of x.primary) { credit(out, m, n, 'main', src); hit[m] = 1; }
  for (const m of x.secondary) if (x.primary.indexOf(m) < 0) credit(out, m, n * HELPER_WEIGHT, 'helper', src);
}

/* Easy, moderate or hard: the row's effort when it has one, the session's intensity otherwise. Max counts as hard. */
function levelFor(effort, sessionInt) {
  const l = effortLevel(effort);
  if (l === 'easy') return 'easy';
  if (l === 'hard' || l === 'max') return 'hard';
  return INT_LEVEL[sessionInt] || 'moderate';
}
const isEndurance = s => s.type === 'cardio' || s.type === 'skill';
function addMinutes(out, level, min) { out.endurance[level] += min; out.endurance.minutes += min; }

function addSession(out, s, w, o) {
  const hit = {};
  for (const sec of WORK_SECTIONS) for (const row of (s.sections[sec] || [])) {
    const n = (+row.sets || 0) * w; if (!n) continue;
    addSets(out, exerciseOf(row, o.byId, o.custom), n, { key: s.id + '/' + row.id, sessionId: s.id, session: s.name, rowId: row.id, name: row.name }, hit);
  }
  for (const m of Object.keys(hit)) muscle(out, m).sessions += w;
  let measured = false;
  for (const row of (s.sections.cond || []).concat(isEndurance(s) ? (s.sections.main || []) : [])) {
    const t = row.target, n = (+row.sets || 0) * w;
    if (!t || !n) continue;
    if (t.measure === 'time') { addMinutes(out, levelFor(row.effort, s.int), n * t.lo / 60); measured = true; }
    else if (t.measure === 'distance') { out.endurance.km += n * t.lo * (KM[t.unit] || 0); measured = true; }
  }
  if (!measured && isEndurance(s) && +s.min > 0) addMinutes(out, INT_LEVEL[s.int] || 'moderate', +s.min * w);
}

function finish(out) {
  out.sets = round2(out.sets);
  for (const id of Object.keys(out.muscles)) {
    const m = out.muscles[id];
    m.sets = round2(m.sets); m.direct = round2(m.direct); m.helper = round2(m.helper); m.sessions = round2(m.sessions);
    m.rows.forEach(r => { r.sets = round2(r.sets); delete r.key; });
    m.rows.sort((a, b) => b.sets - a.sets);
  }
  for (const p of Object.keys(out.patterns)) out.patterns[p] = round2(out.patterns[p]);
  for (const k of Object.keys(out.endurance)) out.endurance[k] = round2(out.endurance[k]);
  out.uncounted.forEach(u => { u.sets = round2(u.sets); });
  return out;
}

/* entries: [{ session, weight }] as given by weekEntries(). o = { byId, custom, week }.
   One entry with weight 1 gives the load of a single session. */
export function planLoad(entries, o) {
  const out = emptyLoad();
  for (const e of entries) addSession(out, sessionForWeek(e.session, o.week || null), e.weight, o);
  return finish(out);
}

/* Every week of a block, added up. perWeek keeps each week's own result, first week first. */
export function blockLoad(entries, weeks, o) {
  const out = emptyLoad(), perWeek = [];
  for (let w = 1; w <= weeks; w++) {
    for (const e of entries) addSession(out, sessionForWeek(e.session, w), e.weight, o);
    perWeek.push(planLoad(entries, Object.assign({}, o, { week: w })));
  }
  const done = finish(out); done.perWeek = perWeek;
  return done;
}

/* Which section a logged set belongs to: what it recorded, else the row of the same exercise in its session,
   else the library's default section for that exercise. */
function sectionOfLogged(set, session, byId) {
  if (set.sec) return set.sec;
  if (session && session.sections) {
    for (const k of Object.keys(session.sections)) for (const r of session.sections[k]) {
      if ((set.exerciseId && r.exerciseId === set.exerciseId) || (set.customExerciseId && r.customExerciseId === set.customExerciseId)) return k;
    }
  }
  const x = set.exerciseId ? byId[set.exerciseId] : null;
  return x && x.section ? x.section : null;
}

/* logs: log records. activities: activity records. o = { byId, custom, sessions } where sessions is the sessions collection.
   Callers must pass live (not deleted) logs and activities. */
export function doneLoad(logs, activities, o) {
  const out = emptyLoad();
  for (const log of logs) {
    const s = o.sessions ? o.sessions[log.sessionId] : null, hit = {};
    for (const set of (log.sets || [])) {
      const sec = sectionOfLogged(set, s, o.byId);
      const src = { key: log.sessionId + '/' + (set.exerciseId || set.customExerciseId || set.name), sessionId: log.sessionId, session: log.name, rowId: null, name: set.name };
      if (WORK_SECTIONS.indexOf(sec) > -1) addSets(out, exerciseOf(set, o.byId, o.custom), 1, src, hit);
      else if (!sec) out.uncounted.push({ sessionId: src.sessionId, session: src.session, rowId: null, name: set.name, sets: 1, why: 'unknown' });
      if (set.kind === 'time' && set.durationSec && (sec === 'cond' || (sec === 'main' && s && isEndurance(s)))) {
        addMinutes(out, levelFor(set.effort ? { kind: 'level', level: set.effort } : null, s ? s.int : 'moderate'), set.durationSec / 60);
      }
    }
    for (const m of Object.keys(hit)) muscle(out, m).sessions += 1;
  }
  for (const a of (activities || [])) {
    if (a.type !== 'cardio' && a.type !== 'skill') continue;
    if (+a.minutes > 0) addMinutes(out, INT_LEVEL[a.intensity] || 'moderate', +a.minutes);
    if (a.distance && +a.distance.value > 0) out.endurance.km += +a.distance.value * (KM[a.distance.unit] || 0);
  }
  return finish(out);
}
