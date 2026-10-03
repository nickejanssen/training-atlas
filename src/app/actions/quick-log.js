/* The quick log sheet, and the activities listed on Today. */
import { S } from '../context.js';
import { change, db } from '../db.js';
import { toast } from '../html.js';
import { editQuickLog, logSheet, openQuickLog } from '../quick-log.js';
import { render } from '../router.js';
import { logActivityIn, removeActivityIn, restoreActivityIn, updateActivityIn } from '../../storage/activities.js';

function open() { openQuickLog(); S.sheetAnim = true; render(); }
function close() { logSheet.open = false; render(); }
function edit(act) { const a = db().activities[act.getAttribute('data-id')]; if (!a || a.deleted) return; editQuickLog(a); S.sheetAnim = true; render(); }
function type(act) { logSheet.type = act.getAttribute('data-v'); render(); }
function intensity(act) { logSheet.intensity = act.getAttribute('data-v'); render(); }
function minutes(act, a) { logSheet.minutes = Math.max(0, Math.min(600, logSheet.minutes + (a === 'ql-min-inc' ? 5 : -5))); render(); }
function unit() { logSheet.unit = logSheet.unit === 'km' ? 'mi' : 'km'; render(); }
function save() {
  const s = logSheet, far = s.type === 'cardio' || s.type === 'skill';
  const fields = { name: s.name, plate: s.plate, type: s.type, intensity: s.intensity, minutes: s.minutes > 0 ? s.minutes : null,
    distance: far && String(s.distance).trim() !== '' ? { value: String(s.distance).trim(), unit: s.unit } : null };
  const r = change(t => (s.id ? updateActivityIn(t, s.id, fields) : logActivityIn(t, fields)));
  if (!r.ok) { s.err = r.error; render(); return; }
  s.open = false; render(); toast(s.id ? 'Changed.' : 'Logged.');
}
function remove(act) {
  const id = act.getAttribute('data-id');
  if (change(t => removeActivityIn(t, id))) {
    render();
    if (act.hasAttribute('data-quiet')) { toast('Removed.'); return; }     // the entry's own Undo link has just been used
    toast('Removed.', () => { if (change(t => restoreActivityIn(t, id))) { render(); toast('Back.'); } });
  }
}

export const actions = { 'ql-open': open, 'ql-close': close, 'ql-edit': edit, 'ql-type': type, 'ql-int': intensity,
  'ql-min-inc': minutes, 'ql-min-dec': minutes, 'ql-unit': unit, 'ql-save': save, 'act-remove': remove };
