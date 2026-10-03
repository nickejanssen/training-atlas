/* Render cost: how often one render reads saved values through the old-format bridge, counted, not timed.
   Nico's backup, as a rotation and on fixed days. Each budget is the count after the render-cost change plus some room,
   except the saved plan itself, which one render reads once. */
const {boot,ok,$,has,click,txt,go,key,PP,finish}=require('./harness.js');
const fs=require('fs');const path=require('path');
const NICO=JSON.parse(fs.readFileSync(path.join(__dirname,'..','fixtures','nico-backup-2026-09-30.json'),'utf8')).data;

let w=boot(NICO,'week');

/* Count every read through the old-format bridge, by key. */
const L=w.__ta.legacy,get0=L.getItem,reads={};
L.getItem=function(k){reads[k]=(reads[k]||0)+1;reads.all=(reads.all||0)+1;return get0.call(this,k);};
const reset=()=>{for(const k of Object.keys(reads)) delete reads[k];};
const n=k=>reads[k]||0;
function renderOnce(page){go(w,page);reset();w.eval('render()');return Object.assign({},reads);}

/* plan: reads of the saved plan, tests: of the test results, all: of every saved value */
const BUDGET={plan:{plan:1,tests:2,all:9},week:{plan:1,tests:2,all:9},review:{plan:1,tests:2,all:8},today:{plan:1,tests:2,all:5},
 progress:{plan:1,tests:14,all:20},goals:{plan:0,tests:0,all:2},groups:{plan:0,tests:0,all:2},atlas:{plan:0,tests:0,all:2}};
function budgets(label){
 for(const page of Object.keys(BUDGET)){
  const r=renderOnce(page),b=BUDGET[page],got={plan:r['ta2-practice-plan']||0,tests:r['ta2-tests']||0,all:r.all||0};
  ok(label+', '+page+': one render reads the saved plan at most '+b.plan+' time'+(b.plan===1?'':'s')+' (read '+got.plan+')',got.plan<=b.plan);
  ok(label+', '+page+': test results at most '+b.tests+' times (read '+got.tests+'), all saved values at most '+b.all+' (read '+got.all+')',got.tests<=b.tests&&got.all<=b.all);
 }
}
ok('(the backup starts as a rotation)',PP(w).mode==='rotation');
budgets('rotation');
go(w,'week');click(w,'[data-act="set-mode"][data-v="week"]');
ok('(now on fixed days)',PP(w).mode==='week'&&/This week/.test($(w,'#app h1').textContent));
budgets('fixed days');

// a stepper tap in the session sheet: the board and the sheet each read the plan once, no more
go(w,'week');click(w,'[data-act="opensession"][data-id="07mx1ogq"]');
reset();click(w,'#sheet-root [data-act="rx-sets-inc"][data-row="5gb6fr93"]');
ok('a stepper tap reads the saved plan at most twice (read '+n('ta2-practice-plan')+')',n('ta2-practice-plan')<=2);
click(w,'[data-act="undo"]');key(w,'Escape');

// what the overview and the board show follows an edit at once, and an undo puts it back
const score=()=>{const m=/Plan score (\d+) of 100/.exec(txt(w));return m?+m[1]:null;};
const ovScore=()=>{const el=$(w,'#sec-review .ta-ov-score .ta-display');return el?+el.textContent:null;};
const loadText=()=>$(w,'#sec-load').textContent;
go(w,'plan');const ov0=ovScore(),load0=loadText();
go(w,'week');const s0=score();
ok('(the board and the overview agree on the score)',s0!==null&&s0===ov0);
click(w,'[data-act="opensession"][data-id="07mx1ogq"]');
const sets0=$(w,'#sheet-root [data-row="5gb6fr93"] [data-rxv="sets"]').textContent;
click(w,'#sheet-root [data-act="rx-sets-dec"][data-row="5gb6fr93"]');
ok('one set fewer is shown in the sheet',$(w,'#sheet-root [data-row="5gb6fr93"] [data-rxv="sets"]').textContent===String(+sets0-1));
ok('and the board score behind the sheet moves at once',score()===s0-1);
key(w,'Escape');go(w,'plan');
ok('the overview score follows the edit',ovScore()===s0-1);
ok('so does the overview training load',loadText()!==load0);
go(w,'review');
ok('and the review page',+$(w,'#app .ta-display[style*="56px"]').textContent===s0-1);
go(w,'week');click(w,'[data-act="undo"]');
ok('Undo puts the board score back',score()===s0);
go(w,'plan');
ok('and the overview score and load, with nothing stale left over',ovScore()===s0&&loadText()===load0);
go(w,'week');click(w,'[data-act="opensession"][data-id="07mx1ogq"]');
ok('and the sheet shows the old number of sets again',$(w,'#sheet-root [data-row="5gb6fr93"] [data-rxv="sets"]').textContent===sets0);

// the docked session sheet: a class on the page, set by render, instead of a selector that rechecks the whole page on every change
ok('with the session sheet open the page is marked as docked',w.document.body.classList.contains('ta-sheet-docked'));
key(w,'Escape');
ok('closing the sheet clears the mark',!w.document.body.classList.contains('ta-sheet-docked'));
click(w,'[data-act="opendata"]');
ok('another sheet does not dock',has(w,'#sheet-root .ta-sheet')&&!w.document.body.classList.contains('ta-sheet-docked'));
click(w,'[data-act="closedata"]');
// docked beside the page it does not block the page, so a screen reader is not told it is modal; covering the page it is
const modalOf=()=>$(w,'#sheet-root [role="dialog"]').getAttribute('aria-modal');
click(w,'[data-act="opensession"][data-id="07mx1ogq"]');
ok('on a narrow screen the session sheet covers the page and is modal',modalOf()==='true');
key(w,'Escape');
w.matchMedia=q=>({matches:/min-width:1200px/.test(q)});
click(w,'[data-act="opensession"][data-id="07mx1ogq"]');
ok('on a wide screen the docked session sheet is not modal',modalOf()==='false');
key(w,'Escape');
click(w,'[data-act="opendata"]');
ok('and a sheet that is not docked stays modal on a wide screen',modalOf()==='true');
click(w,'[data-act="closedata"]');
{const css=w.document.querySelector('style').textContent.replace(/\s+/g,''),wide=css.split('@media(min-width:1200px){').slice(1).join('');
ok('the stylesheet docks by the class, from 1200px',/body\.ta-sheet-docked\.ta-app\{padding-right:560px;?\}/.test(wide)&&/body\.ta-sheet-docked\.ta-weekboard\{grid-template-columns:repeat\(4,1fr\);?\}/.test(wide));
ok('and no rule asks the whole page whether a sheet is open',!/body:has\(/.test(css));}
finish([w]);
