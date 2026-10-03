/* Groups: the library, the editor, and the group steps inside the session sheet. Each change is one undo step, or none when nothing changes. */
import { S, ctx } from '../context.js';
import { toast } from '../html.js';
import { db } from '../db.js';
import { step } from '../plan-edit.js';
import { render } from '../router.js';
import { openSheet, sheet } from '../session-sheet.js';
import { customIdFor } from './custom.js';
import { addGroupToSessionIn, createGroupIn, deleteGroupIn, detachIn, editGroupIn, groupFromRowsIn, removeGroupFromSessionIn, rowFromDefaults } from '../../storage/groups.js';

const attr = (act, name) => act.getAttribute('data-' + name);
function openGroup(id) { sheet.gid = id; sheet.id = null; sheet.q = ''; sheet.all = false; sheet.mine = true; sheet.swap = null; openSheet('group'); sheet.week = null; render(); }
function editGroup(fn) { const r = step(t => editGroupIn(t, sheet.gid, fn)); if (!r.ok) toast(r.error); return r; }

function newGroup() { const r = step(t => createGroupIn(t, { name: 'New group', section: 'warmup' })); if (r.ok) openGroup(r.group.id); }
function open(act) { openGroup(attr(act, 'id')); }
function section(act) { editGroup(g => { g.section = attr(act, 'v'); }); render(); }
function use(act) {
  const g = db().groups[sheet.gid]; if (!g || g.deleted || !(g.rows || []).length) return;   // an empty group has nothing to put in a session yet
  const id = attr(act, 'id'), on = act.getAttribute('aria-pressed') !== 'true';
  step(t => (on ? addGroupToSessionIn(t, sheet.gid, id) : removeGroupFromSessionIn(t, sheet.gid, id)));
  render();
}
function rowMove(act, a) {
  const id = attr(act, 'item');
  editGroup(g => { const i = g.rows.findIndex(r => r.id === id), j = i + (a === 'g-rowup' ? -1 : 1); if (i < 0 || j < 0 || j >= g.rows.length) return; const x = g.rows[i]; g.rows[i] = g.rows[j]; g.rows[j] = x; });
  render();
}
function rowRemove(act) { const id = attr(act, 'item'); editGroup(g => { g.rows = g.rows.filter(r => r.id !== id); }); render(); }
function del() {
  if (!sheet.confirmDelete) { sheet.confirmDelete = true; render(); return; }
  const gid = sheet.gid;
  step(t => deleteGroupIn(t, gid));
  sheet.open = false; sheet.gid = null; sheet.confirmDelete = false; render();
  toast('Group deleted. Its exercises stay in your sessions.');
}
function detach(act) { const inst = attr(act, 'inst'); step(t => detachIn(t, sheet.id, inst)); render(); toast("Detached. This session's copy is now its own."); }
function pickGroup(act) { sheet.sec = attr(act, 'sec'); sheet.mode = 'pickgroup'; S.sheetAnim = true; render(); }
function addHere(act) {
  const g = db().groups[attr(act, 'id')]; if (!g || g.deleted) return;
  if (!(g.rows || []).length) { toast('That group has no exercises yet.'); return; }
  step(t => addGroupToSessionIn(t, g.id, sheet.id, sheet.sec));
  sheet.mode = 'edit'; S.sheetAnim = true; render(); toast(g.name + ' added.');
}
function select() { sheet.mode = 'select'; sheet.sel = {}; sheet.selName = ''; S.sheetAnim = true; render(); }
function selToggle(act) { const id = attr(act, 'row'); sheet.sel = sheet.sel || {}; sheet.sel[id] = !sheet.sel[id]; render(); }
function selSave() {
  const ids = Object.keys(sheet.sel || {}).filter(k => sheet.sel[k]);
  const r = step(t => groupFromRowsIn(t, sheet.id, ids, sheet.selName));
  if (!r.ok) { toast(r.error); return; }
  sheet.mode = 'edit'; S.sheetAnim = true; render(); toast('Saved as a group: ' + r.group.name + '.');
}

/* Called by the exercise picker when the sheet is editing a group. */
export function addExerciseToGroup(exerciseId, name) {
  const ex = exerciseId ? ctx.deps.exerciseIndex.byId[exerciseId] : null;
  const cx = ex ? null : customIdFor(name);
  return step(t => editGroupIn(t, sheet.gid, g => { g.rows.push(rowFromDefaults(t.newId('gr'), ex, name, cx)); }));
}
/* change event from the group's name box. The box already shows the new name, so the screen is drawn again only when the name is refused. */
export function onGroupChange(el) {
  const r = editGroup(g => { g.name = el.value; });
  if (!r.ok) { el.value = (db().groups[sheet.gid] || {}).name || ''; render(); return; }
  if (el.value !== r.group.name) el.value = r.group.name;
}

export const actions = { 'group-new': newGroup, 'group-open': open, 'g-edit': open, 'g-section': section, 'g-use': use, 'g-rowup': rowMove, 'g-rowdown': rowMove, 'g-rowrm': rowRemove,
  'g-delete': del, 'g-detach': detach, 'pickgroup': pickGroup, 'g-add-here': addHere, 's-select': select, 'sel-toggle': selToggle, 'sel-save': selSave };
