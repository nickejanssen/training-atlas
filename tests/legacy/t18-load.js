/* The load panel and the body map: what the plan works, from day one. */
const {boot,ok,$,$$,has,click,txt,sheetT,go,handPlan,seedPlan,seedSession,finish}=require('./harness.js');
const HAND={quads:'3',calves:'6',glutes:'3',hamstrings:'4.5',shoulders:'7.5',chest:'4.5',triceps:'3','upper-back':'4.5',biceps:'5',lats:'4.5',abs:'3',forearms:'1','lower-back':'1.5'};
const setsOf=(w,root,m)=>{const el=$(w,root+' .ta-bm-row[data-v="'+m+'"] .ta-bm-sets');return el?el.textContent:null;};
const shown=(w,root)=>$$(w,root+' .ta-bm-row').map(r=>r.getAttribute('data-v'));

// ===== the overview: this week, from the plan =====
let w=boot(handPlan(),'plan');
ok('the overview has a Training load section with one body map',has(w,'#sec-load')&&$$(w,'#sec-load svg.ta-bodymap').length===1);
ok('every muscle shows the hand count',Object.keys(HAND).every(m=>setsOf(w,'#sec-load',m)===HAND[m]));
ok('and no other muscle is listed',shown(w,'#sec-load').length===Object.keys(HAND).length);
ok('the list runs from most to least',shown(w,'#sec-load')[0]==='shoulders'&&shown(w,'#sec-load')[1]==='calves');
ok('the most-trained muscle is the darkest and an untrained one is plain',/fill-opacity:0\.90/.test($(w,'#sec-load .ta-bm-m[data-v="shoulders"]').getAttribute('style'))&&!$(w,'#sec-load .ta-bm-m[data-v="neck"]').classList.contains('is-worked'));
ok('the image has a text label naming the most-trained muscle',/Shoulders/.test($(w,'#sec-load svg.ta-bodymap').getAttribute('aria-label')));
ok('it says how often each muscle is trained',/1 session/.test($(w,'#sec-load .ta-bm-row[data-v="shoulders"]').textContent));
ok('it shows sets by movement',/Push 6/.test($(w,'#sec-load').textContent)&&/Pull 6/.test($(w,'#sec-load').textContent));
ok('the counting rules are stated, and the half set is called a convention',/Main work and Accessories/.test($(w,'#sec-load').textContent)&&/half a set/.test($(w,'#sec-load').textContent)&&/convention/.test($(w,'#sec-load').textContent));

