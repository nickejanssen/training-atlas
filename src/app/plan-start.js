import { S } from './context.js';
import { goalPlates, loadPrefs, markStartChoice, savePlan, savePrefs } from './data-access.js';
import { starterPreviewHTML } from './draft-plan.js';
import { esc } from './html.js';
import { PLATES, byName, byNo } from '../data/atlas.js';
import { rankWeights } from '../engine/plan-builder.js';

export function setGoalRanking(names){
 var goalNos=[]; names.forEach(function(n){ var p=byName[n]; if(p&&p.group==='why'&&goalNos.indexOf(p.no)<0) goalNos.push(p.no); });
 goalNos=goalNos.slice(0,5);
 var keep=S.PLAN.filter(function(no){ var p=byNo[no]; return !(p&&p.group==='why'); });
 S.PLAN=goalNos.concat(keep); savePlan(S.PLAN);
}
export function moveGoal(no,dir){
 var idxs=[]; S.PLAN.forEach(function(n,i){ var p=byNo[n]; if(p&&p.group==='why') idxs.push(i); });
 var k=-1; idxs.forEach(function(i,x){ if(S.PLAN[i]===no) k=x; });
 var j=k+dir; if(k<0||j<0||j>=idxs.length) return false;
 var t=S.PLAN[idxs[k]]; S.PLAN[idxs[k]]=S.PLAN[idxs[j]]; S.PLAN[idxs[j]]=t; savePlan(S.PLAN); return true;
}

/* ===== Applying parsed or answered signals to the draft plan ===== */
export function addPlatesByName(names){
 names.forEach(function(n){ var p=byName[n]; if(p && S.PLAN.indexOf(p.no)<0) S.PLAN.push(p.no); });
 savePlan(S.PLAN);
}
export function applyIntake(result){
 var added=[]; S.lastIntakeSkipped=0;
 if(result.ranked){
  setGoalRanking(result.goals||[]);
  (result.goals||[]).forEach(function(n){ if(byName[n]) added.push(n); });
  S.PLAN=S.PLAN.filter(function(no){ var p=byNo[no]; return !(p&&p.group==='how'&&p.cat==='modality'); }); savePlan(S.PLAN);
 } else {
  var cur=goalPlates().length;
  (result.goals||[]).forEach(function(n){ var p=byName[n]; if(!p) return; var already=S.PLAN.indexOf(p.no)>-1; if(already||cur<5){ added.push(n); if(!already) cur++; } else S.lastIntakeSkipped++; });
 }
 (result.equip||[]).forEach(function(n){ if(byName[n]) added.push(n); });
 if(result.intensity && byName[result.intensity]) added.push(result.intensity);
 addPlatesByName(added);
 var prefs=loadPrefs();
 if(result.days) prefs.days=Math.max(1,Math.min(7,result.days));
 if(result.minutes) prefs.minutes=result.minutes;
 savePrefs(prefs);
 markStartChoice();
 return added;
}

