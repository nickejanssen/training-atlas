/* Starting a new season. Nothing is saved until Start the season. */
import { S, ctx } from '../context.js';
import { change } from '../db.js';
import { loadPlan } from '../data-access.js';
import { toast } from '../html.js';
import { render } from '../router.js';
import { newSeasonDraft } from '../seasons-page.js';
import { startSeasonIn } from '../../storage/seasons.js';

const no = act => act.getAttribute('data-no');
function add(act) { const ns = newSeasonDraft(); if (ns.goals.indexOf(no(act)) < 0) ns.goals.push(no(act)); render(); }
function remove(act) { const ns = newSeasonDraft(); ns.goals = ns.goals.filter(x => x !== no(act)); render(); }
function move(act, a) {
  const ns = newSeasonDraft(), i = ns.goals.indexOf(no(act)), j = i + (a === 'ns-up' ? -1 : 1);
  if (i < 0 || j < 0 || j >= ns.goals.length) return;
  const x = ns.goals[i]; ns.goals[i] = ns.goals[j]; ns.goals[j] = x; render();
}
function weeks(act, a) { const ns = newSeasonDraft(); ns.weeks = Math.max(1, Math.min(26, ns.weeks + (a === 'ns-weeks-inc' ? 1 : -1))); render(); }
function start() {
  const ns = newSeasonDraft();
  const r = change(t => startSeasonIn(t, { name: ns.name, goals: ns.goals, targetDate: ns.targetDate, weeks: ns.weeks, isGoalPlate: ctx.deps.isGoalPlate }));
  if (!r.ok) { toast(r.error); return; }
  /* Undo covers the plan, blocks and sessions but not seasons or goals, so a start clears it rather than leave half an undo. */
  S.newSeason = null; S.undoStack = []; S.PLAN = loadPlan(); S.sessionBackCached = null; S.boardWeek = null; S.lightenAsk = null;
  location.hash = 'plan'; render(); window.scrollTo(0, 0); toast(r.season.name + ' has started. Block ' + r.block.number + ' begins today.');
}

export const actions = { 'ns-add': add, 'ns-rm': remove, 'ns-up': move, 'ns-down': move, 'ns-weeks-inc': weeks, 'ns-weeks-dec': weeks, 'season-start': start };

/* change event from the name and date boxes. Each box already shows what was typed, so the screen is left alone. */
export function onSeasonDraftChange(el) { newSeasonDraft()[el.dataset.ns] = el.value; }
