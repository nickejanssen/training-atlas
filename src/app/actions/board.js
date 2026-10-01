/* Click actions for one screen. Each function is called as fn(act, a, e): the element with data-act, the action name, the event. */
import { ctx } from '../context.js';
import { mutate, undoLast } from '../data-access.js';
import { toast } from '../html.js';
import { render } from '../router.js';
import { perWeek, rotAdd, rotIds, rotRemove } from '../../engine/schedule.js';

function act0(act, a, e){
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
function act1(act, a, e){
    var rid=act.dataset.id;
    mutate(function(pp){ var ids=rotIds(pp), i=ids.indexOf(rid), j=i+(a==='rot-up'?-1:1); if(i<0||j<0||j>=ids.length) return; var cur=ids[(pp.cursor||0)%ids.length]; var t=ids[j]; ids[j]=ids[i]; ids[i]=t; pp.cycle=ids; pp.cursor=ids.indexOf(cur); });
    render(); return;
   }
function act2(act, a, e){ var rr=act.dataset.id; mutate(function(pp){ var ids=rotIds(pp), cur=ids[(pp.cursor||0)%Math.max(1,ids.length)]; rotRemove(pp,rr); var ni=rotIds(pp); pp.cursor=Math.max(0,ni.indexOf(cur)); }); render(); return; }
function act3(act, a, e){ var ra=act.dataset.id; mutate(function(pp){ rotAdd(pp,ra); }); render(); return; }
function act4(act, a, e){ mutate(function(pp){ pp.perWeek=Math.max(1,Math.min(7,perWeek(pp)+(a==='pw-inc'?1:-1))); }); render(); return; }
function act5(act, a, e){ mutate(function(pp){ var ids=rotIds(pp); if(ids.length) pp.cursor=((pp.cursor||0)+1)%ids.length; }); render(); return; }
function act6(act, a, e){
    var raw=ctx.LS.getItem('ta2-previous-week'), pv=null; try{ pv=JSON.parse(raw); }catch(err){}
    if(pv&&pv.sessions&&pv.days){ mutate(function(pp){ pp.days=pv.days; pp.sessions=pv.sessions; pp.tray=pv.tray||[]; pp.mode=pv.mode||'week'; pp.cycle=pv.cycle||[]; pp.perWeek=pv.perWeek||0; pp.cursor=0; }); ctx.LS.removeItem('ta2-previous-week'); render(); toast('Previous week restored.'); }
    else { ctx.LS.removeItem('ta2-previous-week'); render(); }
    return;
   }
function act7(act, a, e){ ctx.LS.removeItem('ta2-previous-week'); render(); return; }
function act8(act, a, e){ if(undoLast()){ render(); toast('Undone.'); } return; }

export const actions = {
 "set-mode": act0,
 "rot-up": act1,
 "rot-down": act1,
 "rot-remove": act2,
 "rot-add": act3,
 "pw-inc": act4,
 "pw-dec": act4,
 "rot-skip": act5,
 "restore-prev": act6,
 "drop-prev": act7,
 "undo": act8
};
