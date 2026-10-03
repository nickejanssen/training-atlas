import { reviewContext } from '../data-access.js';
import { S, ctx } from '../context.js';
import { loadPractice, markLensChosen, mutate, savePractice } from '../data-access.js';
import { toast } from '../html.js';
import { render } from '../router.js';
import { buildPracticePlan } from '../../engine/plan-builder.js';
import { change } from '../db.js';
import { currentBlock } from '../../storage/plan-queries.js';
import { patchRecord } from '../../storage/records.js';

function act0(act, a, e){
    var blk=0;
    mutate(function(pp){ pp.block=(pp.block||1)+1; blk=pp.block; pp.createdAt=new Date().toISOString(); pp.cursor=0; });
    S.sessionBackCached=null; S.boardWeek=null; S.lightenAsk=null; location.hash='today'; render(); toast('Block '+blk+' started. Your sessions are unchanged.'); return;
   }
function act1(act, a, e){
    var old=loadPractice(), np=buildPracticePlan(S.PLAN.slice(),reviewContext());
    if(old){
     ctx.LS.setItem('ta2-previous-week',JSON.stringify({days:old.days,sessions:old.sessions,tray:old.tray||[],mode:old.mode||'week',cycle:old.cycle||[],perWeek:old.perWeek||0}));
     np.log=old.log||[]; np.block=(old.block||1)+1;
    }
    savePractice(np);
    change(function(t){ var nb=currentBlock(t.db); if(nb) patchRecord(t,'blocks',nb.id,{weekKinds:{}}); });
    S.sessionBackCached=null; S.boardWeek=null; S.lightenAsk=null; location.hash='today'; render(); toast('New block built from your plates. Your old week is saved.'); return;
   }
function act2(act, a, e){ location.hash='atlas'; markLensChosen(); render(); toast('Your plan is sealed in the Atlas. Add or remove plates, then update your plan from the Plan tab when ready.'); return; }

export const actions = {
 "replan-keep": act0,
 "replan-rebuild": act1,
 "blockreview": act2
};
