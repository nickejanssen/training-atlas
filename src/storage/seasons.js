/* Changes to the season and its goals. Each takes t = { db, touch, now, newId } and returns { ok } or { ok:false, error }.
   The error text is shown to the person as it is, so it is written in the app's voice. */
import { patchRecord } from './records.js';

export function isDay(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
const BAD_DAY = 'That date is not a real day.';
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
