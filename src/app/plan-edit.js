/* Editing saved plan records directly, and the snapshots undo uses.
   The *In functions take { db, touch, now } so they can be tested without the app. The plain ones use the running app. */
import { ctx, S } from './context.js';
import { SECTION_KEYS } from '../storage/records.js';

const UNDO_COLLECTIONS = ['plans', 'blocks', 'sessions'];     // plan editing only: never logs or test results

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

const live = () => ({ db: ctx.store.db, touch: ctx.store.touch, now: () => new Date().toISOString() });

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
