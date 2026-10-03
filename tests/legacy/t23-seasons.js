/* A new season starts fresh goals and a fresh block, and the old one stays as history. */
const {boot,ok,$,$$,has,click,change,txt,toastT,go,PP,PLANNOS,handPlan,finish}=require('./harness.js');
const D=w=>w.__ta.store.db;
const liveOf=(w,c)=>Object.values(D(w)[c]).filter(r=>!r.deleted);
const sec=(w,id)=>{const el=$(w,'#sec-'+id);return el?el.textContent:'';};

let w=boot(handPlan(),'today');
click(w,'[data-act="startsession"]');while(!/That is the session/.test(txt(w))) click(w,'[data-act="gymdone"]');click(w,'[data-act="gymfinish"]');
go(w,'plan');
ok('the season section offers a new season, and no past seasons yet',has(w,'#sec-season [data-nav="season-new"]')&&!has(w,'#sec-season [data-nav="seasons"]'));
click(w,'#sec-season [data-nav="season-new"]');
ok('one tap reaches it, under the Plan tab, with a way back',w.location.hash==='#season-new'&&/Start a new season/.test(txt(w))&&has(w,'#app .ta-back[data-nav="plan"]'));
ok('it says what stays',/Everything you have logged stays/.test(txt(w)));
ok('it says goals not kept are removed from the plan',/not kept here are removed from the plan/.test(txt(w)));
ok('it starts from a suggested name and the current goals',$(w,'[data-ns="name"]').value==='Season 2'&&$$(w,'.ta-ns-goal').length===1);
ok('the first block starts at the current length',$(w,'[data-ns-v="weeks"]').textContent==='8');

// leaving changes nothing
change(w,'[data-ns="name"]','Draft that is dropped');click(w,'[data-act="ns-add"]');
click(w,'#app .ta-back[data-nav="plan"]');
ok('leaving without starting changes nothing',liveOf(w,'seasons').length===1&&PP(w).block===1);
click(w,'#sec-season [data-nav="season-new"]');
ok('a draft left behind is thrown away',$(w,'[data-ns="name"]').value==='Season 2'&&$$(w,'.ta-ns-goal').length===1);
change(w,'[data-ns="name"]','Hash leave');click(w,'[data-act="ns-add"]');
go(w,'today');go(w,'season-new');
ok('a draft left behind by a hash change is thrown away too',$(w,'[data-ns="name"]').value==='Season 2'&&$$(w,'.ta-ns-goal').length===1);

// fill it in
change(w,'[data-ns="name"]','');click(w,'[data-act="season-start"]');
ok('it will not start without a name',/A season needs a name/.test(toastT(w))&&liveOf(w,'seasons').length===1);
change(w,'[data-ns="name"]','Spring');change(w,'[data-ns="targetDate"]','2027-03-01');
const firstGoal=$(w,'.ta-ns-goal .ta-goal-name').textContent;
click(w,'[data-act="ns-add"]');
ok('a goal can be added',$$(w,'.ta-ns-goal').length===2);
click(w,$$(w,'[data-act="ns-up"]')[1]);
ok('and ranked',$$(w,'.ta-ns-goal .ta-goal-name')[1].textContent===firstGoal);
click(w,'[data-act="ns-weeks-dec"]');click(w,'[data-act="ns-weeks-dec"]');
ok('the block length moves with a stepper',$(w,'[data-ns-v="weeks"]').textContent==='6');
const oldSeason=liveOf(w,'seasons')[0].id, sessionsBefore=Object.keys(PP(w).sessions).join();
click(w,'[data-act="season-start"]');

