/* The planner's home: the whole plan on one screen, and one tap to every part of it. */
import { db } from './db.js';
import { latestEntries, ppLoad, reviewContext } from './data-access.js';
import { esc, pgDate } from './html.js';
import { loadPanelHTML, mapState, modeChipsHTML, weekDoneLoad, weekPlanLoad } from './load-panel.js';
import { fmtResult } from './progress-page.js';
import { pageHeadHTML, sectionHTML } from './section.js';
import { rotWeekHTML, weekStripHTML } from './today.js';
import { byNo } from '../data/atlas.js';
import { BASE_ORDER } from '../engine/baseline.js';
import { DAYS_L } from '../engine/constants.js';
import { rankWeights } from '../engine/plan-builder.js';
import { weeksSince } from '../engine/progress.js';
import { buildSuggestions, reviewCompute } from '../engine/review.js';
import { isRot, nextSessionForToday, todayIndex, weekNumber } from '../engine/schedule.js';
import { blockLogs, currentBlock, currentSeason, pastSeasons, seasonBlocks, seasonGoals } from '../storage/plan-queries.js';
import { live } from '../storage/records.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

function seasonSection(d, season) {
  const goals = seasonGoals(d, season.id), ws = rankWeights(Math.min(5, goals.length));
  const list = goals.length
    ? '<ol class="ta-ov-goals">' + goals.map((g, i) => {
        const p = byNo[g.plate];
        return '<li><span class="ta-ov-goal">' + esc(p ? p.name : 'Goal') + '</span>' +
          (i < 5 ? '<span class="ta-data ta-muted">' + Math.round(ws[i] * 100) + '%</span>' : '<span class="ta-muted ta-body-sm">not counted</span>') +
          (g.target ? '<span class="ta-muted ta-body-sm ta-ov-goal-note">' + esc(g.target) + (g.date ? ', by ' + esc(pgDate(g.date)) : '') + '</span>' : '') + '</li>';
      }).join('') + '</ol>'
    : '<p class="ta-muted ta-body-sm" style="margin:0">No goals chosen. The review uses general fitness until you pick one.</p>';
  const started = pgDate(season.startedAt), aim = pgDate(season.targetDate);
  const parts = (started ? ['Started ' + started] : []).concat(aim ? ['Aiming for ' + aim] : []);
  return sectionHTML({ id: 'season', title: season.name || 'Season',
    desc: parts.length ? parts.join('. ') + '.' : '',
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="goals">Edit goals</button>',
    body: list + '<p class="ta-ov-links"><button class="ta-btn ta-btn--text" data-nav="season-new">Start a new season</button>' +
      (pastSeasons(d).length ? '<button class="ta-btn ta-btn--text" data-nav="seasons">Past seasons (' + pastSeasons(d).length + ')</button>' : '') + '</p>' });
}

function blocksSection(d, season, pp) {
  const cur = currentBlock(d), wk = weekNumber(pp);
  const rows = seasonBlocks(d, season.id).map(b => {
    const isCur = !!cur && b.id === cur.id, n = blockLogs(d, b.number).filter(l => l.sets && l.sets.length).length, kinds = b.weekKinds || {};
    let cells = '';
    for (let i = 1; i <= b.weeks; i++) {
      const st = !isCur || i < wk ? 'done' : (i === wk ? 'now' : 'ahead');
      cells += '<span class="ta-ov-week is-' + st + (kinds[i] === 'deload' ? ' is-deload' : '') + '"></span>';
    }
    const deloads = Object.keys(kinds).filter(k => kinds[k] === 'deload');
    const where = isCur ? 'Week ' + wk + ' of ' + b.weeks : 'Finished';
    return '<div class="ta-ov-block"><div class="ta-ov-block__head"><span style="font-weight:500">Block ' + b.number + '</span>' +
      '<span class="ta-muted ta-body-sm">' + where + ' · ' + plural(n, 'session', 'sessions') + ' logged' + (deloads.length ? ' · ' + (deloads.length === 1 ? 'deload week: ' : 'deload weeks: ') + deloads.join(', ') : '') + '</span></div>' +
      '<div class="ta-ov-weeks" role="img" aria-label="' + (isCur ? 'Week ' + wk + ' of ' + b.weeks : 'All ' + b.weeks + ' weeks finished') + '">' + cells + '</div></div>';
  }).join('');
  return sectionHTML({ id: 'blocks', title: 'Blocks', actions: '<button class="ta-btn ta-btn--quiet" data-nav="week">Weeks and deloads</button>', desc: 'A block is a run of weeks with the same sessions. At the end you look at what happened and plan the next one.', body: rows });
}

