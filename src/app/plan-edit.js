/* Editing saved plan records directly, and the snapshots undo uses.
   The *In functions take { db, touch, now } so they can be tested without the app. The plain ones use the running app. */
import { ctx, S } from './context.js';
import { SECTION_KEYS, newId, patchRecord } from '../storage/records.js';
import { overrideOf, rowForWeek } from '../engine/week-view.js';
import { detachIn, editGroupIn } from '../storage/groups.js';

const UNDO_COLLECTIONS = ['plans', 'blocks', 'sessions', 'groups'];     // plan editing only: never logs, activities or test results

export function findRow(session, rowId) {
  if (!session || !session.sections) return null;
  for (const section of SECTION_KEYS) {
    const list = session.sections[section] || [];
    for (let i = 0; i < list.length; i++) if (list[i].id === rowId) return { section, index: i, row: list[i], list };
  }
  return null;
}

export function snapshotPlan(db) {
  const snap = {};
  for (const c of UNDO_COLLECTIONS) snap[c] = db[c];
  return JSON.stringify(snap);
}

export function restorePlan(t, text) {
  const snap = JSON.parse(text);
  for (const c of UNDO_COLLECTIONS) {
    const was = snap[c] || {};
    for (const id of Object.keys(t.db[c])) {
      if (was[id]) continue;
      if (!t.db[c][id].deleted) { t.db[c][id] = Object.assign({}, t.db[c][id], { deleted: true, updatedAt: t.now() }); t.touch(c, id); }
    }
    for (const id of Object.keys(was)) {
      if (JSON.stringify(t.db[c][id]) === JSON.stringify(was[id])) continue;
      t.db[c][id] = Object.assign({}, was[id], { updatedAt: t.now() }); t.touch(c, id);
    }
  }
}

export function editSessionIn(t, sessionId, fn) {
  const cur = t.db.sessions[sessionId];
  if (!cur || cur.deleted) return false;
  const draft = JSON.parse(JSON.stringify(cur));
  fn(draft);
  if (JSON.stringify(draft) === JSON.stringify(cur)) return true;
  draft.updatedAt = t.now();
  t.db.sessions[sessionId] = draft; t.touch('sessions', sessionId);
  return true;
}

/* Put a plate on a session, or take it off. The plates on a session are the pips shown on its card. */
export function setSessionPlateIn(t, sessionId, plateNo, on) {
  return editSessionIn(t, sessionId, s => {
    const list = Array.isArray(s.plates) ? s.plates.slice() : [], i = list.indexOf(plateNo);
    if (on && i < 0) list.push(plateNo);
    if (!on && i > -1) list.splice(i, 1);
    if (list.length || Array.isArray(s.plates)) s.plates = list;
  });
}

/* Change one row. week = null changes the every-week version. A week number changes that week only:
   fn is given the row as it is that week, and only what then differs from the every-week version is kept. */
/* Drop any week entry that no longer differs from the every-week version. */
function pruneWeeks(row) {
  if (!row.weeks) return;
  let weeks = null;
  for (const w of Object.keys(row.weeks)) {
    if (Object.keys(overrideOf(row, rowForWeek(row, +w))).length) continue;
    weeks = weeks || Object.assign({}, row.weeks); delete weeks[w];
  }
  if (weeks) row.weeks = weeks;
}

export function editRowIn(t, sessionId, rowId, week, fn) {
  return editSessionIn(t, sessionId, s => {
    const f = findRow(s, rowId); if (!f) return;
    if (!week) { fn(f.row); pruneWeeks(f.row); return; }
    const view = JSON.parse(JSON.stringify(rowForWeek(f.row, week)));
    fn(view);
    const diff = overrideOf(f.row, view), weeks = Object.assign({}, f.row.weeks || {});
    if (Object.keys(diff).length) weeks[week] = diff; else delete weeks[week];
    f.row.weeks = weeks;
  });
}

export function clearWeekIn(t, sessionId, rowId, week) {
  return editSessionIn(t, sessionId, s => {
    const f = findRow(s, rowId); if (!f || !f.row.weeks || !(week in f.row.weeks)) return;
    const weeks = Object.assign({}, f.row.weeks); delete weeks[week]; f.row.weeks = weeks;
  });
}

/* Mark a week of the block. The only kind so far is 'deload'. kind = null removes the mark. */
export function setWeekKindIn(t, blockId, week, kind) {
  const b = t.db.blocks[blockId];
  if (!b || b.deleted || !(week >= 1 && week <= b.weeks)) return false;
  const kinds = Object.assign({}, b.weekKinds || {});
  if (kind) kinds[week] = kind; else delete kinds[week];
  patchRecord(t, 'blocks', blockId, { weekKinds: kinds });
  return true;
}

/* One set off every Main work and Accessories row, in that week only, never below one. Returns how many rows changed.
   The person asks for this with a button. It is their edit, done in one tap, not a rule the app applies. */
export function lightenWeekIn(t, blockId, week) {
  let changed = 0;
  for (const s of Object.values(t.db.sessions)) {
    if (s.deleted || s.blockId !== blockId) continue;
    editSessionIn(t, s.id, d => {
      for (const sec of ['main', 'acc']) for (const row of (d.sections[sec] || [])) {
        const now = rowForWeek(row, week);
        if (now.sets > 1) { row.weeks = Object.assign({}, row.weeks || {}, { [week]: Object.assign({}, (row.weeks || {})[week] || {}, { sets: now.sets - 1 }) }); pruneWeeks(row); changed++; }
      }
    });
  }
  return changed;
}

