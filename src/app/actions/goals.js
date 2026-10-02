/* Goals view: adding a goal, and saving the season's and each goal's fields. */
import { change } from '../db.js';
import { isPlanned, toggleFocused } from '../data-access.js';
import { toast } from '../html.js';
import { render } from '../router.js';
import { byNo } from '../../data/atlas.js';
import { currentSeason } from '../../storage/plan-queries.js';
import { updateGoalIn, updateSeasonIn } from '../../storage/seasons.js';

function add(act) {
  const no = act.dataset.no, p = byNo[no];
  if (!p || isPlanned(no)) return;
  toggleFocused(no);
  render(); toast(p.name + ' added to your goals.');
}

export const actions = { 'goal-add': add };

/* change events from the goals view's inputs */
export function onGoalsChange(el) {
  const r = change(t => {
    if (el.dataset.season) { const s = currentSeason(t.db); return s ? updateSeasonIn(t, s.id, { [el.dataset.season]: el.value }) : { ok: true }; }
    if (el.dataset.goalNote) return updateGoalIn(t, el.dataset.goalNote, { target: el.value });
    return updateGoalIn(t, el.dataset.goalDate, { date: el.value });
  });
  /* A saved edit changes nothing shown here, so leave the page alone and keep keyboard focus.
     A refused edit re-renders so the field snaps back to the saved value. */
  if (!r.ok) { toast(r.error); render(); }
}
