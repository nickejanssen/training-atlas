import { reviewContext } from './data-access.js';
import { S, ctx } from './context.js';
import { mutate, ppLoad } from './data-access.js';
import { chipRow, esc } from './html.js';
import { blockPlanLoad, loadPanelHTML, mapState, scopeChipsHTML, weekPlanLoad } from './load-panel.js';
import { render } from './router.js';
import { sectionHTML } from './section.js';
import { byNo } from '../data/atlas.js';
import { DAYS, INT, TYPES } from '../engine/constants.js';
import { reviewCompute } from '../engine/review.js';
import { isDoneThisWeek, isRot, itemCount, perWeek, placeSession, rotIds, todayIndex, weekNumber } from '../engine/schedule.js';
import { db } from './db.js';
import { sessionRecord } from './plan-edit.js';
import { SECTION_KEYS } from '../storage/records.js';
import { currentBlock } from '../storage/plan-queries.js';
import { hasOverride } from '../engine/week-view.js';

/* The week the board is showing: the one picked, or the current one. */
export function boardWeek(pp){ var n=S.boardWeek; return n&&n>=1&&n<=pp.weeks?n:weekNumber(pp); }
function changedInWeek(id,week){ var s=sessionRecord(id); return !!s&&SECTION_KEYS.some(function(k){ return (s.sections[k]||[]).some(function(r){ return hasOverride(r,week); }); }); }
function weekPickerHTML(pp){
 var sel=boardWeek(pp), now=weekNumber(pp), b=currentBlock(db()), kinds=(b&&b.weekKinds)||{}, chips='';
 for(var i=1;i<=pp.weeks;i++) chips+='<button class="ta-lens" data-act="board-week" data-v="'+i+'" aria-pressed="'+(i===sel)+'"'+(i===now?' aria-current="date"':'')+'>Week '+i+(kinds[i]==='deload'?', deload':'')+(i===now?' (now)':'')+'</button>';
 var isD=kinds[sel]==='deload';
 return '<div class="ta-weekpick"><div class="ta-lenses" style="flex-wrap:wrap" role="group" aria-label="Week of the block">'+chips+'</div>'+
  '<div class="ta-weekpick__line"><span class="ta-muted ta-body-sm">Showing week '+sel+(sel===now?', this week':'')+'. Sessions are the same every week unless you change one for a single week.</span>'+
  '<button class="ta-btn ta-btn--text" data-act="week-deload" data-v="'+sel+'">'+(isD?'Not a deload week':'Mark as a deload week')+'</button></div>'+
  (S.lightenAsk===sel&&isD?'<div class="ta-panel" style="margin-top:8px;padding:12px 14px;border-radius:8px"><div class="ta-body-sm">Week '+sel+' is marked as a deload, a lighter week. Take one set off each exercise in Main work and Accessories, for this week only? You can change any of them after.</div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="ta-btn ta-btn--quiet" data-act="week-lighten" data-v="'+sel+'">Take one set off</button><button class="ta-btn ta-btn--text" data-act="week-keep">Leave the sessions as they are</button></div></div>':'')+
  '</div>';
}
export function sessionCardHTML(pp,id,dayIdx,opts){
 opts=opts||{};
 var s=pp.sessions[id]; if(!s) return '';
 var done=dayIdx>=0&&isDoneThisWeek(pp,dayIdx), isToday=dayIdx===todayIndex();
 var pips=(s.plates||[]).map(function(no){var p=byNo[no]; return p?'<span class="ta-data" data-group="'+p.group+'" style="font-size:11px;color:var(--g);border:1px solid var(--rule);border-radius:3px;padding:2px 5px">'+p.no+'</span>':'';}).join('');
 var n=itemCount(s), tag=opts.next?'Next up':(done?'Done':isToday?'Today':'');
 var wkTag=opts.week&&changedInWeek(id,opts.week)?'<span class="ta-muted ta-body-sm"> · changed this week</span>':'';
 return '<div class="ta-panel'+(S.settleId===id?' is-settling':'')+'" role="button" tabindex="0"'+(opts.nodrag?'':' draggable="true"')+' data-act="opensession" data-id="'+esc(id)+'"'+(opts.nodrag?'':' data-drag-session="'+esc(id)+'" data-drag-day="'+dayIdx+'"')+' style="padding:12px 14px;border-radius:8px;cursor:pointer;'+(((isToday&&!done)||opts.next)?'border-color:var(--rule-strong)':'')+'">'+
  '<div style="display:flex;justify-content:space-between"><span class="ta-display" style="font-size:17px">'+(opts.pos?'<span class="ta-data ta-muted" style="font-size:14px;margin-right:8px">'+opts.pos+'</span>':'')+esc(s.name)+'</span><span class="ta-muted" style="font-size:12px">'+tag+'</span></div>'+
  '<div class="ta-muted ta-body-sm" style="margin-top:4px">'+esc(TYPES[s.type]?TYPES[s.type].label:s.type)+' \u00b7 '+esc(INT[s.int]?INT[s.int].label:'')+' \u00b7 '+(n?n+' exercise'+(n===1?'':'s'):'no exercises yet')+' \u00b7 about '+(s.min||0)+' min'+wkTag+'</div>'+
  (pips?'<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">'+pips+'</div>':'')+'</div>';
}
export function fixedBodyHTML(pp){
 var rows=DAYS.map(function(d,i){
  var ids=pp.days[i]||[];
  var body=ids.length?'<div style="display:flex;flex-direction:column;gap:8px">'+ids.map(function(id){return sessionCardHTML(pp,id,i,{week:boardWeek(pp)});}).join('')+'</div>':'<div class="ta-day-slot ta-muted" data-drop-day="'+i+'" style="font-size:13px">Rest, or open a session to give it this day</div>';
  return '<div class="ta-day-row" data-drop-day="'+i+'"><div class="ta-muted" style="font-size:14px;padding-top:12px">'+d+'</div>'+body+'</div>';
 }).join('');
 var tray=(pp.tray||[]).filter(function(id){return pp.sessions[id];});
 return '<div class="ta-weekboard">'+rows+'</div>'+
  '<div style="margin-top:28px"><h2 class="ta-title" style="font-size:18px;margin:0 0 4px">Not scheduled</h2>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 12px">Sessions without a day. Open one to choose a day.</p>'+
  '<div data-drop-day="-1" style="display:flex;flex-direction:column;gap:8px;min-height:44px">'+(tray.length?tray.map(function(id){return sessionCardHTML(pp,id,-1,{week:boardWeek(pp)});}).join(''):'<div class="ta-day-slot ta-muted" style="font-size:13px">Nothing waiting. New sessions you add start here.</div>')+'</div></div>';
}
export function rotBodyHTML(pp){
 var ids=rotIds(pp), L=ids.length, N=perWeek(pp), cur=L?((pp.cursor||0)%L):-1;
 var cards=ids.map(function(id,i){
  return '<div>'+sessionCardHTML(pp,id,-1,{pos:i+1,next:i===cur,nodrag:true,week:boardWeek(pp)})+
   '<div style="display:flex;gap:6px;margin-top:6px;align-items:center"><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="rot-up" data-id="'+esc(id)+'" aria-label="Move earlier"'+(i===0?' disabled':'')+'>\u2191</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="rot-down" data-id="'+esc(id)+'" aria-label="Move later"'+(i===L-1?' disabled':'')+'>\u2193</button>'+
   '<button class="ta-btn ta-btn--text" data-act="rot-remove" data-id="'+esc(id)+'">Take out of the rotation</button></div></div>';
 }).join('');
 var spares=Object.keys(pp.sessions).filter(function(id){return ids.indexOf(id)<0;});
 return '<div class="ta-panel" style="margin-bottom:18px;padding:12px 14px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:12px"><div><div style="font-weight:500">Workouts per week</div><div class="ta-muted ta-body-sm">Train on whatever days suit you. This sets how the rotation adds up in the review.</div></div>'+
  '<div style="display:flex;align-items:center;gap:10px"><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="pw-dec" aria-label="One fewer workout a week"'+(N<=1?' disabled':'')+'>\u2212</button><span class="ta-data" style="min-width:20px;text-align:center" aria-live="polite">'+N+'</span><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="pw-inc" aria-label="One more workout a week"'+(N>=7?' disabled':'')+'>+</button></div></div>'+
  '<h2 class="ta-title" style="font-size:18px;margin:0 0 4px">The rotation</h2><p class="ta-muted ta-body-sm" style="margin:0 0 12px">Sessions run in order. When you finish one, the next is waiting on Today.</p>'+
  '<div style="display:flex;flex-direction:column;gap:14px">'+(L?cards:'<div class="ta-day-slot ta-muted" style="font-size:13px">The rotation is empty. Add a session, or bring one in from below.</div>')+'</div>'+
  '<div style="margin-top:28px"><h2 class="ta-title" style="font-size:18px;margin:0 0 4px">Not in the rotation</h2><p class="ta-muted ta-body-sm" style="margin:0 0 12px">Spare sessions. They are not counted in the review.</p>'+
  '<div style="display:flex;flex-direction:column;gap:14px">'+(spares.length?spares.map(function(id){return '<div>'+sessionCardHTML(pp,id,-1,{nodrag:true,week:boardWeek(pp)})+'<div style="margin-top:6px"><button class="ta-btn ta-btn--quiet" data-act="rot-add" data-id="'+esc(id)+'">Add to the rotation</button></div></div>';}).join(''):'<div class="ta-day-slot ta-muted" style="font-size:13px">Nothing spare.</div>')+'</div></div>';
}
/* pp0: the saved plan when the caller has already read it this render. */
export function weekBoardHTML(pp0){
 var pp=arguments.length?pp0:ppLoad();
 if(!pp) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Week</h1><p class="ta-body-sm ta-muted">No plan yet.</p></div>';
 var wk=weekNumber(pp), rot=isRot(pp);
 var rvS=reviewCompute(pp,reviewContext()), rvScore=rvS.m.scheduled>0?rvS.score:null;
 var prev=ctx.LS.getItem('ta2-previous-week');
 return '<div class="ta-entry ta-board-page"><div class="no-print"><button class="ta-btn ta-btn--text ta-back" data-nav="plan">Your plan</button></div><div class="ta-muted ta-body-sm">Block '+(pp.block||1)+' \u00b7 week '+wk+' of '+pp.weeks+'</div>'+
  '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0 18px"><h1 class="ta-display" style="font-size:28px;margin:0">'+(rot?'Your rotation':'This week')+'</h1>'+
  '<div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="undo"'+(S.undoStack.length?'':' disabled')+'>Undo</button><button class="ta-btn" data-act="addsession">Add a session</button></div></div>'+
  (rvScore!==null?'<p style="margin:-6px 0 16px"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="review">Plan score '+rvScore+' of 100. See the review</button></p>':'')+
  (prev?'<div class="ta-panel" style="margin:0 0 16px;padding:12px 14px;border-radius:8px"><div class="ta-body-sm">Your previous week is saved.</div><div style="display:flex;gap:8px;margin-top:8px"><button class="ta-btn ta-btn--quiet" data-act="restore-prev">Restore it</button><button class="ta-btn ta-btn--text" data-act="drop-prev">Keep the new week</button></div></div>':'')+
  '<div class="ta-lenses" style="margin:0 0 6px">'+chipRow([['week','Fixed days'],['rotation','Rotation']],'set-mode',rot?'rotation':'week')+'</div>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 12px">'+(rot?'Sessions run in order, on whatever days you train. The next one is always waiting.':'Each session lives on a set day.')+'</p>'+
  weekPickerHTML(pp)+
  (Object.keys(pp.sessions).length?'':'<div class="ta-panel" style="margin:0 0 18px;padding:14px 16px;border-radius:8px"><div class="ta-display" style="font-size:19px">This plan is blank.</div><div class="ta-muted ta-body-sm" style="margin:6px 0 12px">Add a session, then give it exercises and a day. You can start empty or from a suggestion.</div><button class="ta-btn ta-btn--commit" data-act="addsession">Add your first session</button></div>')+
  (rot?rotBodyHTML(pp):fixedBodyHTML(pp))+
  sectionHTML({id:'board-load',title:'Training load',desc:mapState.scope==='block'?'Every week of this block added up: '+pp.weeks+' weeks.':'What week '+boardWeek(pp)+' asks of each muscle.',
   body:scopeChipsHTML(boardWeek(pp))+loadPanelHTML(mapState.scope==='block'?blockPlanLoad():weekPlanLoad(boardWeek(pp)),{freq:mapState.scope!=='block'})})+
  '</div>';
}
export function wireWeekDrag(){
 var root=document.getElementById('app');
 var dragging=null;
 root.addEventListener('dragstart',function(e){ var t=e.target.closest('[data-drag-session]'); if(!t) return; dragging={id:t.dataset.dragSession,from:+t.dataset.dragDay}; e.dataTransfer.setData('text/plain',t.dataset.dragSession); e.dataTransfer.effectAllowed='move'; });
 root.addEventListener('dragover',function(e){ if(e.target.closest('[data-drop-day]')) e.preventDefault(); });
 root.addEventListener('drop',function(e){
  var zone=e.target.closest('[data-drop-day]'); if(!zone||!dragging) return; e.preventDefault();
  var to=+zone.dataset.dropDay, id=dragging.id; dragging=null;
  mutate(function(pp){ placeSession(pp,id,to); }); S.settleId=id; render();
 });
}
