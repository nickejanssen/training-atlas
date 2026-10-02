/* The load panel: the body map beside its list, wherever a session, a week or a block is shown. */
import { ctx } from './context.js';
import { db } from './db.js';
import { unitPref } from './data-access.js';
import { chipRow, esc } from './html.js';
import { bodyMapSVG } from '../design/body-map.js';
import MUSCLES from '../../data/muscles.json';
import { blockLoad, doneLoad, planLoad } from '../engine/load.js';
import { weekStartMs } from '../engine/schedule.js';
import { currentBlock, weekEntries } from '../storage/plan-queries.js';
import { live } from '../storage/records.js';

/* Which muscle is open, and which view of the week. Kept while the app is open, not saved. */
export const mapState = { muscle: null, mode: 'plan', scope: 'week' };

const NAME = {}; MUSCLES.forEach(m => { NAME[m.id] = m.name; });
const PATTERN_NAME = { squat: 'Squat', hinge: 'Hinge', single: 'Single leg', legs: 'Other leg work', push: 'Push', pull: 'Pull', arms: 'Arms', core: 'Core', carry: 'Carry', cardio: 'Cardio', mob: 'Mobility', power: 'Power', balance: 'Balance', warm: 'Warm-up', breath: 'Breathing' };
const num = v => String(Math.round(v * 10) / 10);
const plural = (n, one, many) => num(n) + ' ' + (Math.round(n * 10) / 10 === 1 ? one : many);
const loadOpts = week => ({ week: week || null, byId: ctx.deps.exerciseIndex.byId, custom: db().customExercises, sessions: db().sessions });

export function weekPlanLoad(week) { return planLoad(weekEntries(db()), loadOpts(week)); }
export function blockPlanLoad() { const b = currentBlock(db()); return blockLoad(weekEntries(db()), b ? b.weeks : 1, loadOpts()); }
export function sessionPlanLoad(sessionId, week) { const s = db().sessions[sessionId]; return s && !s.deleted ? planLoad([{ session: s, weight: 1, day: -1 }], loadOpts(week)) : null; }
export function weekDoneLoad() {
  const t0 = weekStartMs(), t1 = t0 + 7 * 86400000, d = db();
  const inWeek = r => { const t = new Date(r.date).getTime(); return t >= t0 && t < t1; };
  return doneLoad(live(d.logs).filter(inWeek), live(d.activities).filter(inWeek), loadOpts());
}
export function logLoad(log) { return doneLoad([log], [], loadOpts()); }
export function latestLog() { return live(db().logs).sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null; }

function enduranceLine(e) {
  const parts = [];
  if (e.easy) parts.push(num(e.easy) + ' min easy');
  if (e.moderate) parts.push(num(e.moderate) + ' min moderate');
  if (e.hard) parts.push(num(e.hard) + ' min hard');
  if (e.km) parts.push(unitPref() === 'kg' ? num(e.km) + ' km' : num(e.km / 1.609344) + ' mi');
  return parts.length ? '<p class="ta-body-sm ta-bm-line"><span style="font-weight:500">Endurance</span> ' + esc(parts.join(', ')) + '</p>' : '';
}
function patternLine(p) {
  const keys = Object.keys(p).filter(k => p[k] > 0).sort((a, b) => p[b] - p[a] || (a < b ? -1 : 1));
  return keys.length ? '<p class="ta-body-sm ta-bm-line"><span style="font-weight:500">By movement</span> ' + keys.map(k => esc(PATTERN_NAME[k] || k) + ' ' + num(p[k])).join(' · ') + '</p>' : '';
}
function uncountedHTML(list) {
  if (!list.length) return '';
  const names = []; list.forEach(u => { if (names.indexOf(u.name) < 0) names.push(u.name); });
  return '<details class="ta-bm-more"><summary class="ta-body-sm">' + names.length + ' exercise' + (names.length === 1 ? ' is' : 's are') + ' not counted yet</summary>' +
    '<p class="ta-muted ta-body-sm" style="margin:6px 0 0">' + names.map(esc).join(', ') + '. There is no muscle data for ' + (names.length === 1 ? 'it' : 'them') + ' yet, so nothing is guessed. Your own exercises count once you add details in the session.</p></details>';
}
const RULES = '<details class="ta-bm-more"><summary class="ta-body-sm">How this is counted</summary><p class="ta-muted ta-body-sm" style="margin:6px 0 0">Sets in Main work and Accessories are counted. Warm-up, skill, conditioning and cooldown are not. Each set counts one for a main muscle and half a set for a helper muscle. That half is a counting convention, not a research finding. Darker means more sets in this view. It does not mean enough or too much.</p></details>';

