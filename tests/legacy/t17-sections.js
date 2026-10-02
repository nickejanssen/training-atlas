/* Every sectioned page outside the Atlas is built from the one section component. */
const {boot,ok,$,$$,has,txt,go,makePlan,finish}=require('./harness.js');
const PAGES=['today','plan','goals','groups','season-new','seasons','review','progress','baseline','settings'];
let w=boot();makePlan(w);
for(const r of PAGES){
 go(w,r);
 const secs=$$(w,'#app .ta-section');
 ok(r+': built from sections',secs.length>=1);
 ok(r+': every section has one heading and a label',secs.every(s=>s.querySelectorAll('h2').length===1&&s.getAttribute('aria-label')===s.querySelector('h2').textContent));
 ok(r+': one page title',$$(w,'#app h1').length===1);
 ok(r+': the old section class is gone',!has(w,'.ta-rv-sec'));
}
for(const r of ['goals','groups','season-new','seasons','review','progress','baseline']){go(w,r);ok(r+': links back to the plan',has(w,'.ta-page-pad [data-nav="plan"]'));}
go(w,'settings');ok('settings links back to Today',has(w,'.ta-page-pad [data-nav="today"]'));
ok('the stylesheet no longer has the old section class',!/\.ta-rv-sec/.test(w.document.querySelector('style').textContent));
go(w,'week');
ok('the week board page takes the wide class and no inline width',has(w,'#app .ta-entry.ta-board-page')&&!/max-width:760px/.test($(w,'#app .ta-board-page').getAttribute('style')||''));
{const css=w.document.querySelector('style').textContent.replace(/\s+/g,'');
ok('the stylesheet docks the session and group editors at the right from 1200px',/@media\(min-width:1200px\)\{/.test(css)&&/\.ta-sheetwrap:has\(:is\(\[aria-label=("?)Session\1\],\[aria-label=("?)Group\2\]\)\)\{[^}]*right:0[^}]*width:520px/.test(css));
ok('the old 880px session sheet rule is gone',!css.includes('max-width:880px'));
ok('chips, small buttons and text link hit areas reach 44px at the root',/\.ta-lens\{[^}]*min-height:44px/.test(css)&&/\.ta-mini-btn\{[^}]*min-height:44px;min-width:44px/.test(css)&&/\.ta-btn--text::after\{[^}]*inset:-15px-6px/.test(css)&&/\.ta-nava\{[^}]*padding:16px0/.test(css)&&/details>summary\{padding:12px0/.test(css));
ok('with reduced motion the old seal stamp does not move, like the other press and tick motions',/@media\(prefers-reduced-motion:reduce\)\{[^{}]*\.is-ticking[^{}]*\.ta-seal\.is-stamping[^{}]*\{animation:none;?\}/.test(css));}
finish([w]);
