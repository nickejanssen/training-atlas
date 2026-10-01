/* Decides which exercise a row really is.
   Why this exists: the old session sheet let you type a new name over an exercise without changing what the app
   thought it was, so "Goblet Squat" could still be counted as a shoulder press. The name the person sees wins.
   Pure: no DOM, no storage. */

export function normName(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[’']/g, '').replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
}

/* Names the app itself gives a library exercise without changing what it is (baseline push-up levels). */
const VARIANT_NAMES = { pushup: ['Knee push-up', 'Incline push-up (hands on a counter or bench)'] };

/* library: [{id, name, aliases?}]  ->  {byId, byName} */
export function buildExerciseIndex(library) {
  const byId = {}, byName = {};
  for (const ex of library) {
    byId[ex.id] = ex;
    for (const n of [ex.name].concat(ex.aliases || [])) { const k = normName(n); if (k && !(k in byName)) byName[k] = ex.id; }
  }
  return { byId, byName };
}

/* row: {ex, name} as stored by the old app. Returns one of:
     {exerciseId, relinked:false}            the stored id and the name agree
     {exerciseId, relinked:true}             the name matches a different library exercise, so the name wins
     {exerciseId:null, customName}           the name matches nothing in the library: a custom exercise */
export function resolveExercise(row, index) {
  const name = String(row && row.name != null ? row.name : '').trim();
  const stored = row && row.ex && index.byId[row.ex] ? row.ex : null;
  const key = normName(name);
  if (stored) {
    if (normName(index.byId[stored].name) === key) return { exerciseId: stored, relinked: false };
    if ((VARIANT_NAMES[stored] || []).some(v => normName(v) === key)) return { exerciseId: stored, relinked: false };
  }
  if (key && index.byName[key]) return { exerciseId: index.byName[key], relinked: index.byName[key] !== stored };
  return { exerciseId: null, customName: name || 'Exercise' };
}
