import { S } from './context.js';
import { goalPlates, hasPrefs, loadPrefs } from './data-access.js';
import { esc } from './html.js';
import { startOptionsHTML } from './plan-start.js';
import { tileHTML } from '../atlas/atlas-home.js';
import { byNo } from '../data/atlas.js';
import { seal } from '../design/motifs.js';
import { rankWeights, starterPreview } from '../engine/plan-builder.js';

export function starterPreviewHTML(goalNames,days,mins,note){
 var pv=starterPreview(goalNames,days);
 var parts=[['strength','strength'],['cardio','aerobic'],['mobility','mobility'],['skill','skill and sport']].filter(function(x){return (pv.mix[x[0]]||0)>=.05;}).map(function(x){return Math.round(pv.mix[x[0]]*100)+'% '+x[1];});
 return '<div class="ta-panel" style="margin-top:24px;padding:14px 16px;border-radius:8px"><div class="ta-display" style="font-size:19px">Your starter week</div>'+
  '<div class="ta-muted ta-body-sm" style="margin:4px 0 10px">'+pv.names.length+' session'+(pv.names.length===1?'':'s')+' a week, about '+mins+' minutes each</div>'+
  '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">'+pv.names.map(function(n){return '<span class="ta-chip">'+esc(n)+'</span>';}).join('')+'</div>'+
  '<div class="ta-body-sm">Your goals lean '+parts.join(', ')+'.'+(goalNames.length?' Goal 1, '+esc(goalNames[0])+', sets the focus of the strength and mobility sessions.':' No goals chosen, so this aims at general fitness.')+'</div>'+
  '<div class="ta-muted ta-body-sm" style="margin-top:6px">'+(note||'A first draft. After you save, you can change it session by session.')+'</div></div>';
}
export function goalOrderHTML(){
 var gs=goalPlates(); if(!gs.length) return '';
 var ws=rankWeights(Math.min(5,gs.length)), many=gs.length>1;
 return '<div style="margin-top:28px"><h2 class="ta-title" style="font-size:18px;margin:0 0 4px">'+(many?'Your goals, in order':'Your goal')+'</h2><p class="ta-muted ta-body-sm" style="margin:0 0 10px">'+(many?'Higher goals count more in the review and shape the sessions built for you. The first five count.':'It shapes the sessions built for you.')+'</p>'+
  gs.map(function(p,i){ return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--rule)"><span><span class="ta-data ta-muted" style="margin-right:8px">'+(i+1)+'</span>'+esc(p.name)+(i<5?' <span class="ta-muted ta-body-sm">'+Math.round(ws[i]*100)+'%</span>':' <span class="ta-muted ta-body-sm">not counted</span>')+'</span><span style="display:flex;gap:4px">'+
   (many?'<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goalup" data-no="'+p.no+'" aria-label="Rank higher"'+(i===0?' disabled':'')+'>\u2191</button><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goaldown" data-no="'+p.no+'" aria-label="Rank lower"'+(i===gs.length-1?' disabled':'')+'>\u2193</button>':'')+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goalrm" data-no="'+p.no+'" aria-label="Remove '+esc(p.name)+'">\u00d7</button></span></div>'; }).join('')+
  '<p style="margin:10px 0 0"><button class="ta-btn ta-btn--text" style="padding:0" data-act="start-questions">Choose or re-rank goals</button></p></div>';
}
export function draftPlanHTML(){
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 if(!plates.length) return '<div class="ta-entry" style="max-width:560px"><h1 class="ta-display" style="font-size:28px;margin:0 0 6px">Your plan</h1><p class="ta-body-sm ta-muted" style="margin:0 0 20px">No plates yet. Choose how you want to start.</p>'+startOptionsHTML()+'</div>';
 return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px;margin-bottom:4px">Your draft plan</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 20px">'+plates.length+' plate'+(plates.length===1?'':'s')+'. Free to build, browse, and change.</p>'+
  '<div class="ta-tiles">'+plates.map(function(p){return tileHTML(p,{});}).join('')+'</div>'+goalOrderHTML()+starterPreviewHTML(goalPlates().map(function(p){return p.name;}),loadPrefs().days||3,loadPrefs().minutes||40,hasPrefs()?'':'Based on 3 sessions of 40 minutes. Answer the questions to change that.')+
  '<div style="margin-top:28px"><button class="ta-btn ta-btn--commit ta-btn--block" data-act="opengate">Save plan</button></div>'+
  '<p style="margin:12px 0 0;text-align:center"><button class="ta-btn ta-btn--text" data-nav="start">Add more by describing or answering questions</button></p>'+
  '</div>';
}
export function planGateHTML(){
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean), blank=S.gateMode==='blank';
 return '<div class="ta-scrim" data-act="closegate"></div><div class="ta-sheetwrap"><div class="ta-sheet ta-enter">'+
  '<div style="display:flex;gap:14px;align-items:center;margin-bottom:14px">'+seal()+'<span class="ta-muted ta-body-sm">'+(blank?'A blank plan':plates.length+' plate'+(plates.length===1?'':'s')+' \u00b7 free to keep browsing')+'</span></div>'+
  '<h2 class="ta-title">'+(blank?'Start a blank plan.':'Your plan is ready to train.')+'</h2>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 18px">'+(blank?'Build your own week, session by session. Nothing is scheduled for you.':'Save it, schedule your week, and run each session in gym mode.')+'</p>'+
  '<div class="ta-data" style="font-size:14px;margin-bottom:14px">[price not yet set] per month \u00b7 cancel anytime</div>'+
  '<button class="ta-btn ta-btn--commit ta-btn--block" style="min-height:52px" data-act="'+(blank?'commitblank':'commitgate')+'">'+(blank?'Start blank plan':'Save plan')+'</button>'+
  '<button class="ta-btn ta-btn--text ta-btn--block" style="margin-top:8px;justify-content:center" data-act="closegate">'+(blank?'Not now':'Keep browsing')+'</button>'+
  '</div></div>';
}
