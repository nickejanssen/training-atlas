import { findRow, sessionRecord, sheetRow } from './plan-edit.js';
import { effortLevel, rpeLabel } from '../engine/prescription-text.js';
import { S, ctx } from './context.js';
import { storageBannerGymHTML } from './chrome.js';
import { loadPractice, ppLoad, savePractice, sessionThisWeek, unitPref } from './data-access.js';
import { hasOverride, rowForWeek } from '../engine/week-view.js';
import { esc } from './html.js';
import { latestLog, loadPanelHTML, logLoad } from './load-panel.js';
import { render } from './router.js';
import { sectionHTML } from './section.js';
import { lighten } from '../engine/plan-builder.js';
import { fmtSet, groupSets } from '../engine/progress.js';
import { flatItems, isRot, restSeconds, rotIds, setsOf, weekNumber } from '../engine/schedule.js';

export function summaryHTML(){
 var pp=ppLoad(), l=pp&&pp.log[0];
 if(!l||!l.sets||!l.sets.length) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Nothing logged yet</h1><p class="ta-muted ta-body-sm">Finish a session with at least one set and its summary appears here.</p><p><button class="ta-btn" data-nav="today">Back to Today</button></p></div>';
 var groups=groupSets(l.sets), mins=Math.max(1,Math.round((l.dur||0)/60));
 var rows=groups.map(function(g){
  var prev=null;
  for(var i=1;i<pp.log.length&&!prev;i++){ var pl=pp.log[i]; if(pl.sets&&pl.sets.length){ var m=pl.sets.filter(function(x){return x.key===g.key;}); if(m.length) prev=m; } }
  return '<div style="padding:12px 0;border-bottom:1px solid var(--rule)"><div style="font-weight:500">'+esc(g.name)+'</div><div class="ta-data" style="font-size:15px;margin-top:4px">'+g.sets.map(fmtSet).map(esc).join(', ')+'</div>'+(prev?'<div class="ta-muted ta-body-sm" style="margin-top:2px">Last time: '+prev.map(fmtSet).map(esc).join(', ')+'</div>':'')+'</div>';
 }).join('');
 var when=''; try{ when=new Date(l.date).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}); }catch(e){}
 return '<div class="ta-entry" style="max-width:640px"><div class="ta-muted ta-body-sm">'+esc(when)+'</div><h1 class="ta-display" style="font-size:28px;margin:6px 0 4px">Session logged.</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 16px">'+esc(l.name||'Session')+' \u00b7 about '+mins+' min \u00b7 '+l.sets.length+' set'+(l.sets.length===1?'':'s')+' across '+groups.length+' exercise'+(groups.length===1?'':'s')+'</p>'+rows+
  (function(){ var lg=latestLog(); return lg?sectionHTML({id:'summary-load',title:'What this session worked',body:loadPanelHTML(logLoad(lg),{emptyText:'Nothing in Main work or Accessories was logged.'})}):''; })()+
  '<div style="margin-top:24px"><button class="ta-btn ta-btn--commit ta-btn--block" data-nav="today">Back to Today</button><p style="margin:12px 0 0;text-align:center"><button class="ta-btn ta-btn--text" data-nav="progress">See your progress</button></p></div></div>';
}

