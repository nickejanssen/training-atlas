/* The plan overview: the planner's home, and one tap to every part of the plan. */
const {boot,ok,$,$$,has,click,change,txt,toastT,go,PP,PLANNOS,KV,DAY,makePlan,finish}=require('./harness.js');
const sec=(w,id)=>{const el=$(w,'#sec-'+id);return el?el.textContent:'';};
const current=w=>$$(w,'.ta-nav a').filter(a=>a.getAttribute('aria-current')==='page').map(a=>a.dataset.nav).join();

// ===== before a plan is saved, the Plan tab is still the draft =====
let d=boot({'ta2-draft-plan':'["204"]'},'plan');
ok('before saving, the Plan tab shows the draft plan',/Your draft plan/.test(txt(d))&&!has(d,'.ta-overview'));
go(d,'week');ok('and so does the week address',/Your draft plan/.test(txt(d)));

// ===== the overview =====
let w=boot();makePlan(w);go(w,'plan');let T=txt(w);
ok('with a saved plan the Plan tab opens the overview',has(w,'.ta-overview')&&/Your plan/.test(T)&&current(w)==='plan');
ok('the head says which block and week',/Block 1 · week 1 of 8/.test(T));
ok('it names the season and when it started',/Season 1/.test(sec(w,'season'))&&/Started /.test(sec(w,'season')));
ok('it lists the ranked goals with their share',$$(w,'.ta-ov-goals li').length===2&&/\d+%/.test(sec(w,'season')));
ok('the block timeline has one cell per week and marks this week',$$(w,'#sec-blocks .ta-ov-week').length===8&&$$(w,'#sec-blocks .ta-ov-week.is-now').length===1&&/Week 1 of 8/.test(sec(w,'blocks'))&&/0 sessions logged/.test(sec(w,'blocks')));
ok('This week shows the strip and what is next',/Today: /.test(sec(w,'week'))&&has(w,'#sec-week [data-nav="week"]'));
ok('the review section shows the score',/\d+\s*out of 100/.test(sec(w,'review')));
ok('baseline says it is not started',/Not started/.test(sec(w,'baseline'))&&/Start/.test($(w,'#sec-baseline [data-nav="baseline"]').textContent));
ok('progress says nothing is logged yet',/Nothing logged yet/.test(sec(w,'progress')));
ok('every section is a labelled region with one heading',$$(w,'.ta-overview .ta-section').every(s=>s.getAttribute('aria-label')&&s.querySelectorAll('h2').length===1));

// ===== one tap to every part, and a way back =====
for(const [nav,re] of [['week',/This week/],['review',/Plan review/],['baseline',/Your baseline/],['progress',/Your progress/],['groups',/Groups/],['season-new',/Start a new season/]]){
 go(w,'plan');click(w,'.ta-overview [data-nav="'+nav+'"]');
 ok('one tap from the overview reaches '+nav,w.location.hash==='#'+nav&&re.test(txt(w)));
 ok(nav+' keeps the Plan tab current',current(w)==='plan');
 if(nav==='week'||nav==='review') ok(nav+' has a way back to the overview',has(w,'.ta-page-pad [data-nav="plan"]'));   // baseline and progress get theirs in Task A5, checked in t17
}
go(w,'test:pushups');ok('a single test keeps the Plan tab current',current(w)==='plan');
go(w,'today');ok('Today keeps the Today tab current',current(w)==='today');

// ===== the week board lives at its own address =====
go(w,'week');
ok('the week board still has its controls',has(w,'[data-act="addsession"]')&&$$(w,'.ta-day-row').length===7);

// ===== the overview follows what is saved =====
go(w,'today');click(w,'[data-act="startsession"]');
while(!/That is the session/.test(txt(w))) click(w,'[data-act="gymdone"]');
click(w,'[data-act="gymfinish"]');go(w,'plan');
ok('after a session the block and progress say one is logged',/1 session logged/.test(sec(w,'blocks'))&&/1 session logged since/.test(sec(w,'progress')));
go(w,'today');click(w,'[data-act="startsession"]');click(w,'[data-act="gymleave"]');click(w,'[data-act="gymfinish"]');go(w,'plan');
const nLogged=s=>{const m=/(\d+) sessions? logged/.exec(s);return m?+m[1]:-1;};
ok('a session left with no sets is not counted, and Blocks and Progress agree',PP(w).log.some(l=>l.status==='skipped'&&!l.sets.length)&&nLogged(sec(w,'blocks'))===1&&nLogged(sec(w,'progress'))===1);
w.__shift+=7*DAY;w.eval('render()');
ok('a week later the timeline has moved on',/Week 2 of 8/.test(sec(w,'blocks'))&&$$(w,'#sec-blocks .ta-ov-week.is-done').length===1);

// ===== when the block review is due, the Plan tab asks about the next block =====
w.__shift+=49*DAY;go(w,'plan');
ok('when the block is over the Plan tab shows the replan prompt',/Time to plan your next block/.test(txt(w)));
go(w,'week');ok('and so does the week address',/Time to plan your next block/.test(txt(w)));

// ===== rotation =====
let r=boot();makePlan(r);go(r,'week');click(r,'[data-act="set-mode"][data-v="rotation"]');go(r,'plan');
ok('in a rotation the overview says so',/Your rotation/.test(sec(r,'week'))&&/Next in the rotation: /.test(sec(r,'week')));

