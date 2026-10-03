/* Block review: what the block's own numbers show, Keep my sessions, Rebuild from my plates, and restore.
   Time is moved by adding to w.__shift (the app clock), never by waiting. */
const {boot,ok,$,$$,has,click,txt,toastT,go,dump,PP,PLANNOS,KV,DAY,makePlan,finish}=require('./harness.js');
const edit=(w,fn)=>{const pp=PP(w);fn(pp);w.localStorage.setItem('ta2-practice-plan',JSON.stringify(pp));w.eval('render()');};
const set=(load,reps,n,key,name)=>({key:key||'ex:bwsquat',name:name||'Bodyweight squat',ex:(key||'ex:bwsquat').slice(3),i:2,set:n||1,kind:'reps',load:load,reps:reps,unit:'lb',t:0});
const entry=(w,sid,daysAgo,sets,block)=>{const e={sessionId:sid,dayIdx:0,date:new Date(w.Date.now()-daysAgo*DAY).toISOString(),week:1,name:'Strength A',dur:1800,sets:sets};if(block!==undefined)e.block=block;return e;};

let w=boot();makePlan(w);
const A=PP(w).days[0][0];
// ===== before the block ends =====
ok('in week 1 Today counts down to the block review in days',/Block review in 49 days/.test(txt(w))&&!has(w,'[data-act="blockreview"]'));
go(w,'week');ok('and the Plan tab shows the week board',/This week/.test(txt(w))&&!/Time to plan your next block/.test(txt(w)));
// logs: two this block (newest first), one with no block number (counts as block 1), one from another block
edit(w,pp=>{pp.log=[entry(w,A,1,[set(50,12,1),set(50,10,2)],1),entry(w,A,8,[set(45,12,1)]),entry(w,A,70,[set(20,12,1)],7)];});
w.__shift+=49*DAY;go(w,'today');
// ===== the last week =====
ok('in the last week Today says the block review is ready',/week 8 of 8/.test(txt(w))&&/Block review is ready/.test(txt(w))&&has(w,'[data-act="blockreview"]'));
click(w,'[data-act="blockreview"]');
ok('Preview opens the Atlas with the plan sealed',w.location.hash==='#atlas'&&has(w,'#atlas-table .ta-tile.is-planned')&&/Your plan is sealed in the Atlas/.test(toastT(w)));
go(w,'plan');let T=txt(w);
ok('the Plan tab becomes the block review',/Time to plan your next block\./.test(T)&&!has(w,'.ta-day-row'));
ok('it says which block ended, sessions logged, weeks, and what the plan had room for',/Block 1 is done\. You logged 2 sessions over 8 weeks, and the plan had room for about 24\./.test(T));
ok('it always says the history stays',/Your history stays either way/.test(T));
ok('no percentages, streaks, missed counts or guilt',!/%|streak|missed|behind|should have/i.test(T.replace(/\d+%? of the plan/g,'')));
// ===== what your numbers show =====
ok('the block’s own evidence comes first, before any choice',T.indexOf('What your numbers show')>-1&&T.indexOf('What your numbers show')<T.indexOf('Keep my sessions'));
ok('it counts this block’s sessions and sets only, and a log with no block number counts as block 1',/2 sessions with sets logged, 3 sets in all/.test(T));
ok('a lift logged twice this block shows first to latest top set and the plain change',/Bodyweight squat45 lb × 12 → 50 lb × 12 \(\+5 lb\)/.test(T));
ok('with no baseline it says so once and offers one',/You have not set a baseline yet/.test(T)&&has(w,'[data-act="mt-add"]')&&/Set a baseline/.test(T));
ok('a link goes to the full progress page',has(w,'[data-nav="progress"]')&&/See all of your progress/.test(T));
// ===== the choices =====
const opts=$$(w,'[data-act^="replan-"]').map(b=>b.dataset.act);
ok('two choices, Keep my sessions first',opts.join()==='replan-keep,replan-rebuild'&&/Keep my sessions/.test(T)&&/Rebuild from my plates/.test(T));
ok('the rebuild card says what it replaces before anyone taps',/Sessions you edited by hand are replaced, and your old week is saved so you can restore it/.test(T));
ok('quiet buttons lead to the Atlas, Plan start, and the review',has(w,'.ta-entry [data-nav="atlas"]')&&has(w,'.ta-entry [data-nav="start"]')&&has(w,'.ta-entry [data-nav="review"]'));
ok('the plates the rebuild would use are shown',$$(w,'.ta-entry .ta-tile').length===PLANNOS(w).length);
const snap=dump(w), shift=w.__shift;
// ===== keep =====
const sessBefore=JSON.stringify(PP(w).sessions), daysBefore=JSON.stringify(PP(w).days);
click(w,'[data-act="replan-keep"]');
let pp=PP(w);
ok('Keep my sessions starts the next block with the sessions exactly as they were',pp.block===2&&JSON.stringify(pp.sessions)===sessBefore&&JSON.stringify(pp.days)===daysBefore);
ok('the week clock restarts and the history is kept',pp.log.length===3&&pp.cursor===0&&w.location.hash==='#today'&&/week 1 of 8/.test(txt(w))&&/Block 2 started\. Your sessions are unchanged/.test(toastT(w)));
go(w,'week');
ok('the board shows the new block',/Block 2 · week 1 of 8/.test(txt(w)));
ok('a log entry from the old block never marks a day done in the new one',!/Done/.test(txt(w)));
ok('Keep can be undone from the board',!$(w,'[data-act="undo"]').disabled);
// ===== rebuild =====
let r=boot(snap,'plan');r.__shift=shift;r.eval('render()');
go(r,'plate:115');click(r,'[data-act="toggleplan"]');go(r,'plan');
ok('(a plate added during the block shows among the plates to rebuild from)',/Time to plan your next block/.test(txt(r))&&/Dumbbells/.test(txt(r)));
const oldSessions=JSON.stringify(PP(r).sessions);
click(r,'[data-act="replan-rebuild"]');
pp=PP(r);
ok('Rebuild builds a fresh week from the plates, as the next block',pp.block===2&&JSON.stringify(pp.sessions)!==oldSessions&&Object.keys(pp.sessions).length===3&&/New block built from your plates\. Your old week is saved/.test(toastT(r)));
ok('the rebuilt week uses the plate added during the block',Object.values(pp.sessions).some(s=>s.items.main.some(i=>/Dumbbell|Goblet/.test(i.name))));
ok('the history is carried into the new block',pp.log.length===3);
const prev=JSON.parse(KV(r,'ta2-previous-week'));
ok('the old week is saved whole: days, sessions, tray, mode and rotation',JSON.stringify(prev.sessions)===oldSessions&&!!prev.days&&Array.isArray(prev.tray)&&prev.mode==='week'&&Array.isArray(prev.cycle));
go(r,'week');
ok('the board offers Restore it or Keep the new week',/Your previous week is saved/.test(txt(r))&&has(r,'[data-act="restore-prev"]')&&has(r,'[data-act="drop-prev"]'));
click(r,'[data-act="restore-prev"]');
ok('Restore it brings the old sessions back and stays in the new block',JSON.stringify(PP(r).sessions)===oldSessions&&PP(r).block===2&&KV(r,'ta2-previous-week')===null&&/Previous week restored/.test(toastT(r)));
let k=boot(snap,'plan');k.__shift=shift;k.eval('render()');click(k,'[data-act="replan-rebuild"]');go(k,'week');click(k,'[data-act="drop-prev"]');
ok('Keep the new week discards the saved copy and the offer',KV(k,'ta2-previous-week')===null&&!has(k,'[data-act="restore-prev"]')&&PP(k).block===2);
// ===== a rebuild starts clean: deload marks stay with the old block =====
let d=boot(snap,'plan');d.__shift=shift;
const blocksOf=x=>Object.values(x.__ta.store.db.blocks).filter(b=>!b.deleted).sort((a,b)=>a.number-b.number);
{const b0=blocksOf(d)[0];d.__ta.store.db.blocks[b0.id]=Object.assign({},b0,{weekKinds:{4:'deload'}});d.__ta.store.touch('blocks',b0.id);d.eval('render()');}
click(d,'[data-act="replan-rebuild"]');
ok('Rebuild starts a new block with no deload marks, and the old block keeps its mark',blocksOf(d).length===2&&blocksOf(d)[1].number===2&&Object.keys(blocksOf(d)[1].weekKinds||{}).length===0&&blocksOf(d)[0].weekKinds['4']==='deload');
// ===== rotation carries through Keep =====
let o=boot(snap,'plan');o.__shift=shift;edit(o,p=>{p.mode='rotation';p.cycle=Object.keys(p.sessions);p.perWeek=3;p.cursor=2;});
ok('in a rotation, room in the plan is workouts per week times weeks',/the plan had room for about 24/.test(txt(o)));
click(o,'[data-act="replan-keep"]');
ok('Keep stays in rotation mode and starts the cycle from the top',PP(o).mode==='rotation'&&PP(o).cursor===0&&PP(o).block===2);
// ===== a block with nothing logged =====
let z=boot();makePlan(z);z.__shift+=49*DAY;go(z,'plan');
ok('with nothing logged it says so plainly and still offers both choices',/You logged 0 sessions over 8 weeks/.test(txt(z))&&/0 sessions with sets logged, 0 sets in all/.test(txt(z))&&/Log the same exercise in two sessions to see change here/.test(txt(z))&&$$(z,'[data-act^="replan-"]').length===2);
// ===== at the end of a block the rest of the plan is still one tap away =====
{
 const {handPlan:hp}=require('./harness.js');
 const e=boot(hp(),'plan');e.__shift=8*7*DAY;go(e,'plan');
 ok('when the block is over the Plan tab still offers a new season',has(e,'#app [data-nav="season-new"]')&&/Start a new season/.test(txt(e))&&/This season moves to Past seasons/.test(txt(e)));
 ok('and leads to the goals and the groups',has(e,'#app [data-nav="goals"]')&&has(e,'#app [data-nav="groups"]'));
 go(e,'week');
 ok('the week address offers the same',has(e,'#app [data-nav="season-new"]')&&has(e,'#app [data-nav="goals"]')&&has(e,'#app [data-nav="groups"]'));
 click(e,'#app [data-nav="season-new"]');
 ok('one tap reaches the new season page',e.location.hash==='#season-new'&&/Start a new season/.test(txt(e)));
 ok('no runtime errors at the end of a block',e.__errs.length===0);
}
ok('no em dashes in the block review',!/\u2014/.test(T+txt(z)));
finish([w,r,k,d,o,z]);
