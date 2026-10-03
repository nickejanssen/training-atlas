/* What an Atlas entry can do for your training, once a plan is saved: add it to a session, or log it as done. */
import { db } from './db.js';
import { isCommitted, ppLoad } from './data-access.js';
import { esc } from './html.js';

/* Which entry has its session list open, and which activity was just logged from it. Reset when another entry opens. */
export const entryState = { no: null, pick: false, didId: null };

export function entryHooksHTML(p) {
  if (!isCommitted()) return '';
  const pp = ppLoad(); if (!pp) return '';
  if (entryState.no !== p.no) { entryState.no = p.no; entryState.pick = false; entryState.didId = null; }
  const ids = Object.keys(pp.sessions);
  const act = entryState.didId && db().activities[entryState.didId];
  const did = act && !act.deleted ? entryState.didId : null;
  const chips = entryState.pick ? '<div class="ta-body-sm ta-muted" style="margin:12px 0 6px">In these sessions. Tap to change.</div><div class="ta-entry-hooks__chips">' +
    ids.map(id => { const s = pp.sessions[id], on = (s.plates || []).indexOf(p.no) > -1;
      return '<button class="ta-lens" data-act="entry-session-toggle" data-id="' + esc(id) + '" data-no="' + esc(p.no) + '" aria-pressed="' + on + '">' + esc(s.name) + '</button>'; }).join('') + '</div>' : '';
  const logged = did ? '<p class="ta-body-sm ta-entry-hooks__logged">Logged for today. <button class="ta-btn ta-btn--text" data-act="ql-edit" data-id="' + esc(did) + '">Add details</button> <button class="ta-btn ta-btn--text" data-act="act-remove" data-quiet data-id="' + esc(did) + '">Undo</button></p>' : '';
  return '<div class="ta-entry-hooks"><h2 class="ta-heading" style="margin:28px 0 10px">In your training</h2>' +
    '<div class="ta-entry-hooks__btns">' +
    (ids.length ? '<button class="ta-btn ta-btn--quiet" data-act="entry-session" data-no="' + esc(p.no) + '">Add to a session</button>' : '') +
    '<button class="ta-btn ta-btn--quiet" data-act="entry-did" data-no="' + esc(p.no) + '">Log it for today</button></div>' + chips + logged + '</div>';
}