// ===== tap a muscle =====
click(w,'#sec-load .ta-bm-row[data-v="shoulders"]');
let det=$(w,'#sec-load .ta-bm-detail').textContent;
ok('tapping a muscle lists the exercises that feed it',/Overhead press/.test(det)&&/Strength B/.test(det)&&/Goblet squat/.test(det)&&/helper/.test(det));
ok('and marks it on both figures',$$(w,'#sec-load .ta-bm-m.is-selected').length===2&&$(w,'#sec-load .ta-bm-row[data-v="shoulders"]').getAttribute('aria-pressed')==='true');
ok('the detail opens right under the row that was tapped',(()=>{const nx=$(w,'#sec-load .ta-bm-row[data-v="shoulders"]').nextElementSibling;return !!nx&&nx.classList.contains('ta-bm-detail')&&$$(w,'#sec-load .ta-bm-detail').length===1;})());
ok('the Planned and Done so far chips are full-size tap targets',$$(w,'#sec-load .ta-bm-chips .ta-lens').length===2&&/\.ta-bm-chips \.ta-lens\s*\{\s*min-height:\s*44px/.test(w.document.querySelector('style').textContent));
click(w,'#sec-load .ta-bm-m[data-v="chest"] rect');
ok('tapping a region on the figure does the same',/Push-up/.test($(w,'#sec-load .ta-bm-detail').textContent)&&$(w,'#sec-load .ta-bm-row[data-v="chest"]').getAttribute('aria-pressed')==='true');
click(w,'#sec-load .ta-bm-row[data-v="chest"]');
ok('tapping it again hides the detail',!has(w,'#sec-load .ta-bm-detail'));

// ===== done so far =====
click(w,'#sec-load [data-act="map-mode"][data-v="done"]');
ok('before anything is logged, Done so far says so',/Nothing logged this week/.test($(w,'#sec-load').textContent)&&shown(w,'#sec-load').length===0);
go(w,'today');click(w,'[data-act="startsession"]');
while(!/That is the session/.test(txt(w))) click(w,'[data-act="gymdone"]');
click(w,'[data-act="gymfinish"]');
ok('the summary shows what the session worked',has(w,'#sec-summary-load svg.ta-bodymap')&&setsOf(w,'#sec-summary-load','quads')==='3'&&setsOf(w,'#sec-summary-load','biceps')==='3.5'&&setsOf(w,'#sec-summary-load','abs')==='3');
go(w,'plan');
ok('Done so far then shows the logged session',setsOf(w,'#sec-load','quads')==='3'&&setsOf(w,'#sec-load','shoulders')==='4.5'&&setsOf(w,'#sec-load','calves')==='1.5'&&setsOf(w,'#sec-load','lats')==='1.5');
click(w,'#sec-load [data-act="map-mode"][data-v="plan"]');
ok('and Planned still shows the plan',setsOf(w,'#sec-load','shoulders')==='7.5');

// ===== the session sheet =====
go(w,'week');click(w,'[data-act="opensession"][data-id="B"]');
ok('the session sheet keeps the load behind a button',has(w,'#sheet-root [data-act="sheet-load"]')&&!has(w,'#sheet-root svg.ta-bodymap'));
click(w,'#sheet-root [data-act="sheet-load"]');
ok('opening it shows this session only',setsOf(w,'#sheet-root','hamstrings')==='3'&&setsOf(w,'#sheet-root','shoulders')==='3'&&setsOf(w,'#sheet-root','quads')===null);
click(w,'[data-act="rx-sets-inc"][data-row="B-0"]');
ok('it follows an edit at once',setsOf(w,'#sheet-root','hamstrings')==='4');
click(w,'[data-act="closesession"]');

// ===== the week board: a week, or the whole block =====
ok('the week board shows this week',has(w,'#sec-board-load svg.ta-bodymap')&&setsOf(w,'#sec-board-load','hamstrings')==='5.5');
click(w,'#sec-board-load [data-act="map-scope"][data-v="block"]');
ok('and the whole block, eight weeks added up',setsOf(w,'#sec-board-load','hamstrings')==='44'&&/8 weeks/.test($(w,'#sec-board-load').textContent));
click(w,'#sec-board-load [data-act="map-scope"][data-v="week"]');

// ===== the sheet's panel stays open while you add an exercise, and each session opens with it closed =====
click(w,'[data-act="opensession"][data-id="A"]');
ok('a session opens with What this works closed',has(w,'#sheet-root [data-act="sheet-load"][aria-expanded="false"]')&&!has(w,'#sheet-root svg.ta-bodymap'));
click(w,'#sheet-root [data-act="sheet-load"]');
click(w,'#sheet-root [data-act="pickex"][data-sec="acc"]');
if(!has(w,'#sheet-root [data-act="pick-add"]')) click(w,'#sheet-root [data-act="pick-mine"]');
click(w,'#sheet-root [data-act="pick-add"]');
ok('after adding an exercise the panel is still open',has(w,'#sheet-root svg.ta-bodymap')&&has(w,'#sheet-root [data-act="sheet-load"][aria-expanded="true"]'));
click(w,'[data-act="closesession"]');
click(w,'[data-act="opensession"][data-id="A"]');
ok('opening a session again starts with it closed',!has(w,'#sheet-root svg.ta-bodymap'));
click(w,'[data-act="closesession"]');
go(w,'plan');

// ===== not counted, endurance, and an empty plan =====
const S=seedSession('S','Mixed','strength',{main:[['dip','Dip',3,'6-12','Hard','2 min'],['pushup','Push-up',2,'8-15','Hard','90 s']],cond:[['rowint','Rowing intervals',6,'1 min','Hard','1 min easy']]});
const C=seedSession('C','Easy cardio','cardio',{cond:[['z2bike','Zone 2 bike',1,'30-45 min','Talk pace','']]},{int:'easy'});
let m=boot(seedPlan([S,C],{0:['S'],2:['C']}),'plan');
ok('an exercise with no muscle data is listed as not counted',/1 exercise is not counted yet/.test($(m,'#sec-load').textContent)&&/Dip/.test($(m,'#sec-load').textContent));
ok('endurance shows minutes by intensity',/30 min easy/.test($(m,'#sec-load').textContent)&&/6 min hard/.test($(m,'#sec-load').textContent));
let e=boot(seedPlan([seedSession('E','Empty','strength',{})],{0:['E']}),'plan');
ok('a plan with nothing to count says what to do',/Nothing to count yet/.test($(e,'#sec-load').textContent)&&!has(e,'#sec-load .ta-bm-row'));

ok('no em dashes in the load panel',!/\u2014/.test($(w,'#sec-load').textContent+$(m,'#sec-load').textContent+$(e,'#sec-load').textContent));
finish([w,m,e]);
