/* Click actions for one screen. Each function is called as fn(act, a, e): the element with data-act, the action name, the event. */
import { ctx } from '../context.js';
import { loadDismissed, mutate } from '../data-access.js';
import { toast } from '../html.js';
import { render } from '../router.js';
import { buildSuggestions } from '../../engine/review.js';

function act0(act, a, e){ try{ window.print(); }catch(err){ toast('Printing is not available here.'); } return; }
function act1(act, a, e){
    var key=act.dataset.key, done=false;
    mutate(function(pp){ var sg=buildSuggestions(pp).filter(function(x){return x.key===key;})[0]; if(sg&&sg.apply){ sg.apply(pp); done=true; } });
    render(); if(done) toast('Applied. Undo is on the week board and here.'); return;
   }
function act2(act, a, e){ var dm=loadDismissed(); if(dm.indexOf(act.dataset.key)<0) dm.push(act.dataset.key); ctx.LS.setItem('ta2-dismissed',JSON.stringify(dm)); render(); return; }
function act3(act, a, e){ ctx.LS.removeItem('ta2-dismissed'); render(); return; }

export const actions = {
 "print": act0,
 "rv-apply": act1,
 "rv-dismiss": act2,
 "rv-restore": act3
};