/* load: a result from the load engine. o = { freq: show sessions per muscle, emptyText } */
export function loadPanelHTML(load, o) {
  if (!load) return '';
  o = o || {};
  const ids = Object.keys(load.muscles).filter(m => load.muscles[m].sets > 0).sort((a, b) => load.muscles[b].sets - load.muscles[a].sets || (NAME[a] < NAME[b] ? -1 : 1));
  const tail = patternLine(load.patterns) + enduranceLine(load.endurance) + uncountedHTML(load.uncounted);
  if (!ids.length) return '<div class="ta-loadpanel"><p class="ta-muted ta-body-sm" style="margin:0">' + esc(o.emptyText || 'Nothing to count yet. Add exercises to Main work or Accessories.') + '</p>' + tail + '</div>';
  const max = load.muscles[ids[0]].sets, levels = {};
  ids.forEach(m => { levels[m] = load.muscles[m].sets / max; });
  const sel = ids.indexOf(mapState.muscle) > -1 ? mapState.muscle : null;
  /* The detail sits right under its row, so on a phone it opens where the tap was. */
  const detailHTML = sel ? '<div class="ta-panel ta-bm-detail" role="status"><div style="font-weight:500">' + esc(NAME[sel] || sel) + ': ' + plural(load.muscles[sel].sets, 'set', 'sets') + '</div>' +
    load.muscles[sel].rows.map(r => '<div class="ta-bm-src"><span>' + esc(r.name) + ' <span class="ta-muted ta-body-sm">' + esc(r.session) + '</span></span><span class="ta-data ta-body-sm">' + num(r.sets) + ' ' + (r.part === 'main' ? 'main' : 'helper') + '</span></div>').join('') + '</div>' : '';
  const list = ids.map(m => {
    const x = load.muscles[m];
    return '<button class="ta-bm-row" data-act="map-muscle" data-v="' + esc(m) + '" aria-pressed="' + (sel === m) + '">' +
      '<span class="ta-bm-name">' + esc(NAME[m] || m) + '</span>' +
      (o.freq && x.sessions ? '<span class="ta-muted ta-body-sm ta-bm-freq">' + plural(x.sessions, 'session', 'sessions') + '</span>' : '<span></span>') +
      '<span class="ta-data ta-bm-sets">' + num(x.sets) + '</span>' +
      '<span class="ta-meter ta-bm-bar" aria-hidden="true"><i style="width:' + Math.round(100 * levels[m]) + '%"></i></span></button>' + (sel === m ? detailHTML : '');
  }).join('');
  return '<div class="ta-loadpanel">' +
    '<div class="ta-loadpanel__grid"><div class="ta-loadpanel__map">' + bodyMapSVG(levels, { selected: sel, label: 'Body map, front and back. Most worked: ' + (NAME[ids[0]] || ids[0]) + ', ' + plural(max, 'set', 'sets') + '.' }) +
    '<div class="ta-muted ta-body-sm ta-bm-caption"><span>Front</span><span>Back</span></div></div>' +
    '<div class="ta-loadpanel__list"><div class="ta-muted ta-body-sm" style="margin-bottom:4px">Sets for each muscle. Tap one to see where they come from.</div>' + list + '</div></div>' +
    tail + RULES + '</div>';
}

export function modeChipsHTML() { return '<div class="ta-lenses ta-bm-chips" style="margin-bottom:10px">' + chipRow([['plan', 'Planned'], ['done', 'Done so far']], 'map-mode', mapState.mode) + '</div>'; }
export function scopeChipsHTML(week) { return '<div class="ta-lenses ta-bm-chips" style="margin-bottom:10px">' + chipRow([['week', 'Week ' + week], ['block', 'Whole block']], 'map-scope', mapState.scope) + '</div>'; }
