import { ctx, S } from './context.js';
import { isCommitted, isReturning, loadPractice, loadTests, markVisit, sessionThisWeek } from './data-access.js';
import { esc } from './html.js';
import { activityRowHTML, todayActivities, weekActivitiesLine } from './quick-log.js';
import { sectionHTML } from './section.js';
import { PLATES, byNo } from '../data/atlas.js';
import { coverage } from '../design/motifs.js';
import { DAYS, DAYS_L } from '../engine/constants.js';
import { lighten } from '../engine/plan-builder.js';
import { doneThisCalWeek, isDoneThisWeek, isRot, itemCount, nextSessionForToday, perWeek, todayIndex, weekNumber } from '../engine/schedule.js';

export function coverageParts(pp){
 var used={what:{covered:0,total:0},how:{covered:0,total:0},why:{covered:0,total:0},where:{covered:0,total:0}};
 var counted={};
 PLATES.forEach(function(p){ used[p.group].total++; });
 Object.keys(pp.sessions).forEach(function(id){
  (pp.sessions[id].plates||[]).forEach(function(no){ if(!counted[no]){ counted[no]=true; var p=byNo[no]; if(p) used[p.group].covered++; } });
 });
 return ['what','how','why','where'].map(function(g){return {group:g,covered:used[g].covered,total:used[g].total};});
}
export function rotWeekHTML(pp){
 var N=perWeek(pp), d=doneThisCalWeek(pp), cells='';
 for(var i=0;i<N;i++) cells+='<div style="flex:1;height:30px;border-radius:6px;'+(i<d?'background:var(--ink)':'background:var(--paper-sunk)')+'"></div>';
 return '<div style="margin:6px 0 24px"><div style="display:flex;gap:6px">'+cells+'</div><div class="ta-muted ta-body-sm" style="margin-top:6px">'+d+' of '+N+' workouts this week</div></div>';
}
export function weekStripHTML(pp){
 var wk=weekNumber(pp), t=todayIndex();
 return '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin:6px 0 24px">'+DAYS.map(function(d,i){
  var has=pp.days[i]&&pp.days[i].length;
  var done=has&&isDoneThisWeek(pp,i);
  var isToday=i===t;
  var style=done?'background:var(--ink)':isToday?'border:1.5px solid var(--rule-strong)':'background:var(--paper-sunk)';
  return '<div style="text-align:center"><div class="ta-muted" style="font-size:12px">'+d[0]+'</div><div class="ta-daycell'+(done?' is-done':'')+(done&&S.stampDay===i?' is-pressing':'')+'" style="height:30px;margin-top:4px;border-radius:6px;'+style+'"></div></div>';
 }).join('')+'</div>';
}
export function todayHTML(){
 var pp=loadPractice();
 if(!pp) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Today</h1><p class="ta-body-sm ta-muted">No plan yet. Build one, then save it to schedule your week.</p><p><button class="ta-btn ta-btn--commit" data-nav="start">Build a plan</button></p></div>';
 if(S.sessionBackCached===null){ S.sessionBackCached=isReturning(); markVisit(); }
 var back=S.sessionBackCached;
 var next=nextSessionForToday(pp);
 if(!next) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Today</h1><p class="ta-body-sm ta-muted">Nothing scheduled yet. Open the week board to place a session on a day.</p><p><button class="ta-btn" data-nav="week">Open the week board</button></p></div>';
 var wk=weekNumber(pp);
 var s=sessionThisWeek(pp,next.id);
 var show=back?lighten(s):s;
 var cov=coverageParts(pp);
 var reviewDue=wk>=pp.weeks;
 var daysLeft=Math.max(0,(pp.weeks-wk)*7);
 /* A rest day: fixed days, nothing placed on today, and not the lighter "welcome back" day. */
 var rest=!back&&!isRot(pp)&&next.dayIdx!==todayIndex();
 var acts=todayActivities(), outside=weekActivitiesLine();
 return '<div class="ta-entry" style="padding-bottom:96px">'+
  '<div class="ta-muted ta-body-sm">'+(isRot(pp)?'Rotation':DAYS_L[todayIndex()])+', week '+wk+' of '+pp.weeks+'</div>'+
  (back?'<h1 class="ta-display" style="font-size:28px;margin:6px 0 4px">Welcome back.</h1><p class="ta-muted ta-body-sm" style="margin:0 0 20px">A lighter version of today is ready. Start where you are.</p>':
   (rest?'<h1 class="ta-display" style="font-size:28px;margin:6px 0 4px">Rest day</h1><p class="ta-muted ta-body-sm" style="margin:0 0 20px">Nothing is planned for today. Next: '+DAYS_L[next.dayIdx]+', '+esc(s.name)+'.</p>':
        '<h1 class="ta-display" style="font-size:28px;margin:6px 0 20px">'+esc(s.name)+'</h1>'))+
  (rest?
   '<div class="ta-panel" style="margin-bottom:24px"><button class="ta-btn ta-btn--block" data-act="ql-open">Log something you did</button>'+
    (itemCount(s)?'<button class="ta-btn ta-btn--text ta-btn--block" style="margin-top:6px;min-height:44px" data-act="startsession" data-id="'+esc(next.id)+'" data-day="'+next.dayIdx+'" data-light="0">Do '+DAYS_L[next.dayIdx]+'\u2019s session today</button>':'')+'</div>':
   '<div class="ta-panel" style="margin-bottom:12px">'+(back?'<div class="ta-display" style="font-size:20px">'+esc(show.name)+'</div>':'')+
    '<div class="ta-data" style="font-size:14px;margin:4px 0 14px">'+itemCount(show)+' exercises \u00b7 about '+show.min+' min</div>'+
    (itemCount(show)?'<button class="ta-btn ta-btn--commit ta-btn--block" data-act="startsession" data-id="'+esc(next.id)+'" data-day="'+next.dayIdx+'" data-light="'+(back?'1':'0')+'">Start session</button>':'<button class="ta-btn ta-btn--block" data-act="opensession" data-id="'+esc(next.id)+'">Add exercises first</button>')+(isRot(pp)?'<button class="ta-btn ta-btn--text ta-btn--block" style="margin-top:6px" data-act="rot-skip">Skip to the next session</button>':'')+'</div>'+
   '<p style="margin:0 0 24px"><button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="ql-open">Log something else you did</button></p>')+
  (acts.length?sectionHTML({id:'today-acts',title:'Also today',body:acts.map(activityRowHTML).join('')}):'')+
  sectionHTML({id:'today-week',title:'This week',body:(isRot(pp)?rotWeekHTML(pp):weekStripHTML(pp))+(outside?'<p class="ta-muted ta-body-sm" style="margin:-12px 0 0">'+esc(outside)+'</p>':'')})+
  sectionHTML({id:'today-coverage',title:'Plan coverage',body:'<div style="display:flex;gap:16px;align-items:center">'+coverage(cov,96)+'<div class="ta-muted ta-body-sm">'+cov.map(function(c){return c.group+' '+c.covered+'/'+c.total;}).join(' \u00b7 ')+'</div></div>'+
   '<p style="margin:14px 0 0"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="progress">Your progress</button></p>'})+
  (!back&&isCommitted()&&!loadTests().entries.length&&!ctx.LS.getItem('ta2-baseline-dismissed')?'<div class="ta-panel" style="margin-top:18px;padding:14px 16px;border-radius:8px"><div style="font-weight:500">Take your baseline, if you like.</div><div class="ta-muted ta-body-sm" style="margin:4px 0 10px">Four short tests, each with a timer and step-by-step instructions. They set your starting levels and let you see your own change later. About 35 minutes, or one test at a time.</div><div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-nav="baseline">See the tests</button><button class="ta-btn ta-btn--text" data-act="baseline-dismiss">Not now</button></div></div>':'')+
  (!back?sectionHTML({id:'today-review',title:reviewDue?'Block review is ready':'Block review in '+daysLeft+' days',desc:'See what worked and what to try next.',actions:reviewDue?'<button class="ta-btn ta-btn--quiet" data-act="blockreview">Preview</button>':''}):'')+
  '</div>';
}