const live = () => ({ db: ctx.store.db, touch: ctx.store.touch, now: () => new Date().toISOString(), newId });

/* Take an undo step now. Call before any change to the plan. */
export function pushUndo() {
  S.undoStack.push(snapshotPlan(ctx.store.db));
  if (S.undoStack.length > 30) S.undoStack.shift();
}
export function popUndo() {
  if (!S.undoStack.length) return false;
  restorePlan(live(), S.undoStack.pop());
  ctx.LS.invalidate();
  return true;
}
/* Edit one session record, as one undo step. */
export function editSession(sessionId, fn) {
  pushUndo();
  const ok = editSessionIn(live(), sessionId, fn);
  ctx.LS.invalidate();
  return ok;
}
export function sessionRecord(sessionId) {
  const s = ctx.store.db.sessions[sessionId];
  return s && !s.deleted ? s : null;
}

/* Run one change as one undo step. A change that leaves the plan as it was takes no undo step. */
export function step(run) {
  const before = snapshotPlan(ctx.store.db);
  const result = run(live());
  if (snapshotPlan(ctx.store.db) !== before) {
    S.undoStack.push(before);
    if (S.undoStack.length > 30) S.undoStack.shift();
  }
  ctx.LS.invalidate();
  return result;
}

/* Each of these is one undo step, or none when nothing changes. */
export function editRow(sessionId, rowId, week, fn) { return step(t => editRowIn(t, sessionId, rowId, week, fn)); }
export function clearWeek(sessionId, rowId, week) { step(t => clearWeekIn(t, sessionId, rowId, week)); }
export function setWeekKind(blockId, week, kind) { return step(t => setWeekKindIn(t, blockId, week, kind)); }
export function lightenWeek(blockId, week) { return step(t => lightenWeekIn(t, blockId, week)); }

/* The row the sheet is showing. target = { gid, sessionId, week } from sheetTarget().
   Returns { row: as shown, base: as stored, section, group: the group it is linked to or null }. */
export function sheetRow(target, rowId) {
  const d = ctx.store.db;
  if (target.gid) {
    const g = d.groups[target.gid], row = g && !g.deleted ? g.rows.find(r => r.id === rowId) : null;
    return row ? { row, base: row, section: g.section, group: null } : null;
  }
  const s = sessionRecord(target.sessionId), f = s && findRow(s, rowId);
  if (!f) return null;
  const g = f.row.group ? d.groups[f.row.group.id] : null;
  return { row: target.week ? rowForWeek(f.row, target.week) : f.row, base: f.row, section: f.section, group: g && !g.deleted ? g : null };
}

/* Change a row wherever the sheet is pointing. One undo step, or none when nothing changes.
   Returns { detached: group name } when a copy was detached.
   structural = true for a change to which exercise the row is: a linked copy is detached first, so only this session changes. */
export function editSheetRow(target, rowId, fn, structural) {
  const at = sheetRow(target, rowId), out = {};
  if (!at) return out;
  step(t => {
    if (target.gid) editGroupIn(t, target.gid, g => { const r = g.rows.find(x => x.id === rowId); if (r) fn(r); });
    else if (target.week && !structural) editRowIn(t, target.sessionId, rowId, target.week, fn);
    else if (at.group && !structural) editGroupIn(t, at.group.id, g => { const r = g.rows.find(x => x.id === at.base.group.rowId); if (r) fn(r); });
    else {
      if (at.group) { detachIn(t, target.sessionId, at.base.group.inst); out.detached = at.group.name; }
      editRowIn(t, target.sessionId, rowId, null, fn);
    }
  });
  return out;
}

/* Move a row one place up (dir -1) or down (dir 1) within its section. A linked copy is detached first, in the same undo step,
   because the order of a linked copy follows its group. Returns { detached: group name } when a copy was detached. */
export function moveSheetRow(sessionId, rowId, dir) {
  const at = sheetRow({ gid: null, sessionId, week: null }, rowId), out = {};
  if (!at) return out;
  const f = findRow(sessionRecord(sessionId), rowId), j = f.index + dir;
  if (j < 0 || j >= f.list.length) return out;
  step(t => {
    if (at.group) { detachIn(t, sessionId, at.base.group.inst); out.detached = at.group.name; }
    editSessionIn(t, sessionId, s => { const g = findRow(s, rowId); if (!g) return; const x = g.list[j]; g.list[j] = g.list[g.index]; g.list[g.index] = x; });
  });
  return out;
}

/* Take a row out of a session. A linked copy is detached first. One undo step. */
export function removeSheetRow(sessionId, rowId) {
  const at = sheetRow({ gid: null, sessionId, week: null }, rowId), out = {};
  if (!at) return out;
  step(t => {
    if (at.group) { detachIn(t, sessionId, at.base.group.inst); out.detached = at.group.name; }
    editSessionIn(t, sessionId, s => { const f = findRow(s, rowId); if (f) f.list.splice(f.index, 1); });
  });
  return out;
}