function weekSection(pp) {
  const rot = isRot(pp), next = nextSessionForToday(pp), s = next && pp.sessions[next.id];
  const line = !s ? 'Nothing is scheduled yet.'
    : (rot ? 'Next in the rotation: ' + s.name : (next.dayIdx === todayIndex() ? 'Today: ' + s.name : 'Next: ' + DAYS_L[next.dayIdx] + ', ' + s.name));
  return sectionHTML({ id: 'week', title: rot ? 'Your rotation' : 'This week',
    actions: '<button class="ta-btn" data-nav="week">Open the week board</button>',
    body: (rot ? rotWeekHTML(pp) : weekStripHTML(pp)) + '<p class="ta-body-sm" style="margin:0">' + esc(line) + '</p>' });
}

function loadSection(pp) {
  const done = mapState.mode === 'done';
  return sectionHTML({ id: 'load', title: 'Training load',
    desc: done ? 'What you have logged since Monday.' : 'What this week asks of each muscle, counted from your plan.',
    body: modeChipsHTML() + loadPanelHTML(done ? weekDoneLoad() : weekPlanLoad(weekNumber(pp)), { freq: !done, emptyText: done ? 'Nothing logged this week yet.' : '' }) });
}

function reviewSection(pp) {
  const rc = reviewContext(), rv = reviewCompute(pp, rc), scored = rv.m.scheduled > 0, top = scored ? buildSuggestions(pp, rc, rv)[0] : null;
  return sectionHTML({ id: 'review', title: 'Review',
    desc: scored ? 'How well this week fits your goals, on paper. A guide, not a grade.' : 'Place a session on the week to get a score.',
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="review">See the review</button>',
    body: scored ? '<div class="ta-ov-score"><span class="ta-display">' + rv.score + '</span> <span class="ta-muted">out of 100</span></div>' +
      (top ? '<p class="ta-body-sm" style="margin:8px 0 0">Top suggestion: ' + esc(top.title) + '</p>' : '') : '' });
}

function baselineSection() {
  const core = BASE_ORDER.filter(t => !t.opt), latest = latestEntries(core.map(t => t.id));   // the saved results, read once
  const done = core.filter(t => latest[t.id]), todo = core.filter(t => !latest[t.id])[0];
  const due = done.filter(t => weeksSince(latest[t.id].date) >= 4)[0];
  const line = todo
    ? (done.length ? done.length + ' of ' + core.length + ' tests done. Next: ' + todo.name + ', about ' + todo.mins + ' min.' : 'Not started. ' + core.length + ' short tests set your starting levels.')
    : (due ? 'All ' + core.length + ' done. ' + due.name + ' is ready to retest.' : 'All ' + core.length + ' done. Nothing is due yet.');
  const rows = done.map(t => { const e = latest[t.id];
    return '<div class="ta-ov-row"><span>' + esc(t.name) + '</span><span class="ta-data ta-body-sm">' + esc(fmtResult(t.id, e)) + '</span><span class="ta-muted ta-body-sm">' + esc(pgDate(e.date)) + '</span></div>'; }).join('');
  return sectionHTML({ id: 'baseline', title: 'Baseline', desc: line,
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="baseline">' + (todo ? (done.length ? 'Continue the baseline' : 'Start the baseline') : 'See the baseline') + '</button>', body: rows });
}

function progressSection(pp) {
  const logs = pp.log.filter(l => l.sets && l.sets.length), first = logs.length ? logs[logs.length - 1] : null;
  return sectionHTML({ id: 'progress', title: 'Progress',
    desc: logs.length ? plural(logs.length, 'session', 'sessions') + ' logged since ' + pgDate((first.date || '').slice(0, 10)) + '.' : 'Nothing logged yet. Finish a session and it shows up here.',
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="progress">See your progress</button>' });
}

function groupsSection(d) {
  const n = live(d.groups).length;
  return sectionHTML({ id: 'groups', title: 'Groups',
    desc: n ? plural(n, 'saved group', 'saved groups') + '. Add one to any session in a tap.' : 'Save a set of exercises you reuse, like a warm-up, and add it to any session in a tap.',
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="groups">Open groups</button>' });
}

/* pp0: the saved plan when the caller has already read it this render. */
export function overviewHTML(pp0) {
  const pp = arguments.length ? pp0 : ppLoad(), d = db(), season = currentSeason(d);
  if (!pp || !season) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Your plan</h1><p class="ta-body-sm ta-muted">No plan yet.</p><p><button class="ta-btn ta-btn--commit" data-nav="start">Build a plan</button></p></div>';
  return '<div class="ta-entry ta-overview-page">' +
    pageHeadHTML({ kicker: 'Block ' + (pp.block || 1) + ' · week ' + weekNumber(pp) + ' of ' + pp.weeks, title: 'Your plan' }) +
    '<div class="ta-overview">' +
    '<div class="ta-overview__col">' + seasonSection(d, season) + blocksSection(d, season, pp) + '</div>' +
    '<div class="ta-overview__col">' + weekSection(pp) + loadSection(pp) + reviewSection(pp) + '</div>' +
    '<div class="ta-overview__col">' + baselineSection() + progressSection(pp) + groupsSection(d) + '</div>' +
    '</div></div>';
}