/* ===== Screens ===== */ /* null | 'describe' | 'questions' */
export function startOptionsHTML(){
 var card='cursor:pointer;text-align:left;width:100%;display:block;font:inherit;color:inherit';
 return '<button class="ta-panel" style="margin-bottom:14px;'+card+'" data-act="start-describe"><span class="ta-display" style="display:block;font-size:19px">Describe what you want</span><span class="ta-muted ta-body-sm" style="display:block;margin:6px 0 0">Write a sentence or two. We will pick a starting set of plates for you.</span></button>'+
  '<button class="ta-panel" style="margin-bottom:14px;'+card+'" data-act="start-questions"><span class="ta-display" style="display:block;font-size:19px">Answer a few questions</span><span class="ta-muted ta-body-sm" style="display:block;margin:6px 0 0">Rank up to five goals, then time and equipment. About a minute.</span></button>'+
  '<button class="ta-panel" style="'+card+'" data-act="start-blank"><span class="ta-display" style="display:block;font-size:19px">Start from scratch</span><span class="ta-muted ta-body-sm" style="display:block;margin:6px 0 0">Start with a blank week and build it session by session.</span></button>';
}
export function startChoiceHTML(){
 if(S.startMode==='describe') return describeHTML();
 if(S.startMode==='questions') return questionsHTML();
 return '<div class="ta-entry" style="max-width:560px">'+
  '<h1 class="ta-display" style="font-size:32px;margin:0 0 10px">What do you want from training?</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 24px">'+(S.PLAN.length?'Anything you pick here is added to the '+S.PLAN.length+' plate'+(S.PLAN.length===1?'':'s')+' already in your draft.':'Pick whichever gets you moving fastest. Nothing here is final, you can change everything by hand afterward.')+'</p>'+
  startOptionsHTML()+
  (S.PLAN.length?'<p style="margin:20px 0 0"><button class="ta-btn ta-btn--text" data-nav="plan">Back to your plan</button></p>':'')+
  '</div>';
}
export function describeHTML(){
 return '<div class="ta-entry" style="max-width:560px">'+
  '<h1 class="ta-display" style="font-size:28px;margin:0 0 10px">Describe what you want</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 16px">For example: I want to lose weight and feel less stressed. I can train about 4 days a week, 30 minutes, mostly dumbbells at home.</p>'+
  '<textarea id="describe-text" class="ta-search" style="height:120px;align-items:flex-start;padding-top:10px;width:100%" placeholder="Write a sentence or two"></textarea>'+
  '<div style="display:flex;gap:10px;margin-top:14px"><button class="ta-btn ta-btn--quiet" data-act="start-back">Back</button><button class="ta-btn ta-btn--commit" data-act="describe-go">Show my starting plan</button></div>'+
  '</div>';
}
export function rankRowsHTML(names){
 var n=names.length, ws=rankWeights(n);
 return names.map(function(nm,i){
  return '<div class="ta-panel" style="display:flex;align-items:center;gap:10px;padding:10px 12px;margin-bottom:8px;border-radius:8px"><span class="ta-display" style="font-size:22px;width:24px;text-align:center">'+(i+1)+'</span>'+
   '<span style="flex:1;min-width:0"><span style="font-weight:500">'+esc(nm)+'</span><span class="ta-muted ta-body-sm" style="display:block">'+Math.round(ws[i]*100)+'% of the plan</span></span>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="q-up" data-name="'+esc(nm)+'" aria-label="Rank higher"'+(i===0?' disabled':'')+'>\u2191</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="q-down" data-name="'+esc(nm)+'" aria-label="Rank lower"'+(i===n-1?' disabled':'')+'>\u2193</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="q-remove" data-name="'+esc(nm)+'" aria-label="Remove '+esc(nm)+'">\u00d7</button></div>';
 }).join('');
}
export function questionsHTML(){
 var goalPl=PLATES.filter(function(p){return p.group==='why';});
 var equipPlates=PLATES.filter(function(p){return p.group==='how' && p.cat==='modality';});
 if((S.qState.step||1)===1){
  return '<div class="ta-entry" style="max-width:560px">'+
   '<h1 class="ta-display" style="font-size:28px;margin:0 0 4px">What matters most right now?</h1>'+
   '<p class="ta-muted ta-body-sm" style="margin:0 0 18px">Pick up to five, then put them in order. Your first goal shapes most of your plan. The rest add flavor.</p>'+
   (S.qState.goals.length?'<div class="ta-label" style="margin-bottom:8px">Your ranking</div>'+rankRowsHTML(S.qState.goals)+'<div style="height:10px"></div>':'<p class="ta-body-sm" style="margin:0 0 14px">No goals chosen yet. You can skip this, and the plan will aim at general fitness.</p>')+
   '<div class="ta-label" style="margin-bottom:8px">'+(S.qState.goals.length?'Add or remove goals':'Choose goals')+' <span class="ta-muted">('+S.qState.goals.length+' of 5)</span></div>'+
   '<div class="ta-lenses" style="flex-wrap:wrap;margin-bottom:24px">'+goalPl.map(function(p){var i=S.qState.goals.indexOf(p.name); return '<button class="ta-lens" data-q-goal="'+esc(p.name)+'" aria-pressed="'+(i>-1)+'">'+(i>-1?(i+1)+'. ':'')+esc(p.name)+'</button>';}).join('')+'</div>'+
   '<div style="display:flex;gap:10px"><button class="ta-btn ta-btn--quiet" data-act="start-back">Back</button><button class="ta-btn ta-btn--commit" style="flex:1" data-act="q-next">Next: time and equipment</button></div>'+
   '</div>';
 }
 return '<div class="ta-entry" style="max-width:560px">'+
  '<h1 class="ta-display" style="font-size:28px;margin:0 0 4px">Time and equipment</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 20px">How often you can train, how long, and what you have.</p>'+
  '<div style="margin-bottom:16px"><div class="ta-label" style="margin-bottom:8px">Days a week</div><div class="ta-lenses">'+[1,2,3,4,5,6].map(function(n){return '<button class="ta-lens" data-q-days="'+n+'" aria-pressed="'+(S.qState.days===n)+'">'+n+'</button>';}).join('')+'</div></div>'+
  '<div style="margin-bottom:16px"><div class="ta-label" style="margin-bottom:8px">Minutes a session</div><div class="ta-lenses">'+[15,30,45,60,90].map(function(n){return '<button class="ta-lens" data-q-min="'+n+'" aria-pressed="'+(S.qState.minutes===n)+'">'+n+'</button>';}).join('')+'</div></div>'+
  '<div style="margin-bottom:8px"><div class="ta-label" style="margin-bottom:8px">Equipment</div><div class="ta-lenses" style="flex-wrap:wrap">'+equipPlates.map(function(p){return '<button class="ta-lens" data-q-equip="'+esc(p.name)+'" aria-pressed="'+(S.qState.equip.indexOf(p.name)>-1)+'">'+esc(p.name)+'</button>';}).join('')+'</div></div>'+
  starterPreviewHTML(S.qState.goals,S.qState.days,S.qState.minutes,'Updates as you change your answers.')+
  '<div style="display:flex;gap:10px;margin-top:24px"><button class="ta-btn ta-btn--quiet" data-act="q-back">Back</button><button class="ta-btn ta-btn--commit" style="flex:1" data-act="questions-go">Show my starting plan</button></div>'+
  '</div>';
}
