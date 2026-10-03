/* One week of a block can differ from the others. */
const {boot,ok,$,$$,has,click,change,txt,sheetT,toastT,go,PP,DAY,handPlan,seedPlan,seedSession,finish}=require('./harness.js');
const rowOf=(w,sid,i)=>w.__ta.store.db.sessions[sid].sections.main[i];
const block=w=>Object.values(w.__ta.store.db.blocks).filter(b=>!b.deleted)[0];
const shownSets=(w,row)=>$(w,'#sheet-root [data-row="'+row+'"] [data-rxv="sets"]').textContent;

let w=boot(handPlan(),'week');
ok('the week board has one chip per week and starts on this week',$$(w,'[data-act="board-week"]').length===8&&$(w,'[data-act="board-week"][aria-pressed="true"]').getAttribute('data-v')==='1');
click(w,'[data-act="board-week"][data-v="4"]');
ok('picking a week says which week the board is showing',/Showing week 4/.test(txt(w)));
click(w,'[data-act="opensession"][data-id="B"]');
ok('the sheet asks whether changes are for every week or this one',$$(w,'[data-act="sheet-scope"]').length===2&&/Week 4 only/.test(sheetT(w))&&$(w,'[data-act="sheet-scope"][aria-pressed="true"]').getAttribute('data-v')==='all');

// ===== this week only =====
click(w,'[data-act="sheet-scope"][data-v="week"]');
ok('in week-only mode the sheet says what always applies to every week',/Adding, removing, swapping and reordering always apply to every week/.test(sheetT(w)));
click(w,'[data-act="rx-sets-dec"][data-row="B-0"]');
ok('a week-only change leaves the every-week version alone',rowOf(w,'B',0).sets===3&&rowOf(w,'B',0).weeks['4'].sets===2);
ok('the value that changed moves like a dial, and only that one',$(w,'#sheet-root [data-row="B-0"] [data-rxv="sets"]').classList.contains('is-ticking')&&$$(w,'#sheet-root .is-ticking').length===1);
ok('the sheet shows the week\'s version and says it differs',shownSets(w,'B-0')==='2'&&/Changed for week 4/.test(sheetT(w)));
change(w,'[data-rx="load"][data-row="B-0"]','60');
ok('load can differ for a week too',rowOf(w,'B',0).load===null&&rowOf(w,'B',0).weeks['4'].load.value===60);
click(w,'[data-act="sheet-scope"][data-v="all"]');
ok('Every week still shows 3 and names the week that differs',shownSets(w,'B-0')==='3'&&/Week 4 differs/.test(sheetT(w)));
click(w,'[data-act="rx-sets-inc"][data-row="B-0"]');
ok('an every-week change does not touch the week\'s own value',rowOf(w,'B',0).sets===4&&rowOf(w,'B',0).weeks['4'].sets===2);
click(w,'[data-act="closesession"]');
ok('the card is tagged in the picked week',/changed this week/.test($(w,'[data-act="opensession"][data-id="B"]').textContent)&&!/changed this week/.test($(w,'[data-act="opensession"][data-id="A"]').textContent));
ok('the load panel follows the picked week',$(w,'#sec-board-load .ta-bm-row[data-v="hamstrings"] .ta-bm-sets').textContent==='3.5'&&/week 4/.test($(w,'#sec-board-load').textContent));
click(w,'[data-act="board-week"][data-v="3"]');
ok('another week has the every-week numbers and no tag',$(w,'#sec-board-load .ta-bm-row[data-v="hamstrings"] .ta-bm-sets').textContent==='5.5'&&!/changed this week/.test(txt(w)));

// ===== undo, and clearing a week =====
click(w,'[data-act="undo"]');
ok('undo takes back the last change only',rowOf(w,'B',0).sets===3&&rowOf(w,'B',0).weeks['4'].sets===2);
click(w,'[data-act="board-week"][data-v="4"]');click(w,'[data-act="opensession"][data-id="B"]');click(w,'[data-act="sheet-scope"][data-v="week"]');
click(w,'[data-act="rx-week-clear"][data-row="B-0"]');
ok('Use the every-week version removes the week\'s changes',!('4' in rowOf(w,'B',0).weeks)&&shownSets(w,'B-0')==='3'&&!/Changed for week 4/.test(sheetT(w)));
click(w,'[data-act="closesession"]');

// ===== a deload week =====
ok('a week can be marked as a deload',has(w,'[data-act="week-deload"]'));
click(w,'[data-act="week-deload"]');
ok('marking it records it on the block and offers to take a set off',block(w).weekKinds['4']==='deload'&&has(w,'[data-act="week-lighten"]')&&/one set off each exercise in Main work and Accessories/.test(txt(w)));
ok('the week chip says so in words',/Week 4, deload/.test($(w,'[data-act="board-week"][data-v="4"]').textContent));
click(w,'[data-act="week-lighten"]');
const A=w.__ta.store.db.sessions.A;
ok('one tap takes a set off Main work and Accessories for that week only',rowOf(w,'A',0).weeks['4'].sets===2&&rowOf(w,'A',0).sets===3&&A.sections.acc[1].weeks['4'].sets===1&&rowOf(w,'B',0).weeks['4'].sets===2&&/sets changed for week 4/.test(toastT(w)));
go(w,'plan');
ok('the overview timeline marks the deload week',$$(w,'#sec-blocks .ta-ov-week.is-deload').length===1&&/deload week: 4/.test($(w,'#sec-blocks').textContent));
go(w,'week');click(w,'[data-act="board-week"][data-v="4"]');click(w,'[data-act="week-deload"]');
ok('unmarking keeps the changes already made and says so',!('4' in block(w).weekKinds)&&rowOf(w,'A',0).weeks['4'].sets===2&&/kept/.test(toastT(w)));

