/* Click actions for one screen. Each function is called as fn(act, a, e): the element with data-act, the action name, the event. */
import { reviewIsDue } from '../block-review.js';
import { S } from '../context.js';
import { goalPlates, isCommitted, loadPrefs } from '../data-access.js';
import { toast } from '../html.js';
import { applyIntake } from '../plan-start.js';
import { render } from '../router.js';
import { byNo } from '../../data/atlas.js';
import { parseFreeText } from '../../engine/intake.js';

function act0(act, a, e){ S.qState.step=2; render(); window.scrollTo(0,0); return; }
function act1(act, a, e){ S.qState.step=1; render(); window.scrollTo(0,0); return; }
function act2(act, a, e){ var qi=S.qState.goals.indexOf(act.dataset.name), qj=qi+(a==='q-up'?-1:1); if(qi>-1&&qj>=0&&qj<S.qState.goals.length){ var qt=S.qState.goals[qj]; S.qState.goals[qj]=S.qState.goals[qi]; S.qState.goals[qi]=qt; } render(); return; }
function act3(act, a, e){ var qr=S.qState.goals.indexOf(act.dataset.name); if(qr>-1) S.qState.goals.splice(qr,1); render(); return; }
function act4(act, a, e){ S.startMode='describe'; if(S.current.view!=='startchoice') location.hash='start'; render(); window.scrollTo(0,0); return; }
function act5(act, a, e){ S.startMode='questions'; S.qState={goals:goalPlates().map(function(p){return p.name;}).slice(0,5),days:(loadPrefs().days||3),minutes:(loadPrefs().minutes||40),equip:S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='how'&&p.cat==='modality';}).map(function(p){return p.name;}),step:1}; if(S.current.view!=='startchoice') location.hash='start'; render(); window.scrollTo(0,0); return; }
function act6(act, a, e){ S.startMode=null; render(); return; }
function act7(act, a, e){ S.startMode=null; S.gateMode='blank'; S.gateOpen=true; render(); return; }
function act8(act, a, e){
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
function act9(act, a, e){
    var added2=applyIntake({ranked:true,goals:S.qState.goals.slice(),days:S.qState.days,minutes:S.qState.minutes,equip:S.qState.equip.slice()});
    S.startMode=null;
    location.hash='plan';
    render();
    toast(added2.length?(S.qState.goals.length?'Goals ranked. ':'')+added2.length+' plate'+(added2.length===1?'':'s')+' in your draft.'+(isCommitted()&&!reviewIsDue()?' They join your plan at your next block review.':''):'Nothing selected. Add plates by hand below.');
    return;
   }

export const actions = {
 "q-next": act0,
 "q-back": act1,
 "q-up": act2,
 "q-down": act2,
 "q-remove": act3,
 "start-describe": act4,
 "start-questions": act5,
 "start-back": act6,
 "start-blank": act7,
 "describe-go": act8,
 "questions-go": act9
};
