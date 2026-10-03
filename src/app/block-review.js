import { S } from './context.js';
import { isCommitted, loadPractice, ppLoad } from './data-access.js';
import { draftPlanHTML } from './draft-plan.js';
import { overviewHTML } from './overview.js';
import { blockEvidenceHTML } from './progress-page.js';
import { weekBoardHTML } from './week-board.js';
import { tileHTML } from '../atlas/atlas-home.js';
import { byNo } from '../data/atlas.js';
import { isRot, perWeek, weekNumber } from '../engine/schedule.js';

/* pp: the saved plan when the caller has already read it this render. */
export function reviewIsDue(pp){ if(!arguments.length) pp=loadPractice(); return pp && weekNumber(pp)>=pp.weeks; }
export function replanPromptHTML(pp){
 if(!arguments.length) pp=loadPractice();
 var blk=pp.block||1;
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 var done=pp.log.filter(function(l){return (l.block||1)===blk;}).length;
 var per=isRot(pp)?perWeek(pp):(function(){ var n=0; for(var i=0;i<7;i++) n+=(pp.days[i]||[]).length; return n; })();
 var opt=function(act,title,body,cls){ return '<button class="ta-panel" style="display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin-bottom:12px;'+(cls||'')+'" data-act="'+act+'"><span class="ta-display" style="display:block;font-size:19px">'+title+'</span><span class="ta-muted ta-body-sm" style="display:block;margin:6px 0 0">'+body+'</span></button>'; };
 return '<div class="ta-entry" style="max-width:640px">'+
  '<h1 class="ta-display" style="font-size:26px;margin:0 0 4px">Time to plan your next block.</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 20px">Block '+blk+' is done. You logged '+done+' session'+(done===1?'':'s')+' over '+pp.weeks+' weeks, and the plan had room for about '+(per*pp.weeks)+'. Here is what your own numbers show. Your history stays either way.</p>'+
  blockEvidenceHTML(pp,blk)+
  opt('replan-keep','Keep my sessions','Start block '+(blk+1)+' with your sessions exactly as you edited them, including single-week changes and deload weeks.','border-color:var(--rule-strong)')+
  opt('replan-rebuild','Rebuild from my plates','Builds a fresh week from the plates below. Sessions you edited by hand are replaced, and your old week is saved so you can restore it.')+
  '<button class="ta-panel" style="display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin-bottom:12px" data-nav="season-new"><span class="ta-display" style="display:block;font-size:19px">Start a new season</span><span class="ta-muted ta-body-sm" style="display:block;margin:6px 0 0">New goals, a fresh block, your sessions carried over. This season moves to Past seasons.</span></button>'+
  '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:6px 0 18px"><button class="ta-btn ta-btn--quiet" data-nav="atlas">Adjust the plates first</button><button class="ta-btn ta-btn--quiet" data-nav="start">Describe or answer questions</button><button class="ta-btn ta-btn--quiet" data-nav="review">See the review</button><button class="ta-btn ta-btn--quiet" data-nav="goals">Edit goals</button><button class="ta-btn ta-btn--quiet" data-nav="groups">Groups</button></div>'+
  '<div class="ta-tiles">'+(plates.length?plates.map(function(p){return tileHTML(p,{});}).join(''):'<p class="ta-muted ta-body-sm">No plates in your draft right now, a rebuild will use general defaults.</p>')+'</div>'+
  '</div>';
}
/* Both addresses agree until there is a saved plan, and again when the block is over. */
export function planRouteHTML(){
 if(!isCommitted()) return draftPlanHTML();
 var pp=ppLoad();   // read once: the check and the page share it
 if(reviewIsDue(pp)) return replanPromptHTML(pp);
 return overviewHTML(pp);
}
export function weekRouteHTML(){
 if(!isCommitted()) return draftPlanHTML();
 var pp=ppLoad();
 if(reviewIsDue(pp)) return replanPromptHTML(pp);
 return weekBoardHTML(pp);
}
