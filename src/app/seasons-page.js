/* Seasons, one level under the plan overview: starting a new one, and looking back at old ones. */
import { S } from './context.js';
import { db } from './db.js';
import { isCommitted } from './data-access.js';
import { needsPlanHTML } from './goals-page.js';
import { esc, pgDate } from './html.js';
import { pageHeadHTML, sectionHTML } from './section.js';
import { PLATES, byNo } from '../data/atlas.js';
import { rankWeights } from '../engine/plan-builder.js';
import { blockLogs, currentBlock, currentSeason, pastSeasons, seasonBlocks, seasonGoals } from '../storage/plan-queries.js';
import { live } from '../storage/records.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/* What is being filled in. Made when the view opens, thrown away when a season starts or the person leaves. */
export function newSeasonDraft() {
  const d = db(), season = currentSeason(d), block = currentBlock(d);
  if (!S.newSeason) S.newSeason = { name: 'Season ' + (live(d.seasons).length + 1), targetDate: '', weeks: block ? block.weeks : 8,
    goals: season ? seasonGoals(d, season.id).map(g => g.plate) : [] };
  return S.newSeason;
}

export function seasonNewHTML() {
  const d = db();
  if (!isCommitted() || !currentSeason(d)) return needsPlanHTML('Start a new season');
  const ns = newSeasonDraft(), n = ns.goals.length, ws = rankWeights(Math.min(5, n));
  const rows = ns.goals.map((no, i) => {
    const p = byNo[no], name = p ? p.name : 'Goal';
    return '<div class="ta-panel ta-goal-row ta-ns-goal"><div class="ta-goal-row__head"><span class="ta-display ta-goal-rank">' + (i + 1) + '</span>' +
      '<span class="ta-goal-title"><span class="ta-goal-name" style="font-weight:500">' + esc(name) + '</span><span class="ta-muted ta-body-sm" style="display:block">' + (i < 5 ? Math.round(ws[i] * 100) + '% of the plan' : 'Not counted. The first five count.') + '</span></span>' +
      '<span class="ta-goal-btns">' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ns-up" data-no="' + esc(no) + '" aria-label="Rank ' + esc(name) + ' higher"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ns-down" data-no="' + esc(no) + '" aria-label="Rank ' + esc(name) + ' lower"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ns-rm" data-no="' + esc(no) + '" aria-label="Remove ' + esc(name) + '">×</button></span></div></div>';
  }).join('');
  const spare = PLATES.filter(p => p.group === 'why' && ns.goals.indexOf(p.no) < 0);
  const keep = 'Goals not kept here are removed from the plan.';
  return '<div class="ta-entry" style="max-width:720px">' +
    pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, title: 'Start a new season', lead: 'A new season has its own goals and begins a fresh block. Everything you have logged stays, and this season moves to Past seasons.' }) +
    sectionHTML({ id: 'ns-season', title: 'The season',
      body: '<div class="ta-goal-fields"><label class="ta-body-sm ta-muted">Name<input class="ta-in" maxlength="60" data-ns="name" value="' + esc(ns.name) + '"></label>' +
        '<label class="ta-body-sm ta-muted">Aiming for (optional)<input class="ta-in" type="date" data-ns="targetDate" value="' + esc(ns.targetDate) + '"></label></div>' }) +
    sectionHTML({ id: 'ns-goals', title: 'Goals, in order',
      desc: n ? 'These start from your current goals, and the first five count. ' + keep : 'No goals chosen. The review uses general fitness until you pick one. ' + keep,
      body: rows + (spare.length ? '<div class="ta-body-sm ta-muted" style="margin:12px 0 6px">Add a goal</div><div class="ta-lenses ta-goal-chips" style="flex-wrap:wrap">' + spare.map(p => '<button class="ta-lens" data-act="ns-add" data-no="' + esc(p.no) + '">' + esc(p.name) + '</button>').join('') + '</div>' : '') }) +
    sectionHTML({ id: 'ns-block', title: 'The first block', desc: 'Your sessions carry over as they are, including single-week changes and deload weeks. You can change them after.',
      body: '<div class="ta-body-sm ta-muted" style="margin-bottom:6px">Weeks</div><div class="ta-rx-step"><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ns-weeks-dec" aria-label="One week fewer"' + (ns.weeks <= 1 ? ' disabled' : '') + '>−</button>' +
        '<span class="ta-data" data-ns-v="weeks" aria-live="polite" style="min-width:40px;text-align:center">' + ns.weeks + '</span>' +
        '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ns-weeks-inc" aria-label="One week more"' + (ns.weeks >= 26 ? ' disabled' : '') + '>+</button></div>' }) +
    '<div style="margin-top:28px"><button class="ta-btn ta-btn--commit ta-btn--block" style="min-height:52px" data-act="season-start">Start the season</button></div>' +
    '</div>';
}

export function seasonsHTML() {
  const d = db();
  if (!isCommitted() || !currentSeason(d)) return needsPlanHTML('Past seasons');
  const list = pastSeasons(d);
  const body = list.map(s => {
    const goals = seasonGoals(d, s.id).map((g, i) => (i + 1) + '. ' + (byNo[g.plate] ? byNo[g.plate].name : 'Goal')), blocks = seasonBlocks(d, s.id);
    const from = pgDate(s.startedAt), to = pgDate(s.endedAt);
    return sectionHTML({ id: 'season-' + s.id, title: s.name || 'Season', desc: from ? from + ' to ' + (to || 'now') + '.' : (to ? 'Ended ' + to + '.' : ''),
      body: '<div class="ta-body-sm">' + (goals.length ? esc(goals.join(' · ')) : 'No goals were chosen.') + '</div>' +
        blocks.map(b => { const n = blockLogs(d, b.number).filter(l => l.sets && l.sets.length).length; return '<div class="ta-ov-row"><span>Block ' + b.number + '</span><span class="ta-data ta-body-sm">' + plural(b.weeks, 'week', 'weeks') + '</span><span class="ta-muted ta-body-sm">' + plural(n, 'session', 'sessions') + ' logged</span></div>'; }).join('') });
  }).join('');
  return '<div class="ta-entry" style="max-width:720px">' +
    pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, title: 'Past seasons', lead: 'What each season aimed at and what was logged in it. Your full history of lifts and tests is in Your progress.' }) +
    (body || sectionHTML({ id: 'seasons-none', title: 'None yet', desc: 'When you start a new season, the one before it shows up here.' })) +
    '</div>';
}
