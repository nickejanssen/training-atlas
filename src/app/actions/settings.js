import { ctx } from '../context.js';
import { render } from '../router.js';
import { setTheme } from '../chrome.js';

function units(act) { ctx.LS.setItem('ta2-units', act.dataset.v === 'kg' ? 'kg' : 'lb'); render(); }
function theme(act) {
  const v = act.dataset.v;
  if (v === 'auto') { ctx.LS.removeItem('ta2-theme'); document.documentElement.setAttribute('data-theme', window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
  else setTheme(v);
  render();
}
function effort(act) { if (act.dataset.v === 'rpe') ctx.LS.setItem('ta2-effort-display', 'rpe'); else ctx.LS.removeItem('ta2-effort-display'); render(); }
function movedDismiss() { ctx.LS.setItem('ta2-moved-dismissed', '1'); render(); }

export const actions = { 'set-units': units, 'set-theme': theme, 'set-effort': effort, 'moved-dismiss': movedDismiss };
