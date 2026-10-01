/* The planner workspace: week board, Not scheduled tray, session sheet, exercise picker, guardrail notes, and undo.
   The default plan puts Strength A on Monday, Easy cardio on Wednesday, Strength B on Friday. Equipment in the plan: bodyweight only. */
const {boot,ok,$,$$,has,click,change,input,key,txt,sheetT,toastT,go,dump,PP,KV,makePlan,finish}=require('./harness.js');
const S=(w,id)=>PP(w).sessions[id];
const open=(w,id)=>click(w,'[data-act="opensession"][data-id="'+id+'"]');
const close=w=>click(w,'#sheet-root [data-act="closesession"]');
const picks=w=>$$(w,'#pick-list [data-act="pick-add"]').map(b=>b.dataset.ex);

let w=boot();makePlan(w);go(w,'plan');
const [A,C,B]=[PP(w).days[0][0],PP(w).days[2][0],PP(w).days[4][0]];
// ===== the board =====
ok('the board shows the block and week, seven day rows, and the tray',/Block 1 · week 1 of 8/.test(txt(w))&&$$(w,'.ta-day-row').length===7&&/Not scheduled/.test(txt(w))&&/Nothing waiting/.test(txt(w)));
ok('sessions sit on Monday, Wednesday and Friday, and other days invite a session',$$(w,'.ta-day-row').map(r=>r.querySelectorAll('[data-act="opensession"]').length).join('')==='1010100'&&$$(w,'.ta-day-slot').length>=4);
ok('each card shows type, difficulty, exercise count and minutes',/Strength · Moderate · 8 exercises · about 45 min/.test(txt(w)));
ok('Undo starts disabled, and the plan score links to the review',$(w,'[data-act="undo"]').disabled&&/Plan score \d+ of 100\. See the review/.test(txt(w))&&has(w,'[data-nav="review"]'));
// ===== the sheet: session fields save as they are made =====
open(w,A);
ok('a card opens the session sheet as a dialog',has(w,'#sheet-root [role="dialog"]')&&$(w,'[data-f="name"]').value==='Strength A');
ok('the sheet has no Save button and never uses the commit color',!has(w,'#sheet-root .ta-btn--commit')&&!/\bSave\b/.test(sheetT(w)));
ok('six sections, each with Add exercise',$$(w,'[data-act="pickex"]').map(b=>b.dataset.sec).join(',')==='warmup,skill,main,acc,cond,cool');
change(w,'[data-f="name"]','Legs and push');
ok('renaming saves at once',S(w,A).name==='Legs and push');
change(w,'[data-f="name"]','   ');
ok('a blank name is refused and the old one comes back',S(w,A).name==='Legs and push'&&$(w,'[data-f="name"]').value==='Legs and push'&&/A session needs a name/.test(toastT(w)));
change(w,'[data-f="min"]','3');
ok('minutes below 5 are refused',S(w,A).min===45&&$(w,'[data-f="min"]').value==='45'&&/between 5 and 240/.test(toastT(w)));
change(w,'[data-f="min"]','300');ok('minutes above 240 are refused',S(w,A).min===45);
change(w,'[data-f="min"]','60');ok('valid minutes are saved as a number',S(w,A).min===60);
change(w,'[data-f="notes"]','Bring a band');ok('notes are saved',S(w,A).notes==='Bring a band');
click(w,'[data-act="s-type"][data-v="mobility"]');ok('type chips change the type',S(w,A).type==='mobility'&&$(w,'[data-act="s-type"][data-v="mobility"]').getAttribute('aria-pressed')==='true');
click(w,'[data-act="s-type"][data-v="strength"]');
click(w,'[data-act="s-int"][data-v="hard"]');ok('difficulty chips change how hard it is',S(w,A).int==='hard');
// ===== moving a session with day chips =====
click(w,'[data-act="s-day"][data-v="1"]');
ok('a day chip moves the session',PP(w).days[1].join()===A&&PP(w).days[0].length===0);
click(w,'[data-act="s-day"][data-v="-1"]');
ok('Not scheduled moves it to the tray',PP(w).tray.join()===A&&PP(w).days[1].length===0);
click(w,'[data-act="s-day"][data-v="0"]');
ok('and back onto a day',PP(w).days[0].join()===A&&PP(w).tray.length===0);
// ===== exercise rows =====
const mainIds=()=>S(w,A).items.main.map(i=>i.id);
const m0=mainIds()[0], m1=mainIds()[1];
change(w,'[data-itf="sets"][data-item="'+m0+'"]','0');
ok('sets of 0 are refused with a plain sentence',S(w,A).items.main[0].sets==='2'&&/whole number from 1 to 20/.test(toastT(w))&&$(w,'[data-itf="sets"][data-item="'+m0+'"]').value==='2');
change(w,'[data-itf="sets"][data-item="'+m0+'"]','25');ok('sets above 20 are refused',S(w,A).items.main[0].sets==='2');
change(w,'[data-itf="sets"][data-item="'+m0+'"]','4.7');ok('a decimal is cut to a whole number',S(w,A).items.main[0].sets==='4'&&$(w,'[data-itf="sets"][data-item="'+m0+'"]').value==='4');
change(w,'[data-itf="reps"][data-item="'+m0+'"]','12-15');change(w,'[data-itf="eff"][data-item="'+m0+'"]','1 rep left');change(w,'[data-itf="rest"][data-item="'+m0+'"]','2 min');
ok('reps, effort and rest save as typed',(i=>i.reps==='12-15'&&i.eff==='1 rep left'&&i.rest==='2 min')(S(w,A).items.main[0]));
change(w,'[data-itf="name"][data-item="'+m0+'"]','  ');
ok('a blank exercise name is refused',S(w,A).items.main[0].name==='Bodyweight squat'&&/An exercise needs a name/.test(toastT(w)));
ok('the first row cannot move up and the last cannot move down',$(w,'[data-act="itemup"][data-item="'+m0+'"]').disabled&&$(w,'[data-act="itemdown"][data-item="'+mainIds()[3]+'"]').disabled);
click(w,'[data-act="itemdown"][data-item="'+m0+'"]');
ok('move down swaps with the next row',mainIds()[0]===m1&&mainIds()[1]===m0);
click(w,'[data-act="itemup"][data-item="'+m0+'"]');ok('move up swaps back',mainIds()[0]===m0);
click(w,'[data-act="itemrm"][data-item="'+m1+'"]');ok('remove deletes the row',mainIds().length===3&&mainIds().indexOf(m1)<0);
// ===== the picker =====
click(w,'[data-act="pickex"][data-sec="main"]');
ok('Add exercise opens the picker inside the same sheet',/Add to main work/.test(sheetT(w))&&has(w,'#pick-q')&&has(w,'#pick-free'));
const libMain=w.eval('LIB.filter(x=>x.sec==="main").map(x=>x.id)'), libMainBW=w.eval('LIB.filter(x=>x.sec==="main"&&x.eq.indexOf("Bodyweight")>-1).map(x=>x.id)');
ok('it starts filtered to the section and to equipment in the plan',picks(w).join()===libMainBW.join()&&libMainBW.length>0&&libMainBW.length<libMain.length);
click(w,'[data-act="pick-mine"]');ok('turning off My equipment shows the whole section, 60 at a time',picks(w).join()===libMain.slice(0,60).join());
click(w,'[data-act="pick-all"]');ok('turning off the section chip widens the list to every section',picks(w).length===60&&new RegExp('Showing 60 of '+w.eval('LIB.length')).test($(w,'#pick-list').textContent));
click(w,'[data-act="pick-mine"]');click(w,'[data-act="pick-all"]');
ok('the library has several hundred exercises',w.eval('LIB.length')>370);
input(w,'#pick-q','leg extension');click(w,'[data-act="pick-mine"]');
ok('search finds imported exercises by name',picks(w).some(id=>/^fx-/.test(id)));
input(w,'#pick-q','');click(w,'[data-act="pick-mine"]');
click(w,'[data-act="pick-mine"]');click(w,'[data-act="pick-all"]');
ok('a long list is cut at 60 rows and says how many more there are',picks(w).length===60&&/Showing 60 of \d+\. Search or pick a muscle to narrow it/.test($(w,'#pick-list').textContent));
click(w,'[data-act="pick-muscle"][data-v="biceps"]');
ok('a muscle chip filters to exercises that mainly train it',picks(w).length>0&&picks(w).every(id=>w.eval('LIBMAP["'+id+'"].pm.indexOf("biceps")')>-1));
click(w,'[data-act="pick-muscle"][data-v="biceps"]');
input(w,'#pick-q','press bench');
ok('search matches words in any order',picks(w).indexOf('bench')>-1);
input(w,'#pick-q','hip and shoulder');
ok('an exercise with no muscle data says it is not counted yet',/Not counted yet/.test($(w,'#pick-list').textContent));
input(w,'#pick-q','bench');
ok('rows show the main muscles where known',/Chest/.test($(w,'#pick-list').textContent));
input(w,'#pick-q','');click(w,'[data-act="pick-all"]');click(w,'[data-act="pick-mine"]');
input(w,'#pick-q','row');
ok('search matches names across sections, still within my equipment',picks(w).join()==='invrow');
input(w,'#pick-q','zzzz');ok('no match says what to do next',/Nothing matches\. Turn off a filter, or add your own below/.test($(w,'#pick-list').textContent));
input(w,'#pick-q','row');click(w,'[data-act="pick-add"][data-ex="invrow"]');
ok('picking adds the exercise with its library defaults and returns to the session',(i=>i.ex==='invrow'&&i.name==='Inverted row'&&i.sets==='3'&&i.reps==='8-12'&&i.eff==='2 reps left'&&i.rest==='90 s')(S(w,A).items.main.slice(-1)[0])&&/Inverted row added/.test(toastT(w))&&has(w,'[data-f="name"]'));
click(w,'[data-act="pickex"][data-sec="acc"]');click(w,'[data-act="pick-free"]');
ok('adding your own with no name is refused',/Type a name first/.test(toastT(w))&&S(w,A).items.acc.length===1);
$(w,'#pick-free').value='Copenhagen plank';click(w,'[data-act="pick-free"]');
ok('naming your own adds it with no library link',(i=>i.ex===null&&i.name==='Copenhagen plank'&&i.sets==='3')(S(w,A).items.acc.slice(-1)[0]));
click(w,'[data-act="pickex"][data-sec="main"]');click(w,'[data-act="pickback"]');ok('Back leaves the picker without adding',has(w,'[data-f="name"]')&&!has(w,'#pick-q'));
click(w,'[data-act="pickex"][data-sec="main"]');key(w,'Escape');
ok('Escape closes the picker first',has(w,'[data-f="name"]')&&!has(w,'#pick-q'));
key(w,'Escape');ok('then the sheet',!has(w,'#sheet-root [role="dialog"]'));
// ===== guardrail notes: they say what is true and never block =====
open(w,A);
ok('a hard session with no hard neighbors has no hard-day note',!/Another hard session/.test(sheetT(w)));
click(w,'[data-act="pickex"][data-sec="main"]');click(w,'[data-act="pick-mine"]');click(w,'[data-act="pick-add"][data-ex="bench"]');
ok('equipment outside the plan is noted, not blocked',/Uses equipment that is not in your plan: Barbell\. That is fine if you have it/.test(sheetT(w))&&S(w,A).items.main.some(i=>i.ex==='bench'));
S(w,A).items.warmup.map(i=>i.id).forEach(id=>click(w,'[data-act="itemrm"][data-item="'+id+'"]'));
ok('a strength session with no warm-up gets a note',/No warm-up yet\. Optional/.test(sheetT(w)));
close(w);open(w,C);click(w,'[data-act="s-int"][data-v="hard"]');click(w,'[data-act="s-day"][data-v="1"]');
ok('two hard sessions on neighboring days get a note',/Another hard session is on a neighboring day/.test(sheetT(w)));
ok('notes sit in one quiet status panel and disable nothing',has(w,'#sheet-root [role="status"]')&&$$(w,'#sheet-root button[disabled]').every(b=>/item(up|down)/.test(b.dataset.act)));
click(w,'[data-act="s-day"][data-v="2"]');click(w,'[data-act="s-int"][data-v="easy"]');close(w);
// ===== add, duplicate, delete =====
click(w,'[data-act="addsession"]');
ok('Add a session offers five types, empty or suggested (recovery is empty only)',$$(w,'[data-act="newsess"][data-how="empty"]').length===5&&$$(w,'[data-act="newsess"][data-how="suggest"]').length===4&&!has(w,'[data-act="newsess"][data-type="recovery"][data-how="suggest"]'));
let before=Object.keys(PP(w).sessions);
click(w,'[data-act="newsess"][data-type="recovery"][data-how="empty"]');
let nid=Object.keys(PP(w).sessions).filter(k=>before.indexOf(k)<0)[0];
ok('an empty session lands in Not scheduled, 40 minutes, and opens for editing',PP(w).tray.join()===nid&&S(w,nid).min===40&&S(w,nid).name==='Recovery'&&S(w,nid).int==='easy'&&$(w,'[data-f="name"]').value==='Recovery');
ok('an empty session says so',/This session is empty\. Add an exercise before you start it/.test(sheetT(w)));
close(w);click(w,'[data-act="addsession"]');before=Object.keys(PP(w).sessions);
click(w,'[data-act="newsess"][data-type="strength"][data-how="suggest"]');
const sug=Object.keys(PP(w).sessions).filter(k=>before.indexOf(k)<0)[0];
ok('a suggested session arrives with exercises',S(w,sug).items.main.length>=3&&S(w,sug).type==='strength'&&PP(w).tray.indexOf(sug)>-1);
click(w,'[data-act="s-dup"]');
const dupId=Object.keys(PP(w).sessions).filter(k=>before.indexOf(k)<0&&k!==sug)[0];
ok('Duplicate makes a copy in Not scheduled with its own ids and opens it',S(w,dupId).name===S(w,sug).name+' copy'&&PP(w).tray.indexOf(dupId)>-1&&S(w,dupId).items.main[0].id!==S(w,sug).items.main[0].id&&$(w,'[data-f="name"]').value===S(w,dupId).name);
// deleting keeps history
const withLog=PP(w);withLog.log=[{sessionId:dupId,dayIdx:-1,date:new Date().toISOString(),week:1,block:1,name:'x',dur:60,sets:[]}];w.localStorage.setItem('ta2-practice-plan',JSON.stringify(withLog));
click(w,'[data-act="s-del"]');
ok('Delete asks once',!!S(w,dupId)&&/Tap again to delete/.test(sheetT(w)));
click(w,'[data-act="s-del"]');
ok('the second tap deletes the session and closes the sheet',!S(w,dupId)&&PP(w).tray.indexOf(dupId)<0&&!has(w,'#sheet-root [role="dialog"]')&&/Session deleted\. Undo is on the week board/.test(toastT(w)));
ok('past logs are kept when a session is deleted',PP(w).log.length===1);
// ===== undo =====
ok('Undo is enabled once something changed',!$(w,'[data-act="undo"]').disabled);
click(w,'[data-act="undo"]');ok('Undo brings a deleted session back',!!S(w,dupId)&&/Undone/.test(toastT(w)));
let u=boot(dump(w),'plan');
ok('undo history does not survive a reload',$(u,'[data-act="undo"]').disabled);
open(u,B);for(let i=1;i<=32;i++) change(u,'[data-f="name"]','Name '+i);close(u);
for(let i=0;i<30;i++) click(u,'[data-act="undo"]');
ok('undo goes back 30 steps and no further',S(u,B).name==='Name 2'&&$(u,'[data-act="undo"]').disabled);
// ===== drag and drop (a bonus on computers) =====
const drag=(z,id,day)=>{const card=$(z,'[data-drag-session="'+id+'"]');const ev=new z.Event('dragstart',{bubbles:true});ev.dataTransfer={setData(){},effectAllowed:''};card.dispatchEvent(ev);
 const zone=day<0?$$(z,'[data-drop-day="-1"]')[0]:$$(z,'.ta-day-row')[day];const dv=new z.Event('drop',{bubbles:true,cancelable:true});zone.dispatchEvent(dv);};