/* ===== Gym mode ===== */
export var gym={sid:null,dayIdx:null,light:false,i:0,setNo:1,resting:false,restLeft:0,restEndsAt:0,startedAt:0,timer:null,elapsed:0,elTimer:null,editing:false,leaving:false,done:[],load:'',reps:'',allDone:false,effort:null,setStartedAt:0};
export function gymSession(){
 var pp=loadPractice(); if(!pp) return null;
 var s=sessionThisWeek(pp,gym.sid); if(!s) return null;
 return gym.light?lighten(s):s;
}
export function setKind(it){ return /\d+\s*(min|sec|s)\b/i.test(it.reps||'')?'time':'reps'; }
export function repsTarget(it){ var m=/(\d+)/.exec(it.reps||''); return m?+m[1]:''; }
export function itemKey(it){ return it.ex?('ex:'+it.ex):('nm:'+String(it.name||'').trim().toLowerCase()); }
export function numOrNull(v,lo,hi){ var n=parseFloat(v); if(isNaN(n)) return null; return Math.max(lo,Math.min(hi,n)); }
export function lastPerf(pp,it,skip){
 var k=itemKey(it);
 for(var i=(skip||0);i<pp.log.length;i++){ var l=pp.log[i]; if(!l.sets||!l.sets.length) continue; var m=l.sets.filter(function(x){return x.key===k;}); if(m.length) return {sets:m,date:l.date}; }
 return null;
}
export function prefill(pp,it,setNo){
 if(setKind(it)!=='reps') return {load:'',reps:''};
 var lp=pp?lastPerf(pp,it):null, unit=unitPref();
 if(lp){ var pick=lp.sets.filter(function(x){return x.set===setNo;})[0]||lp.sets[lp.sets.length-1]; return {load:(pick.unit===unit&&pick.load!=null)?String(pick.load):'',reps:pick.reps!=null?String(pick.reps):String(repsTarget(it))}; }
 var r=rowRecord(it), rl=r&&r.load&&r.load.unit===unit?String(r.load.value):'';
 return {load:rl,reps:String(repsTarget(it))};
}
export function rowRecord(it){ var s=sessionRecord(gym.sid), f=s&&findRow(s,it.id), pp=loadPractice(); return f?rowForWeek(f.row,pp?weekNumber(pp):null):null; }
export function resetPrefill(){
 var s=gymSession(); if(!s) return; var flat=flatItems(s), cur=flat[Math.min(gym.i,flat.length-1)]; if(!cur) return;
 var pf=prefill(loadPractice(),cur.item,gym.setNo); gym.load=pf.load; gym.reps=pf.reps;
 var rr=rowRecord(cur.item); gym.effort=rr?effortLevel(rr.effort):null; gym.setStartedAt=Date.now();
}
export function setEntryHTML(it){
 if(gym.resting||gym.editing||setKind(it)!=='reps') return '';
 var lp=lastPerf(loadPractice(),it), unit=unitPref();
 var line=lp?'<div class="ta-muted" style="font-size:14px;margin-top:14px">Last time: '+lp.sets.map(fmtSet).map(esc).join(', ')+'</div>':'';
 var box=function(label,id,val,dec,inc,mode,extra){ return '<div style="flex:1;min-width:0"><div class="ta-muted" style="font-size:13px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center"><span>'+label+'</span>'+(extra||'')+'</div><div class="ta-step"><button class="ta-btn" data-act="'+dec+'" aria-label="Lower '+label.toLowerCase()+'">\u2212</button><input id="'+id+'" inputmode="'+mode+'" enterkeyhint="done" value="'+esc(val)+'" aria-label="'+label+'"><button class="ta-btn" data-act="'+inc+'" aria-label="Raise '+label.toLowerCase()+'">+</button></div></div>'; };
 var rpe=ctx.LS.getItem('ta2-effort-display')==='rpe';
 var chips='<div class="ta-lenses" style="margin-top:14px" aria-label="How hard was it">'+[['easy','Easy'],['hard','Hard'],['max','Max']].map(function(l){return '<button class="ta-lens" style="min-height:64px;flex:1;justify-content:center" data-act="gym-effort" data-v="'+l[0]+'" aria-pressed="'+(gym.effort===l[0])+'">'+(rpe?rpeLabel(l[0]):l[1])+'</button>';}).join('')+'</div>';
 return line+'<div style="display:flex;gap:12px;margin-top:14px">'+box('Load','gym-load',gym.load,'gym-load-dec','gym-load-inc','decimal','<button class="ta-btn ta-btn--text" style="min-height:44px;min-width:44px;padding:0;color:var(--gym-muted)" data-act="gym-unit" aria-label="Switch between pounds and kilograms">'+unit+'</button>')+box('Reps','gym-reps',gym.reps,'gym-reps-dec','gym-reps-inc','numeric')+'</div>'+chips;
}
/* While editing in a workout: a row linked to a group changes the group (unless this week already has its own change), so say so. */
function sharedNoteHTML(rowId){
 var at=sheetRow({gid:null,sessionId:gym.sid,week:null},rowId);
 if(!at||!at.group||hasOverride(at.base,weekNumber(loadPractice()))) return '';
 return '<p class="ta-body-sm ta-muted">Part of '+esc(at.group.name)+'. A change here changes every session that uses it.</p>';
}
export function gymHTML(){
 var s=gymSession();
 if(!s) return '<div class="ta-gym" style="min-height:100vh;padding:20px"><p>Session not found.</p><p><button class="ta-btn ta-btn--xl" style="background:transparent;color:var(--gym-text);border-color:var(--gym-muted)" data-act="gymdiscard">Back to Today</button></p></div>';
 var flat=flatItems(s);
 if(!flat.length) return '<div class="ta-gym" style="min-height:100vh;padding:20px"><p>This session has no exercises yet.</p><p><button class="ta-btn ta-btn--xl" style="background:transparent;color:var(--gym-text);border-color:var(--gym-muted)" data-act="gymdiscard">Back to Today</button></p></div>';
 if(gym.leaving) return '<div class="ta-gym" style="min-height:100vh;padding:24px 18px;display:flex;flex-direction:column;gap:12px"><h1 class="ta-display" style="font-size:28px;margin:24px 0 4px">Leave this session?</h1><p style="color:var(--gym-muted);font-size:15px;margin:0 0 16px">You have finished '+gym.i+' of '+flat.length+' exercises.</p><button class="ta-btn ta-btn--commit ta-btn--xl" data-act="gymfinish">Log it and finish</button><button class="ta-btn ta-btn--xl" style="background:transparent;color:var(--gym-text);border-color:var(--gym-muted)" data-act="gymdiscard">Discard it</button><button class="ta-btn ta-btn--text ta-btn--xl" style="color:var(--gym-muted)" data-act="gymkeep">Keep going</button></div>';
 if(gym.allDone){ var lastS=gym.done[gym.done.length-1]; return '<div class="ta-gym" style="min-height:100vh;padding:24px 18px;display:flex;flex-direction:column;gap:12px">'+storageBannerGymHTML()+'<h1 class="ta-display" style="font-size:30px;margin:24px 0 4px">That is the session.</h1><p style="color:var(--gym-muted);font-size:15px;margin:0 0 8px">'+gym.done.length+' set'+(gym.done.length===1?'':'s')+' logged in about '+Math.max(1,Math.round(gym.elapsed/60))+' minutes. Check the last one, then finish.</p>'+(lastS?'<div style="font-size:16px">Last set: '+esc(lastS.name)+', '+esc(fmtSet(lastS))+'</div>':'')+'<div style="flex:1"></div><button class="ta-btn ta-btn--xl" style="background:transparent;color:var(--gym-text);border-color:var(--gym-muted)" data-act="gymundo">Undo last set</button><button class="ta-btn ta-btn--commit ta-btn--xl" data-act="gymfinish">Finish session</button></div>'; }
 var cur=flat[Math.min(gym.i,flat.length-1)];
 var it=cur.item, total=setsOf(it);
 var next=flat[gym.i+1];
 var mm=Math.floor(gym.elapsed/60),ss=gym.elapsed%60;
 var rm=Math.floor(gym.restLeft/60),rs=gym.restLeft%60;
 var pct=gym.resting?Math.max(0,100-Math.round(100*gym.restLeft/Math.max(1,restSeconds(it.rest)))):0;
 return '<div class="ta-gym" style="min-height:100vh;padding:16px 18px;display:flex;flex-direction:column">'+
  '<div style="display:flex;justify-content:space-between;font-size:14px"><span class="ta-muted">'+esc(s.name)+' \u00b7 '+(gym.i+1)+' of '+flat.length+'</span><span class="ta-data ta-muted">'+mm+':'+String(ss).padStart(2,'0')+'</span></div>'+
  storageBannerGymHTML()+
  '<div style="margin-top:6px"><button class="ta-btn ta-btn--text" style="color:var(--gym-muted);padding:0;min-height:44px" data-act="gymleave">Leave session</button></div>'+
  '<h1 class="ta-display" style="font-size:30px;margin:28px 0 4px">'+esc(it.name)+'</h1>'+
  '<div class="ta-data ta-muted" style="font-size:15px">Set '+gym.setNo+' of '+total+'</div>'+
  (gym.editing?
   '<div style="margin:20px 0"><label class="ta-body-sm">Sets<br><input id="gym-sets" class="ta-search" style="height:40px;margin-top:4px" value="'+esc(it.sets)+'"></label><br><br><label class="ta-body-sm">Reps / time<br><input id="gym-reps" class="ta-search" style="height:40px;margin-top:4px" value="'+esc(it.reps)+'"></label>'+sharedNoteHTML(it.id)+'</div>':
   '<div class="ta-data-hero" style="margin:28px 0 6px">'+esc(it.reps||'')+'</div><div class="ta-data-lg ta-muted">'+esc(it.eff||'')+'</div>'+setEntryHTML(it)
  )+
  (gym.resting&&gym.done.length?'<div style="margin-top:20px;font-size:16px">Last set: '+esc(fmtSet(gym.done[gym.done.length-1]))+'</div>':'')+
  (gym.resting?'<div style="margin-top:36px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="ta-muted" style="font-size:14px">Rest</span><span class="ta-data-lg" id="gym-rest-txt">'+rm+':'+String(rs).padStart(2,'0')+'</span></div><div class="ta-meter" style="margin-top:8px"><i id="gym-rest-bar" style="width:'+pct+'%"></i></div></div>':'')+
  '<div style="flex:1"></div>'+
  (next?'<div class="ta-muted" style="font-size:13px;margin-bottom:12px">Next: '+esc(next.item.name)+' \u00b7 '+setsOf(next.item)+' \u00d7 '+esc(next.item.reps)+'</div>':'<div class="ta-muted" style="font-size:13px;margin-bottom:12px">Last exercise. Set done finishes the session.</div>')+
  (gym.done.length?'<div style="margin-bottom:8px"><button class="ta-btn ta-btn--text" style="color:var(--gym-muted);padding:0;min-height:44px" data-act="gymundo">Undo last set</button></div>':'')+
  '<div style="display:grid;grid-template-columns:1fr 2.2fr;gap:10px">'+
  '<button class="ta-btn ta-btn--xl" style="background:transparent;color:var(--gym-text);border-color:var(--gym-muted)" data-act="gymedit">'+(gym.editing?'Save':'Edit')+'</button>'+
  '<button class="ta-btn ta-btn--commit ta-btn--xl" data-act="gymdone">'+(gym.resting?'Skip rest':'Set done')+'</button></div>'+
  '</div>';
}
export var GYM_KEY='ta2-gym-state';
export function requestWake(){ try{ if(navigator.wakeLock&&navigator.wakeLock.request){ navigator.wakeLock.request('screen').then(function(x){ S.wakeSentinel=x; }).catch(function(){}); } }catch(e){} }
export function releaseWake(){ try{ if(S.wakeSentinel){ S.wakeSentinel.release(); S.wakeSentinel=null; } }catch(e){} }
export function saveGym(){
 if(!gym.sid){ ctx.LS.removeItem(GYM_KEY); return; }
 ctx.LS.setItem(GYM_KEY,JSON.stringify({sid:gym.sid,dayIdx:gym.dayIdx,light:gym.light,i:gym.i,setNo:gym.setNo,resting:gym.resting,restEndsAt:gym.restEndsAt,startedAt:gym.startedAt,done:gym.done,load:gym.load,reps:gym.reps,allDone:gym.allDone,effort:gym.effort,setStartedAt:gym.setStartedAt,savedAt:Date.now()}));
}
/* Timers are computed from timestamps, so a locked phone or a backgrounded tab cannot freeze them. */
export function gymSync(){
 if(!gym.sid) return;
 if(gym.startedAt) gym.elapsed=Math.max(0,Math.floor((Date.now()-gym.startedAt)/1000));
 if(gym.resting){
  gym.restLeft=Math.max(0,Math.ceil((gym.restEndsAt-Date.now())/1000));
  if(gym.restLeft<=0){ gym.resting=false; gym.setStartedAt=Date.now(); if(gym.timer){ clearInterval(gym.timer); gym.timer=null; } saveGym(); }
 }
}
export function gymTick(){
 gymSync();
 var app=document.getElementById('app'); if(app.querySelector('.ta-gym')&&!gym.leaving) render();
}
export function startGymTimers(){
 if(gym.elTimer) clearInterval(gym.elTimer);
 gym.elTimer=setInterval(function(){
  var was=gym.resting; gymSync();
  if(was&&!gym.resting){ render(); return; }
  var el=document.querySelector('.ta-gym .ta-data.ta-muted'); if(el&&!gym.leaving) el.textContent=Math.floor(gym.elapsed/60)+':'+String(gym.elapsed%60).padStart(2,'0');
 },1000);
 requestWake();
}
export function stopGymTimers(){
 if(gym.elTimer){ clearInterval(gym.elTimer); gym.elTimer=null; }
 if(gym.timer){ clearInterval(gym.timer); gym.timer=null; }
 releaseWake();
}
export function endGym(){ stopGymTimers(); gym.sid=null; gym.leaving=false; gym.resting=false; gym.allDone=false; gym.done=[]; gym.load=''; gym.reps=''; saveGym(); location.hash='today'; }
export function finishGym(){
 S.loggedSets=0; gymSync();
 var pp=loadPractice();
 if(pp){
  var sn=pp.sessions[gym.sid];
  var planned=flatItems(gymSession()||{items:{warmup:[],skill:[],main:[],acc:[],cond:[],cool:[]}}).reduce(function(a,x){return a+setsOf(x.item);},0);
  var status=gym.done.length===0?'skipped':(gym.done.length>=planned?'completed':'partial');
  pp.log.unshift({sessionId:gym.sid,dayIdx:gym.dayIdx,date:new Date().toISOString(),week:weekNumber(pp),block:pp.block||1,name:sn?sn.name:'Session',dur:gym.elapsed,status:status,sets:gym.done.slice()});
  S.loggedSets=gym.done.length;
  if(isRot(pp)){ var ri=rotIds(pp), ix=ri.indexOf(gym.sid); if(ix>-1) pp.cursor=(ix+1)%ri.length; }
  savePractice(pp);
 }
 S.stampDay=gym.dayIdx;
 endGym();
 if(S.loggedSets>0) location.hash='summary';
}
/* A session in progress survives a reload, a phone lock, or a closed tab for up to 8 hours. */
export function restoreGym(){
 var raw=ctx.LS.getItem(GYM_KEY); if(!raw) return;
 try{
  var g=JSON.parse(raw), pp=loadPractice();
  var fresh=g&&g.savedAt&&(Date.now()-g.savedAt)<8*3600*1000;
  if(!g||!g.sid||!fresh||!pp||!pp.sessions||!pp.sessions[g.sid]){ ctx.LS.removeItem(GYM_KEY); return; }
  gym.sid=g.sid; gym.dayIdx=+g.dayIdx; gym.light=!!g.light; gym.i=+g.i||0; gym.setNo=+g.setNo||1;
  gym.startedAt=+g.startedAt||Date.now(); gym.resting=!!g.resting; gym.restEndsAt=+g.restEndsAt||0; gym.editing=false; gym.leaving=false;
  gym.done=Array.isArray(g.done)?g.done:[]; gym.load=g.load==null?'':String(g.load); gym.reps=g.reps==null?'':String(g.reps); gym.allDone=!!g.allDone&&gym.done.length>0; gym.effort=g.effort||null; gym.setStartedAt=+g.setStartedAt||Date.now();
  gymSync();
  if(gym.resting){ gym.timer=setInterval(gymTick,1000); }
  startGymTimers();
  if(location.hash.indexOf('#plate:')!==0) location.hash='gym:'+gym.sid;
 }catch(e){ ctx.LS.removeItem(GYM_KEY); gym.sid=null; }
}
