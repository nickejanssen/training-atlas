/* The Atlas entry's training actions. Each is one tap. */
import { change } from '../db.js';
import { isPlanned, ppLoad, toggleFocused } from '../data-access.js';
import { entryState } from '../entry-hooks.js';
import { toast } from '../html.js';
import { pushUndo, setSessionPlateIn } from '../plan-edit.js';
import { render } from '../router.js';
import { byNo } from '../../data/atlas.js';
import { nextSessionForToday } from '../../engine/schedule.js';
import { logActivityIn } from '../../storage/activities.js';

/* One undo step for each change. */
function setPlate(sessionId, no, on) { pushUndo(); change(t => setSessionPlateIn(t, sessionId, no, on)); }

/* One tap: the next session gets it. The list of sessions then opens, so it can be moved. */
function addToSession(act) {
  const no = act.getAttribute('data-no'), pp = ppLoad(); if (!pp) return;
  const next = nextSessionForToday(pp), id = next ? next.id : Object.keys(pp.sessions)[0];
  if (!id) { toast('Add a session to your plan first.'); return; }
  if (!isPlanned(no)) toggleFocused(no);
  setPlate(id, no, true);
  entryState.no = no; entryState.pick = true;
  render(); toast('Added to ' + pp.sessions[id].name + '.');
}
function toggleSession(act) {
  const no = act.getAttribute('data-no'), id = act.getAttribute('data-id');
  setPlate(id, no, act.getAttribute('aria-pressed') !== 'true');
  render();
}
/* One tap: logged for today, named after the plate. Details are optional and come after. */
function did(act) {
  const no = act.getAttribute('data-no'), p = byNo[no]; if (!p) return;
  const r = change(t => logActivityIn(t, { name: p.name, plate: no }));
  if (!r.ok) { toast(r.error); return; }
  entryState.no = no; entryState.didId = r.activity.id;
  render(); toast('Logged for today.');
}

export const actions = { 'entry-session': addToSession, 'entry-session-toggle': toggleSession, 'entry-did': did };
