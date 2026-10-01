/* Settings: units, theme, effort wording, and your data. */
import { ctx } from './context.js';
import { esc } from './html.js';
import { unitPref } from './data-access.js';
import { savedLineText, fmtBackup } from './data-sheet.js';

const section = (title, desc, body) => '<section class="ta-rv-sec"><h2 class="ta-title">' + title + '</h2>' + (desc ? '<p class="ta-muted ta-body-sm" style="margin:0 0 10px">' + desc + '</p>' : '') + body + '</section>';
const chips = (act, cur, list) => '<div class="ta-lenses" style="flex-wrap:wrap">' + list.map(o => '<button class="ta-lens" style="min-height:44px" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + esc(o[1]) + '</button>').join('') + '</div>';
const KIND = { idb: 'It is stored in this browser’s database.', local: 'It is stored in this browser’s simple storage, because the database is not available here.', memory: 'This browser is not storing anything right now.' };
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

function movedHTML() {
  const db = ctx.store.db, r = db.kv.migrationReport;
  if (!r || ctx.LS.getItem('ta2-moved-dismissed')) return '';
  const custom = Object.values(db.customExercises).filter(c => !c.deleted && !c.pattern);
  if (!r.relinked.length && !custom.length && !r.unparsed.length) return '';
  const list = items => '<ul class="ta-body-sm" style="margin:6px 0 12px;padding-left:20px">' + items.map(x => '<li>' + x + '</li>').join('') + '</ul>';
  return section('What changed when your data moved', 'Your plan was moved to a safer way of saving. Nothing was deleted. Your old data is kept untouched.',
    (r.relinked.length ? '<div class="ta-body-sm">' + plural(r.relinked.length, 'exercise was', 'exercises were') + ' linked to the exercise their name says. Before, a renamed row was still counted as the exercise it started as.</div>' + list(r.relinked.map(x => esc(x.name) + ' in ' + esc(x.where))) : '') +
    (custom.length ? '<div class="ta-body-sm">' + plural(custom.length, 'exercise is', 'exercises are') + ' your own. They are not counted in the review until you say what they work. Open one in a session and choose Add details.</div>' + list(custom.map(c => esc(c.name))) : '') +
    (r.unparsed.length ? '<div class="ta-body-sm">' + plural(r.unparsed.length, 'entry was', 'entries were') + ' kept as you wrote them, because they could not be read as a number.</div>' + list(r.unparsed.map(u => '"' + esc(u.text) + '" for ' + esc(u.name) + ' in ' + esc(u.where))) : '') +
    '<button class="ta-btn ta-btn--quiet" data-act="moved-dismiss">Got it</button>');
}

export function settingsHTML() {
  const theme = ctx.LS.getItem('ta2-theme') || 'auto', effort = ctx.LS.getItem('ta2-effort-display') === 'rpe' ? 'rpe' : 'chips';
  return '<div class="ta-entry" style="max-width:720px"><div><button class="ta-btn ta-btn--text" style="padding:0" data-nav="today">Back to Today</button></div>' +
    '<h1 class="ta-display" style="font-size:28px;margin:14px 0 4px">Settings</h1>' +
    movedHTML() +
    section('Units', 'Used for load in gym mode and in your plan.', chips('set-units', unitPref(), [['lb', 'Pounds'], ['kg', 'Kilograms']])) +
    section('Theme', '', chips('set-theme', theme, [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Match my device']])) +
    section('Effort', 'How effort is worded. The meaning is the same either way.', chips('set-effort', effort, [['chips', 'Easy, Hard, Max'], ['rpe', 'RPE']])) +
    section('Your data', '', '<p class="ta-body-sm" style="margin:0 0 8px">Your plan and your logs are kept in this browser, on this device. Nothing is sent anywhere. ' + KIND[ctx.store.kind] + '</p>' +
      '<p class="ta-body-sm" style="margin:0 0 8px">Clearing site data removes it, and some phones clear it by themselves if the app is not opened for a while. Adding the app to your home screen and keeping a backup file are what protect it.</p>' +
      '<p class="ta-muted ta-body-sm" style="margin:0 0 12px"><span id="save-line">' + esc(savedLineText()) + '</span>' + esc(fmtBackup()) + '</p>' +
      '<button class="ta-btn ta-btn--quiet" data-act="opendata">Back up or restore</button>') +
    '</div>';
}
