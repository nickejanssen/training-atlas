/* Goals, one level under the plan overview: the season's name and date, and its ranked goals. */
import { db } from './db.js';
import { isCommitted } from './data-access.js';
import { esc } from './html.js';
import { pageHeadHTML, sectionHTML } from './section.js';
import { PLATES, byNo } from '../data/atlas.js';
import { rankWeights } from '../engine/plan-builder.js';
import { currentSeason, seasonGoals } from '../storage/plan-queries.js';

export function needsPlanHTML(title) {
  return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">' + esc(title) + '</h1><p class="ta-body-sm ta-muted">Save a plan first. Then this is where you manage it.</p><p><button class="ta-btn" data-nav="plan">Go to the plan</button></p></div>';
}

export function goalsHTML() {
  const d = db(), season = currentSeason(d);
  if (!isCommitted() || !season) return needsPlanHTML('Your goals');
  const goals = seasonGoals(d, season.id), ws = rankWeights(Math.min(5, goals.length)), n = goals.length;
  const rows = goals.map((g, i) => {
    const p = byNo[g.plate], name = p ? p.name : 'Goal';
    return '<div class="ta-panel ta-goal-row">' +
      '<div class="ta-goal-row__head"><span class="ta-display ta-goal-rank">' + (i + 1) + '</span>' +
      '<span class="ta-goal-title"><span class="ta-goal-name" style="font-weight:500">' + esc(name) + '</span><span class="ta-muted ta-body-sm" style="display:block">' + (i < 5 ? Math.round(ws[i] * 100) + '% of the plan' : 'Not counted. The first five count.') + '</span></span>' +
      '<span class="ta-goal-btns">' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goalup" data-no="' + esc(g.plate) + '" aria-label="Rank ' + esc(name) + ' higher"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goaldown" data-no="' + esc(g.plate) + '" aria-label="Rank ' + esc(name) + ' lower"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goalrm" data-no="' + esc(g.plate) + '" aria-label="Remove ' + esc(name) + '">×</button></span></div>' +
      '<div class="ta-goal-fields">' +
      '<label class="ta-body-sm ta-muted">What reaching it looks like (optional)<input class="ta-in" maxlength="120" data-goal-note="' + esc(g.id) + '" value="' + esc(g.target || '') + '" placeholder="For example, ten full push-ups"></label>' +
      '<label class="ta-body-sm ta-muted">By when (optional)<input class="ta-in" type="date" data-goal-date="' + esc(g.id) + '" value="' + esc(g.date || '') + '"></label>' +
      '</div></div>';
  }).join('');
  const have = {}; goals.forEach(g => { have[g.plate] = 1; });
  const spare = PLATES.filter(p => p.group === 'why' && !have[p.no]);
  const chips = spare.length
    ? '<div class="ta-lenses ta-goal-chips" style="flex-wrap:wrap">' + spare.map(p => '<button class="ta-lens" data-act="goal-add" data-no="' + esc(p.no) + '">' + esc(p.name) + '</button>').join('') + '</div>'
    : '<p class="ta-muted ta-body-sm" style="margin:0">Every goal in the Atlas is already in your plan.</p>';
  return '<div class="ta-entry" style="max-width:720px">' +
    pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, title: 'Your goals', lead: 'Higher goals count more in the review and shape the sessions built for you.' }) +
    sectionHTML({ id: 'goals-season', title: 'This season', desc: 'A season is a stretch of training toward these goals. Name it whatever helps you.',
      body: '<div class="ta-goal-fields"><label class="ta-body-sm ta-muted">Name<input class="ta-in" maxlength="60" data-season="name" value="' + esc(season.name) + '"></label>' +
        '<label class="ta-body-sm ta-muted">Aiming for (optional)<input class="ta-in" type="date" data-season="targetDate" value="' + esc(season.targetDate || '') + '"></label></div>' }) +
    sectionHTML({ id: 'goals-ranked', title: n === 1 ? 'Your goal' : 'Your goals, in order', desc: n ? 'Use the arrows to change the order. The first five count.' : 'No goals chosen. The review uses general fitness until you pick one.', body: rows }) +
    sectionHTML({ id: 'goals-add', title: 'Add a goal', desc: 'Tap one to add it to the end of your list.', body: chips }) +
    '</div>';
}
