import { reviewContext } from '../data-access.js';
import { S, ctx } from '../context.js';
import { COMMIT_KEY, markStartChoice, savePlan, savePractice } from '../data-access.js';
import { toast } from '../html.js';
import { moveGoal } from '../plan-start.js';
import { render } from '../router.js';
import { sheet } from '../session-sheet.js';
import { BLOCK_WEEKS } from '../../engine/constants.js';
import { buildPracticePlan } from '../../engine/plan-builder.js';

function act0(act, a, e){ var gno=act.dataset.no; S.PLAN=S.PLAN.filter(function(n){return n!==gno;}); savePlan(S.PLAN); render(); return; }
function act1(act, a, e){ if(moveGoal(act.dataset.no,a==='goalup'?-1:1)) render(); return; }
function act2(act, a, e){ S.gateMode=null; S.gateOpen=true; render(); return; }
function act3(act, a, e){ S.gateOpen=false; S.gateMode=null; render(); return; }
function act4(act, a, e){
    var bp={createdAt:new Date().toISOString(),weeks:BLOCK_WEEKS,days:{0:[],1:[],2:[],3:[],4:[],5:[],6:[]},sessions:{},tray:[],log:[],mode:'week',block:1};
    savePractice(bp); S.undoStack=[]; S.sessionBackCached=null; S.boardWeek=null; S.lightenAsk=null;
    try{ ctx.LS.setItem(COMMIT_KEY,'1'); }catch(err){}
    markStartChoice(); S.gateOpen=false; S.gateMode=null; sheet.open=false;
    location.hash='week'; render(); toast('Blank plan ready. Add your first session.');
    return;
   }
function act5(act, a, e){
    var pp=buildPracticePlan(S.PLAN.slice(),reviewContext());
    savePractice(pp);
    try{ ctx.LS.setItem(COMMIT_KEY,'1'); }catch(err){}
    S.gateOpen=false; S.boardWeek=null; S.lightenAsk=null;
    location.hash='today';
    render();
    toast('Plan saved. Your week is scheduled.');
    return;
   }

export const actions = {
 "goalrm": act0,
 "goalup": act1,
 "goaldown": act1,
 "opengate": act2,
 "closegate": act3,
 "commitblank": act4,
 "commitgate": act5
};