// ===== goals, edited from the overview =====
let g=boot();makePlan(g);go(g,'plan');
ok('the season section offers Edit goals',has(g,'#sec-season [data-nav="goals"]'));
click(g,'#sec-season [data-nav="goals"]');let GT=txt(g);
ok('one tap reaches the goals view, under the Plan tab, with a way back',g.location.hash==='#goals'&&/Your goals/.test(GT)&&current(g)==='plan'&&has(g,'#app .ta-back[data-nav="plan"]'));
const goalNames=()=>$$(g,'.ta-goal-row .ta-goal-name').map(x=>x.textContent);
const recGoals=()=>Object.values(g.__ta.store.db.goals).filter(x=>!x.deleted).sort((a,b)=>a.rank-b.rank);
ok('it lists the two ranked goals',goalNames().length===2&&recGoals().length===2);
const first=goalNames()[0];
const noteEl=$(g,'[data-goal-note="'+recGoals()[0].id+'"]');
change(g,noteEl,'Ten full push-ups');
change(g,'[data-goal-date="'+recGoals()[0].id+'"]','2026-12-20');
ok('a saved edit does not re-render, so keyboard focus is kept',$(g,'[data-goal-note="'+recGoals()[0].id+'"]')===noteEl);
ok('a note and a date are saved on the goal',recGoals()[0].target==='Ten full push-ups'&&recGoals()[0].date==='2026-12-20');
click(g,'[data-act="goaldown"]');
ok('ranking lower moves it and keeps its note and date',goalNames()[1]===first&&recGoals()[1].target==='Ten full push-ups'&&recGoals()[1].date==='2026-12-20');
// a date input drops a value that is not a real day before the app sees it, so type it into a plain text field, as a browser without a date picker shows
$(g,'[data-goal-date="'+recGoals()[1].id+'"]').type='text';
change(g,'[data-goal-date="'+recGoals()[1].id+'"]','2026-02-30');
ok('a date that is not a real day is refused in plain words',/not a real day/.test(toastT(g))&&recGoals()[1].date==='2026-12-20');
const before=PLANNOS(g).length;
click(g,'[data-act="goal-add"]');
ok('one tap adds a goal that was not in the plan',PLANNOS(g).length===before+1&&goalNames().length===3&&recGoals().length===3);
click(g,$$(g,'[data-act="goalrm"]')[2]);
ok('a goal can be removed',goalNames().length===2&&recGoals().length===2);
change(g,'[data-season="name"]','Autumn base');change(g,'[data-season="targetDate"]','2026-12-20');
change(g,'[data-season="name"]','   ');
ok('a refused name snaps the field back to the saved name',$(g,'[data-season="name"]').value==='Autumn base');
ok('the season can be renamed, and an empty name is refused',/A season needs a name/.test(toastT(g))&&Object.values(g.__ta.store.db.seasons)[0].name==='Autumn base');
go(g,'plan');
ok('the overview shows the new name, the date, and the note',/Autumn base/.test(sec(g,'season'))&&/Aiming for /.test(sec(g,'season'))&&/Ten full push-ups/.test(sec(g,'season')));
let ng=boot(null,'goals');
ok('with no saved plan the goals view says to save one first',/Save a plan first/.test(txt(ng)));

// ===== after Undo the goals on every screen match the plan =====
{
 const {handPlan:hp}=require('./harness.js'),D=z=>z.__ta.store.db,liveOf=(z,c)=>Object.values(D(z)[c]).filter(x=>!x.deleted);
 const u=boot(hp(),'week');
 click(u,'[data-act="opensession"][data-id="A"]');click(u,'[data-act="rx-sets-inc"][data-row="A-0"]');click(u,'[data-act="closesession"]');
 go(u,'goals');const keepId=liveOf(u,'goals')[0].id;
 change(u,'[data-goal-note="'+keepId+'"]','Ten full push-ups');change(u,'[data-goal-date="'+keepId+'"]','2026-12-20');
 click(u,'[data-act="goal-add"]');
 ok('(a goal was added after the plan edit)',liveOf(u,'goals').length===2);
 go(u,'week');click(u,'[data-act="undo"]');
 const plates=JSON.parse(u.localStorage.getItem('ta2-draft-plan')),goalPlates=liveOf(u,'goals').map(x=>x.plate);
 ok('after Undo the goal records match the plan\'s plates',goalPlates.length===plates.length&&goalPlates.every(p=>plates.indexOf(p)>-1)&&u.eval('PLAN').join()===plates.join());
 go(u,'goals');const onGoals=$$(u,'.ta-goal-name').map(e=>e.textContent);go(u,'plan');const onOverview=$$(u,'.ta-ov-goal').map(e=>e.textContent);
 ok('and the goals view and the overview list the same goals',onGoals.length===plates.length&&onGoals.join()===onOverview.join());
 const kept=D(u).goals[keepId];
 ok('a goal that stays keeps its note and its date',!kept.deleted&&kept.target==='Ten full push-ups'&&kept.date==='2026-12-20');
 ok('the blocks section leads to where weeks and deloads are changed',/Weeks and deloads/.test(($(u,'#sec-blocks [data-nav="week"]')||{}).textContent||'')&&$$(u,'#sec-blocks h2').length===1);
 ok('no runtime errors after Undo',u.__errs.length===0);
}
ok('no em dashes on the overview or the goals view',!/\u2014/.test(T+txt(r)+GT));
finish([d,w,r,g,ng]);
