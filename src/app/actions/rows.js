/* Structured edits to one exercise row in the session sheet. Each is one undo step. */
import { S, ctx } from '../context.js';
import { editRow, findRow } from '../plan-edit.js';
import { sheet, openSheet, sheetTarget } from '../session-sheet.js';
import { rowForWeek } from '../../engine/week-view.js';
import { render } from '../router.js';
import { toast } from '../html.js';
import { unitPref } from '../data-access.js';

const edit = (rowId, fn) => { editRow(sheet.id, rowId, sheetTarget().week, fn); render(); };
const DEFAULT_UNIT = { reps: null, time: 's', distance: 'm' };

function sets(act, a) { const d = a === 'rx-sets-inc' ? 1 : -1; edit(act.dataset.row, r => { r.sets = Math.max(1, Math.min(20, r.sets + d)); }); }
function measure(act) {
  const m = act.dataset.v, id = act.dataset.row;
  sheet.measure = sheet.measure || {}; sheet.measure[id] = m;
  edit(id, r => { if (r.target && r.target.measure !== m) { const shownLo = r.target.measure === 'time' && r.target.unit === 'min' ? r.target.lo / 60 : r.target.lo, shownHi = r.target.measure === 'time' && r.target.unit === 'min' ? r.target.hi / 60 : r.target.hi; r.target = { measure: m, lo: shownLo, hi: shownHi, unit: DEFAULT_UNIT[m], side: r.target.side }; } });
}
function timeunit(act) { edit(act.dataset.row, r => { const t = r.target; if (!t || t.measure !== 'time') return; if (t.unit === 'min') { t.lo = t.lo / 60; t.hi = t.hi / 60; t.unit = 's'; } else { t.lo = t.lo * 60; t.hi = t.hi * 60; t.unit = 'min'; } }); }
function side(act) { edit(act.dataset.row, r => { if (r.target) r.target.side = r.target.side ? null : 'each'; }); }
function loadunit(act) { edit(act.dataset.row, r => { if (r.load) r.load.unit = r.load.unit === 'kg' ? 'lb' : 'kg'; else { ctx.LS.setItem('ta2-units', unitPref() === 'kg' ? 'lb' : 'kg'); } }); }
function effort(act) { const v = act.dataset.v; edit(act.dataset.row, r => { r.effort = r.effort && r.effort.kind === 'level' && r.effort.level === v ? null : { kind: 'level', level: v }; }); }
function rest(act, a) {
  const d = a === 'rx-rest-inc' ? 15 : -15;
  edit(act.dataset.row, r => { const sec = Math.max(0, Math.min(600, (r.rest ? r.rest.sec : 0) + d)); r.rest = sec ? { sec, unit: sec % 60 === 0 && sec >= 120 ? 'min' : 's', note: r.rest ? r.rest.note || '' : '' } : null; r.restRaw = null; });
}
function swap(act) { sheet.swap = act.dataset.row; const s = ctx.store.db.sessions[sheet.id], f = findRow(s, act.dataset.row); sheet.sec = f ? f.section : 'main'; sheet.q = ''; sheet.all = true; sheet.muscle = null; openSheet('pick'); render(); }

export const actions = { 'rx-sets-inc': sets, 'rx-sets-dec': sets, 'rx-measure': measure, 'rx-timeunit': timeunit, 'rx-side': side,
  'rx-loadunit': loadunit, 'rx-effort': effort, 'rx-rest-inc': rest, 'rx-rest-dec': rest, 'rx-swap': swap };

/* change events from the number boxes and the notes box */
export function onRowChange(el) {
  const key = el.dataset.rx, id = el.dataset.row, raw = el.value.trim();
  const s = ctx.store.db.sessions[sheet.id], f0 = s && findRow(s, id); if (!f0) return;
  const wk = sheetTarget().week, f = { row: wk ? rowForWeek(f0.row, wk) : f0.row };
  const back = msg => { toast(msg); render(); };
  if (key === 'notes') { edit(id, r => { r.notes = raw.slice(0, 200); }); return; }
  if (key === 'load') {
    if (raw === '') { edit(id, r => { r.load = null; }); return; }
    const n = parseFloat(raw);
    if (isNaN(n) || !/^\d*\.?\d+$/.test(raw)) return back('Enter a number.');
    if (n < 0 || n > 2000) return back('Load must be between 0 and 2000.');
    edit(id, r => { r.load = { value: Math.round(n * 100) / 100, unit: r.load ? r.load.unit : unitPref() }; }); return;
  }
  const t = f.row.target, m = t ? t.measure : ((sheet.measure || {})[id] || 'reps');
  const scale = t && t.measure === 'time' && t.unit === 'min' ? 60 : 1;
  if (key === 'lo' && raw === '') { edit(id, r => { r.target = null; }); return; }
  if (key === 'hi' && raw === '') { edit(id, r => { if (r.target) r.target.hi = r.target.lo; }); return; }
  const n = parseFloat(raw);
  if (isNaN(n) || !/^\d*\.?\d+$/.test(raw)) return back('Enter a number.');
  if (n <= 0 || n > 9999) return back('That number is outside what makes sense.');
  if (m === 'reps' && Math.round(n) !== n) return back('Reps must be a whole number.');
  const v = n * scale;
  if (key === 'lo') { edit(id, r => { if (!r.target) r.target = { measure: m, lo: v, hi: v, unit: DEFAULT_UNIT[m], side: null }; else { if (r.target.hi === r.target.lo || r.target.hi < v) r.target.hi = v; r.target.lo = v; } r.targetRaw = null; }); return; }
  if (!t) return back('Set the low number first.');
  if (v < t.lo) return back('The high number must be at least the low one.');
  edit(id, r => { r.target.hi = v; });
}
