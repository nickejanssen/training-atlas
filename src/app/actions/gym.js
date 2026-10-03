import { rowRecord } from '../gym.js';
import { editSheetRow, findRow, sessionRecord } from '../plan-edit.js';
import { effortLevel, parseSets, parseTarget } from '../../engine/prescription-text.js';
import { weekNumber } from '../../engine/schedule.js';
import { hasOverride } from '../../engine/week-view.js';
import { ctx } from '../context.js';
import { loadPractice, unitPref } from '../data-access.js';
import { endGym, finishGym, gym, gymSession, gymTick, itemKey, numOrNull, resetPrefill, saveGym, setKind, startGymTimers } from '../gym.js';
import { toast } from '../html.js';
import { render } from '../router.js';
import { sheet } from '../session-sheet.js';
import { flatItems, itemCount, restSeconds, setsOf } from '../../engine/schedule.js';

function act0(act, a, e){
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
function act1(act, a, e){
    if(gym.editing){
     var s=gymSession(), flat=flatItems(s), cur=flat[gym.i];
     var se=document.getElementById('gym-sets'), re=document.getElementById('gym-reps');
     var rowId=cur.item.id;
     var wkNow=weekNumber(loadPractice()), recRow=findRow(sessionRecord(gym.sid),rowId);
     // the same rule as the session sheet: a linked row's every-week change goes to its group, so the next group change cannot undo it
     editSheetRow({gid:null,sessionId:gym.sid,week:recRow&&hasOverride(recRow.row,wkNow)?wkNow:null},rowId,function(r){
      if(se) r.sets=parseSets(se.value);
      if(re){ var txtv=re.value.trim(), tg=parseTarget(txtv); r.target=tg; r.targetRaw=tg===null&&txtv?txtv:null; }
     },false);
    }
    gym.editing=!gym.editing; render(); return;
   }
function act2(act, a, e){ gym.leaving=true; render(); return; }
function act3(act, a, e){ gym.leaving=false; render(); return; }
function act4(act, a, e){ var nset=gym.done.length; toast('Session logged. '+nset+' set'+(nset===1?'':'s')+'.'); finishGym(); render(); return; }
function act5(act, a, e){ endGym(); render(); toast('Session discarded.'); return; }
function act6(act, a, e){
    var s=gymSession(); if(!s) return;
    var flat=flatItems(s), cur=flat[gym.i], total=setsOf(cur.item);
    if(gym.resting){ gym.resting=false; gym.setStartedAt=Date.now(); if(gym.timer){ clearInterval(gym.timer); gym.timer=null; } saveGym(); render(); return; }
    var kind=setKind(cur.item), en={key:itemKey(cur.item),name:cur.item.name,ex:cur.item.ex||null,i:gym.i,set:gym.setNo,kind:kind,t:Date.now(),sec:cur.sec};
    if(kind==='reps'){ en.load=numOrNull(gym.load,0,2000); en.reps=numOrNull(gym.reps,0,999); en.unit=unitPref(); } else { en.target=cur.item.reps||''; }
    var rr=rowRecord(cur.item);
    en.effort=kind==='reps'?(gym.effort||null):null;
    en.prescribed={sets:total,target:cur.item.reps||'',load:rr&&rr.load?rr.load:null,effort:rr?effortLevel(rr.effort):null};
    if(kind==='time') en.durationSec=Math.max(0,Math.round((Date.now()-(gym.setStartedAt||Date.now()))/1000));
    gym.done.push(en);
    if(gym.setNo<total){ gym.setNo++; gym.resting=true; gym.restLeft=restSeconds(cur.item.rest); gym.restEndsAt=Date.now()+gym.restLeft*1000; if(gym.timer) clearInterval(gym.timer); gym.timer=setInterval(gymTick,1000); saveGym(); render(); return; }
    if(gym.i<flat.length-1){ gym.i++; gym.setNo=1; resetPrefill(); saveGym(); render(); return; }
    gym.allDone=true; saveGym(); render(); return;
   }
function act7(act, a, e){
    if(!gym.done.length) return;
    var last=gym.done.pop(); gym.allDone=false; gym.leaving=false; gym.resting=false;
    if(gym.timer){ clearInterval(gym.timer); gym.timer=null; }
    gym.i=last.i; gym.setNo=last.set; gym.load=last.load==null?'':String(last.load); gym.reps=last.reps==null?'':String(last.reps);
    saveGym(); render(); toast('Last set removed.'); return;
   }
function act8(act, a, e){
    var isLoad=a.indexOf('load')>-1, dir=a.slice(-3)==='inc'?1:-1, step=isLoad?(unitPref()==='kg'?2.5:5):1;
    var cv=parseFloat(isLoad?gym.load:gym.reps); if(isNaN(cv)) cv=0;
    var nv=Math.max(0,Math.round((cv+dir*step)*100)/100); nv=Math.min(isLoad?2000:999,nv);
    if(isLoad) gym.load=String(nv); else gym.reps=String(nv);
    var inp=document.getElementById(isLoad?'gym-load':'gym-reps'); if(inp) inp.value=isLoad?gym.load:gym.reps;
    saveGym(); return;
   }
function act9(act, a, e){ ctx.LS.setItem('ta2-units',unitPref()==='kg'?'lb':'kg'); render(); return; }

function gymEffort(act, a, e){ gym.effort=gym.effort===act.dataset.v?null:act.dataset.v; saveGym(); render(); }

export const actions = {
 "gym-effort": gymEffort,
 "startsession": act0,
 "gymedit": act1,
 "gymleave": act2,
 "gymkeep": act3,
 "gymfinish": act4,
 "gymdiscard": act5,
 "gymdone": act6,
 "gymundo": act7,
 "gym-load-inc": act8,
 "gym-load-dec": act8,
 "gym-reps-inc": act8,
 "gym-reps-dec": act8,
 "gym-unit": act9
};
