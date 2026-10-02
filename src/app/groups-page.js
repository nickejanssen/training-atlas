/* Groups: the library under the plan overview, the group editor, and the two group steps inside the session sheet. */
import { S } from './context.js';
import { db } from './db.js';
import { isCommitted, ppLoad } from './data-access.js';
import { needsPlanHTML } from './goals-page.js';
import { chipRow, esc } from './html.js';
import { pageHeadHTML, sectionHTML } from './section.js';
import { itemRowHTML, sheet } from './session-sheet.js';
import { SECMAP, SECTIONS } from '../engine/constants.js';
import { groupUses } from '../storage/groups.js';
import { SECTION_KEYS, live } from '../storage/records.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const sorted = () => live(db().groups).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }));
/* A group read from somewhere odd may lack rows or name a section the app does not know: show it, never throw. */
const rowsOf = g => (Array.isArray(g.rows) ? g.rows : []);
const secLabel = k => (SECMAP[k] ? SECMAP[k].label.toLowerCase() : 'a section');

export function groupsHTML() {
  if (!isCommitted()) return needsPlanHTML('Groups');
  const d = db(), cards = sorted().map(g => {
    const uses = groupUses(d, g.id).length;
    return '<button class="ta-panel ta-group-card" data-act="group-open" data-id="' + esc(g.id) + '"><span class="ta-display" style="display:block;font-size:19px">' + esc(g.name) + '</span>' +
      '<span class="ta-muted ta-body-sm" style="display:block;margin-top:4px">' + plural(rowsOf(g).length, 'exercise', 'exercises') + ' · goes into ' + esc(secLabel(g.section)) + ' · ' + (uses ? 'used in ' + plural(uses, 'session', 'sessions') : 'not used yet') + '</span></button>';
  }).join('');
  return '<div class="ta-entry" style="max-width:720px">' +
    pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, title: 'Groups', lead: 'A group is a set of exercises you reuse, like a warm-up. Change it once and every session that uses it changes too.' }) +
    sectionHTML({ id: 'groups-list', title: 'Your groups',
      actions: '<button class="ta-btn ta-btn--quiet" data-act="undo"' + (S.undoStack.length ? '' : ' disabled') + '>Undo</button><button class="ta-btn" data-act="group-new">New group</button>',
      body: cards || '<p class="ta-muted ta-body-sm" style="margin:0">No groups yet. Make one here, or open a session and save some of its exercises as a group.</p>' }) +
    '</div>';
}

/* Inside the sheet: one group, its exercises, and the sessions that use it. */
export function groupEditorHTML() {
  const d = db(), g = d.groups[sheet.gid], pp = ppLoad();
  if (!g || g.deleted) return '<p class="ta-body-sm">That group is not here any more.</p><button class="ta-btn" data-act="closesession">Close</button>';
  const used = {}; groupUses(d, g.id).forEach(u => { used[u.sessionId] = 1; });
  const ids = pp ? Object.keys(pp.sessions) : [], rows = rowsOf(g), none = !rows.length, secKey = SECMAP[g.section] ? g.section : 'warmup';
  return '<div style="display:flex;gap:10px;align-items:center"><input class="ta-in" style="height:44px;font:500 20px/1.2 var(--f-display)" maxlength="40" data-g="name" value="' + esc(g.name) + '" aria-label="Group name"><button class="ta-btn" data-act="closesession">Done</button></div>' +
    '<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Goes into</div><div class="ta-lenses ta-group-chips" style="flex-wrap:wrap" role="group" aria-label="Goes into">' + chipRow(SECTIONS.map(s => [s.k, s.label]), 'g-section', g.section) + '</div>' +
    '<div style="margin:18px 0 8px"><span style="font-weight:500">Exercises</span> <span class="ta-muted ta-body-sm">A change here changes every session that uses this group.</span></div>' +
    rows.map((r, i) => itemRowHTML(secKey, { id: r.id }, i, rows.length)).join('') +
    '<button class="ta-btn ta-btn--quiet" data-act="pickex" data-sec="' + esc(secKey) + '">Add exercise</button>' +
    '<div style="margin:22px 0 6px"><span style="font-weight:500">Used in</span> <span class="ta-muted ta-body-sm">Tap a session to add this group to it, or to take it out.</span></div>' +
    (ids.length && none ? '<p class="ta-muted ta-body-sm" style="margin:0 0 6px">Add an exercise first, then choose where it is used.</p>' : '') +
    (ids.length ? '<div class="ta-lenses ta-group-chips" style="flex-wrap:wrap" role="group" aria-label="Used in">' + ids.map(id => '<button class="ta-lens" data-act="g-use" data-id="' + esc(id) + '" aria-pressed="' + !!used[id] + '"' + (none ? ' disabled aria-disabled="true"' : '') + '>' + esc(pp.sessions[id].name) + '</button>').join('') + '</div>' : '<p class="ta-muted ta-body-sm" style="margin:0">Your plan has no sessions yet.</p>') +
    '<div style="margin-top:22px;border-top:1px solid var(--rule);padding-top:14px"><button class="ta-btn ta-btn--text" style="color:var(--danger)" data-act="g-delete">' + (sheet.confirmDelete ? 'Tap again to delete. Its exercises stay in your sessions.' : 'Delete group') + '</button></div>';
}

/* Inside the sheet: choose a saved group to add to one section of the open session. */
export function pickGroupHTML() {
  const sec = SECMAP[sheet.sec], list = sorted();
  return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">Add a group to ' + esc(sec.label.toLowerCase()) + '</h2><button class="ta-btn ta-btn--text" data-act="pickback">Back</button></div>' +
    (list.length ? '<div style="margin-top:12px">' + list.map(g => '<button class="ta-panel ta-group-card" data-act="g-add-here" data-id="' + esc(g.id) + '"><span style="font-weight:500">' + esc(g.name) + '</span><span class="ta-muted ta-body-sm" style="display:block;margin-top:2px">' + esc(rowsOf(g).map(r => r.name).join(', ') || 'No exercises yet') + '</span></button>').join('') + '</div>'
      : '<p class="ta-muted ta-body-sm" style="margin:12px 0 0">No groups yet. Close this, then use Save exercises as a group, or make one from the Plan tab under Groups.</p>');
}

/* Inside the sheet: tick exercises of the open session, name them, save them as a group. */
export function selectRowsHTML() {
  const s = db().sessions[sheet.id], sel = sheet.sel || {};
  const rows = s ? SECTION_KEYS.map(k => (s.sections[k] || []).map(r => '<button class="ta-lens ta-sel-row" data-act="sel-toggle" data-row="' + esc(r.id) + '" aria-pressed="' + !!sel[r.id] + '">' + esc(r.name) + ' <span class="ta-muted">' + esc(SECMAP[k].label) + '</span></button>').join('')).join('') : '';
  return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">Save exercises as a group</h2><button class="ta-btn ta-btn--text" data-act="pickback">Back</button></div>' +
    '<p class="ta-muted ta-body-sm" style="margin:6px 0 12px">Choose the exercises, name the group, and it is ready to add to other sessions. These stay here, linked to it.</p>' +
    '<div class="ta-sel-list">' + (rows || '<p class="ta-muted ta-body-sm">This session has no exercises yet.</p>') + '</div>' +
    '<label class="ta-body-sm ta-muted" style="display:block;margin-top:14px">Name<input id="g-new-name" class="ta-in" maxlength="40" value="' + esc(sheet.selName || '') + '" placeholder="For example, Warm-up A"></label>' +
    '<button class="ta-btn ta-btn--block" style="margin-top:12px" data-act="sel-save">Save group</button>';
}
