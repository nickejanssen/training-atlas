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
finish([w]);
