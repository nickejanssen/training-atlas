/* Changes to the season and its goals. Each takes t = { db, touch, now, newId } and returns { ok } or { ok:false, error }.
   The error text is shown to the person as it is, so it is written in the app's voice. */
import { addRecord, patchRecord } from './records.js';
import { blockSessions, currentBlock, currentPlan, currentSeason } from './plan-queries.js';

export function isDay(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
const copy = v => JSON.parse(JSON.stringify(v));
const BAD_DAY ='That date is not a real day.';
const dayOrNull = v => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim());

export function updateSeasonIn(t, seasonId, fields) {
  const s = t.db.seasons[seasonId];
  if (!s || s.deleted) return { ok: false, error: 'That season is not here any more.' };
  const next = {};
  if ('name' in fields) {
    const name = String(fields.name || '').trim().slice(0, 60);
    if (!name) return { ok: false, error: 'A season needs a name.' };
    next.name = name;
  }
  if ('targetDate' in fields) {
    const d = dayOrNull(fields.targetDate);
    if (d !== null && !isDay(d)) return { ok: false, error: BAD_DAY };
    next.targetDate = d;
  }
  patchRecord(t, 'seasons', seasonId, next);
  return { ok: true };
}

export function updateGoalIn(t, goalId, fields) {
  const g = t.db.goals[goalId];
  if (!g || g.deleted) return { ok: false, error: 'That goal is not in your plan any more.' };
  const next = {};
  if ('target' in fields) { const text = String(fields.target || '').trim().slice(0, 120); next.target = text || null; }
  if ('date' in fields) {
    const d = dayOrNull(fields.date);
    if (d !== null && !isDay(d)) return { ok: false, error: BAD_DAY };
    next.date = d;
  }
  patchRecord(t, 'goals', goalId, next);
  return { ok: true };
}

/* Start a new season: new ranked goals, a date to aim for, and a fresh block with the same sessions.
   The old season, its goals, its blocks and every log stay as history.
   o = { name, goals: plate numbers in rank order, targetDate, weeks, isGoalPlate(no) } */
export function startSeasonIn(t, o) {
  const plan = currentPlan(t.db), old = currentSeason(t.db), block = currentBlock(t.db);
  if (!plan || !old || !block) return { ok: false, error: 'Save a plan first.' };
  const name = String(o.name || '').trim().slice(0, 60);
  if (!name) return { ok: false, error: 'A season needs a name.' };
  const targetDate = dayOrNull(o.targetDate);
  if (targetDate !== null && !isDay(targetDate)) return { ok: false, error: BAD_DAY };
  const weeks = Math.round(+o.weeks);
  if (!(weeks >= 1 && weeks <= 26)) return { ok: false, error: 'A block is between 1 and 26 weeks.' };
  const goals = [];
  (o.goals || []).forEach(no => { no = String(no); if (o.isGoalPlate(no) && goals.indexOf(no) < 0) goals.push(no); });

  const now = t.now();
  patchRecord(t, 'seasons', old.id, { endedAt: now });
  patchRecord(t, 'blocks', block.id, { endedAt: now });
  const season = addRecord(t, 'seasons', { id: t.newId('season'), planId: plan.id, name, startedAt: now, endedAt: null, targetDate });
  goals.forEach((no, i) => addRecord(t, 'goals', { id: t.newId('goal'), seasonId: season.id, plate: no, rank: i + 1, target: null, date: null }));
  const next = addRecord(t, 'blocks', { id: t.newId('block'), seasonId: season.id, number: block.number + 1, startedAt: now, weeks,
    days: copy(block.days || {}), tray: copy(block.tray || []), cycle: copy(block.cycle || []), cursor: 0,
    weekKinds: Object.fromEntries(Object.entries(block.weekKinds || {}).filter(([k]) => +k >= 1 && +k <= weeks)) });
  blockSessions(t.db, block.id).forEach(s => patchRecord(t, 'sessions', s.id, { blockId: next.id }));
  patchRecord(t, 'plans', plan.id, { seasonId: season.id, blockId: next.id, plates: goals.concat(plan.plates.filter(no => !o.isGoalPlate(no))) });
  return { ok: true, season, block: next };
}