drag(u,B,5);ok('dragging a card to another day moves it',PP(u).days[5].join()===B&&PP(u).days[4].length===0);
drag(u,B,-1);ok('dragging to Not scheduled moves it to the tray',PP(u).tray.indexOf(B)>-1&&PP(u).days[5].length===0);
click(u,'[data-act="undo"]');ok('a drag can be undone',PP(u).days[5].join()===B);
// ===== keyboard =====
const card=$(u,'[data-act="opensession"][data-id="'+B+'"]');
ok('session cards are focusable buttons',card.getAttribute('role')==='button'&&card.getAttribute('tabindex')==='0');
key(u,'Enter',card);ok('Enter on a card opens it',has(u,'#sheet-root [role="dialog"]'));
key(u,'Escape');key(u,' ',$(u,'[data-act="opensession"][data-id="'+B+'"]'));ok('Space on a card opens it',has(u,'#sheet-root [role="dialog"]'));
// ===== a blank plan =====
let e=boot();go(e,'start');click(e,'[data-act="start-blank"]');
ok('Start from scratch goes through the gate with blank-plan copy',/Start a blank plan\./.test(sheetT(e))&&/Nothing is scheduled for you/.test(sheetT(e))&&has(e,'[data-act="commitblank"]'));
click(e,'[data-act="closegate"]');ok('Not now closes the gate and creates nothing',KV(e,'ta2-practice-plan')===null&&!has(e,'[data-act="commitblank"]'));
click(e,'[data-act="start-blank"]');click(e,'[data-act="commitblank"]');
ok('a blank plan has no sessions and opens the week board',Object.keys(PP(e).sessions).length===0&&PP(e).block===1&&PP(e).mode==='week'&&e.location.hash==='#plan'&&/This plan is blank\./.test(txt(e))&&KV(e,'ta2-committed')==='1');
ok('with no plates and nothing scheduled there is no score yet',!/Plan score/.test(txt(e))&&KV(e,'ta2-draft-plan')===null);
ok('no em dashes on the board or in the sheet',!/\u2014/.test(txt(w)+txt(e)+sheetT(u)));
finish([w,u,e]);