// ===== Today and gym mode use the current week =====
click(w,'[data-act="board-week"][data-v="1"]');click(w,'[data-act="opensession"][data-id="A"]');click(w,'[data-act="sheet-scope"][data-v="week"]');
click(w,'[data-act="rx-sets-dec"][data-row="A-0"]');click(w,'[data-act="rx-sets-dec"][data-row="A-0"]');change(w,'[data-rx="load"][data-row="A-0"]','35');
click(w,'[data-act="closesession"]');
go(w,'today');click(w,'[data-act="startsession"]');
ok('gym mode shows this week\'s sets and prefills this week\'s load',/Set 1 of 1/.test(txt(w))&&$(w,'#gym-load').value==='35');
click(w,'[data-act="gymdone"]');
ok('with one set the next exercise comes straight away',/Push-up/.test($(w,'.ta-gym h1').textContent));
while(!/That is the session/.test(txt(w))) click(w,'[data-act="gymdone"]');
click(w,'[data-act="gymfinish"]');
const first=PP(w).log[0].sets[0];
ok('the logged set records this week\'s version as what was prescribed',first.prescribed.sets===1&&first.prescribed.load.value===35);

// ===== a rotation has the picker too =====
let r=boot(handPlan(),'week');click(r,'[data-act="set-mode"][data-v="rotation"]');
ok('a rotation has the week picker too',$$(r,'[data-act="board-week"]').length===8);
ok('the week chips wrap instead of scrolling, as one labelled group',(()=>{const g=$(r,'.ta-weekpick .ta-lenses');return !!g&&g.getAttribute('role')==='group'&&/flex-wrap:\s*wrap/.test(g.getAttribute('style')||'');})());

// ===== week-only mode survives the exercise picker =====
let p=boot(handPlan(),'week');
click(p,'[data-act="board-week"][data-v="4"]');click(p,'[data-act="opensession"][data-id="B"]');click(p,'[data-act="sheet-scope"][data-v="week"]');
ok('the Changes apply to chips are one labelled group',$(p,'#sheet-root [data-act="sheet-scope"]').parentElement.getAttribute('role')==='group'&&$(p,'#sheet-root [data-act="sheet-scope"]').parentElement.getAttribute('aria-label')==='Changes apply to');
click(p,'[data-act="pickex"][data-sec="main"]');click(p,'[data-act="pickback"]');
ok('coming back from the exercise picker keeps Week 4 only',$(p,'[data-act="sheet-scope"][aria-pressed="true"]').getAttribute('data-v')==='week');
click(p,'[data-act="closesession"]');click(p,'[data-act="opensession"][data-id="B"]');
ok('opening a session again starts on Every week',$(p,'[data-act="sheet-scope"][aria-pressed="true"]').getAttribute('data-v')==='all');
click(p,'[data-act="closesession"]');

// ===== a new block starts on its own week =====
let nb=boot(handPlan(),'week');
click(nb,'[data-act="board-week"][data-v="8"]');
nb.__shift+=60*DAY;go(nb,'plan');click(nb,'[data-act="replan-keep"]');go(nb,'week');
ok('after Keep my sessions the board shows week 1 of the new block',$(nb,'[data-act="board-week"][aria-pressed="true"]').getAttribute('data-v')==='1');

// ===== no empty undo steps =====
const ones=seedSession('O','One set','strength',{main:[['goblet','Goblet squat',1,'8-12','Hard','90 s']],acc:[['curl','Biceps curl',1,'10-15','Hard','60 s']]});
let u=boot(seedPlan([ones],{0:['O']}),'week');
click(u,'[data-act="board-week"][data-v="4"]');click(u,'[data-act="week-deload"]');click(u,'[data-act="week-lighten"]');
ok('taking a set off when every row is at one set changes nothing and says so',/Nothing to take off/.test(toastT(u)));
click(u,'[data-act="undo"]');
ok('so the next Undo takes back the deload mark itself',!('4' in (Object.values(u.__ta.store.db.blocks).filter(b=>!b.deleted)[0].weekKinds||{}))&&$(u,'[data-act="undo"]').disabled);
let ge=boot(handPlan(),'today');
click(ge,'[data-act="startsession"]');click(ge,'[data-act="gymedit"]');click(ge,'[data-act="gymedit"]');
click(ge,'[data-act="gymleave"]');click(ge,'[data-act="gymdiscard"]');go(ge,'week');
ok('gym Edit then Save with no change adds no undo step',$(ge,'[data-act="undo"]').disabled);

ok('no em dashes',!/\u2014/.test(txt(w)+txt(r)));
finish([w,r,p,nb,u,ge]);
