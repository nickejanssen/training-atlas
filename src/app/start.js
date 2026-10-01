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
   if(a==='theme'){ setTheme(currentTheme()==='dark'?'light':'dark'); render(); return; }
   if(a==='toggleplan'){
    var no=act.dataset.no, added=toggleFocused(no);
    render();
    if(added){ S.stampQueue=no; toast('Added to your draft plan.'); }
    else toast('Removed from your draft plan.');
    return;
   }
   if(a==='share'){
    var url=location.origin+location.pathname+'#plate:'+act.dataset.no;
    if(navigator.clipboard) navigator.clipboard.writeText(url).then(function(){toast('Link copied.');});
    else toast(url);
    return;
   }
   if(a==='set-mode'){
    var mv=act.dataset.v;
    mutate(function(pp){
     if(mv==='rotation'){
      if(!Array.isArray(pp.cycle)||!rotIds(pp).length){ pp.cycle=[]; for(var d=0;d<7;d++){ (pp.days[d]||[]).forEach(function(id){ if(pp.sessions[id]) pp.cycle.push(id); }); } }
      if(!pp.perWeek){ var nd=0; for(var e=0;e<7;e++){ if((pp.days[e]||[]).length) nd++; } pp.perWeek=Math.max(1,Math.min(7,nd||3)); }
      pp.cursor=pp.cursor||0;
     }
     pp.mode=mv;
    });
    render(); return;
   }
   if(a==='rot-up'||a==='rot-down'){
    var rid=act.dataset.id;
    mutate(function(pp){ var ids=rotIds(pp), i=ids.indexOf(rid), j=i+(a==='rot-up'?-1:1); if(i<0||j<0||j>=ids.length) return; var cur=ids[(pp.cursor||0)%ids.length]; var t=ids[j]; ids[j]=ids[i]; ids[i]=t; pp.cycle=ids; pp.cursor=ids.indexOf(cur); });
    render(); return;
   }
   if(a==='rot-remove'){ var rr=act.dataset.id; mutate(function(pp){ var ids=rotIds(pp), cur=ids[(pp.cursor||0)%Math.max(1,ids.length)]; rotRemove(pp,rr); var ni=rotIds(pp); pp.cursor=Math.max(0,ni.indexOf(cur)); }); render(); return; }
   if(a==='rot-add'){ var ra=act.dataset.id; mutate(function(pp){ rotAdd(pp,ra); }); render(); return; }
   if(a==='pw-inc'||a==='pw-dec'){ mutate(function(pp){ pp.perWeek=Math.max(1,Math.min(7,perWeek(pp)+(a==='pw-inc'?1:-1))); }); render(); return; }
   if(a==='rot-skip'){ mutate(function(pp){ var ids=rotIds(pp); if(ids.length) pp.cursor=((pp.cursor||0)+1)%ids.length; }); render(); return; }
   if(a==='s-rot'){ var sr2=sheet.id, want=act.dataset.v==='1'; mutate(function(pp){ if(want) rotAdd(pp,sr2); else rotRemove(pp,sr2); }); render(); return; }
   if(a==='q-next'){ S.qState.step=2; render(); window.scrollTo(0,0); return; }
   if(a==='q-back'){ S.qState.step=1; render(); window.scrollTo(0,0); return; }
   if(a==='q-up'||a==='q-down'){ var qi=S.qState.goals.indexOf(act.dataset.name), qj=qi+(a==='q-up'?-1:1); if(qi>-1&&qj>=0&&qj<S.qState.goals.length){ var qt=S.qState.goals[qj]; S.qState.goals[qj]=S.qState.goals[qi]; S.qState.goals[qi]=qt; } render(); return; }
   if(a==='q-remove'){ var qr=S.qState.goals.indexOf(act.dataset.name); if(qr>-1) S.qState.goals.splice(qr,1); render(); return; }
   if(a==='goalrm'){ var gno=act.dataset.no; S.PLAN=S.PLAN.filter(function(n){return n!==gno;}); savePlan(S.PLAN); render(); return; }
   if(a==='goalup'||a==='goaldown'){ if(moveGoal(act.dataset.no,a==='goalup'?-1:1)) render(); return; }
   if(a==='replan-keep'){
    var blk=0;
    mutate(function(pp){ pp.block=(pp.block||1)+1; blk=pp.block; pp.createdAt=new Date().toISOString(); pp.cursor=0; });
    S.sessionBackCached=null; location.hash='today'; render(); toast('Block '+blk+' started. Your sessions are unchanged.'); return;
   }
   if(a==='replan-rebuild'){
    var old=loadPractice(), np=buildPracticePlan(S.PLAN.slice());
    if(old){
     ctx.LS.setItem('ta2-previous-week',JSON.stringify({days:old.days,sessions:old.sessions,tray:old.tray||[],mode:old.mode||'week',cycle:old.cycle||[],perWeek:old.perWeek||0}));
     np.log=old.log||[]; np.block=(old.block||1)+1;
    }
    savePractice(np); S.sessionBackCached=null; location.hash='today'; render(); toast('New block built from your plates. Your old week is saved.'); return;
   }
   if(a==='restore-prev'){
    var raw=ctx.LS.getItem('ta2-previous-week'), pv=null; try{ pv=JSON.parse(raw); }catch(err){}
    if(pv&&pv.sessions&&pv.days){ mutate(function(pp){ pp.days=pv.days; pp.sessions=pv.sessions; pp.tray=pv.tray||[]; pp.mode=pv.mode||'week'; pp.cycle=pv.cycle||[]; pp.perWeek=pv.perWeek||0; pp.cursor=0; }); ctx.LS.removeItem('ta2-previous-week'); render(); toast('Previous week restored.'); }
    else { ctx.LS.removeItem('ta2-previous-week'); render(); }
    return;
   }
   if(a==='drop-prev'){ ctx.LS.removeItem('ta2-previous-week'); render(); return; }
   if(a==='baseline-dismiss'){ ctx.LS.setItem('ta2-baseline-dismissed','1'); render(); return; }
   if(a==='mt-add'){ if(act.dataset.test==='whtr'){ initTest('whtr'); location.hash='test:whtr'; render(); return; } mSheet.open=true; mSheet.mode='add'; mSheet.test=act.dataset.test||null; mSheet.err=''; var lt=mSheet.test&&latestEntry(mSheet.test); mSheet.variant=lt&&lt.variant&&lt.variant!=='legacy'?lt.variant:null; mSheet.pass=null; render(); return; }
   if(a==='mt-variant'){ mSheet.variant=act.dataset.v; render(); return; }
   if(a==='mt-pass'){ mSheet.pass=act.dataset.v==='1'; render(); return; }
   if(a==='mt-new'){ mSheet.open=true; mSheet.mode='custom'; mSheet.err=''; render(); return; }
   if(a==='mt-close'){ mSheet.open=false; mSheet.err=''; render(); return; }
   if(a==='mt-pick'){ if(act.dataset.test==='whtr'){ mSheet.open=false; initTest('whtr'); location.hash='test:whtr'; render(); return; } mSheet.test=act.dataset.test; mSheet.err=''; mSheet.variant=null; mSheet.pass=null; render(); return; }
   if(a==='mt-save'){
    var mt=testById(mSheet.test); if(!mt) return;
    var vv=(document.getElementById('mt-value').value||'').trim(), dd=(document.getElementById('mt-date').value||'').trim(), nn=(document.getElementById('mt-note').value||'').trim().slice(0,80);
    var num=parseFloat(vv), err='';
    if(!vv||isNaN(num)||!/^-?\d*\.?\d+$/.test(vv)) err='Enter the number you measured.';
    else if(num<0||num>100000) err='That number is outside what makes sense. Check it and try again.';
    else if(!/^\d{4}-\d{2}-\d{2}$/.test(dd)||isNaN(new Date(dd+'T00:00:00').getTime())) err='Pick a date.';
    else if(dd>todayStr()) err='The date cannot be in the future.';
    else if(dd<'2000-01-01') err='That date is too far back.';
    else if(mt.variants&&!mSheet.variant) err='Choose which version you did.';
    else if(mt.guided==='ols'&&mSheet.pass===null) err='Say whether you held one leg for 10 seconds.';
    else if(T_RANGE[mt.id]&&(num<T_RANGE[mt.id][0]||num>T_RANGE[mt.id][1])) err='That number is outside what this test allows ('+T_RANGE[mt.id][0]+' to '+T_RANGE[mt.id][1]+').';
    if(err){ mSheet.err=err; var er=document.getElementById('mt-err'); if(er) er.textContent=err; return; }
    var tt=loadTests(); var ne={id:uid(),test:mt.id,date:dd,value:Math.round(num*100)/100,unit:testUnit(mt),note:nn}; if(mt.variants) ne.variant=mSheet.variant; if(mt.guided==='ols') ne.pass=mSheet.pass; tt.entries.push(ne); saveTests(tt);
    mSheet.open=false; mSheet.err=''; render(); toast('Saved.'); return;
   }
   if(a==='mt-create'){
    var cn=(document.getElementById('mt-cname').value||'').trim(), cu=(document.getElementById('mt-cunit').value||'').trim(), cerr='';
    if(!cn) cerr='Give the test a name.'; else if(!cu) cerr='Say what it is measured in.'; else if(allTests().some(function(x){return x.name.toLowerCase()===cn.toLowerCase();})) cerr='You already have a test with that name.';
    if(cerr){ mSheet.err=cerr; var ce=document.getElementById('mt-err'); if(ce) ce.textContent=cerr; return; }
    var t2=loadTests(); var nid='c-'+uid(); t2.custom.push({id:nid,name:cn.slice(0,40),unit:cu.slice(0,12)}); saveTests(t2);
    mSheet.mode='add'; mSheet.test=nid; mSheet.err=''; render(); return;
   }
   if(a==='mt-del'){
    var did=act.dataset.id;
    if(mSheet.delId!==did){ mSheet.delId=did; render(); return; }
    var t3=loadTests(); t3.entries=t3.entries.filter(function(e){return e.id!==did;}); saveTests(t3); mSheet.delId=null; render(); toast('Removed.'); return;
   }
   if(a==='mt-rmtest'){
    var rid=act.dataset.test;
    if(mSheet.delTest!==rid){ mSheet.delTest=rid; render(); return; }
    var t4=loadTests(); t4.custom=t4.custom.filter(function(c){return c.id!==rid;}); t4.entries=t4.entries.filter(function(e){return e.test!==rid;}); saveTests(t4); mSheet.delTest=null; render(); toast('Test deleted.'); return;
   }
   if(a==='t-open'){ S.tRun.seq=S.current.view==='baseline'||S.tRun.seq; initTest(act.dataset.id); location.hash='test:'+act.dataset.id; render(); window.scrollTo(0,0); return; }
   if(a==='t-next'){ S.tRun.seq=true; initTest(act.dataset.id); location.hash='test:'+act.dataset.id; render(); window.scrollTo(0,0); return; }
   if(a==='t-variant'){ S.tRun.variant=act.dataset.v; S.tRun.err=''; render(); return; }
   if(a==='t-leg'){ S.tRun.leg=act.dataset.v; S.tRun.err=''; render(); return; }
   if(a==='t-sound'){ ctx.LS.setItem('ta2-test-sound',soundOn()?'0':'1'); render(); return; }
   if(a==='t-safety'){ S.tSafetyOpen=true; S.tSafetyThen=null; render(); return; }
   if(a==='t-safety-close'){ S.tSafetyOpen=false; S.tSafetyThen=null; render(); return; }
   if(a==='t-safety-ok'){ ctx.LS.setItem('ta2-test-safety',new Date().toISOString()); S.tSafetyOpen=false; var then=S.tSafetyThen; S.tSafetyThen=null; if(then==='start') tStart(); else render(); return; }
   if(a==='t-start'){ tStart(); return; }
   if(a==='t-cancel'){ clearT(); releaseWake(); S.tRun.phase='brief'; render(); toast('Test cancelled. Nothing was saved.'); return; }
   if(a==='t-stop'){
    var tt=testById(S.tRun.id); if(!S.tRun.started) return;
    if(S.tRun.phase==='olsmax'){ tFinishOls((Date.now()-S.tRun.startedAt)/1000); return; }
    if(tt&&tt.guided==='paced'){ tFinish(Math.min(tt.cap,Math.floor((Date.now()-S.tRun.startedAt)/1500))); return; }
    tFinish(null); return;
   }
   if(a==='t-olsyes'){ S.tRun.olsPass=true; S.tRun.phase='olspart2'; render(); return; }
   if(a==='t-olsretry'){ S.tRun.olsTries++; tBegin('ols10',3); return; }
   if(a==='t-olsno'){ S.tRun.olsPass=false; S.tRun.phase='olspart2'; render(); return; }
   if(a==='t-olsgo'){ tBegin('olsmax',3); return; }
   if(a==='t-discard'){ S.tRun.phase='brief'; S.tRun.err=''; render(); toast('Result discarded.'); return; }
   if(a==='t-save'||a==='t-savewhtr'){
    var t5=testById(S.tRun.id); if(!t5) return;
    var entry={id:uid(),test:t5.id,date:todayStr(),unit:testUnit(t5),note:'',cond:{when:(function(h){return h<12?'morning':(h<17?'afternoon':'evening');})(new Date().getHours())}};
    var err='';
    if(a==='t-savewhtr'){
     var wv=parseFloat((document.getElementById('t-waist').value||'').trim()), hv=parseFloat((document.getElementById('t-height').value||'').trim()), cmU=unitPref()==='kg';
     var wr=cmU?[38,203]:[15,80], hr=cmU?[120,245]:[48,96];
     if(isNaN(wv)||wv<wr[0]||wv>wr[1]) err='Enter your waist in '+(cmU?'cm':'inches')+' (between '+wr[0]+' and '+wr[1]+').';
     else if(isNaN(hv)||hv<hr[0]||hv>hr[1]) err='Enter your height in '+(cmU?'cm':'inches')+' (between '+hr[0]+' and '+hr[1]+').';
     if(err){ S.tRun.err=err; render(); return; }
     ctx.LS.setItem('ta2-height-'+(cmU?'cm':'in'),String(hv));
     entry.value=Math.round(wv/hv*100)/100; entry.unit='ratio'; entry.extra={waist:Math.round(wv*10)/10,height:Math.round(hv*10)/10,unit:cmU?'cm':'in'};
    } else {
     var raw=(document.getElementById('t-val').value||'').trim(), num=parseFloat(raw), rg=T_RANGE[t5.id];
     if(t5.id==='walk12') rg=unitPref()==='kg'?[0.2,5,0.01]:[0.1,3,0.01];
     if(!raw||isNaN(num)||!/^\d*\.?\d+$/.test(raw)) err='Enter the number from your test.';
     else if(num<rg[0]||num>rg[1]) err='That number is outside what this test allows ('+rg[0]+' to '+rg[1]+'). Check it and try again.';
     else if(rg[2]===1&&Math.round(num)!==num) err='Use a whole number.';
     if(err){ S.tRun.err=err; render(); return; }
     entry.value=rg[2]===1?num:Math.round(num*100)/100;
     entry.note=((document.getElementById('t-note')||{}).value||'').trim().slice(0,80);
     if(t5.variants) entry.variant=S.tRun.variant;
     if(t5.guided==='ols'){ entry.leg=S.tRun.leg; entry.pass=S.tRun.olsPass===true; }
     if(t5.id==='walk12'){ var rt=((document.getElementById('t-route')||{}).value||'').trim().slice(0,60); entry.cond.route=rt; if(rt) ctx.LS.setItem('ta2-walk-route',rt); }
    }
    var tsx=loadTests(); tsx.entries.push(entry); saveTests(tsx);
    S.tRun.saved=entry; S.tRun.err=''; S.tRun.phase='done'; render(); window.scrollTo(0,0); return;
   }
   if(a==='bl-apply'){
    var prof=baselineProfile(), nS=0;
    mutate(function(pp){ Object.keys(pp.sessions).forEach(function(id){ var x=pp.sessions[id]; if(x.type==='strength'){ applyBaselineStrength(x,prof); nS++; } }); });
    render(); toast(nS?'Applied to '+nS+' strength session'+(nS===1?'':'s')+'. Undo is on the week board.':'No strength sessions to update.'); return;
   }
   if(a==='print'){ try{ window.print(); }catch(err){ toast('Printing is not available here.'); } return; }
   if(a==='rv-apply'){
    var key=act.dataset.key, done=false;
    mutate(function(pp){ var sg=buildSuggestions(pp).filter(function(x){return x.key===key;})[0]; if(sg&&sg.apply){ sg.apply(pp); done=true; } });
    render(); if(done) toast('Applied. Undo is on the week board and here.'); return;
   }
   if(a==='rv-dismiss'){ var dm=loadDismissed(); if(dm.indexOf(act.dataset.key)<0) dm.push(act.dataset.key); ctx.LS.setItem('ta2-dismissed',JSON.stringify(dm)); render(); return; }
   if(a==='rv-restore'){ ctx.LS.removeItem('ta2-dismissed'); render(); return; }
   if(a==='opensession'){ sheet.id=act.dataset.id; sheet.q=''; sheet.all=false; sheet.mine=true; openSheet('edit'); render(); return; }
   if(a==='closesession'){ sheet.open=false; sheet.confirmDelete=false; render(); return; }
   if(a==='addsession'){ openSheet('new'); render(); return; }
   if(a==='undo'){ if(undoLast()){ render(); toast('Undone.'); } return; }
   if(a==='newsess'){
    var ty=act.dataset.type, how=act.dataset.how;
    mutate(function(pp){
     var ns=(how==='suggest')?suggestSession(ty,pp):newSession({name:TYPES[ty].label,type:ty,int:(ty==='recovery'||ty==='mobility')?'easy':'moderate',min:40});
     pp.sessions[ns.id]=ns; pp.tray=pp.tray||[]; pp.tray.push(ns.id); if(isRot(pp)) rotAdd(pp,ns.id); sheet.id=ns.id;
    });
    openSheet('edit'); render(); return;
   }
   if(a==='s-type'||a==='s-int'||a==='s-day'){
    var v=act.dataset.v, sid=sheet.id;
    mutate(function(pp){ var ss=pp.sessions[sid]; if(!ss) return; if(a==='s-type') ss.type=v; else if(a==='s-int') ss.int=v; else placeSession(pp,sid,+v); });
    render(); return;
   }
   if(a==='itemup'||a==='itemdown'||a==='itemrm'){
    var iid=act.dataset.item, sid2=sheet.id;
    mutate(function(pp){ var ss=pp.sessions[sid2]; if(!ss) return; var f=findItem(ss,iid); if(!f) return;
     if(a==='itemrm') f.arr.splice(f.idx,1);
     else { var j=f.idx+(a==='itemup'?-1:1); if(j<0||j>=f.arr.length) return; var t=f.arr[j]; f.arr[j]=f.arr[f.idx]; f.arr[f.idx]=t; }
    });
    render(); return;
   }
   if(a==='pickex'){ sheet.sec=act.dataset.sec; sheet.q=''; sheet.all=false; openSheet('pick'); render(); return; }
   if(a==='pickback'){ sheet.mode='edit'; render(); return; }
   if(a==='pick-all'){ sheet.all=!sheet.all; render(); return; }
   if(a==='pick-mine'){ sheet.mine=!sheet.mine; render(); return; }
   if(a==='pick-add'||a==='pick-free'){
    var nm=null, exid=null;
    if(a==='pick-add'){ exid=act.dataset.ex; nm=LIBMAP[exid]&&LIBMAP[exid].n; }
    else { var pf=document.getElementById('pick-free'); nm=(pf&&pf.value||'').trim(); if(!nm){ toast('Type a name first.'); return; } }
    var sid3=sheet.id, sec3=sheet.sec;
    mutate(function(pp){ var ss=pp.sessions[sid3]; if(!ss) return; ss.items[sec3].push(newItem(exid,nm)); });
    sheet.mode='edit'; S.sheetAnim=true; render(); toast((nm||'Exercise')+' added.'); return;
   }
   if(a==='s-dup'){
    var sid4=sheet.id;
    mutate(function(pp){ var src=pp.sessions[sid4]; if(!src) return; var cp=JSON.parse(JSON.stringify(src)); cp.id=uid(); cp.name=src.name+' copy';
     SECTIONS.forEach(function(sc){ cp.items[sc.k].forEach(function(it){ it.id=uid(); }); });
     pp.sessions[cp.id]=cp; pp.tray=pp.tray||[]; pp.tray.push(cp.id); sheet.id=cp.id; });
    S.sheetAnim=true; render(); toast('Duplicated. The copy is in Not scheduled.'); return;
   }
   if(a==='s-del'){
    if(!sheet.confirmDelete){ sheet.confirmDelete=true; render(); return; }
    var sid5=sheet.id;
    mutate(function(pp){ detach(pp,sid5); rotRemove(pp,sid5); delete pp.sessions[sid5]; });
    sheet.open=false; sheet.confirmDelete=false; render(); toast('Session deleted. Undo is on the week board.'); return;
   }
   if(a==='opendata'){ S.dataOpen=true; S.restoreArmed=false; render(); return; }
   if(a==='closedata'){ S.dataOpen=false; S.restoreArmed=false; render(); return; }
   if(a==='export-file'||a==='export-copy'){
    var json=exportPayload(), tb=document.getElementById('backup-text');
    if(tb){ tb.value=json; }
    if(a==='export-file'){
     try{
      var blob=new Blob([json],{type:'application/json'}), url=URL.createObjectURL(blob), lk=document.createElement('a');
      lk.href=url; lk.download='training-atlas-backup-'+new Date().toISOString().slice(0,10)+'.json'; document.body.appendChild(lk); lk.click(); lk.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); },1000);
      ctx.LS.setItem(LASTBACKUP_KEY,String(Date.now()));
      backupStatus('Download started. If no file appears, use Copy as text instead.');
     }catch(err){ backupStatus('This browser blocked the download. Copy the text above and save it somewhere safe.',true); }
     return;
    }
    if(tb){ tb.focus(); tb.select(); }
    if(navigator.clipboard&&navigator.clipboard.writeText){
     navigator.clipboard.writeText(json).then(function(){ ctx.LS.setItem(LASTBACKUP_KEY,String(Date.now())); backupStatus('Copied. Paste it into a note to yourself.'); }).catch(function(){ backupStatus('Could not copy automatically. Select the text above and copy it.',true); });
    } else { backupStatus('Select the text above and copy it.',true); }
    return;
   }
   if(a==='restore-text'){
    var rt=document.getElementById('backup-text'), txt2=(rt&&rt.value||'').trim();
    if(!txt2){ backupStatus('Paste a backup into the box first.',true); return; }
    var pr=parseBackup(txt2);
    if(pr.error){ S.restoreArmed=false; backupStatus(pr.error,true); return; }
    if(!S.restoreArmed){ S.restoreArmed=true; backupStatus('This replaces the plan on this device. Tap Restore from text again to continue.'); return; }
    applyBackup(pr); S.restoreArmed=false; S.dataOpen=false;
    location.hash=isCommitted()?'today':(S.PLAN.length?'plan':'atlas'); render(); toast('Backup restored.');
    return;
   }
   if(a==='opengate'){ S.gateMode=null; S.gateOpen=true; render(); return; }
   if(a==='closegate'){ S.gateOpen=false; S.gateMode=null; render(); return; }
   if(a==='commitblank'){
    var bp={createdAt:new Date().toISOString(),weeks:BLOCK_WEEKS,days:{0:[],1:[],2:[],3:[],4:[],5:[],6:[]},sessions:{},tray:[],log:[],mode:'week',block:1};
    savePractice(bp); S.undoStack=[]; S.sessionBackCached=null;
    try{ ctx.LS.setItem(COMMIT_KEY,'1'); }catch(err){}
    markStartChoice(); S.gateOpen=false; S.gateMode=null; sheet.open=false;
    location.hash='plan'; render(); toast('Blank plan ready. Add your first session.');
    return;
   }
   if(a==='start-describe'){ S.startMode='describe'; if(S.current.view!=='startchoice') location.hash='start'; render(); window.scrollTo(0,0); return; }
   if(a==='start-questions'){ S.startMode='questions'; S.qState={goals:goalPlates().map(function(p){return p.name;}).slice(0,5),days:(loadPrefs().days||3),minutes:(loadPrefs().minutes||40),equip:S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='how'&&p.cat==='modality';}).map(function(p){return p.name;}),step:1}; if(S.current.view!=='startchoice') location.hash='start'; render(); window.scrollTo(0,0); return; }
   if(a==='start-back'){ S.startMode=null; render(); return; }
   if(a==='start-blank'){ S.startMode=null; S.gateMode='blank'; S.gateOpen=true; render(); return; }
   if(a==='describe-go'){
    var ta=document.getElementById('describe-text'), txt=(ta&&ta.value||'').trim();
    if(!txt){ toast('Write a sentence or two first.'); return; }
    var result=parseFreeText(txt);
    var added=applyIntake(result);
    S.startMode=null;
    location.hash='plan';
    render();
    toast(added.length?added.length+' plate'+(added.length===1?'':'s')+' added from what you wrote.'+(S.lastIntakeSkipped?' Five goals is the most, so '+S.lastIntakeSkipped+' '+(S.lastIntakeSkipped===1?'was':'were')+' left out.':'')+(isCommitted()&&!reviewIsDue()?' They join your plan at your next block review.':''):'Nothing matched yet. Add plates by hand below.');
    return;
   }
   if(a==='questions-go'){
    var added2=applyIntake({ranked:true,goals:S.qState.goals.slice(),days:S.qState.days,minutes:S.qState.minutes,equip:S.qState.equip.slice()});
    S.startMode=null;
    location.hash='plan';
    render();
    toast(added2.length?(S.qState.goals.length?'Goals ranked. ':'')+added2.length+' plate'+(added2.length===1?'':'s')+' in your draft.'+(isCommitted()&&!reviewIsDue()?' They join your plan at your next block review.':''):'Nothing selected. Add plates by hand below.');
    return;
   }
   if(a==='commitgate'){
    var pp=buildPracticePlan(S.PLAN.slice());
    savePractice(pp);
    try{ ctx.LS.setItem(COMMIT_KEY,'1'); }catch(err){}
    S.gateOpen=false;
    location.hash='today';
    render();
    toast('Plan saved. Your week is scheduled.');
    return;
   }
   if(a==='blockreview'){ location.hash='atlas'; markLensChosen(); render(); toast('Your plan is sealed in the Atlas. Add or remove plates, then update your plan from the Plan tab when ready.'); return; }
   if(a==='startsession'){
    var pp0=loadPractice(), s0=pp0&&pp0.sessions[act.dataset.id];
    if(!s0||!itemCount(s0)){ toast('Add an exercise to this session first.'); return; }
    sheet.open=false;
    gym.sid=act.dataset.id; gym.dayIdx=+act.dataset.day; gym.light=act.dataset.light==='1';
    gym.i=0; gym.setNo=1; gym.resting=false; gym.restLeft=0; gym.elapsed=0; gym.editing=false;
    location.hash='gym:'+gym.sid;
    gym.startedAt=Date.now(); gym.restEndsAt=0; gym.leaving=false; gym.done=[]; gym.allDone=false; if(gym.timer){ clearInterval(gym.timer); gym.timer=null; }
    resetPrefill();
    saveGym();
    render();
    startGymTimers();
    return;
   }
   if(a==='gymedit'){
    if(gym.editing){
     var s=gymSession(), flat=flatItems(s), cur=flat[gym.i];
     var se=document.getElementById('gym-sets'), re=document.getElementById('gym-reps');
     if(se) cur.item.sets=se.value; if(re) cur.item.reps=re.value;
     var pp=loadPractice(); if(pp){ savePractice(pp); }
    }
    gym.editing=!gym.editing; render(); return;
   }
   if(a==='gymleave'){ gym.leaving=true; render(); return; }
   if(a==='gymkeep'){ gym.leaving=false; render(); return; }
   if(a==='gymfinish'){ var nset=gym.done.length; toast('Session logged. '+nset+' set'+(nset===1?'':'s')+'.'); finishGym(); render(); return; }
   if(a==='gymdiscard'){ endGym(); render(); toast('Session discarded.'); return; }
   if(a==='gymdone'){
    var s=gymSession(); if(!s) return;
    var flat=flatItems(s), cur=flat[gym.i], total=setsOf(cur.item);
    if(gym.resting){ gym.resting=false; if(gym.timer){ clearInterval(gym.timer); gym.timer=null; } saveGym(); render(); return; }
    var kind=setKind(cur.item), en={key:itemKey(cur.item),name:cur.item.name,ex:cur.item.ex||null,i:gym.i,set:gym.setNo,kind:kind,t:Date.now()};
    if(kind==='reps'){ en.load=numOrNull(gym.load,0,2000); en.reps=numOrNull(gym.reps,0,999); en.unit=unitPref(); } else { en.target=cur.item.reps||''; }
    gym.done.push(en);
    if(gym.setNo<total){ gym.setNo++; gym.resting=true; gym.restLeft=restSeconds(cur.item.rest); gym.restEndsAt=Date.now()+gym.restLeft*1000; if(gym.timer) clearInterval(gym.timer); gym.timer=setInterval(gymTick,1000); saveGym(); render(); return; }
    if(gym.i<flat.length-1){ gym.i++; gym.setNo=1; resetPrefill(); saveGym(); render(); return; }
    gym.allDone=true; saveGym(); render(); return;
   }
   if(a==='gymundo'){
    if(!gym.done.length) return;
    var last=gym.done.pop(); gym.allDone=false; gym.leaving=false; gym.resting=false;
    if(gym.timer){ clearInterval(gym.timer); gym.timer=null; }
    gym.i=last.i; gym.setNo=last.set; gym.load=last.load==null?'':String(last.load); gym.reps=last.reps==null?'':String(last.reps);
    saveGym(); render(); toast('Last set removed.'); return;
   }
   if(a==='gym-load-inc'||a==='gym-load-dec'||a==='gym-reps-inc'||a==='gym-reps-dec'){
    var isLoad=a.indexOf('load')>-1, dir=a.slice(-3)==='inc'?1:-1, step=isLoad?(unitPref()==='kg'?2.5:5):1;
    var cv=parseFloat(isLoad?gym.load:gym.reps); if(isNaN(cv)) cv=0;
    var nv=Math.max(0,Math.round((cv+dir*step)*100)/100); nv=Math.min(isLoad?2000:999,nv);
    if(isLoad) gym.load=String(nv); else gym.reps=String(nv);
    var inp=document.getElementById(isLoad?'gym-load':'gym-reps'); if(inp) inp.value=isLoad?gym.load:gym.reps;
    saveGym(); return;
   }
   if(a==='gym-unit'){ ctx.LS.setItem('ta2-units',unitPref()==='kg'?'lb':'kg'); render(); return; }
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
