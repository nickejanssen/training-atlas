/* Gym mode: per-set logging, rest timer, undo, finish, leave, resume after reload, and the session summary.
   The default plan (bodyweight, 45 minutes, 3 days) puts Strength A on Monday with 8 exercises:
   walk warm-up (timed), hip and shoulder circles, bodyweight squat, push-up, hip thrust, pull-up, plank (timed), breathing (timed). */
const {boot,ok,$,$$,has,click,input,txt,toastT,go,dump,PP,KV,DAY,makePlan,finish}=require('./harness.js');
const G=w=>JSON.parse(KV(w,'ta2-gym-state'));
const tick=(w,ms)=>{w.__shift+=ms;w.eval('gymTick()');};
const done=w=>click(w,'[data-act="gymdone"]');
const head=w=>$(w,'.ta-gym h1').textContent;

let w=boot();makePlan(w);
const sid=PP(w).days[0][0];
ok('Today offers the session with one commit button',/Strength A/.test(txt(w))&&$$(w,'[data-act="startsession"]').length===1&&/8 exercises/.test(txt(w)));
click(w,'[data-act="startsession"]');
ok('starting opens gym mode at its own address, full screen',w.location.hash==='#gym:'+sid&&has(w,'.ta-gym')&&!has(w,'.ta-nav')&&!has(w,'.ta-header'));
ok('the screen is kept awake and the session is saved as in progress',w.__wake>=1&&G(w).sid===sid&&G(w).i===0&&G(w).setNo===1);
// ===== a timed exercise =====
ok('one exercise at a time: name, position, set count, prescription',head(w)==='Brisk walk warm-up'&&/1 of 8/.test(txt(w))&&/Set 1 of 1/.test(txt(w))&&/5 min/.test(txt(w)));
ok('timed exercises have no load or reps boxes',!has(w,'#gym-load')&&!has(w,'#gym-reps'));
ok('the next exercise is shown as a peek',/Next: Hip and shoulder circles/.test(txt(w)));
done(w);
ok('Set done on a one-set exercise moves straight to the next exercise',head(w)==='Hip and shoulder circles'&&/2 of 8/.test(txt(w))&&G(w).done.length===1);
ok('a timed set is recorded as done, with its target and no numbers',G(w).done[0].kind==='time'&&G(w).done[0].target==='5 min'&&G(w).done[0].load===undefined);
ok('nothing is written to the log until Finish',PP(w).log.length===0);
// ===== load and reps =====
ok('reps are prefilled from the prescription and load starts blank',$(w,'#gym-reps').value==='5'&&$(w,'#gym-load').value==='');
done(w);
ok('a set with a blank load is stored with no load',G(w).done[1].kind==='reps'&&G(w).done[1].load===null&&G(w).done[1].reps===5&&G(w).done[1].unit==='lb');
ok('then the squat, 2 sets, reps prefilled from the low end of the range',head(w)==='Bodyweight squat'&&/Set 1 of 2/.test(txt(w))&&$(w,'#gym-reps').value==='15');
click(w,'[data-act="gym-load-inc"]');click(w,'[data-act="gym-load-inc"]');
ok('load steps by 5 pounds',$(w,'#gym-load').value==='10');
click(w,'[data-act="gym-load-dec"]');click(w,'[data-act="gym-load-dec"]');click(w,'[data-act="gym-load-dec"]');
ok('and never goes below zero',$(w,'#gym-load').value==='0');
click(w,'[data-act="gym-reps-inc"]');ok('reps step by 1',$(w,'#gym-reps').value==='16');
click(w,'[data-act="gym-unit"]');
ok('the unit switches to kilograms and is remembered',KV(w,'ta2-units')==='kg'&&/kg/.test($(w,'[data-act="gym-unit"]').textContent));
click(w,'[data-act="gym-load-inc"]');ok('kilograms step by 2.5',$(w,'#gym-load').value==='2.5');
click(w,'[data-act="gym-unit"]');
input(w,'#gym-load','45');input(w,'#gym-reps','12');
ok('typed numbers are kept as the session state',G(w).load==='45'&&G(w).reps==='12');
done(w);
ok('Set done records load, reps, unit, exercise and set number',(d=>d.load===45&&d.reps===12&&d.unit==='lb'&&d.ex==='bwsquat'&&d.key==='ex:bwsquat'&&d.set===1&&d.i===2)(G(w).done[2]));
// ===== rest =====
ok('rest starts by itself from the prescription (60 s)',G(w).resting===true&&/Rest/.test(txt(w))&&$(w,'#gym-rest-txt').textContent==='1:00');
ok('during rest the boxes give way to the last set, and the button skips rest',!has(w,'#gym-load')&&/Last set: 45 lb × 12/.test(txt(w))&&$(w,'[data-act="gymdone"]').textContent==='Skip rest');
tick(w,30000);ok('the rest clock runs from timestamps',$(w,'#gym-rest-txt').textContent==='0:30');
tick(w,31000);
ok('when rest ends the next set is ready, starting from the numbers just logged',G(w).resting===false&&/Set 2 of 2/.test(txt(w))&&$(w,'#gym-load').value==='45'&&$(w,'#gym-reps').value==='12');
done(w);
ok('after the last set of an exercise the next exercise opens with no rest',head(w)==='Push-up'&&G(w).resting===false&&/Set 1 of 2/.test(txt(w)));
ok('a new exercise is prefilled from its own prescription again',$(w,'#gym-reps').value==='8'&&$(w,'#gym-load').value==='');
done(w);ok('(resting after push-up set 1)',G(w).resting===true);
done(w);ok('Skip rest ends the rest at once',G(w).resting===false&&/Set 2 of 2/.test(txt(w)));
// ===== undo =====
click(w,'[data-act="gymundo"]');
ok('Undo last set removes it and returns to that set with its numbers',G(w).done.length===4&&/Set 1 of 2/.test(txt(w))&&head(w)==='Push-up'&&$(w,'#gym-reps').value==='8'&&/Last set removed/.test(toastT(w)));
click(w,'[data-act="gymundo"]');
ok('undo steps back across exercises',head(w)==='Bodyweight squat'&&/Set 2 of 2/.test(txt(w))&&$(w,'#gym-load').value==='45'&&G(w).done.length===3);
done(w);
// ===== the session clock =====
tick(w,5*60000);
ok('the session clock also runs from timestamps',w.eval('gym.elapsed')>=360);
// ===== clamping =====
input(w,'#gym-reps','5000');input(w,'#gym-load','99999');done(w);
ok('absurd numbers are clamped (reps 999, load 2000)',(d=>d.reps===999&&d.load===2000)(G(w).done[4]));
click(w,'[data-act="gymundo"]');input(w,'#gym-reps','10');input(w,'#gym-load','');done(w);done(w);
// ===== edit =====
click(w,'[data-act="gymedit"]');
ok('Edit shows the sets and reps fields',has(w,'#gym-sets')&&has(w,'#gym-reps')&&$(w,'[data-act="gymedit"]').textContent==='Save');
click(w,'[data-act="gymedit"]');
ok('Save returns to the set screen',!has(w,'#gym-sets')&&$(w,'[data-act="gymedit"]').textContent==='Edit');
// ===== reload mid-session =====
let r=boot(dump(w));
ok('a reload goes straight back to the same exercise and set',r.location.hash==='#gym:'+sid&&head(r)===head(w)&&r.eval('gym.i')===w.eval('gym.i')&&r.eval('gym.setNo')===w.eval('gym.setNo'));
ok('logged sets and the numbers in the boxes survive the reload',r.eval('gym.done.length')===G(w).done.length&&$(r,'#gym-reps').value===$(w,'#gym-reps').value);
ok('the wake lock is requested again',r.__wake>=1);
r.document.dispatchEvent(new r.Event('visibilitychange'));
ok('and again whenever the app becomes visible',r.__wake>=2);
let r2=boot(dump(w),'plate:001');
ok('a shared entry link still wins over a session in progress',/Maximal strength/.test(txt(r2))&&r2.eval('gym.sid')===sid);
const stale=dump(w);const sg=JSON.parse(stale['ta2-gym-state']);sg.savedAt=Date.now()-9*3600*1000;stale['ta2-gym-state']=JSON.stringify(sg);
r2=boot(stale,'',{realClock:true});
ok('a session left for more than 8 hours is dropped',KV(r2,'ta2-gym-state')===null&&!has(r2,'.ta-gym'));
const gone=dump(w);const gg=JSON.parse(gone['ta2-gym-state']);gg.sid='nope';gone['ta2-gym-state']=JSON.stringify(gg);
r2=boot(gone);
ok('a saved session whose plan session no longer exists is dropped',KV(r2,'ta2-gym-state')===null&&!has(r2,'.ta-gym'));
// ===== leave =====
click(w,'[data-act="gymleave"]');
ok('Leave session offers three choices and says how far you got',/Leave this session\?/.test(txt(w))&&has(w,'[data-act="gymfinish"]')&&has(w,'[data-act="gymdiscard"]')&&has(w,'[data-act="gymkeep"]')&&/You have finished \d of 8 exercises/.test(txt(w)));
click(w,'[data-act="gymkeep"]');ok('Keep going returns to the session',!/Leave this session/.test(txt(w))&&has(w,'[data-act="gymdone"]'));
// ===== finish =====
let guard=0;while(!w.eval('gym.allDone')&&guard++<40) done(w);
ok('after the final set the screen says so and shows the last set',/That is the session\./.test(txt(w))&&/Last set: /.test(txt(w))&&has(w,'[data-act="gymundo"]')&&has(w,'[data-act="gymfinish"]'));
ok('still nothing in the log before Finish',PP(w).log.length===0);
r=boot(dump(w));ok('the final review screen survives a reload',/That is the session\./.test(txt(r)));
click(w,'[data-act="gymundo"]');ok('a slip on the last set can be undone before it is written',!/That is the session/.test(txt(w))&&head(w)==='Extended-exhale breathing');
done(w);
const nSets=G(w).done.length;
click(w,'[data-act="gymfinish"]');
let L=PP(w).log;
ok('Finish writes one log entry with every set',L.length===1&&L[0].sets.length===nSets&&nSets===13);
ok('the entry carries session, day, week, block, name, date and duration',L[0].sessionId===sid&&L[0].dayIdx===0&&L[0].week===1&&L[0].block===1&&L[0].name==='Strength A'&&!isNaN(new Date(L[0].date).getTime())&&L[0].dur>=360);
ok('the in-progress state is cleared and timers stopped',KV(w,'ta2-gym-state')===null&&w.eval('gym.sid')===null&&w.eval('gym.elTimer')===null);
// ===== summary =====
ok('Finish opens the summary',w.location.hash==='#summary'&&/Session logged\./.test(txt(w))&&/Session logged\. 13 sets\./.test(toastT(w)));
ok('the summary lists the session, minutes, and set and exercise counts',/Strength A · about \d+ min · 13 sets across 8 exercises/.test(txt(w)));
ok('each exercise shows its sets, timed ones as done',/Bodyweight squat45 lb × 12, 45 lb × 12/.test(txt(w))&&/Brisk walk warm-updone/.test(txt(w)));
ok('with no earlier session there is no Last time line',!/Last time:/.test(txt(w)));
ok('the summary wording is neutral',!/great|record|personal best|streak|crush|better|worse/i.test(txt(w)));
go(w,'plan');ok('the week board marks the day done',/Done/.test(txt(w)));
// ===== the second time: last time's numbers =====
go(w,'today');click(w,'[data-act="startsession"]');done(w);
ok('an exercise done before shows Last time',/Last time: 5/.test(txt(w)));
done(w);
ok('and prefills load and reps from last time’s matching set',head(w)==='Bodyweight squat'&&$(w,'#gym-load').value==='45'&&$(w,'#gym-reps').value==='12');
done(w);click(w,'[data-act="gymleave"]');click(w,'[data-act="gymfinish"]');
L=PP(w).log;
ok('Log it and finish writes a partial session, newest first',L.length===2&&L[0].sets.length===3&&L[1].sets.length===13);
ok('the summary now shows Last time under exercises done before',/Last time: 45 lb × 12, 45 lb × 12/.test(txt(w)));
// ===== discard, and leaving with nothing logged =====
go(w,'today');click(w,'[data-act="startsession"]');done(w);done(w);click(w,'[data-act="gym-unit"]');click(w,'[data-act="gymundo"]');done(w);
ok('a load logged in another unit is not carried into the box',KV(w,'ta2-units')==='kg'&&head(w)==='Bodyweight squat'&&$(w,'#gym-load').value===''&&$(w,'#gym-reps').value==='12');
click(w,'[data-act="gym-unit"]');
click(w,'[data-act="gymleave"]');click(w,'[data-act="gymdiscard"]');
ok('Discard writes nothing and goes back to Today',PP(w).log.length===2&&w.location.hash==='#today'&&/Session discarded/.test(toastT(w))&&KV(w,'ta2-gym-state')===null);
click(w,'[data-act="startsession"]');click(w,'[data-act="gymleave"]');click(w,'[data-act="gymfinish"]');
ok('leaving early with no sets goes straight to Today, with no empty summary',w.location.hash==='#today'&&PP(w).log[0].sets.length===0);
// ===== returning after two weeks =====
const back=dump(w);back['ta2-last-visit']=String(w.Date.now()-15*DAY);
let b=boot(back,'today');
ok('after two or more weeks away Today welcomes you back with a lighter session',/Welcome back\./.test(txt(b))&&/Strength A, light/.test(txt(b))&&$(b,'[data-act="startsession"]').dataset.light==='1');
ok('with no count of what was missed',!/missed|behind|streak/i.test(txt(b)));
click(b,'[data-act="startsession"]');
ok('the lighter session is shorter and trims accessories to one',b.eval('gymSession().min')===31&&b.eval('gymSession().items.acc.length')<=1&&/Strength A, light/.test(txt(b)));
// ===== an empty session cannot be started =====
let e=boot();go(e,'start');click(e,'[data-act="start-blank"]');click(e,'[data-act="commitblank"]');click(e,'[data-act="addsession"]');click(e,'[data-act="newsess"][data-type="strength"][data-how="empty"]');click(e,'[data-act="s-day"][data-v="0"]');click(e,'[data-act="closesession"]');go(e,'today');
ok('a session with no exercises offers Add exercises first, not Start',!has(e,'[data-act="startsession"]')&&/Add exercises first/.test(txt(e)));
// ===== what the loop needs =====
let q=boot();makePlan(q);
const qs=PP(q).days[0][0], qRow=PP(q).sessions[qs].items.main[0].id;
q.eval("(function(){var s=__ta.store.db.sessions['"+qs+"'];s.sections.main[0].load={value:95,unit:'lb'};s.sections.main[0].effort={kind:'level',level:'hard'};__ta.legacy.invalidate();})()");
go(q,'today');click(q,'[data-act="startsession"]');done(q);done(q);
ok('with no earlier session, load is prefilled from the prescription',head(q)==='Bodyweight squat'&&$(q,'#gym-load').value==='95');
ok('three effort chips, with the prescribed level preselected',$$(q,'[data-act="gym-effort"]').map(b=>b.textContent).join()==='Easy,Hard,Max'&&$(q,'[data-act="gym-effort"][aria-pressed="true"]').dataset.v==='hard');
done(q);
let d2=G(q).done[2];
ok('one tap logs a set that went to plan, with its effort',d2.load===95&&d2.reps===15&&d2.effort==='hard');
ok('and with what was prescribed at the time',d2.prescribed.sets===2&&d2.prescribed.target==='15-20'&&d2.prescribed.load.value===95&&d2.prescribed.effort==='hard');
done(q);click(q,'[data-act="gym-effort"][data-v="max"]');done(q);
ok('a different chip records a different effort',G(q).done[3].effort==='max');
click(q,'[data-act="gym-effort"][data-v="easy"]');
ok('tapping the chosen chip clears it',!has(q,'[data-act="gym-effort"][aria-pressed="true"]'));
done(q);ok('a set can be logged with no effort',G(q).done[4].effort===null);
// timed sets record how long they took
let tq=boot();makePlan(tq);click(tq,'[data-act="startsession"]');tick(tq,95000);done(tq);
ok('a timed set records how long it took',G(tq).done[0].kind==='time'&&G(tq).done[0].durationSec>=95&&G(tq).done[0].durationSec<100);
// status
click(tq,'[data-act="gymleave"]');click(tq,'[data-act="gymfinish"]');
ok('a session left part way is logged as partial',PP(tq).log[0].status==='partial');
go(tq,'today');click(tq,'[data-act="startsession"]');click(tq,'[data-act="gymleave"]');click(tq,'[data-act="gymfinish"]');
ok('a session with nothing logged is recorded as skipped',PP(tq).log[0].status==='skipped');
go(tq,'today');click(tq,'[data-act="startsession"]');let g2=0;while(!tq.eval('gym.allDone')&&g2++<40) done(tq);click(tq,'[data-act="gymfinish"]');
ok('a session with every set logged is completed',PP(tq).log[0].status==='completed');
// Edit saves
let eq=boot();makePlan(eq);click(eq,'[data-act="startsession"]');done(eq);
click(eq,'[data-act="gymedit"]');$(eq,'#gym-sets').value='3';$(eq,'#gym-reps').value='8 each way';click(eq,'[data-act="gymedit"]');
const es=PP(eq).days[0][0];
ok('Edit then Save changes the plan',PP(eq).sessions[es].items.warmup[1].sets==='3'&&PP(eq).sessions[es].items.warmup[1].reps==='8 each way'&&/Set 1 of 3/.test(txt(eq)));
ok('no em dashes in gym mode or the summary',!/\u2014/.test(txt(b)+txt(w)));
finish([w,r,r2,b,e,q,tq,eq]);
