import { S, ctx } from './context.js';
import { watchOtherTabs } from '../storage/boot.js';
import { clearT, initTest, soundOn, tBegin, tFinish, tFinishOls, tStart, tTick } from './baseline-tests.js';
import { reviewIsDue } from './block-review.js';
import { currentTheme, setTheme } from './chrome.js';
import { COMMIT_KEY, allTests, goalPlates, isCommitted, latestEntry, loadDismissed, loadPlan, loadPractice, loadPrefs, loadTests, markLensChosen, markStartChoice, mutate, ppLoad, savePlan, savePractice, saveTests, testById, testUnit, toggleFocused, undoLast, unitPref } from './data-access.js';
import { LASTBACKUP_KEY, applyBackup, backupStatus, exportPayload, parseBackup, savedLineText } from './data-sheet.js';
import { endGym, finishGym, gym, gymSession, gymSync, gymTick, itemKey, numOrNull, releaseWake, requestWake, resetPrefill, restoreGym, saveGym, setKind, startGymTimers } from './gym.js';
import { toast, todayStr } from './html.js';
import { applyIntake, moveGoal } from './plan-start.js';
import { mSheet } from './progress-page.js';
import { render } from './router.js';
import { openSheet, pickListHTML, sheet } from './session-sheet.js';
import { wireWeekDrag } from './week-board.js';
import { atlasState, atlasTableHTML } from '../atlas/atlas-home.js';
import { PLATES, byName, byNo } from '../data/atlas.js';
import { LIB, LIBMAP } from '../data/library.js';
import { WORDS, coverage, enso, seal } from '../design/motifs.js';
import { T_RANGE, applyBaselineStrength, baselineProfile, keyTests } from '../engine/baseline.js';
import { BLOCK_WEEKS, SECMAP, SECTIONS, TYPES } from '../engine/constants.js';
import { parseFreeText } from '../engine/intake.js';
import { buildPracticePlan, newItem, newSession, suggestSession, uid } from '../engine/plan-builder.js';
import { buildSuggestions, reviewCompute } from '../engine/review.js';
import { detach, findItem, flatItems, isRot, itemCount, perWeek, placeSession, restSeconds, rotAdd, rotIds, rotRemove, setsOf } from '../engine/schedule.js';

import { actions as actions0 } from './actions/atlas.js';
import { actions as actions1 } from './actions/baseline.js';
import { actions as actions2 } from './actions/block-review.js';
import { actions as actions3 } from './actions/board.js';
import { actions as actions4 } from './actions/data.js';
import { actions as actions5 } from './actions/draft.js';
import { actions as actions6 } from './actions/gym.js';
import { actions as actions7 } from './actions/plan-start.js';
import { actions as actions8 } from './actions/progress.js';
import { actions as actions9 } from './actions/review.js';
import { actions as actions10 } from './actions/session.js';

/* One table per screen, merged. A click on [data-act="name"] runs ACTIONS[name]. */
const ACTIONS = Object.assign({}, actions0, actions1, actions2, actions3, actions4, actions5, actions6, actions7, actions8, actions9, actions10);

