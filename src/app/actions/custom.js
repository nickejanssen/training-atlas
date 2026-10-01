/* Giving a custom exercise its muscles and movement pattern, so the engine can count it. */
import { ctx } from '../context.js';
import { sheet, openSheet } from '../session-sheet.js';
import { findRow } from '../plan-edit.js';
import { render } from '../router.js';
import { toast } from '../html.js';
import { newId } from '../../storage/records.js';
import { normName } from '../../engine/resolve-exercise.js';

export const PATTERNS = [['squat', 'Squat'], ['hinge', 'Hinge'], ['single', 'Single leg'], ['legs', 'Other leg work'], ['push', 'Push'], ['pull', 'Pull'], ['arms', 'Arms'], ['core', 'Core'], ['carry', 'Carry'], ['cardio', 'Cardio'], ['mob', 'Mobility']];

export function customIdFor(name) {
  const db = ctx.store.db, key = normName(name);
  const found = Object.values(db.customExercises).find(c => !c.deleted && normName(c.name) === key);
  if (found) return found.id;
  const now = new Date().toISOString(), id = newId('cx');
  db.customExercises[id] = { id, createdAt: now, updatedAt: now, deleted: false, name: String(name).trim(), primaryMuscles: null, secondaryMuscles: null, pattern: null, equipment: null };
  ctx.store.touch('customExercises', id);
  return id;
}

function open(act) {
  const s = ctx.store.db.sessions[sheet.id], f = findRow(s, act.dataset.row); if (!f || !f.row.customExerciseId) return;
  const c = ctx.store.db.customExercises[f.row.customExerciseId];
  sheet.cx = { id: c.id, name: c.name, primary: (c.primaryMuscles || []).slice(), secondary: (c.secondaryMuscles || []).slice(), pattern: c.pattern || null };
  openSheet('custom'); render();
}
/* tap once: main muscle. tap again: secondary. tap again: not used. */
function muscle(act) {
  const m = act.dataset.v, d = sheet.cx, i = d.primary.indexOf(m), j = d.secondary.indexOf(m);
  if (i > -1) { d.primary.splice(i, 1); d.secondary.push(m); } else if (j > -1) d.secondary.splice(j, 1); else d.primary.push(m);
  render();
}
function pattern(act) { sheet.cx.pattern = sheet.cx.pattern === act.dataset.v ? null : act.dataset.v; render(); }
function save() {
  const d = sheet.cx, db = ctx.store.db, c = db.customExercises[d.id];
  db.customExercises[d.id] = Object.assign({}, c, { primaryMuscles: d.primary.length ? d.primary : null, secondaryMuscles: d.secondary.length ? d.secondary : null, pattern: d.pattern, updatedAt: new Date().toISOString() });
  ctx.store.touch('customExercises', d.id); ctx.LS.invalidate();
  sheet.cx = null; sheet.mode = 'edit'; render(); toast('Saved. ' + c.name + (d.pattern ? ' now counts in your review.' : ' is still not counted: it needs a movement pattern.'));
}
function back() { sheet.cx = null; sheet.mode = 'edit'; render(); }

export const actions = { 'cx-open': open, 'cx-muscle': muscle, 'cx-pattern': pattern, 'cx-save': save, 'cx-back': back };
