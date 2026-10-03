/* Activities: training that did not come from a planned session. A walk, a class, a game.
   Each function takes t = { db, touch, now, newId }. Error text is shown to the person as written. */
import { addRecord, live, patchRecord } from './records.js';
import { currentAthlete } from './plan-queries.js';

export const ACTIVITY_TYPES = ['strength', 'cardio', 'mobility', 'skill', 'recovery', 'other'];
export const INTENSITIES = ['easy', 'moderate', 'hard'];
const UNITS = ['km', 'mi'];

/* Checks the fields that were given and returns them cleaned, or an error. Fields not given are left out. */
function clean(f) {
  const out = {};
  if ('name' in f) { const name = String(f.name || '').trim().slice(0, 60); if (!name) return { error: 'Say what you did.' }; out.name = name; }
  if ('plate' in f) out.plate = f.plate ? String(f.plate) : null;
  if ('type' in f) out.type = ACTIVITY_TYPES.indexOf(f.type) > -1 ? f.type : 'other';
  if ('intensity' in f) out.intensity = INTENSITIES.indexOf(f.intensity) > -1 ? f.intensity : 'moderate';
  if ('minutes' in f) {
    if (f.minutes === null || f.minutes === undefined || f.minutes === '') out.minutes = null;
    else { const m = Math.round(+f.minutes); if (isNaN(m) || m < 1 || m > 600) return { error: 'Minutes must be between 1 and 600.' }; out.minutes = m; }
  }
  if ('distance' in f) {
    if (!f.distance || f.distance.value === '' || f.distance.value === null || f.distance.value === undefined) out.distance = null;
    else {
      const v = +f.distance.value;
      if (isNaN(v) || v <= 0 || v > 1000 || UNITS.indexOf(f.distance.unit) < 0) return { error: 'Distance must be a number above zero.' };
      out.distance = { value: Math.round(v * 100) / 100, unit: f.distance.unit };
    }
  }
  if ('notes' in f) out.notes = String(f.notes || '').slice(0, 200);
  if ('date' in f && f.date) out.date = String(f.date);
  return { fields: out };
}

export function logActivityIn(t, f) {
  const c = clean(Object.assign({ name: '', plate: null, type: 'other', intensity: 'moderate', minutes: null, distance: null, notes: '' }, f));
  if (c.error) return { ok: false, error: c.error };
  const a = currentAthlete(t.db);
  const activity = addRecord(t, 'activities', Object.assign({ id: t.newId('act'), athleteId: a ? a.id : null, date: t.now() }, c.fields));
  return { ok: true, activity };
}

export function updateActivityIn(t, id, f) {
  const cur = t.db.activities[id];
  if (!cur || cur.deleted) return { ok: false, error: 'That entry is not here any more.' };
  const c = clean(f);
  if (c.error) return { ok: false, error: c.error };
  return { ok: true, activity: patchRecord(t, 'activities', id, c.fields) };
}

export function removeActivityIn(t, id) {
  const cur = t.db.activities[id];
  if (!cur || cur.deleted) return false;
  patchRecord(t, 'activities', id, { deleted: true });
  return true;
}

/* Bring back an activity that was just removed. */
export function restoreActivityIn(t, id) {
  const cur = t.db.activities[id];
  if (!cur || !cur.deleted) return false;
  patchRecord(t, 'activities', id, { deleted: false });
  return true;
}

export function activitiesBetween(db, fromMs, toMs) {
  return live(db.activities).filter(a => { const ms = new Date(a.date).getTime(); return ms >= fromMs && ms < toMs; }).sort((a, b) => (a.date < b.date ? 1 : -1));
}
