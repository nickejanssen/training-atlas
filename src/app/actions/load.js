/* The body map and its list: which muscle is open, planned or done, a week or the whole block. */
import { mapState } from '../load-panel.js';
import { render } from '../router.js';
import { sheet } from '../session-sheet.js';

/* Regions of the figure are SVG elements, so read attributes rather than dataset. */
function muscle(act) { const m = act.getAttribute('data-v'); mapState.muscle = mapState.muscle === m ? null : m; render(); }
function mode(act) { mapState.mode = act.getAttribute('data-v') === 'done' ? 'done' : 'plan'; mapState.muscle = null; render(); }
function scope(act) { mapState.scope = act.getAttribute('data-v') === 'block' ? 'block' : 'week'; mapState.muscle = null; render(); }
function sheetLoad() { sheet.loadOpen = !sheet.loadOpen; render(); }

export const actions = { 'map-muscle': muscle, 'map-mode': mode, 'map-scope': scope, 'sheet-load': sheetLoad };