/* Everything that happens once, at start, in the order the original file ran it. */
export function startApp(LS, store, deps, reload){
 ctx.LS=LS; ctx.store=store; ctx.deps=deps; ctx.reload=reload;

 window.TrainingAtlas={enso:enso,coverage:coverage,seal:seal,evidenceWords:WORDS};
  PLATES.forEach(function(p){byNo[p.no]=p;});
  PLATES.forEach(function(p){byName[p.name]=p;});
 S.PLAN=loadPlan();
 S.lastIntakeSkipped=0;
 S.current={view:'atlas'};
 S.gateOpen=false; S.gateMode=null;
 S.stampQueue=null;
  LIB.forEach(x=>{LIBMAP[x.id]=x;});
  SECTIONS.forEach(s=>{SECMAP[s.k]=s;});
 S.sessionBackCached=null;
 S.sheetAnim=false;
 S.undoStack=[];
 S.tRun={id:null,phase:'brief',variant:null,leg:null,timer:null,err:'',count:null,value:null,olsTries:0,olsPass:null,seq:false,saved:null};
 S.tSafetyOpen=false; S.tSafetyThen=null;
 S.actx=null;


 S.wakeSentinel=null;
 S.loggedSets=0;
 S.dataOpen=false; S.restoreArmed=false;
 S.startMode=null;
 S.qState={goals:[],days:3,minutes:40,equip:[]};
 S.testFull=false;

 document.addEventListener('click',function(e){
  var qgoal=e.target.closest('[data-q-goal]');
  if(qgoal){ var n=qgoal.dataset.qGoal, i=S.qState.goals.indexOf(n); if(i>-1) S.qState.goals.splice(i,1); else if(S.qState.goals.length<5) S.qState.goals.push(n); else { toast('Five is the most. Remove one first.'); return; } render(); return; }
  var qdays=e.target.closest('[data-q-days]');
  if(qdays){ S.qState.days=+qdays.dataset.qDays; render(); return; }
  var qmin=e.target.closest('[data-q-min]');
  if(qmin){ S.qState.minutes=+qmin.dataset.qMin; render(); return; }
  var qequip=e.target.closest('[data-q-equip]');
  if(qequip){ var en=qequip.dataset.qEquip, ei=S.qState.equip.indexOf(en); if(ei>-1) S.qState.equip.splice(ei,1); else S.qState.equip.push(en); render(); return; }
  var nav=e.target.closest('[data-nav]');
  if(nav){ e.preventDefault(); S.startMode=null; location.hash=nav.dataset.nav; render(); window.scrollTo(0,0); return; }
  var open=e.target.closest('[data-open]');
  if(open){ location.hash='plate:'+open.dataset.open; render(); window.scrollTo(0,0); return; }
  var showall=e.target.closest('[data-showall]');
  if(showall){ atlasState.shown[showall.dataset.showall]=!atlasState.shown[showall.dataset.showall]; render(); return; }
  var tab=e.target.closest('[data-tab]');
  if(tab){ atlasState.tab=tab.dataset.tab; render(); return; }
  var lens=e.target.closest('[data-lens]');
  if(lens){ atlasState.lens=lens.dataset.lens; markLensChosen(); render(); return; }
  var act=e.target.closest('[data-act]');
  if(act){
   var a=act.dataset.act;
   var fn=ACTIONS[a]; if(fn){ fn(act,a,e); return; }
  }
 });

 document.addEventListener('change',function(e){
  var t=e.target; if(!t||!t.dataset) return;
  if(t.dataset.f){
   var f=t.dataset.f, v=t.value, sid=sheet.id;
   if(f==='name'){ v=v.trim(); if(!v){ toast('A session needs a name.'); t.value=(ppLoad().sessions[sid]||{}).name||''; return; } }
   if(f==='min'){ var n=parseInt(v,10); if(isNaN(n)||n<5||n>240){ toast('Minutes must be between 5 and 240.'); t.value=(ppLoad().sessions[sid]||{}).min||''; return; } v=n; }
   mutate(function(pp){ var ss=pp.sessions[sid]; if(ss) ss[f]=v; }); return;
  }
  if(t.dataset.itf){
   var k=t.dataset.itf, val=t.value, iid=t.dataset.item, sid2=sheet.id;
   if(k==='sets'){ var m=parseInt(val,10); if(isNaN(m)||m<1||m>20){ toast('Sets must be a whole number from 1 to 20.'); var cur=findItem(ppLoad().sessions[sid2],iid); t.value=cur?cur.item.sets:''; return; } val=String(m); t.value=val; }
   if(k==='name'){ val=val.trim(); if(!val){ toast('An exercise needs a name.'); var cur2=findItem(ppLoad().sessions[sid2],iid); t.value=cur2?cur2.item.name:''; return; } }
   mutate(function(pp){ var ss=pp.sessions[sid2]; if(!ss) return; var fi=findItem(ss,iid); if(fi) fi.item[k]=val; }); return;
  }
  if(e.target&&e.target.id==='backup-file'){
   var f=e.target.files&&e.target.files[0]; if(!f) return;
   if(f.size>3000000){ backupStatus('That file is too large to be a backup.',true); return; }
   var fr=new FileReader();
   fr.onload=function(){ var tb=document.getElementById('backup-text'); if(tb) tb.value=String(fr.result||''); S.restoreArmed=false; backupStatus('Backup loaded. Tap Restore from text to replace the plan on this device.'); };
   fr.onerror=function(){ backupStatus('Could not read that file.',true); };
   fr.readAsText(f);
  }
 });

 document.addEventListener('input',function(e){
  if(e.target.id==='gym-load'){ gym.load=e.target.value; saveGym(); return; }
  if(e.target.id==='gym-reps'){ gym.reps=e.target.value; saveGym(); return; }
  if(e.target.id==='backup-text'){ S.restoreArmed=false; return; }
  if(e.target.id==='pick-q'){ sheet.q=e.target.value; var pl=document.getElementById('pick-list'); if(pl) pl.innerHTML=pickListHTML(); return; }
  if(e.target.id==='q-desktop'||e.target.id==='q-phone'){
   atlasState.q=e.target.value;
   var tbl=document.getElementById('atlas-table');
   if(tbl) tbl.innerHTML=atlasTableHTML();
  }
 });

 window.addEventListener('hashchange',render);

 document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){
   if(S.dataOpen){ S.dataOpen=false; render(); return; }
   if(S.tSafetyOpen){ S.tSafetyOpen=false; S.tSafetyThen=null; render(); return; }
   if(mSheet.open){ mSheet.open=false; render(); return; }
   if(sheet.open){ if(sheet.mode==='pick') sheet.mode='edit'; else sheet.open=false; render(); return; }
   if(S.gateOpen){ S.gateOpen=false; S.gateMode=null; render(); return; }
  }
  if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.matches&&e.target.matches('[role="button"][data-act]')){ e.preventDefault(); e.target.click(); }
 });

 document.addEventListener('visibilitychange',function(){
  if(document.visibilityState==='visible'&&gym.sid){ gymSync(); requestWake(); var ap=document.getElementById('app'); if(ap&&ap.querySelector('.ta-gym')) render(); }
 });

 wireWeekDrag();

 restoreGym();

 render();

 ctx.store.onChange(function(){ var el=document.getElementById('save-line'); if(el){ var t=savedLineText(); if(el.textContent!==t) el.textContent=t; } });

 document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden') ctx.store.flush(); });

 window.addEventListener('pagehide',function(){ ctx.store.flush(); });

 watchOtherTabs(window,ctx.store,function(){ if(ctx.reload) ctx.reload().then(function(){ S.PLAN=loadPlan(); render(); }); });

/* ===== Test hooks (test build only; removed from the real build) ===== */
 if (typeof __TA_TEST__ !== 'undefined' && __TA_TEST__) {
   window.__ta = { legacy: ctx.LS, store: ctx.store };
   const hooks = {
     render: [() => render], tTick: [() => tTick], gymTick: [() => gymTick], gymSession: [() => gymSession],
     keyTests: [() => keyTests], savePlan: [() => savePlan], reviewCompute: [() => reviewCompute], ppLoad: [() => ppLoad],
     parseFreeText: [() => parseFreeText],
     tRun: [() => S.tRun], mSheet: [() => mSheet], gym: [() => gym],
     LIB: [() => LIB], LIBMAP: [() => LIBMAP], PLATES: [() => PLATES], byNo: [() => byNo], byName: [() => byName],
     PLAN: [() => S.PLAN, v => { S.PLAN = v; }], dataOpen: [() => S.dataOpen, v => { S.dataOpen = v; }]
   };
   for (const name of Object.keys(hooks)) {
     const [get, set] = hooks[name];
     Object.defineProperty(window, name, { configurable: true, get, set: set || (() => { throw new Error(name + ' is read-only from tests'); }) });
   }
 }
}
