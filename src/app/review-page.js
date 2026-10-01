import { reviewContext } from './data-access.js';
import { S } from './context.js';
import { isCommitted, loadDismissed, ppLoad } from './data-access.js';
import { esc, pctTxt } from './html.js';
import { byName } from '../data/atlas.js';
import { DAYS_L, INT } from '../engine/constants.js';
import { OUT_GROUPS, buildSuggestions, reviewCompute, reviewConfidence, reviewOutcomes } from '../engine/review.js';
import { isRot, perWeek, rotIds } from '../engine/schedule.js';

export function gaugeHTML(g){
 var pc=function(x){return Math.max(0,Math.min(100,x/g.max*100));};
 return '<div style="margin-top:16px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><span style="font-weight:500">'+esc(g.label)+'</span><span class="ta-data" style="font-size:14px">'+g.v+' <span class="ta-muted">'+esc(g.unit)+'</span></span></div>'+
  '<div class="ta-gauge" role="img" aria-label="'+esc(g.label+': '+g.v+', '+g.status)+'"><div class="ta-gauge__zone" style="left:'+pc(g.lo)+'%;width:'+Math.max(2,pc(g.hi)-pc(g.lo))+'%"></div><span class="ta-gauge__min" style="left:'+pc(g.min)+'%"></span><span class="ta-gauge__mark" style="left:'+pc(g.v)+'%"></span></div>'+
  '<div class="ta-muted ta-body-sm">'+esc(g.status)+(g.applies?'':'. Not central to your goals, so it is not scored')+'</div>'+
  '<details style="margin-top:4px"><summary class="ta-muted ta-body-sm" style="cursor:pointer">Why this range</summary><p class="ta-body-sm" style="margin:6px 0 0">'+esc(g.note)+' <span class="ta-muted">Source: '+esc(g.src)+'.</span></p></details></div>';
}
export function reviewHTML(){
 var pp=ppLoad();
 if(!pp||!isCommitted()) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Plan review</h1><p class="ta-body-sm ta-muted">Save a plan first, then the review scores your week.</p><p><button class="ta-btn" data-nav="plan">Go to the plan</button></p></div>';
 var rc=reviewContext(), rv=reviewCompute(pp,rc), m=rv.m, sg=buildSuggestions(pp,rc), out=reviewOutcomes(rv), cf=reviewConfidence(rc);
 var dis=loadDismissed();
 var week=isRot(pp)?(rotIds(pp).map(function(id,i){var x=pp.sessions[id]; return '<div style="display:flex;gap:12px;padding:6px 0;border-bottom:1px solid var(--rule)"><span class="ta-muted" style="width:92px;flex:none">Session '+(i+1)+'</span><span class="ta-body-sm">'+esc(x.name)+' ('+(x.min||0)+' min, '+esc(INT[x.int]?INT[x.int].label.toLowerCase():'')+')</span></div>';}).join('')+'<p class="ta-muted ta-body-sm" style="margin:8px 0 0">Rotation, '+perWeek(pp)+' workouts a week. Sessions run in order on whatever days you train.</p>'):DAYS_L.map(function(d,i){
  var ids=pp.days[i]||[], txt=ids.length?ids.map(function(id){var x=pp.sessions[id]; return x?esc(x.name)+' ('+(x.min||0)+' min, '+esc(INT[x.int]?INT[x.int].label.toLowerCase():'')+')':'';}).join('; '):'Rest';
  return '<div style="display:flex;gap:12px;padding:6px 0;border-bottom:1px solid var(--rule)"><span class="ta-muted" style="width:92px;flex:none">'+d+'</span><span class="ta-body-sm">'+txt+'</span></div>';
 }).join('');
 var parts=rv.parts.map(function(x){
  return '<div style="margin-top:14px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-weight:500">'+esc(x.label)+' <span class="ta-muted ta-body-sm">'+Math.round(x.weight*100)+'% of the score</span></span><span class="ta-data">'+(x.value===null?'Not scored':pctTxt(x.value))+'</span></div>'+
   x.lines.map(function(l){return '<div class="ta-muted ta-body-sm" style="margin-top:2px">'+esc(l)+'</div>';}).join('')+'</div>';
 }).join('');
 var sugs=sg.length?sg.map(function(x){
  return '<div class="ta-panel" style="margin-top:12px;padding:12px 14px;border-radius:8px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><span style="font-weight:500">'+esc(x.title)+'</span>'+(x.apply&&x.delta>0?'<span class="ta-data ta-muted" style="font-size:13px">+'+x.delta+' points</span>':'')+'</div>'+
   '<div class="ta-body-sm ta-muted" style="margin-top:4px">'+esc(x.why)+'</div>'+
   '<div style="display:flex;gap:8px;margin-top:10px">'+(x.apply?'<button class="ta-btn ta-btn--quiet" data-act="rv-apply" data-key="'+x.key+'">Apply</button>':'')+'<button class="ta-btn ta-btn--text" data-act="rv-dismiss" data-key="'+x.key+'">Dismiss</button></div></div>';
 }).join(''):'<p class="ta-muted ta-body-sm" style="margin:10px 0 0">Nothing to suggest right now.</p>';
 var goalsHTML=rv.goals.map(function(g,gi){
  var gp=byName[g.name], gno=gp?gp.no:'';
  return '<div style="margin-top:14px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="font-weight:500">'+(gi+1)+'. '+esc(g.name)+' <span class="ta-muted ta-body-sm">weight '+Math.round(g.weight*100)+'%</span></span><span style="display:flex;align-items:center;gap:4px"><span class="ta-data">'+pctTxt(g.cover)+'</span>'+(rv.goals.length>1?'<span class="no-print" style="display:flex;gap:4px"><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goalup" data-no="'+gno+'" aria-label="Rank higher"'+(gi===0?' disabled':'')+'>\u2191</button><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goaldown" data-no="'+gno+'" aria-label="Rank lower"'+(gi===rv.goals.length-1?' disabled':'')+'>\u2193</button></span>':'')+'</span></div>'+
   '<div class="ta-body-sm ta-muted" style="margin-top:2px">'+g.qualities.map(function(q){return esc(q.q)+' '+pctTxt(q.c);}).join(' \u00b7 ')+'</div></div>';
 }).join('');
 var outHTML=OUT_GROUPS.map(function(lb,bi){
  var list=out.filter(function(o){return o.b===bi;}); if(!list.length) return '';
  return '<div style="margin-top:14px"><div style="font-weight:500">'+lb+'</div>'+list.map(function(o){
   return '<div style="margin-top:8px"><div class="ta-body-sm"><span class="ta-data">'+esc(o.t)+'</span>: '+esc(o.w)+' <span class="ta-muted">Confidence: '+o.c+'.</span></div>'+(o.vet?'<div class="ta-muted ta-body-sm">'+esc(o.vet)+'</div>':'')+'</div>';
  }).join('')+'</div>';
 }).join('')||'<p class="ta-muted ta-body-sm" style="margin:10px 0 0">Add sessions with exercises to see what to expect.</p>';
 var cfHTML='<div style="margin-top:10px"><span class="ta-display" style="font-size:22px">'+cf.level+'</span> <span class="ta-muted ta-body-sm">based on the evidence level recorded for each plate in your plan</span></div>'+
  cf.reasons.map(function(r){return '<div class="ta-body-sm" style="margin-top:8px"><span style="font-weight:500">'+esc(r.name)+'</span> <span class="ta-muted">('+esc(r.tier)+' evidence)</span>: '+esc(r.text)+'</div>';}).join('');
 return '<div class="ta-entry" style="max-width:720px">'+
  '<div class="no-print" style="display:flex;justify-content:space-between;align-items:center;gap:10px"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="plan">Back to the week</button><span style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="undo"'+(S.undoStack.length?'':' disabled')+'>Undo</button><button class="ta-btn ta-btn--quiet" data-act="print">Print or save as PDF</button></span></div>'+
  '<h1 class="ta-display" style="font-size:28px;margin:14px 0 4px">Plan review</h1>'+
  '<div style="display:flex;align-items:baseline;gap:10px"><span class="ta-display" style="font-size:56px;line-height:1">'+rv.score+'</span><span class="ta-muted">out of 100</span></div>'+
  '<p class="ta-muted ta-body-sm" style="margin:6px 0 0">How well this week fits your goals, on paper. It is a guide, not a grade. Evidence strength does not lower it. That shows up in Confidence below.</p>'+
  (rv.goalInfo.defaulted?'<p class="ta-body-sm" style="margin:8px 0 0">You have not chosen a goal, so the review uses general fitness.</p>':'')+
  (rv.goalInfo.extra?'<p class="ta-body-sm" style="margin:8px 0 0">The review counts your first five goals. '+rv.goalInfo.extra+' more are left out.</p>':'')+
  parts+
  '<div class="ta-rv-sec"><h2 class="ta-title">Your week</h2>'+week+'</div>'+
  '<div class="ta-rv-sec"><h2 class="ta-title">Weekly dose</h2><p class="ta-muted ta-body-sm" style="margin:0">The shaded band is the sweet spot. The dot is your week. These are guides, and nothing is blocked.</p>'+rv.gauges.map(gaugeHTML).join('')+'</div>'+
  '<div class="ta-rv-sec no-print"><h2 class="ta-title">Suggestions</h2><p class="ta-muted ta-body-sm" style="margin:0">Ranked by how much each would move the score. Apply one, and undo if you disagree. Dismiss anything you do not want to see.</p>'+sugs+(dis.length?'<p style="margin:12px 0 0"><button class="ta-btn ta-btn--text" style="padding:0" data-act="rv-restore">Bring back '+dis.length+' dismissed</button></p>':'')+'</div>'+
  '<div class="ta-rv-sec"><h2 class="ta-title">Goal coverage</h2><p class="ta-muted ta-body-sm" style="margin:0">Higher goals count more. Use the arrows to change the order.</p>'+goalsHTML+'</div>'+
  '<div class="ta-rv-sec"><h2 class="ta-title">What to expect, and when</h2><p class="ta-muted ta-body-sm" style="margin:0">Typical timelines for people who follow a plan like this. Yours will differ.</p>'+outHTML+'</div>'+
  '<div class="ta-rv-sec"><h2 class="ta-title">Confidence</h2>'+cfHTML+'</div>'+
  '<div class="ta-rv-sec"><h2 class="ta-title">What this review cannot see</h2><p class="ta-body-sm" style="margin:6px 0 0">It scores the plan on paper. It cannot see your nutrition, sleep, stress, injuries, or how your body responds. Scores and timelines are guides, not promises or medical advice. If you have a health condition or an injury, check the plan with a clinician first.</p></div></div>';
}
