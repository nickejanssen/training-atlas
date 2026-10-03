/* The week picker on the week board, the every-week or one-week choice in the session sheet, and deload weeks. */
import { S } from '../context.js';
import { db } from '../db.js';
import { toast } from '../html.js';
import { clearWeek, lightenWeek, setWeekKind } from '../plan-edit.js';
import { render } from '../router.js';
import { sheet } from '../session-sheet.js';
import { currentBlock } from '../../storage/plan-queries.js';

function pick(act) { S.boardWeek = +act.getAttribute('data-v'); S.lightenAsk = null; render(); }
function scope(act) { sheet.scope = act.getAttribute('data-v') === 'week' ? 'week' : 'all'; render(); }
function clear(act) { clearWeek(sheet.id, act.getAttribute('data-row'), sheet.week); render(); toast('Back to the every-week version.'); }
function deload(act) {
  const b = currentBlock(db()), wk = +act.getAttribute('data-v'); if (!b) return;
  const on = (b.weekKinds || {})[wk] !== 'deload';
  setWeekKind(b.id, wk, on ? 'deload' : null);
  S.lightenAsk = on ? wk : null;
  render();
  if (!on) toast('Week ' + wk + ' is no longer a deload. Any changes you made to it are kept.');
}
function lighten(act) {
  const b = currentBlock(db()), wk = +act.getAttribute('data-v'); if (!b) return;
  const n = lightenWeek(b.id, wk);
  S.lightenAsk = null; render();
  toast(n ? n + (n === 1 ? ' set' : ' sets') + ' changed for week ' + wk + '. Undo is above.' : 'Nothing to take off: every exercise is already at one set.');
}
function keep() { S.lightenAsk = null; render(); }

export const actions = { 'board-week': pick, 'sheet-scope': scope, 'rx-week-clear': clear, 'week-deload': deload, 'week-lighten': lighten, 'week-keep': keep };