// what changed
const seasons=liveOf(w,'seasons'), cur=seasons.find(s=>s.id!==oldSeason), plan=liveOf(w,'plans')[0], blk=D(w).blocks[plan.blockId];
ok('starting lands on the overview and says so',w.location.hash==='#plan'&&/Spring has started/.test(toastT(w)));
ok('there are two seasons, and the old one has an end',seasons.length===2&&!!D(w).seasons[oldSeason].endedAt&&cur.name==='Spring'&&cur.targetDate==='2027-03-01');
ok('the plan is on the new season and a new block',plan.seasonId===cur.id&&blk.number===2&&blk.weeks===6&&blk.seasonId===cur.id);
ok('the overview shows it',/Spring/.test(sec(w,'season'))&&/Block 2 · week 1 of 6/.test(txt(w))&&$$(w,'.ta-ov-goals li').length===2&&$$(w,'#sec-blocks .ta-ov-week').length===6);
ok('the new goals come first in the plan, in the new order',PLANNOS(w).length===2&&$$(w,'.ta-ov-goals .ta-ov-goal')[1].textContent===firstGoal);
ok('the sessions carried over',Object.keys(PP(w).sessions).join()===sessionsBefore&&PP(w).block===2);
ok('the log is kept',PP(w).log.length===1&&/1 session logged since/.test(sec(w,'progress')));
ok('this block has nothing logged yet',/0 sessions logged/.test(sec(w,'blocks')));
go(w,'today');
ok('Today carries on with the same sessions, in week 1',/week 1 of 6/.test(txt(w))&&has(w,'[data-act="startsession"]'));

// past seasons
go(w,'plan');
ok('the overview now links to past seasons',/Past seasons \(1\)/.test(sec(w,'season')));
click(w,'#sec-season [data-nav="seasons"]');
const P=txt(w);
ok('past seasons lists the old season with its goals and its block',w.location.hash==='#seasons'&&/Season 1/.test(P)&&new RegExp(firstGoal.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(P)&&/Block 1/.test(P)&&/1 session logged/.test(P));
ok('it is read-only and has a way back',$$(w,'#app .ta-entry input').length===0&&has(w,'#app .ta-back[data-nav="plan"]'));

// a backup carries the history
click(w,'#app .ta-back[data-nav="plan"]');click(w,'[data-act="opendata"]');click(w,'[data-act="export-copy"]');
const B=JSON.parse($(w,'#backup-text').value);
ok('a backup carries both seasons and both blocks',Object.keys(B.db.seasons).length===2&&Object.keys(B.db.blocks).length===2);

let n=boot(null,'season-new');
ok('with no saved plan it says to save one first',/Save a plan first/.test(txt(n)));

// ===== an id from a backup is never markup =====
{
 const {input,handPlan:hp}=require('./harness.js');
 const restore=(z,text)=>{click(z,'[data-act="opendata"]');input(z,'#backup-text',text);click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');};
 const EVIL='x" autofocus onfocus="window.__pwned=1" data-evil="1';
 const a=boot(hp(),'plan');click(a,'[data-act="opendata"]');click(a,'[data-act="export-copy"]');
 const BB=JSON.parse($(a,'#backup-text').value),g0=Object.values(BB.db.goals).find(g=>!g.deleted);
 delete BB.db.goals[g0.id];g0.id=EVIL;BB.db.goals[EVIL]=g0;
 const a2=boot(hp(),'plan');restore(a2,JSON.stringify(BB));
 ok('a backup with a goal id that is not a plain id is refused, and nothing is replaced',/looks damaged \(goals\)/.test($(a2,'#sheet-root').textContent)&&!Object.keys(D(a2).goals).some(id=>/"/.test(id)));
 go(a2,'goals');
 ok('a goal id from a backup is not markup on the goals view',!has(a2,'[data-evil]')&&!a2.__pwned);
 const a3=boot(hp(),'plan'),g3=liveOf(a3,'goals')[0];
 D(a3).goals[EVIL]=Object.assign({},g3,{id:EVIL,plate:EVIL});
 go(a3,'goals');
 ok('even a goal put straight into the store with such an id shows as text, with no new attributes',!has(a3,'[data-evil]')&&!has(a3,'[onfocus]')&&!has(a3,'[autofocus]')&&$$(a3,'[data-goal-note]').some(el=>el.getAttribute('data-goal-note')===EVIL)&&!a3.__pwned);
 ok('no runtime errors in the id checks',[a,a2,a3].every(z=>z.__errs.length===0));
}
ok('no em dashes',!/\u2014/.test(txt(w)+P));
finish([w,n]);
