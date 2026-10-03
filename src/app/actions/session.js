import { customIdFor } from './custom.js';
import { addExerciseToGroup } from './groups.js';
import { editSheetRow, moveSheetRow, removeSheetRow, sheetRow } from '../plan-edit.js';
import { reviewContext } from '../data-access.js';
import { S } from '../context.js';
import { mutate } from '../data-access.js';
import { toast } from '../html.js';
import { render } from '../router.js';
import { openSheet, sheet, sheetTarget } from '../session-sheet.js';
import { LIBMAP } from '../../data/library.js';
import { SECTIONS, TYPES } from '../../engine/constants.js';
import { newItem, newSession, suggestSession, uid } from '../../engine/plan-builder.js';
import { detach, findItem, isRot, placeSession, rotAdd, rotRemove } from '../../engine/schedule.js';

function act0(act, a, e){ var sr2=sheet.id, want=act.dataset.v==='1'; mutate(function(pp){ if(want) rotAdd(pp,sr2); else rotRemove(pp,sr2); }); render(); return; }
function act1(act, a, e){ sheet.id=act.dataset.id; sheet.q=''; sheet.all=false; sheet.mine=true; sheet.loadOpen=false; sheet.scope='all'; sheet.gid=null; openSheet('edit'); render(); return; }
function act2(act, a, e){ sheet.open=false; sheet.confirmDelete=false; sheet.gid=null; render(); return; }
function act3(act, a, e){ sheet.gid=null; openSheet('new'); render(); return; }
function act4(act, a, e){
    var ty=act.dataset.type, how=act.dataset.how;
    mutate(function(pp){
     var ns=(how==='suggest')?suggestSession(ty,pp,reviewContext()):newSession({name:TYPES[ty].label,type:ty,int:(ty==='recovery'||ty==='mobility')?'easy':'moderate',min:40});
     pp.sessions[ns.id]=ns; pp.tray=pp.tray||[]; pp.tray.push(ns.id); if(isRot(pp)) rotAdd(pp,ns.id); sheet.id=ns.id;
    });
    sheet.loadOpen=false; sheet.scope='all'; openSheet('edit'); render(); return;
   }
function act5(act, a, e){
    var v=act.dataset.v, sid=sheet.id;
    mutate(function(pp){ var ss=pp.sessions[sid]; if(!ss) return; if(a==='s-type') ss.type=v; else if(a==='s-int') ss.int=v; else placeSession(pp,sid,+v); });
    render(); return;
   }
function act6(act, a, e){
    var iid=act.dataset.item, sid2=sheet.id;
    var at6=sheetRow({gid:null,sessionId:sid2,week:null},iid);
    if(at6&&at6.group){   // removing or moving a linked row is a change to this session only: its copy is detached first, in the same undo step
     var out6=a==='itemrm'?removeSheetRow(sid2,iid):moveSheetRow(sid2,iid,a==='itemup'?-1:1);
     render(); if(out6.detached) toast('Detached from '+out6.detached+', so only this session changed.'); return;
    }
    mutate(function(pp){ var ss=pp.sessions[sid2]; if(!ss) return; var f=findItem(ss,iid); if(!f) return;
     if(a==='itemrm') f.arr.splice(f.idx,1);
     else { var j=f.idx+(a==='itemup'?-1:1); if(j<0||j>=f.arr.length) return; var t=f.arr[j]; f.arr[j]=f.arr[f.idx]; f.arr[f.idx]=t; }
    });
    render(); return;
   }
function act7(act, a, e){ sheet.sec=act.dataset.sec; sheet.q=''; sheet.muscle=null; sheet.all=false; openSheet('pick'); render(); return; }
function act8(act, a, e){ sheet.mode=sheet.gid?'group':'edit'; sheet.swap=null; render(); return; }
function act9(act, a, e){ sheet.all=!sheet.all; render(); return; }
function act10(act, a, e){ sheet.mine=!sheet.mine; render(); return; }
function act11(act, a, e){
    var nm=null, exid=null;
    if(a==='pick-add'){ exid=act.dataset.ex; nm=LIBMAP[exid]&&LIBMAP[exid].n; }
    else { var pf=document.getElementById('pick-free'); nm=(pf&&pf.value||'').trim(); if(!nm){ toast('Type a name first.'); return; } }
    if(sheet.swap){
     var rowId=sheet.swap; sheet.swap=null;
     var outSwap=editSheetRow(sheetTarget(),rowId,function(r){
      if(exid){ r.exerciseId=exid; r.customExerciseId=null; r.name=nm; }
      else { r.exerciseId=null; r.customExerciseId=customIdFor(nm); r.name=nm; } },true);
     sheet.mode=sheet.gid?'group':'edit'; S.sheetAnim=true; render(); toast('Swapped to '+nm+'.'+(outSwap.detached?' Detached from '+outSwap.detached+', so only this session changed.':'')); return;
    }
    if(sheet.gid){ addExerciseToGroup(exid,nm); sheet.mode='group'; S.sheetAnim=true; render(); toast((nm||'Exercise')+' added.'); return; }
    var sid3=sheet.id, sec3=sheet.sec;
    mutate(function(pp){ var ss=pp.sessions[sid3]; if(!ss) return; ss.items[sec3].push(newItem(exid,nm)); });
    sheet.mode='edit'; S.sheetAnim=true; render(); toast((nm||'Exercise')+' added.'); return;
   }
function act12(act, a, e){
    var sid4=sheet.id;
    mutate(function(pp){ var src=pp.sessions[sid4]; if(!src) return; var cp=JSON.parse(JSON.stringify(src)); cp.id=uid(); cp.name=src.name+' copy';
     SECTIONS.forEach(function(sc){ cp.items[sc.k].forEach(function(it){ it.id=uid(); }); });
     pp.sessions[cp.id]=cp; pp.tray=pp.tray||[]; pp.tray.push(cp.id); sheet.id=cp.id; });
    S.sheetAnim=true; render(); toast('Duplicated. The copy is in Not scheduled.'); return;
   }
function act13(act, a, e){
    if(!sheet.confirmDelete){ sheet.confirmDelete=true; render(); return; }
    var sid5=sheet.id;
    mutate(function(pp){ detach(pp,sid5); rotRemove(pp,sid5); delete pp.sessions[sid5]; });
    sheet.open=false; sheet.confirmDelete=false; render(); toast('Session deleted. Undo is on the week board.'); return;
   }

function actMuscle(act, a, e){ sheet.muscle=sheet.muscle===act.dataset.v?null:act.dataset.v; render(); }

export const actions = {
 "pick-muscle": actMuscle,
 "s-rot": act0,
 "opensession": act1,
 "closesession": act2,
 "addsession": act3,
 "newsess": act4,
 "s-type": act5,
 "s-int": act5,
 "s-day": act5,
 "itemup": act6,
 "itemdown": act6,
 "itemrm": act6,
 "pickex": act7,
 "pickback": act8,
 "pick-all": act9,
 "pick-mine": act10,
 "pick-add": act11,
 "pick-free": act11,
 "s-dup": act12,
 "s-del": act13
};
