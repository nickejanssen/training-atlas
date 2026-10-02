/* The Progress page: lift trends from logged sets, manual test entries, custom tests, and the Today baseline card.
   (The guided baseline tests themselves are covered by t11.) */
const {boot,ok,$,$$,has,click,key,txt,sheetT,toastT,go,dump,PP,TS,KV,DAY,makePlan,finish}=require('./harness.js');
const edit=(w,fn)=>{const pp=PP(w);fn(pp);w.localStorage.setItem('ta2-practice-plan',JSON.stringify(pp));w.eval('render()');};
const ymd=(w,daysAgo)=>{const d=new w.Date(w.Date.now()-daysAgo*DAY);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const S=(key,name,load,reps,n,unit)=>({key:key,name:name,ex:key.slice(0,3)==='ex:'?key.slice(3):null,i:0,set:n,kind:'reps',load:load,reps:reps,unit:unit||'lb',t:0});
const timed=(key,name)=>({key:key,name:name,ex:key.slice(3),i:0,set:1,kind:'time',target:'5 min',t:0});
const L=(w,daysAgo,sets)=>({sessionId:'x',dayIdx:0,date:new Date(w.Date.now()-daysAgo*DAY).toISOString(),week:1,block:1,name:'Strength A',dur:1500,sets:sets});
const err=w=>$(w,'#mt-err').textContent;
/* open the manual-entry sheet for a test, choosing a version or the 10-second answer when the sheet asks */
function addM(w,test,value,date,note){
 click(w,'[data-act="mt-add"][data-test="'+test+'"]');
 if(has(w,'[data-act="mt-variant"]')&&!has(w,'[data-act="mt-variant"][aria-pressed="true"]')) click(w,$$(w,'[data-act="mt-variant"]')[0]);
 if(has(w,'[data-act="mt-pass"]')) click(w,'[data-act="mt-pass"][data-v="1"]');
 $(w,'#mt-value').value=String(value);if(date)$(w,'#mt-date').value=date;if(note)$(w,'#mt-note').value=note;
 click(w,'[data-act="mt-save"]');
}

// ===== an empty progress page =====
let w=boot(null,'progress');let T=txt(w);
ok('the page promises your own numbers, not scores',/Your progress/.test(T)&&/Your own numbers, side by side\. Nothing here is scored or graded, and it only shows what you have logged/.test(T));
ok('sections: since you started, lifts, baseline, your own test',/Since you started/.test(T)&&/Your lifts and exercises/.test(T)&&/Your baseline/.test(T)&&has(w,'[data-act="mt-new"]')&&/Add your own test/.test(T));
ok('empty sections say what to do next',/Nothing logged yet\. Finish a session and it appears here/.test(T)&&/Log a session with load and reps and your lifts show up here/.test(T));
ok('the baseline lists six tests, at least two optional',['One-leg stance','30-second chair stand','Paced push-ups','12-minute walk or run','Resting heart rate','Waist-to-height ratio'].every(n=>T.indexOf(n)>-1)&&(T.match(/optional/g)||[]).length>=2);
ok('each can be started guided, and five can be entered by hand',$$(w,'[data-act="t-open"]').length>=6&&$$(w,'.ta-section [data-act="mt-add"]').length>=5&&/Use the same method each time/.test(T));
ok('more tests and body measurements are tucked away and optional',/More tests/.test(T)&&/Plank hold/.test(T)&&/Body measurements \(optional\)/.test(T)&&/There are no targets here and nothing is compared to a norm/.test(T));
// ===== lifts from logged sets =====
let p=boot();makePlan(p);
edit(p,pp=>{pp.log=[
 L(p,1,[S('ex:bwsquat','Bodyweight squat',55,8,1),S('ex:bwsquat','Bodyweight squat',55,10,2),S('ex:pushup','Push-up',null,15,1),timed('ex:plank','Plank')]),
 L(p,8,[S('ex:bwsquat','Bodyweight squat',50,8,1),S('ex:bwsquat','Bodyweight squat',45,15,2),S('ex:pushup','Push-up',null,12,1),S('ex:pullup','Pull-up',10,5,1,'kg')]),
 L(p,15,[S('ex:bwsquat','Bodyweight squat',45,12,1),S('ex:bwsquat','Bodyweight squat',45,10,2),S('ex:pushup','Push-up',null,12,1),S('ex:pullup','Pull-up',20,5,1,'lb'),S('nm:hammer curl','Hammer curl',25,10,1)])];});
go(p,'progress');T=txt(p);
ok('since you started counts sessions and sets and gives the start date',/3 sessions logged, 13 sets, starting /.test(T));
ok('a lift shows its first and latest top set and the plain change in load',/Bodyweight squat45 lb × 12 → 55 lb × 10 \(\+10 lb\)/.test(T));
ok('the top set is the heaviest set, then the most reps at that weight',!/55 lb × 8 \(/.test(T)&&/ · 3 sessions/.test(T));
ok('bodyweight exercises use reps',/Push-up12 → 15 \(\+3 reps\)/.test(T));
ok('loads in different units are shown side by side with no subtraction',/Pull-up20 lb × 5 → 10 kg × 5/.test(T)&&!/Pull-up20 lb × 5 → 10 kg × 5 \(/.test(T));
ok('an exercise logged once says so and asks for a second time',/Hammer curl25 lb × 10Logged once, on .*\. Do it again to see change/.test(T));
ok('timed sets are not treated as lifts',!/Plank\d/.test(T.split('Your baseline')[0]));
const sparks=()=>[...p.document.querySelectorAll('.ta-section svg[role="img"]')].map(x=>x.getAttribute('aria-label'));
ok('a trend line is drawn only with two or more sessions, and described in words',sparks().length===3&&sparks().indexOf('Bodyweight squat top set over 3 sessions: 45 lb × 12 to 55 lb × 10')>-1);
ok('the most recently trained lift comes first',T.indexOf('Bodyweight squat45')<T.indexOf('Hammer curl25'));
edit(p,pp=>{pp.log[0].sets[0].load=45;pp.log[0].sets[0].reps=12;pp.log[0].sets[1].load=45;pp.log[0].sets[1].reps=12;});
ok('no change is stated as no change',/Bodyweight squat45 lb × 12 → 45 lb × 12 \(no change in load\)/.test(txt(p)));
ok('nothing is graded: no verdict words, arrows of praise, or streaks',!/streak|great|record|personal best|congrat|crush|improv|declin|worse|keep it up|on track/i.test(txt(p)));
// ===== manual entries =====
go(w,'progress');
click(w,'[data-act="mt-add"][data-test="plank"]');
ok('Measure opens a sheet for that test with value, date and note',/Plank hold/.test(sheetT(w))&&has(w,'#mt-value')&&$(w,'#mt-date').value===ymd(w,0)&&has(w,'#mt-note'));
click(w,'[data-act="mt-save"]');ok('an empty value is refused',/Enter the number you measured/.test(err(w))&&TS(w).entries.length===0);
$(w,'#mt-value').value='abc';click(w,'[data-act="mt-save"]');ok('a non-number is refused',/Enter the number you measured/.test(err(w)));
$(w,'#mt-value').value='-5';click(w,'[data-act="mt-save"]');ok('a negative number is refused',/outside what makes sense/.test(err(w)));
$(w,'#mt-value').value='60';$(w,'#mt-date').value=ymd(w,-2);click(w,'[data-act="mt-save"]');ok('a future date is refused',/The date cannot be in the future/.test(err(w)));
$(w,'#mt-date').value='1999-01-01';click(w,'[data-act="mt-save"]');ok('a date before 2000 is refused',/That date is too far back/.test(err(w)));
$(w,'#mt-date').value='';click(w,'[data-act="mt-save"]');ok('a missing date is refused',/Pick a date/.test(err(w))&&TS(w).entries.length===0);
click(w,'[data-act="mt-close"]');ok('Cancel closes the sheet and saves nothing',!has(w,'#mt-value')&&TS(w).entries.length===0);
addM(w,'plank',60,ymd(w,35),'x'.repeat(100));
let E=TS(w).entries;
ok('a valid entry is saved with test, value, unit, date, and a note cut to 80 characters',E.length===1&&E[0].test==='plank'&&E[0].value===60&&E[0].unit==='seconds'&&E[0].date===ymd(w,35)&&E[0].note.length===80&&/Saved\./.test(toastT(w)));
ok('one measurement shows the value and asks for another',/60 secondsMeasured .*\. Measure again to see change/.test(txt(w)));
ok('after four weeks it says how long ago, with no pressure',/Last measured 5 weeks ago\. Retest when you are ready/.test(txt(w)));
addM(w,'plank',75.456,ymd(w,0));
ok('two measurements show first to latest and the plain change, rounded to 2 places',/60 → 75\.46 seconds \(\+15\.46\)/.test(txt(w))&&TS(w).entries[1].value===75.46);
ok('history lists every entry with a Remove button',/History \(2\)/.test(txt(w))&&$$(w,'[data-act="mt-del"]').length===2);
const delId=TS(w).entries[0].id;
click(w,'[data-act="mt-del"][data-id="'+delId+'"]');ok('Remove asks once',TS(w).entries.length===2&&/Tap again to remove/.test(txt(w)));
click(w,'[data-act="mt-del"][data-id="'+delId+'"]');ok('the second tap removes the entry',TS(w).entries.length===1&&/Removed\./.test(toastT(w)));
// units
addM(w,'sit-reach',3,ymd(w,10));ok('pounds users measure in inches',TS(w).entries.slice(-1)[0].unit==='in');
w.localStorage.setItem('ta2-units','kg');w.eval('render()');addM(w,'sit-reach',9,ymd(w,0));
ok('kilogram users measure in cm, and entries in different units are never subtracted',TS(w).entries.slice(-1)[0].unit==='cm'&&/Some entries use a different unit or version of the test, so they are left out of the change/.test(txt(w))&&!/3 → 9/.test(txt(w)));
w.localStorage.setItem('ta2-units','lb');w.eval('render()');
// versions and ranges still apply by hand
click(w,'[data-act="mt-add"][data-test="pushups"]');
ok('a push-up result entered by hand asks which version',$$(w,'[data-act="mt-variant"]').length===3&&/Paced push-ups/.test(sheetT(w)));
$(w,'#mt-value').value='20';click(w,'[data-act="mt-save"]');ok('and is refused without one',/Choose which version you did/.test(err(w)));
click(w,'[data-act="mt-variant"][data-v="knee"]');$(w,'#mt-value').value='95';click(w,'[data-act="mt-save"]');ok('the test range still applies',/0 to 80/.test(err(w)));
$(w,'#mt-value').value='20';click(w,'[data-act="mt-save"]');ok('then it saves with the version',(e=>e.test==='pushups'&&e.variant==='knee'&&e.value===20)(TS(w).entries.slice(-1)[0]));
// ===== your own tests =====
click(w,'[data-act="mt-new"]');
ok('Add your own test asks for a name and a unit',has(w,'#mt-cname')&&has(w,'#mt-cunit'));
click(w,'[data-act="mt-create"]');ok('a test needs a name',/Give the test a name/.test(err(w)));
$(w,'#mt-cname').value='Box jump height';click(w,'[data-act="mt-create"]');ok('and a unit',/Say what it is measured in/.test(err(w)));
$(w,'#mt-cname').value='paced PUSH-UPS';$(w,'#mt-cunit').value='reps';click(w,'[data-act="mt-create"]');
ok('a name already in use is refused, whatever the capitals',/You already have a test with that name/.test(err(w))&&TS(w).custom.length===0);
$(w,'#mt-cname').value='Box jump height';$(w,'#mt-cunit').value='in';click(w,'[data-act="mt-create"]');
const cid=TS(w).custom[0].id;
ok('a new test is saved and the sheet moves on to its first measurement',TS(w).custom.length===1&&/^c-/.test(cid)&&TS(w).custom[0].unit==='in'&&/Box jump height/.test(sheetT(w))&&has(w,'#mt-value'));
$(w,'#mt-value').value='24';click(w,'[data-act="mt-save"]');
ok('its measurements are stored like any other',TS(w).entries.some(e=>e.test===cid&&e.value===24&&e.unit==='in')&&/Box jump height/.test(txt(w)));
click(w,'[data-act="mt-rmtest"][data-test="'+cid+'"]');ok('deleting a test asks once',TS(w).custom.length===1&&/Tap again to delete this test/.test(txt(w)));
click(w,'[data-act="mt-rmtest"][data-test="'+cid+'"]');ok('the second tap deletes the test and its entries',TS(w).custom.length===0&&!TS(w).entries.some(e=>e.test===cid)&&/Test deleted\./.test(toastT(w)));
// chooser, and Escape
w.eval("mSheet.open=true;mSheet.mode='add';mSheet.test=null;render()");
ok('with no test chosen the sheet asks which test',/Which test\?/.test(sheetT(w))&&$$(w,'[data-act="mt-pick"]').length>=10&&!has(w,'#mt-value'));
click(w,'[data-act="mt-pick"][data-test="weight"]');ok('picking one shows its form',/Body weight/.test(sheetT(w))&&has(w,'#mt-value'));
key(w,'Escape');ok('Escape closes the sheet',!has(w,'#mt-value'));
// ===== tests live apart from plans =====
let q=boot(dump(w));makePlan(q);
ok('test results are stored apart from the plan, so building a plan keeps them',TS(q).entries.length===TS(w).entries.length&&!('entries' in PP(q)));
// ===== the Today card =====
go(p,'today');
ok('Today offers the baseline once, quietly, with a way to decline',/Take your baseline, if you like\./.test(txt(p))&&has(p,'[data-act="baseline-dismiss"]')&&has(p,'.ta-panel [data-nav="baseline"]')&&!/missing|\d of \d tests/.test(txt(p)));
ok('Today carries one Your progress link',$$(p,'[data-nav="progress"]').length===1);
click(p,'[data-act="baseline-dismiss"]');
ok('Not now hides it for good',!/Take your baseline/.test(txt(p))&&KV(p,'ta2-baseline-dismissed')==='1');
let r=boot(dump(p),'today');ok('even after a reload',!/Take your baseline/.test(txt(r)));
go(q,'today');ok('it never shows once any measurement exists',!/Take your baseline/.test(txt(q)));
ok('no em dashes on the progress page',!/\u2014/.test(txt(p)+txt(w)+T));
finish([w,p,q,r]);
