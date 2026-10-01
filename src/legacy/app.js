/* The whole app, moved here unchanged from training-atlas-redesign.html.
   It is peeled apart into src/engine, src/storage, src/app and src/atlas one piece at a time. */
import PLATES_DATA from '../../data/atlas/plates.json';
import GOAL_FOCUS_DATA from '../../data/atlas/goal-focus.json';
import GOAL_HOW_DATA from '../../data/atlas/goal-how.json';
import { exportBackup, parseBackup as readBackup } from '../storage/backup.js';
import { newId } from '../storage/records.js';
import { watchOtherTabs } from '../storage/boot.js';
import { ctx, S } from '../app/context.js';
/* ===== Motifs: enso, coverage, seal (from bundle.js, verbatim) ===== */
var WORDS=["","Anecdotal","Emerging","Moderate","Strong","Very strong"];
function enso(score,size){size=size||64;var r=38,C=2*Math.PI*r,f=Math.max(0,Math.min(5,score))/5;
return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 100 100" role="img" aria-label="Evidence '+score+' of 5, '+WORDS[score]+'"><circle cx="50" cy="50" r="'+r+'" fill="none" stroke="var(--rule)" stroke-width="2"/><circle cx="50" cy="50" r="'+r+'" fill="none" stroke="var(--ink)" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(C*f*0.92)+' '+C+'" transform="rotate(-100 50 50)"/><text x="50" y="57" text-anchor="middle" font-family="DM Mono, monospace" font-size="17" fill="var(--ink)">'+score+'/5</text></svg>';}
function coverage(parts,size){size=size||140;var r=58,C=2*Math.PI*r,total=0,covered=0,a=-90,s='<svg width="'+size+'" height="'+size+'" viewBox="0 0 150 150" role="img" aria-label="Plan coverage">';
parts.forEach(function(p){total+=p.total;covered+=p.covered;});
if(total===0) total=1;
parts.forEach(function(p){var span=360*p.total/total-4,cov=p.total?span*p.covered/p.total:0;
s+='<circle cx="75" cy="75" r="'+r+'" fill="none" stroke="var(--'+p.group+')" stroke-opacity=".22" stroke-width="12" stroke-dasharray="'+(C*span/360)+' '+C+'" transform="rotate('+a+' 75 75)"/>';
if(cov>0)s+='<circle cx="75" cy="75" r="'+r+'" fill="none" stroke="var(--'+p.group+')" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+(C*cov/360)+' '+C+'" transform="rotate('+a+' 75 75)"/>';a+=span+4;});
s+='<text x="75" y="80" text-anchor="middle" font-family="Shippori Mincho, serif" font-size="26" fill="var(--ink)">'+Math.round(100*covered/total)+'%</text></svg>';return s;}
function seal(text,stamping){return '<span class="ta-seal'+(stamping?' is-stamping':'')+'">'+(text||'in<br>plan')+'</span>';}

/* ===== Data ===== */
var PLATES=PLATES_DATA;
var GOAL_FOCUS=GOAL_FOCUS_DATA;
var GOAL_HOW=GOAL_HOW_DATA;
var byNo={};
var byName={};

var Q_META={
 what:{label:'What you train',range:'001\u2013099',holds:'Capacities: strength, aerobic, mobility, balance, stress regulation'},
 how:{label:'How you train',range:'100\u2013199',holds:'Methods, tools, intensity'},
 why:{label:'Why you train',range:'200\u2013249',holds:'Goals'},
 where:{label:'Where it comes from',range:'250\u2013399',holds:'Traditions'}
};
var CAT_LABEL={
 physical:'Physical',cognitive:'Cognitive',emotional:'Emotional',social:'Social',creative:'Creative',energy:'Energy systems',
 programming:'Programming',modality:'Equipment and tools',intensity:'Intensity',
 goal:'Goals'
};
/* Traditions (21) are one flat category in the data; grouped here for display only, same real entries. */
var TRAD_GROUP={
 'Powerlifting':'Strength sports','Olympic weightlifting':'Strength sports','Bodybuilding':'Strength sports','Strongman':'Strength sports',
 'CrossFit':'Mixed and functional','HYROX and hybrid racing':'Mixed and functional',
 'Calisthenics':'Bodyweight and gymnastic','Gymnastics strength training':'Bodyweight and gymnastic','GMB and Animal Flow':'Bodyweight and gymnastic',
 'Movement Culture (Ido Portal)':'Movement and mind-body','MovNat':'Movement and mind-body','Yoga':'Movement and mind-body','Pilates':'Movement and mind-body','Original Strength':'Movement and mind-body',
 'Hardstyle kettlebell':'Kettlebell','Kettlebell sport (Girevoy)':'Kettlebell',
 'Endurance sport':'Endurance and outdoor','Rucking':'Endurance and outdoor','Climbing and bouldering':'Endurance and outdoor',
 'Martial arts':'Combat and expressive','Parkour, capoeira, and dance':'Combat and expressive'
};
function catLabel(p){ return p.group==='where'?TRAD_GROUP[p.name]:CAT_LABEL[p.cat]; }
var TIER_TO_WORD={4:'Strong evidence',3:'Moderate evidence',2:'Emerging evidence',1:'Anecdotal evidence',5:'Very strong evidence'};
/* "What would change it" is not in the source catalog (only a rating and a rationale exist).
   These are honest, tier-based starting drafts, flagged for a qualified human review before launch,
   exactly as Product.md requires for evidence content generally. */
var CHANGE_IT={
 4:'More long-term, real-world trials would sharpen this further, but the core finding is already well replicated.',
 3:'A larger trial that runs a year or more, directly on this outcome rather than a related marker.',
 2:'The first few well-controlled trials aimed squarely at this, rather than related or indirect findings.'
};

/* ===== Category grouping for a group (what/how/why/where), built from real data ===== */
function categoriesFor(group){
 var plates=PLATES.filter(function(p){return p.group===group;});
 var order=[],byCat={};
 plates.forEach(function(p){ var c=catLabel(p); if(!byCat[c]){byCat[c]=[];order.push(c);} byCat[c].push(p); });
 return order.map(function(c){return {label:c,plates:byCat[c]};});
}

/* ===== Suggestion logic =====
   GOAL_FOCUS maps a goal (why) to what-side qualities (existing data).
   GOAL_HOW maps a goal (why) to how-side methods (authored for this rebuild; first draft, needs review). */
function suggestedNamesForLens(lensGoalName){
 if(!lensGoalName) return [];
 return (GOAL_FOCUS[lensGoalName]||[]).concat(GOAL_HOW[lensGoalName]||[]);
}

/* ===== Storage layer: real localStorage when it works, in-memory fallback when it does not ===== */

function storageOK(){ return !ctx.LS.usingMemory && !ctx.LS.failed; }

/* ===== Draft plan (localStorage, new key: this is a new product model, not the old planner's data) ===== */
var PLAN_KEY='ta2-draft-plan';
function storageBannerHTML(){
 if(storageOK()) return '';
 return '<div class="ta-panel" style="border-color:var(--danger);margin-bottom:16px" role="alert"><strong style="display:block;margin-bottom:4px">This device or browser will not save your plan.</strong><span class="ta-body-sm ta-muted">Everything you add here will be gone if you reload or close this page. If you downloaded this file, open it directly in a normal browser tab rather than a preview window, then try again.</span></div>';
}
function storageBannerGymHTML(){
 if(storageOK()) return '';
 return '<div style="border:1px solid var(--gym-accent);border-radius:8px;padding:10px 12px;margin-bottom:16px" role="alert"><strong style="display:block;margin-bottom:2px;font-size:13px">Not saving on this device.</strong><span style="font-size:12px;color:var(--gym-muted)">Your set will not be remembered if this page reloads.</span></div>';
}
function loadPlan(){ try{ var s=ctx.LS.getItem(PLAN_KEY); return s?JSON.parse(s):[]; }catch(e){ return []; } }
function savePlan(arr){ try{ ctx.LS.setItem(PLAN_KEY,JSON.stringify(arr)); }catch(e){} }
function isPlanned(no){ return S.PLAN.indexOf(no)>-1; }
function toggleFocused(no,stampEl){
 var i=S.PLAN.indexOf(no);
 if(i>-1){ S.PLAN.splice(i,1); }
 else{ S.PLAN.push(no); }
 savePlan(S.PLAN);
 return i===-1;
}

/* ===== Theme ===== */
function setTheme(t){ document.documentElement.setAttribute('data-theme',t); try{ctx.LS.setItem('ta2-theme',t);}catch(e){} }
function currentTheme(){ return document.documentElement.getAttribute('data-theme')||'light'; }

/* ===== Tile / plate rendering ===== */
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function tileHTML(p,opts){
 opts=opts||{};
 var planned=isPlanned(p.no);
 var suggested=!planned && opts.suggested && opts.suggested.indexOf(p.name)>-1;
 var dim=opts.dim;
 var label=p.no+', '+p.name+(planned?', in your plan':suggested?', suggested':'');
 return '<button class="ta-tile'+(planned?' is-planned':'')+(suggested?' is-suggested':'')+(dim?' is-dim':'')+'" data-group="'+p.group+'" data-open="'+p.no+'" aria-label="'+esc(label)+'"><span class="ta-tile__no">'+p.no+'</span>'+esc(p.name)+'<span class="ta-tile__mark"></span></button>';
}

/* ===== Search / lens filtering (dim, never remove; matches spec exactly) ===== */
function matches(p,q){ if(!q) return true; q=q.toLowerCase(); return p.name.toLowerCase().indexOf(q)>-1 || p.no.indexOf(q)>-1; }

/* ===== Atlas table (desktop/tablet: 4 columns; phone: tabs, one active column) ===== */
var atlasState={ q:'', lens:'', tab:'what', shown:{} };
function colHTML(group,active){
 var meta=Q_META[group], cats=categoriesFor(group), suggested=suggestedNamesForLens(atlasState.lens);
 var body=cats.map(function(cat){
  var key=group+':'+cat.label;
  var showAll=!!atlasState.shown[key];
  var visible=showAll?cat.plates:cat.plates.slice(0,6);
  var tiles=visible.map(function(p){
   var dim=(atlasState.q && !matches(p,atlasState.q)) || (atlasState.lens && group!=='why' && suggested.indexOf(p.name)<0 && !isPlanned(p.no) && group!=='where');
   return tileHTML(p,{suggested:suggested,dim:dim});
  }).join('');
  return '<div class="ta-cat"><div class="ta-cat__head"><span>'+esc(cat.label)+'</span>'+(cat.plates.length>6?'<button class="ta-btn ta-btn--text" style="min-height:0;font-size:12px" data-showall="'+esc(key)+'">'+(showAll?'Show fewer':'Show all '+cat.plates.length)+'</button>':'')+'</div><div class="ta-tiles">'+tiles+'</div></div>';
 }).join('');
 return '<section class="ta-col'+(active?' is-active':'')+'" data-group="'+group+'" data-groupcol="'+group+'"><div class="ta-col__head" data-group="'+group+'"><span class="ta-col__q">'+meta.label+'</span></div>'+body+'</section>';
}
function atlasTableHTML(){
 return ['what','how','why','where'].map(function(g){return colHTML(g,g===atlasState.tab);}).join('');
}
function lensListHTML(){
 var lenses=PLATES.filter(function(p){return p.group==='why';}).map(function(p){return p.name;});
 var all=['All'].concat(lenses);
 return all.map(function(name){
  var isAll=name==='All';
  var pressed=isAll?!atlasState.lens:atlasState.lens===name;
  return '<button class="ta-lens" data-lens="'+esc(isAll?'':name)+'" aria-pressed="'+pressed+'">'+esc(name)+'</button>';
 }).join('');
}

/* ===== Entry page ===== */
function relatedGoalsFor(p){
 if(p.group==='what'){
  return PLATES.filter(function(w){return w.group==='why' && (GOAL_FOCUS[w.name]||[]).indexOf(p.name)>-1;});
 }
 if(p.group==='how'){
  return PLATES.filter(function(w){return w.group==='why' && (GOAL_HOW[w.name]||[]).indexOf(p.name)>-1;});
 }
 return [];
}
function relatedTraditionsFor(p){
 if(p.group==='where') return [];
 var qualWords=[p.name.toLowerCase()];
 return PLATES.filter(function(w){ return w.group==='where' && w.qual && qualWords.some(function(q){return (w.qual||'').toLowerCase().indexOf(q)>-1;}); });
}
function evidencePanelHTML(p){
 var ring=p.ring, word=WORDS[ring]||TIER_TO_WORD[ring];
 var change=CHANGE_IT[ring]||'Not yet drafted for this rating.';
 return '<div class="ta-evidence"><div>'+enso(ring,64)+'</div><div><div class="ta-evidence__word">'+esc(word)+'</div><dl>'+
  '<div><dt>Why this rating</dt><dd>'+esc(p.conf||'')+'</dd></div>'+
  '<div><dt>What would change it</dt><dd>'+esc(change)+'</dd></div>'+
  '<div><dt class="ta-data" style="font-size:11px">Sources: not yet catalogued \u00b7 not yet reviewed</dt></div>'+
  '</dl></div></div>';
}
function entryHTML(no){
 var p=byNo[no];
 if(!p) return '<div class="ta-entry"><p>That plate does not exist.</p><p><button class="ta-btn" data-nav="atlas">Back to the Atlas</button></p></div>';
 var meta=Q_META[p.group];
 var whatChips=p.group!=='what'?'':[];
 var goals=relatedGoalsFor(p);
 var trads=relatedTraditionsFor(p);
 var planned=isPlanned(p.no);
 return '<div class="ta-entry ta-enter" data-group="'+p.group+'">'+
  '<div class="ta-entry-addr ta-data">'+p.no+' \u00b7 '+esc(meta.label)+' \u00b7 '+esc(catLabel(p))+'</div>'+
  '<h1 class="ta-display">'+esc(p.name)+'</h1>'+
  '<p class="ta-body">'+esc(p.def)+'</p>'+
  evidencePanelHTML(p)+
  '<h2 class="ta-heading" style="margin:28px 0 8px">How to start</h2>'+
  '<p class="ta-data" style="margin:0;font-size:14px">'+esc(p.ex)+'</p>'+
  '<p class="ta-muted ta-body-sm" style="margin:6px 0 0">'+esc(p.strat)+'</p>'+
  '<h2 class="ta-heading" style="margin:28px 0 8px">How to know it\u2019s working</h2>'+
  '<p class="ta-body-sm" style="margin:0">'+esc(p.meas||'')+'</p>'+
  (goals.length?'<h2 class="ta-heading" style="margin:28px 0 10px">Fits these goals</h2><div class="ta-chiprow">'+goals.map(function(g){return '<button class="ta-chip" data-group="why" data-open="'+g.no+'">'+g.no+' '+esc(g.name)+'</button>';}).join('')+'</div>':'')+
  (trads.length?'<h2 class="ta-heading" style="margin:24px 0 10px">Related traditions</h2><div class="ta-chiprow">'+trads.map(function(t){return '<button class="ta-chip" data-group="where" data-open="'+t.no+'">'+t.no+' '+esc(t.name)+'</button>';}).join('')+'</div>':'')+
  '<h2 class="ta-heading" style="margin:24px 0 10px">Watch out for</h2>'+
  '<p class="ta-body-sm ta-muted">'+esc(p.risk)+'</p>'+
  '<h2 class="ta-heading" style="margin:24px 0 10px">Pairs well with</h2>'+
  '<p class="ta-body-sm ta-muted">'+esc(p.comp)+'</p>'+
  '</div>'+
  '<div class="ta-entry-foot"><button class="ta-btn ta-btn--quiet" data-act="share" data-no="'+p.no+'">Share</button>'+
  '<button class="ta-btn '+(planned?'ta-btn--quiet':'ta-btn--commit')+'" style="flex:1" data-act="toggleplan" data-no="'+p.no+'" id="entry-add">'+(planned?'Remove from plan':'Add to plan')+'</button></div>';
}

/* ===== Draft plan / plan gate ===== */
function rankWeights(n){ var ws=RANK_W.slice(0,n), sum=ws.reduce(function(a,x){return a+x;},0); return ws.map(function(x){return x/sum;}); }
function setGoalRanking(names){
 var goalNos=[]; names.forEach(function(n){ var p=byName[n]; if(p&&p.group==='why'&&goalNos.indexOf(p.no)<0) goalNos.push(p.no); });
 goalNos=goalNos.slice(0,5);
 var keep=S.PLAN.filter(function(no){ var p=byNo[no]; return !(p&&p.group==='why'); });
 S.PLAN=goalNos.concat(keep); savePlan(S.PLAN);
}
function starterPreview(goalNames,days){
 var goals=goalNames.length?goalNames.slice(0,5):['General physical preparedness'];
 var w=blendGoalW(goals), seq=sequence(counts(w,Math.max(1,Math.min(7,days||3)))), sc=seq.filter(function(t){return t==='strength';}).length, sA=0;
 var names=seq.map(function(t){ if(t==='strength'){ var nm=sc>1?'Strength '+(sA%2===0?'A':'B'):'Strength'; sA++; return nm; } return {cardio:'Cardio',mobility:'Mobility',skill:'Skill or sport'}[t]||t; });
 return {names:names,mix:w,goals:goals};
}
function starterPreviewHTML(goalNames,days,mins,note){
 var pv=starterPreview(goalNames,days);
 var parts=[['strength','strength'],['cardio','aerobic'],['mobility','mobility'],['skill','skill and sport']].filter(function(x){return (pv.mix[x[0]]||0)>=.05;}).map(function(x){return Math.round(pv.mix[x[0]]*100)+'% '+x[1];});
 return '<div class="ta-panel" style="margin-top:24px;padding:14px 16px;border-radius:8px"><div class="ta-display" style="font-size:19px">Your starter week</div>'+
  '<div class="ta-muted ta-body-sm" style="margin:4px 0 10px">'+pv.names.length+' session'+(pv.names.length===1?'':'s')+' a week, about '+mins+' minutes each</div>'+
  '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">'+pv.names.map(function(n){return '<span class="ta-chip">'+esc(n)+'</span>';}).join('')+'</div>'+
  '<div class="ta-body-sm">Your goals lean '+parts.join(', ')+'.'+(goalNames.length?' Goal 1, '+esc(goalNames[0])+', sets the focus of the strength and mobility sessions.':' No goals chosen, so this aims at general fitness.')+'</div>'+
  '<div class="ta-muted ta-body-sm" style="margin-top:6px">'+(note||'A first draft. After you save, you can change it session by session.')+'</div></div>';
}
function goalPlates(){ return S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='why';}); }
function moveGoal(no,dir){
 var idxs=[]; S.PLAN.forEach(function(n,i){ var p=byNo[n]; if(p&&p.group==='why') idxs.push(i); });
 var k=-1; idxs.forEach(function(i,x){ if(S.PLAN[i]===no) k=x; });
 var j=k+dir; if(k<0||j<0||j>=idxs.length) return false;
 var t=S.PLAN[idxs[k]]; S.PLAN[idxs[k]]=S.PLAN[idxs[j]]; S.PLAN[idxs[j]]=t; savePlan(S.PLAN); return true;
}
function goalOrderHTML(){
 var gs=goalPlates(); if(!gs.length) return '';
 var ws=rankWeights(Math.min(5,gs.length)), many=gs.length>1;
 return '<div style="margin-top:28px"><h2 class="ta-title" style="font-size:18px;margin:0 0 4px">'+(many?'Your goals, in order':'Your goal')+'</h2><p class="ta-muted ta-body-sm" style="margin:0 0 10px">'+(many?'Higher goals count more in the review and shape the sessions built for you. The first five count.':'It shapes the sessions built for you.')+'</p>'+
  gs.map(function(p,i){ return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--rule)"><span><span class="ta-data ta-muted" style="margin-right:8px">'+(i+1)+'</span>'+esc(p.name)+(i<5?' <span class="ta-muted ta-body-sm">'+Math.round(ws[i]*100)+'%</span>':' <span class="ta-muted ta-body-sm">not counted</span>')+'</span><span style="display:flex;gap:4px">'+
   (many?'<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goalup" data-no="'+p.no+'" aria-label="Rank higher"'+(i===0?' disabled':'')+'>\u2191</button><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goaldown" data-no="'+p.no+'" aria-label="Rank lower"'+(i===gs.length-1?' disabled':'')+'>\u2193</button>':'')+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goalrm" data-no="'+p.no+'" aria-label="Remove '+esc(p.name)+'">\u00d7</button></span></div>'; }).join('')+
  '<p style="margin:10px 0 0"><button class="ta-btn ta-btn--text" style="padding:0" data-act="start-questions">Choose or re-rank goals</button></p></div>';
}
function draftPlanHTML(){
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 if(!plates.length) return '<div class="ta-entry" style="max-width:560px"><h1 class="ta-display" style="font-size:28px;margin:0 0 6px">Your plan</h1><p class="ta-body-sm ta-muted" style="margin:0 0 20px">No plates yet. Choose how you want to start.</p>'+startOptionsHTML()+'</div>';
 return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px;margin-bottom:4px">Your draft plan</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 20px">'+plates.length+' plate'+(plates.length===1?'':'s')+'. Free to build, browse, and change.</p>'+
  '<div class="ta-tiles">'+plates.map(function(p){return tileHTML(p,{});}).join('')+'</div>'+goalOrderHTML()+starterPreviewHTML(goalPlates().map(function(p){return p.name;}),loadPrefs().days||3,loadPrefs().minutes||40,hasPrefs()?'':'Based on 3 sessions of 40 minutes. Answer the questions to change that.')+
  '<div style="margin-top:28px"><button class="ta-btn ta-btn--commit ta-btn--block" data-act="opengate">Save plan</button></div>'+
  '<p style="margin:12px 0 0;text-align:center"><button class="ta-btn ta-btn--text" data-nav="start">Add more by describing or answering questions</button></p>'+
  '</div>';
}
function planGateHTML(){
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

/* ===== Front door: which screen opens, given the URL and saved state =====
   Implemented so far: link arrival (a plate hash) -> Entry; no plan -> Atlas with the goal
   question; a plan exists -> the draft-plan holding screen above (Today, scheduled sessions,
   and gym mode need the session-building bridge and are the next build pass, not yet wired here). */
function isCommitted(){ try{ return ctx.LS.getItem(COMMIT_KEY)==='1'; }catch(e){ return false; } }
function route(){
 var hash=location.hash.replace('#','');
 if(hash && hash.indexOf('plate:')===0){
  return {view:'entry',no:hash.slice(6)};
 }
 if(hash && hash.indexOf('gym:')===0 && gym.sid){
  return {view:'gym'};
 }
 if(hash==='today') return {view:'today'};
 if(hash==='review') return {view:'review'};
 if(hash==='summary') return {view:'summary'};
 if(hash==='progress') return {view:'progress'};
 if(hash==='baseline') return {view:'baseline'};
 if(hash&&hash.indexOf('test:')===0){ var tid=hash.slice(5); if(S.tRun.id!==tid) initTest(tid); return {view:'test'}; }
 if(hash==='plan'||hash==='week') return {view:'plan'};
 if(hash==='start') return {view:'startchoice'};
 if(hash==='atlas') return {view:'atlas',firstVisit:!hasChosenLens()};
 if(!hash && isCommitted()) return {view:'today'};
 if(!hash && !S.PLAN.length && !isCommitted() && !hasStartChoice()) return {view:'startchoice'};
 return {view:'atlas',firstVisit:!hasChosenLens()};
}
function hasChosenLens(){ try{ return !!ctx.LS.getItem('ta2-lens-chosen'); }catch(e){ return false; } }
function markLensChosen(){ try{ ctx.LS.setItem('ta2-lens-chosen','1'); }catch(e){} }

/* Header / nav: see boot.js (headerHTML/navHTML), defined after Today/Plan/Gym are available. */

/* ===== Atlas Home (desktop hero + phone goal question, same data) ===== */
function atlasHomeHTML(){
 var count=PLATES.length;
 var firstVisit=S.current.firstVisit && !atlasState.lens;
 var goalQuestion=firstVisit?
  '<div class="ta-panel ta-phone-only" style="margin-bottom:20px"><div class="ta-display" style="font-size:22px;line-height:1.25">What do you want from training?</div>'+
  '<p class="ta-muted ta-body-sm" style="margin:6px 0 12px">Pick one. You can change it anytime.</p>'+
  '<div class="ta-lenses" style="flex-wrap:wrap" id="lens-phone">'+lensListHTML()+'</div></div>':'';
 return '<div class="ta-hero ta-desktop-only">'+
  '<div><h1 class="ta-display-xl" style="margin:0">Every way to train, on one map.</h1>'+
  '<p class="ta-muted" style="margin:12px 0 0;max-width:560px">'+count+' entries, sorted by four questions: what you train, how, why, and where it comes from. Each one rated for evidence.</p></div>'+
  '<label class="ta-search"><span aria-hidden="true">\u2315</span><input id="q-desktop" placeholder="Search by name or plate number" aria-label="Search the Atlas" value="'+esc(atlasState.q)+'"></label></div>'+
  '<label class="ta-search ta-phone-only" style="margin-bottom:12px"><span aria-hidden="true">\u2315</span><input id="q-phone" placeholder="Search '+count+' ways to train" aria-label="Search the Atlas" value="'+esc(atlasState.q)+'"></label>'+
  goalQuestion+
  '<div class="ta-lenses ta-desktop-only" id="lens-desktop" style="margin-bottom:24px">'+lensListHTML()+
  (atlasState.lens?'<span class="ta-muted" style="font-size:13px;align-self:center;margin-left:8px">Ringed plates fit this goal. Sealed plates are in your plan.</span>':'')+'</div>'+
  '<div class="ta-qtabs" role="tablist">'+['what','how','why','where'].map(function(g){return '<button class="ta-qtab" role="tab" data-tab="'+g+'" aria-selected="'+(g===atlasState.tab)+'">'+g.charAt(0).toUpperCase()+g.slice(1)+'</button>';}).join('')+'</div>'+
  '<div class="ta-table" id="atlas-table">'+atlasTableHTML()+'</div>';
}

/* ===== Mount ===== */
function render(){
 S.current=route();
 var app=document.getElementById('app');
 var html='';
 if(S.current.view==='entry'){
  html='<div class="ta-page-pad">'+storageBannerHTML()+entryHTML(S.current.no)+'</div>';
 } else if(S.current.view==='startchoice'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+startChoiceHTML()+dataLinkHTML()+'</div>';
 } else if(S.current.view==='plan'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+planRouteHTML()+dataLinkHTML()+'</div>';
 } else if(S.current.view==='today'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+todayHTML()+dataLinkHTML()+'</div>';
 } else if(S.current.view==='baseline'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+baselinePageHTML()+'</div>';
 } else if(S.current.view==='test'){
  var tv=testViewHTML(); S.testFull=tv.full; html=tv.full?tv.html:'<div class="ta-app ta-page-pad">'+storageBannerHTML()+tv.html+'</div>';
 } else if(S.current.view==='progress'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+progressHTML()+'</div>';
 } else if(S.current.view==='summary'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+summaryHTML()+'</div>';
 } else if(S.current.view==='review'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+reviewHTML()+'</div>';
 } else if(S.current.view==='gym'){
  html=gymHTML();
 } else {
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+atlasHomeHTML()+dataLinkHTML()+'</div>';
 }
 if(S.current.view!=='test'&&S.tRun.timer){ clearT(); if(!gym.sid) releaseWake(); }
 app.innerHTML=((S.current.view==='gym'||(S.current.view==='test'&&S.testFull))?'':headerHTML())+html+navHTML();
 var sr=document.getElementById('sheet-root');
 var oldSh=sr.querySelector('.ta-sheet'), keepTop=oldSh?oldSh.scrollTop:0;
 sr.innerHTML=S.dataOpen?dataSheetHTML():(S.tSafetyOpen?safetySheetHTML():(mSheet.open&&S.current.view!=='gym'?measureSheetHTML():(sheet.open&&S.current.view!=='gym'?sessionSheetHTML():(S.gateOpen?planGateHTML():''))));
 var newSh=sr.querySelector('.ta-sheet'); if(newSh&&oldSh&&!S.sheetAnim) newSh.scrollTop=keepTop;
 S.sheetAnim=false;
 if(S.stampQueue){ var el=document.querySelector('[data-stamp="'+S.stampQueue+'"] .ta-seal'); if(el) el.classList.add('is-stamping'); S.stampQueue=null; }
}

function toast(msg){
 var box=document.getElementById('toast-root');
 var t=document.createElement('div');
 t.className='ta-panel ta-body-sm';
 t.style.cssText='position:fixed;left:50%;bottom:80px;transform:translateX(-50%);z-index:40;padding:10px 16px;box-shadow:var(--shadow-sheet)';
 t.textContent=msg;
 box.appendChild(t);
 setTimeout(function(){t.remove();},2600);
}
const LIB_RAW=[
['walk-wu','Brisk walk warm-up','warm',['Bodyweight'],['Aerobic endurance'],'warmup',1,'5 min','Easy',''],
['bike-wu','Easy bike warm-up','warm',['Cardio machines (ergs)'],['Aerobic endurance'],'warmup',1,'5 min','Easy',''],
['jrope','Jump rope','warm',['Bodyweight'],['Coordination','Aerobic endurance'],'warmup',2,'45 s','Easy','30 s'],
['jacks','Jumping jacks','warm',['Bodyweight'],['Coordination'],'warmup',1,'45 s','Easy',''],
['legswing','Leg swings','mob',['Bodyweight'],['Mobility'],'warmup',1,'10 each way','Easy',''],
['wgs','World\u2019s greatest stretch','mob',['Bodyweight'],['Mobility','Flexibility'],'warmup',1,'5 each side','Easy',''],
['catcow','Cat-cow','mob',['Bodyweight'],['Mobility'],'warmup',1,'10','Easy',''],
['cars','Hip and shoulder circles','mob',['Bodyweight'],['Mobility'],'warmup',1,'5 each way','Slow and controlled',''],
['pullapart','Band pull-apart','mob',['Resistance bands'],['Mobility'],'warmup',2,'15','Easy','30 s'],
['boxjump','Box jump','power',['Bodyweight'],['Power'],'skill',3,'5','Crisp, never tired','90 s'],
['broadjump','Broad jump','power',['Bodyweight'],['Power'],'skill',3,'4','Crisp, never tired','90 s'],
['medslam','Medicine ball slam','power',['Odd objects'],['Power'],'skill',3,'6','Fast and hard','90 s'],
['swing','Kettlebell swing','power',['Kettlebell'],['Power','Anaerobic capacity'],'skill',3,'10','2 reps left','60 s'],
['sprint','Short sprint (20 m)','power',['Bodyweight'],['Speed','Power'],'skill',4,'20 m','Fast, full recovery','2 min'],
['slbal','Single-leg balance hold','balance',['Bodyweight'],['Balance','Proprioception'],'skill',2,'30 s each','Steady',''],
['handstand','Handstand practice','balance',['Bodyweight'],['Coordination','Balance'],'skill',5,'20 s','Quality holds','60 s'],
['tgu','Turkish get-up','balance',['Kettlebell'],['Coordination','Mobility'],'skill',3,'1 each side','Smooth and slow','60 s'],
['backsquat','Back squat','squat',['Barbell'],['Maximal strength','Hypertrophy'],'main',3,'5','2 reps left','3 min'],
['goblet','Goblet squat','squat',['Kettlebell','Dumbbells'],['Hypertrophy','Mobility'],'main',3,'8-12','2 reps left','90 s'],
['bwsquat','Bodyweight squat','squat',['Bodyweight'],['Muscular endurance'],'main',3,'15-20','2 reps left','60 s'],
['legpress','Leg press','squat',['Machines'],['Hypertrophy'],'main',3,'10-15','2 reps left','2 min'],
['split','Split squat','single',['Dumbbells','Bodyweight'],['Hypertrophy','Balance'],'main',3,'8-10 each','2 reps left','90 s'],
['stepup','Step-up','single',['Dumbbells','Bodyweight'],['Hypertrophy','Balance'],'main',3,'8-10 each','2 reps left','90 s'],
['deadlift','Deadlift','hinge',['Barbell'],['Maximal strength'],'main',3,'5','2 reps left','3 min'],
['rdl','Romanian deadlift','hinge',['Barbell','Dumbbells'],['Hypertrophy'],'main',3,'8-10','2 reps left','2 min'],
['kbdl','Kettlebell deadlift','hinge',['Kettlebell'],['Maximal strength'],'main',3,'8-10','2 reps left','90 s'],
['hipthrust','Hip thrust','hinge',['Barbell','Dumbbells','Bodyweight'],['Hypertrophy'],'main',3,'10-12','2 reps left','90 s'],
['bench','Bench press','push',['Barbell'],['Maximal strength','Hypertrophy'],'main',3,'5-8','2 reps left','3 min'],
['dbbench','Dumbbell bench press','push',['Dumbbells'],['Hypertrophy'],'main',3,'8-12','2 reps left','2 min'],
['pushup','Push-up','push',['Bodyweight'],['Muscular endurance','Hypertrophy'],'main',3,'8-15','2 reps left','90 s'],
['ohp','Overhead press','push',['Barbell'],['Maximal strength'],'main',3,'5-8','2 reps left','2 min'],
['dbohp','Dumbbell shoulder press','push',['Dumbbells','Kettlebell'],['Hypertrophy'],'main',3,'8-12','2 reps left','90 s'],
['dip','Dip','push',['Bodyweight'],['Hypertrophy'],'main',3,'6-12','2 reps left','2 min'],
['chestpress','Chest press machine','push',['Machines'],['Hypertrophy'],'main',3,'10-12','2 reps left','90 s'],
['pullup','Pull-up','pull',['Bodyweight'],['Maximal strength','Hypertrophy'],'main',3,'3-8','2 reps left','2 min'],
['pulldown','Lat pulldown','pull',['Machines','Cables'],['Hypertrophy'],'main',3,'10-12','2 reps left','90 s'],
['bbrow','Barbell row','pull',['Barbell'],['Maximal strength','Hypertrophy'],'main',3,'6-10','2 reps left','2 min'],
['dbrow','One-arm dumbbell row','pull',['Dumbbells','Kettlebell'],['Hypertrophy'],'main',3,'8-12 each','2 reps left','90 s'],
['invrow','Inverted row','pull',['Bodyweight'],['Muscular endurance'],'main',3,'8-12','2 reps left','90 s'],
['cablerow','Seated cable row','pull',['Cables','Machines'],['Hypertrophy'],'main',3,'10-12','2 reps left','90 s'],
['bandrow','Band row','pull',['Resistance bands'],['Muscular endurance'],'main',3,'15','2 reps left','60 s'],
['facepull','Face pull','pull',['Cables','Resistance bands'],['Mobility'],'acc',2,'15','2 reps left','60 s'],
['latraise','Lateral raise','arms',['Dumbbells','Cables'],['Hypertrophy'],'acc',3,'12-15','1 rep left','60 s'],
['curl','Biceps curl','arms',['Dumbbells','Cables','Resistance bands'],['Hypertrophy'],'acc',3,'10-15','1 rep left','60 s'],
['triext','Triceps extension','arms',['Dumbbells','Cables','Resistance bands'],['Hypertrophy'],'acc',3,'10-15','1 rep left','60 s'],
['legcurl','Leg curl','hinge',['Machines'],['Hypertrophy'],'acc',3,'10-15','1 rep left','60 s'],
['calf','Calf raise','single',['Bodyweight','Dumbbells','Machines'],['Hypertrophy'],'acc',3,'12-20','1 rep left','60 s'],
['slrdl','Single-leg Romanian deadlift','single',['Dumbbells','Kettlebell','Bodyweight'],['Balance','Proprioception'],'acc',3,'8 each','2 reps left','60 s'],
['plank','Plank','core',['Bodyweight'],['Muscular endurance'],'acc',3,'30-45 s','Solid position','45 s'],
['sideplank','Side plank','core',['Bodyweight'],['Muscular endurance'],'acc',2,'20-30 s each','Solid position','30 s'],
['deadbug','Dead bug','core',['Bodyweight'],['Coordination'],'acc',3,'8 each side','Slow and controlled','45 s'],
['pallof','Pallof press','core',['Cables','Resistance bands'],['Muscular endurance'],'acc',3,'10 each side','Controlled','45 s'],
['kneeraise','Hanging knee raise','core',['Bodyweight'],['Muscular endurance'],'acc',3,'8-12','2 reps left','60 s'],
['farmer','Farmer carry','carry',['Dumbbells','Kettlebell','Odd objects'],['Work capacity','Muscular endurance'],'acc',3,'40 m','Heavy but upright','90 s'],
['suitcase','Suitcase carry','carry',['Dumbbells','Kettlebell'],['Muscular endurance','Balance'],'acc',3,'30 m each side','Stay level','60 s'],
['z2bike','Zone 2 bike','cardio',['Cardio machines (ergs)'],['Aerobic endurance'],'cond',1,'30-45 min','Talk pace',''],
['walk','Brisk walk','cardio',['Bodyweight'],['Aerobic endurance'],'cond',1,'30-60 min','Talk pace',''],
['run','Easy run','cardio',['Bodyweight'],['Aerobic endurance'],'cond',1,'20-40 min','Talk pace',''],
['ruck','Ruck walk','cardio',['Odd objects'],['Aerobic endurance','Muscular endurance'],'cond',1,'30-45 min','Talk pace',''],
['stairs','Stair climbing intervals','cardio',['Bodyweight'],['Aerobic endurance','Anaerobic capacity'],'cond',4,'2 min','Hard','2 min easy'],
['rowint','Rowing intervals','cardio',['Cardio machines (ergs)'],['Anaerobic capacity','Aerobic endurance'],'cond',6,'1 min','Hard','1 min easy'],
['bikeint','Bike intervals (4 x 4)','cardio',['Cardio machines (ergs)'],['Aerobic endurance'],'cond',4,'4 min','Very hard','3 min easy'],
['bikesprint','Bike sprints','cardio',['Cardio machines (ergs)'],['Anaerobic capacity','Power'],'cond',4,'20-30 s','All-out','3 min easy'],
['sled','Sled push','cardio',['Sled'],['Work capacity','Anaerobic capacity'],'cond',6,'20 m','Hard','90 s'],
['breathe','Extended-exhale breathing','breath',['Bodyweight'],['Breath control','Vagal tone / HRV'],'cool',1,'3-5 min','Easy',''],
['boxbreath','Box breathing','breath',['Bodyweight'],['Breath control'],'cool',1,'3-5 min','Easy',''],
['hamstretch','Hamstring stretch','mob',['Bodyweight'],['Flexibility'],'cool',1,'45 s each','Easy',''],
['hipflex','Hip flexor stretch','mob',['Bodyweight'],['Flexibility'],'cool',1,'45 s each','Easy',''],
['chestopen','Doorway chest stretch','mob',['Bodyweight'],['Flexibility'],'cool',1,'45 s','Easy',''],
['yogaflow','Easy yoga flow','mob',['Bodyweight'],['Flexibility','Mobility','Breath control'],'cool',1,'10-20 min','Easy','']
];
const LIB=LIB_RAW.map(a=>({id:a[0],n:a[1],p:a[2],eq:a[3],q:a[4],sec:a[5],sets:a[6],reps:a[7],eff:a[8],rest:a[9]}));
const LIBMAP={};
const SECTIONS=[
 {k:'warmup',label:'Warm-up',hint:'Raise your temperature and rehearse the movements'},
 {k:'skill',label:'Skill and power',hint:'Explosive or technical work, done while fresh'},
 {k:'main',label:'Main work',hint:'The core of the session'},
 {k:'acc',label:'Accessories',hint:'Smaller muscles, core, carries'},
 {k:'cond',label:'Conditioning',hint:'Cardio or intervals'},
 {k:'cool',label:'Cooldown',hint:'Downshift with breathing and easy stretching'}];
const SECMAP={};const TYPES={strength:{label:'Strength',color:'#3F6357'},cardio:{label:'Cardio',color:'#3E5A7A'},mobility:{label:'Mobility',color:'#8A6A22'},skill:{label:'Skill or sport',color:'#7B4B6A'},recovery:{label:'Recovery',color:'#7A776B'}};
const INT={easy:{label:'Easy',n:1},moderate:{label:'Moderate',n:2},hard:{label:'Hard',n:3}};
const uid=()=>Math.random().toString(36).slice(2,10);
const SKILL_NAMES={'Martial arts':'Martial arts class','Team sports':'Team sport','Climbing':'Climbing session','Dancing':'Dance class','Group classes':'Group class','Yoga or mobility':'Yoga class','Swimming':'Swim'};
const GOAL_W={'Sport-specific preparation':{strength:.4,cardio:.3,skill:.3},'General physical preparedness':{strength:.45,cardio:.4,mobility:.15},'Rehabilitation and prehab':{strength:.5,mobility:.4,cardio:.1},'Longevity and healthspan':{strength:.45,cardio:.45,mobility:.1},'Aesthetics':{strength:.7,cardio:.3},'Weight management':{strength:.45,cardio:.55},'Mental health':{cardio:.5,strength:.3,mobility:.2},'Stress resilience (life goal)':{cardio:.4,strength:.35,mobility:.25},'Social connection':{skill:.4,cardio:.3,strength:.3},'Cognitive longevity':{cardio:.45,skill:.3,strength:.25},'Sense of purpose':{skill:.5,strength:.25,mobility:.25},'Mobility and movement quality':{mobility:.55,strength:.30,cardio:.15},'Energy and vitality':{cardio:.55,strength:.30,mobility:.15},'Injury prevention and resilience':{strength:.45,mobility:.40,cardio:.15},'Skill development for its own sake':{skill:.55,strength:.25,mobility:.20}};
const RANK_W=[0.40,0.25,0.17,0.11,0.07];
function blendGoalW(goals){ const n=Math.max(1,goals.length); const ws=RANK_W.slice(0,n); const sum=ws.reduce((a,x)=>a+x,0); const norm=ws.map(x=>x/sum); const out={strength:0,cardio:0,mobility:0,skill:0}; goals.forEach((g,i)=>{ const w=GOAL_W[g]||GOAL_W['General physical preparedness']; Object.keys(w).forEach(k=>{ out[k]=(out[k]||0)+w[k]*norm[i]; }); }); return out; }
function blendFocus(goals){ const out=[]; goals.forEach(g=>{ (GOAL_FOCUS[g]||[]).forEach(f=>{ if(!out.includes(f)) out.push(f); }); }); return out; }
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const DAYS_L=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const MIN_MAP={'10-20':15,'20-30':25,'30-45':40,'45-60':50,'60-90':70};
const DAY_POS={1:[0],2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,4,5],6:[0,1,2,3,4,5],7:[0,1,2,3,4,5,6]};
function avail(d){ const s=new Set((d&&d.equip&&d.equip.length)?d.equip:['Bodyweight']); s.add('Bodyweight'); return s; }
function pickEx(pattern,sec,d,alt){
 const A=avail(d); const vet=d&&(d.exp==='steady'||d.exp==='vet');
 const pref=vet?['Barbell','Dumbbells','Kettlebell','Machines','Cables','Bodyweight','Resistance bands','Cardio machines (ergs)','Odd objects','Sled']:['Dumbbells','Kettlebell','Machines','Cables','Bodyweight','Resistance bands','Barbell','Cardio machines (ergs)','Odd objects','Sled'];
 const c=LIB.filter(x=>x.p===pattern&&(!sec||x.sec===sec)&&x.eq.some(e=>A.has(e)));
 const score=x=>Math.min(...x.eq.filter(e=>A.has(e)).map(e=>{ const i=pref.indexOf(e); return i<0?20:i; }));
 c.sort((a,b)=>score(a)-score(b));
 return c.length?c[Math.min(alt||0,c.length-1)]:null;
}

function counts(w,n){ const keys=Object.keys(w); const raw=keys.map(k=>w[k]*n); const fl=raw.map(Math.floor); const rem=n-fl.reduce((a,b)=>a+b,0); const order=keys.map((k,i)=>[raw[i]-fl[i],i]).sort((a,b)=>b[0]-a[0]); for(let j=0;j<rem;j++) fl[order[j%order.length][1]]++; const out={}; keys.forEach((k,i)=>{out[k]=fl[i];}); if(n>=2&&(w.strength||0)>=.2&&!out.strength){ const big=keys.filter(k=>k!=='strength').sort((a,b)=>out[b]-out[a])[0]; out[big]--; out.strength=1; } if(n>=3&&(w.strength||0)>=.2&&out.strength<2){ const big=keys.filter(k=>k!=='strength'&&out[k]>0).sort((a,b)=>out[b]-out[a])[0]; if(big){ out[big]--; out.strength=2; } } return out; }
function sequence(c){ const S=Array(c.strength||0).fill('strength'); const O=[]; const oth=['cardio','mobility','skill']; let more=true; while(more){ more=false; oth.forEach(k=>{ if((c[k]||0)>0){ O.push(k); c[k]--; more=true; } }); } const res=[]; while(S.length||O.length){ const last=res[res.length-1]; if(S.length&&last!=='strength') res.push(S.shift()); else if(O.length) res.push(O.shift()); else res.push(S.shift()); } return res; }
function buildStrength(d,goal,mins,alt){
 const s=newSession({name:'Strength',type:'strength',int:'moderate',min:mins,format:'Straight sets'});
 const beginner=!d.exp||d.exp==='new'; const sets=beginner?'2':'3', eff=beginner?'3 reps left':'2 reps left';
 const add=(ex,sec)=>{ if(!ex) return; const it=newItem(ex.id); if(sec==='main'||sec==='acc'){ it.sets=sets; if(/reps? left$/i.test(it.eff)) it.eff=eff; } s.items[sec].push(it); };
 if(mins>=20){ add(pickEx('warm','warmup',d,0),'warmup'); add(LIBMAP.cars,'warmup'); }
 if(mins>=45&&!beginner&&(goal==='Sport-specific preparation'||goal==='General physical preparedness')) add(pickEx('power','skill',d,0),'skill');
 const pats=alt?['hinge','push','single','pull']:['squat','push','hinge','pull'];
 pats.forEach(p=>add(pickEx(p,'main',d,(alt&&(p==='push'||p==='pull'))?1:0),'main'));
 if(mins>=20) add(pickEx('core','acc',d,alt?1:0),'acc');
 if(mins>=45) add(pickEx('carry','acc',d,0),'acc');
 if(mins>=20) add(LIBMAP[alt?'hamstretch':'breathe'],'cool');
 return s;
}

function buildCardio(d,mins,hard){
 const A=avail(d), L=(d&&d.likes)||[]; const erg=A.has('Cardio machines (ergs)');
 if(hard){ const vet=d&&(d.exp==='steady'||d.exp==='vet'); const exId=erg?(vet?'bikeint':'rowint'):'stairs'; const s=newSession({name:'Intervals',type:'cardio',int:'hard',min:Math.max(15,Math.min(mins,35)),format:'Intervals',rx:exId==='bikeint'?'VO2max intervals':'HIIT'}); s.items.warmup.push(newItem(erg?'bike-wu':'walk-wu')); s.items.cond.push(newItem(exId)); s.items.cool.push(newItem('breathe')); return s; }
 const s=newSession({name:'Easy cardio',type:'cardio',int:'easy',min:mins,format:'Straight sets',rx:'Zone 2 / easy steady cardio'});
 let it;
 if(L.includes('Running')) it=newItem('run');
 else if(L.includes('Cycling outdoors')) it=newItem(null,'Easy outdoor ride');
 else if(L.includes('Swimming')) it=newItem(null,'Easy swim');
 else if(erg&&L.includes('Cardio machines')) it=newItem('z2bike');
 else if(L.includes('Walking or hiking')||!erg) it=newItem('walk');
 else it=newItem('z2bike');
 it.sets='1'; it.reps=mins+' min'; it.eff='Talk pace'; s.items.cond.push(it); return s;
}

function buildMobility(d,goal,mins){ const s=newSession({name:'Mobility',type:'mobility',int:'easy',min:mins}); s.items.warmup.push(newItem('cars')); const y=newItem('yogaflow'); y.reps=Math.max(10,mins-8)+' min'; s.items.main.push(y); if(['Longevity and healthspan','Rehabilitation and prehab','Cognitive longevity'].includes(goal)) s.items.acc.push(newItem('slbal')); s.items.cool.push(newItem('breathe')); return s; }
function buildSkill(d,mins){ const L=(d&&d.likes)||[]; const k=Object.keys(SKILL_NAMES).find(x=>L.includes(x)); const name=k?SKILL_NAMES[k]:'Sport or skill practice'; const m=Math.max(mins||45,45); const s=newSession({name:name,type:'skill',int:'moderate',min:m}); const it=newItem(null,name); it.sets='1'; it.reps=m+' min'; s.items.main.push(it); return s; }
function newSession(t){ const s={id:uid(),name:t.name||'Session',type:t.type||'strength',int:t.int||'moderate',min:t.min||0,format:t.format||'Straight sets',rx:t.rx||'',notes:'',items:{}}; SECTIONS.forEach(x=>{s.items[x.k]=[];}); return s; }
function newItem(exId,name){ const ex=exId?LIBMAP[exId]:null; return {id:uid(),ex:ex?ex.id:null,name:ex?ex.n:(name||'Exercise'),sets:ex?String(ex.sets):'3',reps:ex?ex.reps:'',eff:ex?ex.eff:'',rest:ex?ex.rest:'',act:''}; }
/* =========================================================================
   PRACTICE PLAN BRIDGE
   Nothing in the design artifact specifies how an added plate becomes a
   concrete scheduled session with sets and reps. This bridge is my own
   connecting logic, not part of the spec, and reuses the existing exercise
   engine (LIB, buildStrength, buildCardio, buildMobility, buildSkill,
   blendGoalW, counts, sequence) exactly as it already worked, seeded by
   whichever plates are in the draft plan. Days and minutes come from the
   brought-back describe/questions flow when available (ta2-plan-prefs),
   falling back to 3 days and 40 minutes for a plan built by hand with no
   intake at all.
   ========================================================================= */
var PRACTICE_KEY='ta2-practice-plan';
var VISIT_KEY='ta2-last-visit';
var COMMIT_KEY='ta2-committed';
var BLOCK_WEEKS=8;

function loadPractice(){ try{ var s=ctx.LS.getItem(PRACTICE_KEY); return s?JSON.parse(s):null; }catch(e){ return null; } }
function savePractice(pp){ try{ ctx.LS.setItem(PRACTICE_KEY,JSON.stringify(pp)); }catch(e){} }

function buildPracticePlan(planNos){
 var plates=planNos.map(function(no){return byNo[no];}).filter(Boolean);
 var goals=plates.filter(function(p){return p.group==='why';}).map(function(p){return p.name;});
 if(!goals.length) goals=['General physical preparedness'];
 var equip=plates.filter(function(p){return p.group==='how' && p.cat==='modality';}).map(function(p){return p.name;});
 if(!equip.length) equip=['Bodyweight'];
 var hasHardIntensity=plates.some(function(p){return p.group==='how' && p.cat==='intensity' && ['HIIT','Sprint interval training','VO2max intervals'].indexOf(p.name)>-1;});
 var d={equip:equip,exp:'',likes:[]};
 var prefs=loadPrefs();
 var days=Math.max(1,Math.min(7,+prefs.days||3)), mins=+prefs.minutes||40;
 var w=blendGoalW(goals);
 var seq=sequence(counts(w,days));
 var pos=DAY_POS[days];
 var sessions={}, byDay={0:[],1:[],2:[],3:[],4:[],5:[],6:[]};
 var hardLeft=hasHardIntensity?1:0;
 var strengthCount=seq.filter(function(x){return x==='strength';}).length, sA=0;
 seq.forEach(function(t,i){
  var slot=pos[i], s;
  if(t==='strength'){ s=buildStrength(d,goals[0],mins,sA%2===1); s.name=strengthCount>1?'Strength '+(sA%2===0?'A':'B'):'Strength'; sA++; }
  else if(t==='cardio'){ var hard=hardLeft>0; s=buildCardio(d,mins,hard); if(hard) hardLeft--; }
  else if(t==='mobility'){ s=buildMobility(d,goals[0],Math.min(mins,30)); }
  else { s=buildSkill(d,mins); }
  var pips=plates.filter(function(p){
   if(p.group==='why') return true;
   if(p.group==='how' && p.cat==='modality') return equip.indexOf(p.name)>-1;
   if(p.group==='how' && p.cat==='intensity') return s.type==='cardio';
   return false;
  }).map(function(p){return p.no;});
  s.plates=pips;
  sessions[s.id]=s;
  byDay[slot].push(s.id);
 });
 return {createdAt:new Date().toISOString(), weeks:BLOCK_WEEKS, days:byDay, sessions:sessions, log:[]};
}

function lighten(s){
 var s2=JSON.parse(JSON.stringify(s));
 SECTIONS.forEach(function(sec){
  if(sec.k==='skill'||sec.k==='cond') return;
  s2.items[sec.k]=s2.items[sec.k].map(function(it){ var it2=Object.assign({},it); var n=parseInt(it2.sets,10); if(!isNaN(n)&&n>2) it2.sets='2'; return it2; }).filter(function(it,i){ return sec.k!=='acc'||i===0; });
 });
 s2.min=Math.round((s2.min||30)*0.7);
 s2.name=s.name+', light';
 return s2;
}
function weekNumber(pp){ var created=new Date(pp.createdAt); var days=Math.floor((Date.now()-created.getTime())/86400000); return Math.min(pp.weeks, Math.floor(days/7)+1); }
function todayIndex(){ var js=new Date().getDay(); return js===0?6:js-1; }
function isReturning(){ try{ var v=ctx.LS.getItem(VISIT_KEY); if(!v) return false; var days=(Date.now()-(+v))/86400000; return days>=14; }catch(e){ return false; } }
function markVisit(){ try{ ctx.LS.setItem(VISIT_KEY,String(Date.now())); }catch(e){} }
function itemCount(s){ return SECTIONS.reduce(function(a,sec){return a+s.items[sec.k].length;},0); }
function flatItems(s){ var out=[]; SECTIONS.forEach(function(sec){ s.items[sec.k].forEach(function(it){ out.push({item:it,sec:sec.k}); }); }); return out; }
function restSeconds(rest){ if(!rest) return 60; var m=rest.match(/(\d+)\s*min/); if(m) return (+m[1])*60; var s=rest.match(/(\d+)\s*s/); if(s) return +s[1]; return 60; }
function setsOf(it){ var n=parseInt(it.sets,10); return isNaN(n)?1:n; }

/* ===== Today ===== */
function nextSessionForToday(pp){
 if(isRot(pp)){ var ri=rotIds(pp); if(!ri.length) return null; return {id:ri[(pp.cursor||0)%ri.length],dayIdx:-1}; }
 var t=todayIndex();
 var ids=pp.days[t];
 if(ids&&ids.length) return {id:ids[0],dayIdx:t};
 for(var i=1;i<=7;i++){ var idx=(t+i)%7; if(pp.days[idx]&&pp.days[idx].length) return {id:pp.days[idx][0],dayIdx:idx}; }
 return null;
}
function isDoneThisWeek(pp,dayIdx){
 var wk=weekNumber(pp);
 return pp.log.some(function(l){ return l.dayIdx===dayIdx && l.week===wk && (l.block||1)===(pp.block||1); });
}
function coverageParts(pp){
 var used={what:{covered:0,total:0},how:{covered:0,total:0},why:{covered:0,total:0},where:{covered:0,total:0}};
 var counted={};
 PLATES.forEach(function(p){ used[p.group].total++; });
 Object.keys(pp.sessions).forEach(function(id){
  (pp.sessions[id].plates||[]).forEach(function(no){ if(!counted[no]){ counted[no]=true; var p=byNo[no]; if(p) used[p.group].covered++; } });
 });
 return ['what','how','why','where'].map(function(g){return {group:g,covered:used[g].covered,total:used[g].total};});
}
function rotWeekHTML(pp){
 var N=perWeek(pp), d=doneThisCalWeek(pp), cells='';
 for(var i=0;i<N;i++) cells+='<div style="flex:1;height:30px;border-radius:6px;'+(i<d?'background:var(--ink)':'background:var(--paper-sunk)')+'"></div>';
 return '<div style="margin:6px 0 24px"><div style="display:flex;gap:6px">'+cells+'</div><div class="ta-muted ta-body-sm" style="margin-top:6px">'+d+' of '+N+' workouts this week</div></div>';
}
function weekStripHTML(pp){
 var wk=weekNumber(pp), t=todayIndex();
 return '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin:6px 0 24px">'+DAYS.map(function(d,i){
  var has=pp.days[i]&&pp.days[i].length;
  var done=has&&isDoneThisWeek(pp,i);
  var isToday=i===t;
  var style=done?'background:var(--ink)':isToday?'border:1.5px solid var(--rule-strong)':'background:var(--paper-sunk)';
  return '<div style="text-align:center"><div class="ta-muted" style="font-size:12px">'+d[0]+'</div><div style="height:30px;margin-top:4px;border-radius:6px;'+style+'"></div></div>';
 }).join('')+'</div>';
}
function todayHTML(){
 var pp=loadPractice();
 if(!pp) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Today</h1><p class="ta-body-sm ta-muted">No plan yet. Build one, then save it to schedule your week.</p><p><button class="ta-btn ta-btn--commit" data-nav="start">Build a plan</button></p></div>';
 if(S.sessionBackCached===null){ S.sessionBackCached=isReturning(); markVisit(); }
 var back=S.sessionBackCached;
 var next=nextSessionForToday(pp);
 if(!next) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Today</h1><p class="ta-body-sm ta-muted">Nothing scheduled yet. Open the week board to place a session on a day.</p><p><button class="ta-btn" data-nav="week">Open the week board</button></p></div>';
 var wk=weekNumber(pp);
 var s=pp.sessions[next.id];
 var show=back?lighten(s):s;
 var cov=coverageParts(pp);
 var reviewDue=wk>=pp.weeks;
 var daysLeft=Math.max(0,(pp.weeks-wk)*7);
 return '<div class="ta-entry" style="padding-bottom:96px">'+
  '<div class="ta-muted ta-body-sm">'+(isRot(pp)?'Rotation':DAYS_L[todayIndex()])+', week '+wk+' of '+pp.weeks+'</div>'+
  (back?'<h1 class="ta-display" style="font-size:28px;margin:6px 0 4px">Welcome back.</h1><p class="ta-muted ta-body-sm" style="margin:0 0 20px">A lighter version of today is ready. Start where you are.</p>':
        '<h1 class="ta-display" style="font-size:28px;margin:6px 0 20px">'+esc(s.name)+'</h1>')+
  '<div class="ta-panel" style="margin-bottom:24px">'+(back?'<div class="ta-display" style="font-size:20px">'+esc(show.name)+'</div>':'')+
  '<div class="ta-data" style="font-size:14px;margin:4px 0 14px">'+itemCount(show)+' exercises \u00b7 about '+show.min+' min</div>'+
  (itemCount(show)?'<button class="ta-btn ta-btn--commit ta-btn--block" data-act="startsession" data-id="'+next.id+'" data-day="'+next.dayIdx+'" data-light="'+(back?'1':'0')+'">Start session</button>':'<button class="ta-btn ta-btn--block" data-act="opensession" data-id="'+next.id+'">Add exercises first</button>')+(isRot(pp)?'<button class="ta-btn ta-btn--text ta-btn--block" style="margin-top:6px" data-act="rot-skip">Skip to the next session</button>':'')+'</div>'+
  '<div style="font-weight:500;font-size:14px">This week</div>'+(isRot(pp)?rotWeekHTML(pp):weekStripHTML(pp))+
  '<div style="display:flex;gap:16px;align-items:center;border-top:1px solid var(--rule);padding-top:18px">'+coverage(cov,96)+
  '<div><div style="font-weight:500;font-size:14px">Plan coverage</div><div class="ta-muted ta-body-sm">'+cov.map(function(c){return c.group+' '+c.covered+'/'+c.total;}).join(' \u00b7 ')+'</div></div></div>'+
  (!back&&isCommitted()&&!loadTests().entries.length&&!ctx.LS.getItem('ta2-baseline-dismissed')?'<div class="ta-panel" style="margin-top:18px;padding:14px 16px;border-radius:8px"><div style="font-weight:500">Take your baseline, if you like.</div><div class="ta-muted ta-body-sm" style="margin:4px 0 10px">Four short tests, each with a timer and step-by-step instructions. They set your starting levels and let you see your own change later. About 35 minutes, or one test at a time.</div><div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-nav="baseline">See the tests</button><button class="ta-btn ta-btn--text" data-act="baseline-dismiss">Not now</button></div></div>':'')+
  '<p style="margin:18px 0 0"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="progress">Your progress</button></p>'+
  (!back&&reviewDue?'<div style="margin-top:18px;border-top:1px solid var(--rule);padding-top:16px;display:flex;justify-content:space-between;align-items:center"><div><div style="font-weight:500;font-size:14px">Block review is ready</div><div class="ta-muted ta-body-sm">See what worked and what to try next.</div></div><button class="ta-btn ta-btn--quiet" data-act="blockreview">Preview</button></div>':
   (!back?'<div style="margin-top:18px;border-top:1px solid var(--rule);padding-top:16px;display:flex;justify-content:space-between;align-items:center"><div><div style="font-weight:500;font-size:14px">Block review in '+daysLeft+' days</div><div class="ta-muted ta-body-sm">See what worked and what to try next.</div></div></div>':''))+
  '</div>';
}

/* ===== Planner workspace: week board, Unscheduled tray, session sheet ===== */
var sheet={open:false,mode:'edit',id:null,sec:null,q:'',all:false,mine:true,confirmDelete:false};
var TYPE_ORDER=['strength','cardio','mobility','skill','recovery'];
var HARD_MSG='Another hard session is on a neighboring day. Fine if you feel good, otherwise make one easier.';
function ppLoad(){ var pp=loadPractice(); if(pp&&!Array.isArray(pp.tray)) pp.tray=[]; return pp; }
function mutate(fn){ var pp=ppLoad(); if(!pp) return null; S.undoStack.push(JSON.stringify(pp)); if(S.undoStack.length>30) S.undoStack.shift(); fn(pp); savePractice(pp); return pp; }
function undoLast(){ if(!S.undoStack.length) return false; var pp=JSON.parse(S.undoStack.pop()); savePractice(pp); if(sheet.open&&sheet.mode==='edit'&&!pp.sessions[sheet.id]) sheet.open=false; return true; }
function isRot(pp){ return !!pp&&pp.mode==='rotation'; }
function rotIds(pp){ return (pp.cycle||[]).filter(function(id){return pp.sessions[id];}); }
function perWeek(pp){ var n=+pp.perWeek; if(!n||n<1) n=Math.max(1,Math.min(7,rotIds(pp).length||3)); return Math.min(7,Math.round(n)); }
function rotAdd(pp,id){ pp.cycle=pp.cycle||[]; if(pp.cycle.indexOf(id)<0) pp.cycle.push(id); }
function rotRemove(pp,id){ pp.cycle=(pp.cycle||[]).filter(function(x){return x!==id;}); if((pp.cursor||0)>=rotIds(pp).length) pp.cursor=0; }
function weekStartMs(){ var d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-((d.getDay()+6)%7)); return d.getTime(); }
function doneThisCalWeek(pp){ var t0=weekStartMs(); return pp.log.filter(function(l){ return (l.block||1)===(pp.block||1)&&new Date(l.date).getTime()>=t0; }).length; }
function isPlaced(pp,id){ return isRot(pp)?(pp.cycle||[]).indexOf(id)>-1:whereIs(pp,id)>=0; }
function whereIs(pp,id){ for(var i=0;i<7;i++){ if((pp.days[i]||[]).indexOf(id)>-1) return i; } return (pp.tray||[]).indexOf(id)>-1?-1:-2; }
function detach(pp,id){ for(var i=0;i<7;i++){ pp.days[i]=(pp.days[i]||[]).filter(function(x){return x!==id;}); } pp.tray=(pp.tray||[]).filter(function(x){return x!==id;}); }
function placeSession(pp,id,where){ detach(pp,id); if(where>=0&&where<=6){ pp.days[where]=pp.days[where]||[]; pp.days[where].push(id); } else { pp.tray=pp.tray||[]; pp.tray.push(id); } }
function planEquipSet(){
 var names=S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='how'&&p.cat==='modality';}).map(function(p){return p.name;});
 var set=new Set(names); set.add('Bodyweight'); return set;
}
function sessionCardHTML(pp,id,dayIdx,opts){
 opts=opts||{};
 var s=pp.sessions[id]; if(!s) return '';
 var done=dayIdx>=0&&isDoneThisWeek(pp,dayIdx), isToday=dayIdx===todayIndex();
 var pips=(s.plates||[]).map(function(no){var p=byNo[no]; return p?'<span class="ta-data" data-group="'+p.group+'" style="font-size:11px;color:var(--g);border:1px solid var(--rule);border-radius:3px;padding:2px 5px">'+p.no+'</span>':'';}).join('');
 var n=itemCount(s), tag=opts.next?'Next up':(done?'Done':isToday?'Today':'');
 return '<div class="ta-panel" role="button" tabindex="0"'+(opts.nodrag?'':' draggable="true"')+' data-act="opensession" data-id="'+id+'"'+(opts.nodrag?'':' data-drag-session="'+id+'" data-drag-day="'+dayIdx+'"')+' style="padding:12px 14px;border-radius:8px;cursor:pointer;'+(((isToday&&!done)||opts.next)?'border-color:var(--rule-strong)':'')+'">'+
  '<div style="display:flex;justify-content:space-between"><span class="ta-display" style="font-size:17px">'+(opts.pos?'<span class="ta-data ta-muted" style="font-size:14px;margin-right:8px">'+opts.pos+'</span>':'')+esc(s.name)+'</span><span class="ta-muted" style="font-size:12px">'+tag+'</span></div>'+
  '<div class="ta-muted ta-body-sm" style="margin-top:4px">'+esc(TYPES[s.type]?TYPES[s.type].label:s.type)+' \u00b7 '+esc(INT[s.int]?INT[s.int].label:'')+' \u00b7 '+(n?n+' exercise'+(n===1?'':'s'):'no exercises yet')+' \u00b7 about '+(s.min||0)+' min</div>'+
  (pips?'<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">'+pips+'</div>':'')+'</div>';
}
function fixedBodyHTML(pp){
 var rows=DAYS.map(function(d,i){
  var ids=pp.days[i]||[];
  var body=ids.length?'<div style="display:flex;flex-direction:column;gap:8px">'+ids.map(function(id){return sessionCardHTML(pp,id,i);}).join('')+'</div>':'<div class="ta-day-slot ta-muted" data-drop-day="'+i+'" style="font-size:13px">Rest, or open a session to give it this day</div>';
  return '<div class="ta-day-row" data-drop-day="'+i+'"><div class="ta-muted" style="font-size:14px;padding-top:12px">'+d+'</div>'+body+'</div>';
 }).join('');
 var tray=(pp.tray||[]).filter(function(id){return pp.sessions[id];});
 return '<div class="ta-weekboard">'+rows+'</div>'+
  '<div style="margin-top:28px"><h2 class="ta-title" style="font-size:18px;margin:0 0 4px">Not scheduled</h2>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 12px">Sessions without a day. Open one to choose a day.</p>'+
  '<div data-drop-day="-1" style="display:flex;flex-direction:column;gap:8px;min-height:44px">'+(tray.length?tray.map(function(id){return sessionCardHTML(pp,id,-1);}).join(''):'<div class="ta-day-slot ta-muted" style="font-size:13px">Nothing waiting. New sessions you add start here.</div>')+'</div></div>';
}
function rotBodyHTML(pp){
 var ids=rotIds(pp), L=ids.length, N=perWeek(pp), cur=L?((pp.cursor||0)%L):-1;
 var cards=ids.map(function(id,i){
  return '<div>'+sessionCardHTML(pp,id,-1,{pos:i+1,next:i===cur,nodrag:true})+
   '<div style="display:flex;gap:6px;margin-top:6px;align-items:center"><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="rot-up" data-id="'+id+'" aria-label="Move earlier"'+(i===0?' disabled':'')+'>\u2191</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="rot-down" data-id="'+id+'" aria-label="Move later"'+(i===L-1?' disabled':'')+'>\u2193</button>'+
   '<button class="ta-btn ta-btn--text" data-act="rot-remove" data-id="'+id+'">Take out of the rotation</button></div></div>';
 }).join('');
 var spares=Object.keys(pp.sessions).filter(function(id){return ids.indexOf(id)<0;});
 return '<div class="ta-panel" style="margin-bottom:18px;padding:12px 14px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:12px"><div><div style="font-weight:500">Workouts per week</div><div class="ta-muted ta-body-sm">Train on whatever days suit you. This sets how the rotation adds up in the review.</div></div>'+
  '<div style="display:flex;align-items:center;gap:10px"><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="pw-dec" aria-label="One fewer workout a week"'+(N<=1?' disabled':'')+'>\u2212</button><span class="ta-data" style="min-width:20px;text-align:center" aria-live="polite">'+N+'</span><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="pw-inc" aria-label="One more workout a week"'+(N>=7?' disabled':'')+'>+</button></div></div>'+
  '<h2 class="ta-title" style="font-size:18px;margin:0 0 4px">The rotation</h2><p class="ta-muted ta-body-sm" style="margin:0 0 12px">Sessions run in order. When you finish one, the next is waiting on Today.</p>'+
  '<div style="display:flex;flex-direction:column;gap:14px">'+(L?cards:'<div class="ta-day-slot ta-muted" style="font-size:13px">The rotation is empty. Add a session, or bring one in from below.</div>')+'</div>'+
  '<div style="margin-top:28px"><h2 class="ta-title" style="font-size:18px;margin:0 0 4px">Not in the rotation</h2><p class="ta-muted ta-body-sm" style="margin:0 0 12px">Spare sessions. They are not counted in the review.</p>'+
  '<div style="display:flex;flex-direction:column;gap:14px">'+(spares.length?spares.map(function(id){return '<div>'+sessionCardHTML(pp,id,-1,{nodrag:true})+'<div style="margin-top:6px"><button class="ta-btn ta-btn--quiet" data-act="rot-add" data-id="'+id+'">Add to the rotation</button></div></div>';}).join(''):'<div class="ta-day-slot ta-muted" style="font-size:13px">Nothing spare.</div>')+'</div></div>';
}
function weekBoardHTML(){
 var pp=ppLoad();
 if(!pp) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Week</h1><p class="ta-body-sm ta-muted">No plan yet.</p></div>';
 var wk=weekNumber(pp), rot=isRot(pp);
 var rvS=reviewCompute(pp), rvScore=rvS.m.scheduled>0?rvS.score:null;
 var prev=ctx.LS.getItem('ta2-previous-week');
 return '<div class="ta-entry" style="max-width:760px"><div class="ta-muted ta-body-sm">Block '+(pp.block||1)+' \u00b7 week '+wk+' of '+pp.weeks+'</div>'+
  '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0 18px"><h1 class="ta-display" style="font-size:28px;margin:0">'+(rot?'Your rotation':'This week')+'</h1>'+
  '<div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="undo"'+(S.undoStack.length?'':' disabled')+'>Undo</button><button class="ta-btn" data-act="addsession">Add a session</button></div></div>'+
  (rvScore!==null?'<p style="margin:-6px 0 16px"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="review">Plan score '+rvScore+' of 100. See the review</button></p>':'')+
  (prev?'<div class="ta-panel" style="margin:0 0 16px;padding:12px 14px;border-radius:8px"><div class="ta-body-sm">Your previous week is saved.</div><div style="display:flex;gap:8px;margin-top:8px"><button class="ta-btn ta-btn--quiet" data-act="restore-prev">Restore it</button><button class="ta-btn ta-btn--text" data-act="drop-prev">Keep the new week</button></div></div>':'')+
  '<div class="ta-lenses" style="margin:0 0 6px">'+chipRow([['week','Fixed days'],['rotation','Rotation']],'set-mode',rot?'rotation':'week')+'</div>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 18px">'+(rot?'Sessions run in order, on whatever days you train. The next one is always waiting.':'Each session lives on a set day.')+'</p>'+
  (Object.keys(pp.sessions).length?'':'<div class="ta-panel" style="margin:0 0 18px;padding:14px 16px;border-radius:8px"><div class="ta-display" style="font-size:19px">This plan is blank.</div><div class="ta-muted ta-body-sm" style="margin:6px 0 12px">Add a session, then give it exercises and a day. You can start empty or from a suggestion.</div><button class="ta-btn ta-btn--commit" data-act="addsession">Add your first session</button></div>')+
  (rot?rotBodyHTML(pp):fixedBodyHTML(pp))+'</div>';
}
function wireWeekDrag(){
 var root=document.getElementById('app');
 var dragging=null;
 root.addEventListener('dragstart',function(e){ var t=e.target.closest('[data-drag-session]'); if(!t) return; dragging={id:t.dataset.dragSession,from:+t.dataset.dragDay}; e.dataTransfer.setData('text/plain',t.dataset.dragSession); e.dataTransfer.effectAllowed='move'; });
 root.addEventListener('dragover',function(e){ if(e.target.closest('[data-drop-day]')) e.preventDefault(); });
 root.addEventListener('drop',function(e){
  var zone=e.target.closest('[data-drop-day]'); if(!zone||!dragging) return; e.preventDefault();
  var to=+zone.dataset.dropDay, id=dragging.id; dragging=null;
  mutate(function(pp){ placeSession(pp,id,to); }); render();
 });
}

/* ----- suggestions and guardrails (notes only, never blocks) ----- */
function suggestSession(type,pp){
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 var goals=plates.filter(function(p){return p.group==='why';}).map(function(p){return p.name;}); if(!goals.length) goals=['General physical preparedness'];
 var equip=plates.filter(function(p){return p.group==='how'&&p.cat==='modality';}).map(function(p){return p.name;}); if(!equip.length) equip=['Bodyweight'];
 var d={equip:equip,exp:'',likes:[]}, mins=+loadPrefs().minutes||40, s;
 var nStrength=Object.keys(pp.sessions).filter(function(k){return pp.sessions[k].type==='strength';}).length;
 if(type==='strength'){ s=buildStrength(d,goals[0],mins,nStrength%2===1); if(nStrength>0) s.name='Strength '+(nStrength%2===0?'A':'B'); }
 else if(type==='cardio') s=buildCardio(d,mins,false);
 else if(type==='mobility') s=buildMobility(d,goals[0],Math.min(mins,30));
 else s=buildSkill(d,mins);
 s.plates=plates.filter(function(p){ if(p.group==='why') return true; if(p.group==='how'&&p.cat==='modality') return equip.indexOf(p.name)>-1; return false; }).map(function(p){return p.no;});
 return s;
}
function sessionNotes(pp,s){
 var out=[], n=itemCount(s);
 if(!n) out.push('This session is empty. Add an exercise before you start it.');
 if((s.type==='strength'||s.type==='cardio')&&n&&!s.items.warmup.length) out.push('No warm-up yet. Optional, but most people move better with one.');
 var A=planEquipSet(), need={};
 SECTIONS.forEach(function(sec){ s.items[sec.k].forEach(function(it){ var ex=it.ex&&LIBMAP[it.ex]; if(ex&&!ex.eq.some(function(e){return A.has(e);})) need[ex.eq[0]]=1; }); });
 var nk=Object.keys(need); if(nk.length) out.push('Uses equipment that is not in your plan: '+nk.join(', ')+'. That is fine if you have it.');
 var d=whereIs(pp,s.id);
 if(isRot(pp)&&s.int==='hard'&&perWeek(pp)>=4){ var ri=rotIds(pp), ix=ri.indexOf(s.id); if(ix>-1&&ri.length>1){ var nb=[ri[(ix+1)%ri.length],ri[(ix+ri.length-1)%ri.length]]; if(nb.some(function(id){return id!==s.id&&pp.sessions[id].int==='hard';})) out.push('Another hard session is next to this one in the rotation. With '+perWeek(pp)+' workouts a week, some will land on back-to-back days.'); } }
 if(!isRot(pp)&&s.int==='hard'&&d>=0){
  var clash=false; [(d+1)%7,(d+6)%7].forEach(function(j){ (pp.days[j]||[]).forEach(function(id){ if(id!==s.id&&pp.sessions[id]&&pp.sessions[id].int==='hard') clash=true; }); });
  if(clash) out.push(HARD_MSG);
 }
 return out;
}

/* ----- session sheet ----- */
function chipRow(list,act,cur,extra){ return list.map(function(o){ return '<button class="ta-lens" data-act="'+act+'" data-v="'+o[0]+'" aria-pressed="'+(String(cur)===String(o[0]))+'">'+esc(o[1])+'</button>'; }).join(''); }
function fieldHTML(label,attr,val){ return '<label class="ta-body-sm ta-muted" style="display:flex;flex-direction:column;gap:3px;min-width:0">'+label+'<input class="ta-in" '+attr+' value="'+esc(val)+'"></label>'; }
function itemRowHTML(sec,it,idx,len){
 return '<div class="ta-panel" style="padding:10px 12px;margin-bottom:8px;border-radius:8px">'+
  '<div style="display:flex;gap:6px;align-items:center"><input class="ta-in" style="font-weight:500" data-itf="name" data-item="'+it.id+'" value="'+esc(it.name)+'" aria-label="Exercise name">'+
  '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="itemup" data-item="'+it.id+'" aria-label="Move up"'+(idx===0?' disabled':'')+'>\u2191</button>'+
  '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="itemdown" data-item="'+it.id+'" aria-label="Move down"'+(idx===len-1?' disabled':'')+'>\u2193</button>'+
  '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="itemrm" data-item="'+it.id+'" aria-label="Remove exercise">\u00d7</button></div>'+
  '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px">'+
  fieldHTML('Sets','data-itf="sets" data-item="'+it.id+'"',it.sets)+fieldHTML('Reps or time','data-itf="reps" data-item="'+it.id+'"',it.reps)+fieldHTML('Effort','data-itf="eff" data-item="'+it.id+'"',it.eff)+fieldHTML('Rest','data-itf="rest" data-item="'+it.id+'"',it.rest)+'</div></div>';
}
function newSessionHTML(){
 var rows=TYPE_ORDER.map(function(k){
  var can=k!=='recovery';
  return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--rule)"><span class="ta-display" style="font-size:18px">'+TYPES[k].label+'</span><span style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="newsess" data-type="'+k+'" data-how="empty">Empty</button>'+(can?'<button class="ta-btn ta-btn--quiet" data-act="newsess" data-type="'+k+'" data-how="suggest">Suggested</button>':'')+'</span></div>';
 }).join('');
 return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">Add a session</h2><button class="ta-btn ta-btn--text" data-act="closesession">Cancel</button></div>'+
  '<p class="ta-muted ta-body-sm" style="margin:6px 0 8px">Start empty and pick your own exercises, or start from a suggestion and change anything. It lands in Not scheduled until you give it a day.</p>'+rows;
}
function pickListHTML(){
 var A=planEquipSet(), q=(sheet.q||'').trim().toLowerCase();
 var list=LIB.filter(function(x){
  if(!sheet.all&&!q&&x.sec!==sheet.sec) return false;
  if(sheet.mine&&!x.eq.some(function(e){return A.has(e);})) return false;
  if(q&&x.n.toLowerCase().indexOf(q)<0) return false;
  return true;
 });
 if(!list.length) return '<p class="ta-muted ta-body-sm">Nothing matches. Turn off a filter, or add your own below.</p>';
 return list.map(function(x){ return '<button class="ta-panel" style="display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin-bottom:8px;padding:10px 12px;border-radius:8px" data-act="pick-add" data-ex="'+x.id+'"><span style="font-weight:500">'+esc(x.n)+'</span><span class="ta-muted ta-body-sm" style="display:block;margin-top:2px">'+esc(x.eq.join(', '))+' \u00b7 '+x.sets+' \u00d7 '+esc(x.reps)+'</span></button>'; }).join('');
}
function pickerHTML(){
 var sec=SECMAP[sheet.sec];
 return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">Add to '+esc(sec.label.toLowerCase())+'</h2><button class="ta-btn ta-btn--text" data-act="pickback">Back</button></div>'+
  '<label class="ta-search" style="margin:12px 0 10px"><span aria-hidden="true">\u2315</span><input id="pick-q" placeholder="Search exercises" aria-label="Search exercises" value="'+esc(sheet.q)+'"></label>'+
  '<div class="ta-lenses" style="margin-bottom:12px;flex-wrap:wrap"><button class="ta-lens" data-act="pick-all" aria-pressed="'+(!sheet.all)+'">Fits '+esc(sec.label.toLowerCase())+'</button><button class="ta-lens" data-act="pick-mine" aria-pressed="'+sheet.mine+'">My equipment</button></div>'+
  '<div id="pick-list">'+pickListHTML()+'</div>'+
  '<div style="border-top:1px solid var(--rule);margin-top:14px;padding-top:14px"><div class="ta-body-sm ta-muted" style="margin-bottom:6px">Not in the list?</div><div style="display:flex;gap:8px"><input id="pick-free" class="ta-in" placeholder="Name your own exercise" aria-label="Your own exercise"><button class="ta-btn ta-btn--quiet" data-act="pick-free">Add</button></div></div>';
}
function sessionSheetHTML(){
 var pp=ppLoad(); if(!pp){ sheet.open=false; return ''; }
 var wrap0='<div class="ta-scrim" data-act="closesession"></div><div class="ta-sheetwrap" style="max-width:640px"><div class="ta-sheet'+(S.sheetAnim?' ta-enter':'')+'" style="max-height:90vh;overflow:auto" role="dialog" aria-modal="true" aria-label="Session">', wrap1='</div></div>';
 if(sheet.mode==='new') return wrap0+newSessionHTML()+wrap1;
 var s=pp.sessions[sheet.id]; if(!s){ sheet.open=false; return ''; }
 if(sheet.mode==='pick') return wrap0+pickerHTML()+wrap1;
 var d=whereIs(pp,s.id);
 var notes=sessionNotes(pp,s);
 var secs=SECTIONS.map(function(sec){
  var items=s.items[sec.k]||[];
  return '<div style="margin:18px 0 0"><div style="display:flex;justify-content:space-between;align-items:baseline"><div><span style="font-weight:500">'+esc(sec.label)+'</span> <span class="ta-muted ta-body-sm">'+esc(sec.hint)+'</span></div></div><div style="margin-top:8px">'+
   items.map(function(it,i){return itemRowHTML(sec.k,it,i,items.length);}).join('')+
   '<button class="ta-btn ta-btn--quiet" data-act="pickex" data-sec="'+sec.k+'">Add exercise</button></div></div>';
 }).join('');
 return wrap0+
  '<div style="display:flex;gap:10px;align-items:center"><input class="ta-in" style="height:44px;font:500 20px/1.2 var(--f-display)" data-f="name" value="'+esc(s.name)+'" aria-label="Session name"><button class="ta-btn" data-act="closesession">Done</button></div>'+
  '<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Type</div><div class="ta-lenses" style="flex-wrap:wrap">'+chipRow(TYPE_ORDER.map(function(k){return [k,TYPES[k].label];}),'s-type',s.type)+'</div>'+
  '<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">How hard</div><div class="ta-lenses">'+chipRow([['easy','Easy'],['moderate','Moderate'],['hard','Hard']],'s-int',s.int)+'</div>'+
  (isRot(pp)?'<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Rotation</div><div class="ta-lenses">'+chipRow([[1,'In the rotation'],[0,'Not in the rotation']],'s-rot',(pp.cycle||[]).indexOf(s.id)>-1?1:0)+'</div>':'<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Day</div><div class="ta-lenses" style="flex-wrap:wrap">'+chipRow(DAYS.map(function(x,i){return [i,x];}).concat([[-1,'Not scheduled']]),'s-day',d)+'</div>')+
  '<div style="display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:14px">'+fieldHTML('Minutes','data-f="min" inputmode="numeric"',s.min||'')+fieldHTML('Notes','data-f="notes"',s.notes||'')+'</div>'+
  (notes.length?'<div class="ta-panel" style="margin-top:16px;padding:10px 12px;border-radius:8px" role="status">'+notes.map(function(t){return '<div class="ta-body-sm" style="margin:2px 0">'+esc(t)+'</div>';}).join('')+'</div>':'')+
  secs+
  '<div style="display:flex;gap:8px;margin-top:22px;border-top:1px solid var(--rule);padding-top:14px"><button class="ta-btn ta-btn--quiet" data-act="s-dup">Duplicate</button><button class="ta-btn ta-btn--text" style="color:var(--danger)" data-act="s-del">'+(sheet.confirmDelete?'Tap again to delete':'Delete session')+'</button></div>'+
  wrap1;
}
function findItem(s,id){ for(var i=0;i<SECTIONS.length;i++){ var arr=s.items[SECTIONS[i].k]; for(var j=0;j<arr.length;j++){ if(arr[j].id===id) return {arr:arr,idx:j,item:arr[j]}; } } return null; }
function openSheet(mode){ sheet.open=true; sheet.mode=mode; sheet.confirmDelete=false; S.sheetAnim=true; }

/* ===== Review: score, dose gauges, suggestions, expected results, report ===== */
var DOSE=[
 {k:'cardio',label:'Aerobic minutes',unit:'moderate-equivalent minutes a week',min:75,lo:150,hi:300,up:300,max:450,dom:'cardio',src:'WHO 2020 physical activity guidelines',note:'Moderate effort counts as is, hard counts double, and easy counts half. Any amount helps. The guideline is at least 150 moderate minutes a week, and health returns flatten past about 300.'},
 {k:'strength',label:'Strength sessions',unit:'a week',min:1,lo:2,hi:3,up:4,max:6,dom:'strength',src:'Working range, to be confirmed in the evidence review',note:'One session a week maintains strength. Two or three keep it improving. The upper value of four is a working number, not a research finding.'},
 {k:'legs',label:'Leg sets',unit:'hard sets a week',min:4,lo:10,hi:20,up:20,max:32,dom:'strength',src:'Working range, to be confirmed in the evidence review',note:'Squats, lunges, and hinges, sets stopped about 3 reps short of failure or harder. About 4 a week starts to work, 10 to 20 is the sweet spot, and past about 20 gains shrink while recovery costs rise.'},
 {k:'push',label:'Push sets',unit:'hard sets a week',min:4,lo:10,hi:20,up:20,max:32,dom:'strength',src:'Working range, to be confirmed in the evidence review',note:'Chest, shoulders, and triceps. Sweet spot around 10 to 20 hard sets a week.'},
 {k:'pull',label:'Pull sets',unit:'hard sets a week',min:4,lo:10,hi:20,up:20,max:32,dom:'strength',src:'Working range, to be confirmed in the evidence review',note:'Back and biceps. Sweet spot around 10 to 20 hard sets a week.'},
 {k:'hard',label:'Hard sessions',unit:'a week',min:1,lo:1,hi:2,up:3,max:5,dom:null,src:'Working range, to be confirmed in the evidence review',note:'One or two hard sessions drive most fitness gains. Past three, recovery is usually the limit.'}];
var SET_GROUP={squat:'Legs',single:'Legs',hinge:'Legs',push:'Push',pull:'Pull'};
var SKILLQ=['Co-regulation','Team coordination','Movement vocabulary','Motor learning speed'];
var PART_W={coverage:.35,dose:.25,balance:.20,fit:.20};
function isHardSet(it){ var e=it.eff||''; var m=/(\d+)\s*reps?\s*left/i.exec(e); if(m) return +m[1]<=3; return !/easy/i.test(e); }
function reviewMetrics(pp){
 var rot=isRot(pp), entries=[], nn=rot?perWeek(pp):0, ids=rot?rotIds(pp):[], L=ids.length;
 if(rot){ var wt=L?nn/L:0; ids.forEach(function(id){ entries.push({s:pp.sessions[id],w:wt,day:-1}); }); }
 else { for(var d0=0;d0<7;d0++){ (pp.days[d0]||[]).forEach(function(id){ if(pp.sessions[id]) entries.push({s:pp.sessions[id],w:1,day:d0}); }); } }
 var m={cardioEq:0,strength:0,hard:0,sets:{Legs:0,Push:0,Pull:0},pats:{},qual:{},skill:0,scheduled:0,scheduledDays:0,mins:[],restDays:0,hardAdj:false,unscheduled:0,empty:0,noWarm:[],hardDays:[false,false,false,false,false,false,false]};
 var dayHas=[0,0,0,0,0,0,0], dayRest=[true,true,true,true,true,true,true];
 entries.forEach(function(e){
  var x=e.s, w=e.w, n=itemCount(x); m.mins.push(+x.min||0);
  if(!n) m.empty++;
  if(x.int==='hard'&&n){ m.hard+=w; if(e.day>=0) m.hardDays[e.day]=true; }
  if(e.day>=0){ dayHas[e.day]++; if(x.int!=='easy'&&x.type!=='mobility'&&x.type!=='recovery') dayRest[e.day]=false; }
  var f=x.int==='hard'?2:(x.int==='moderate'?1:.5);
  if(x.type==='cardio'||x.type==='skill') m.cardioEq+=(+x.min||0)*f*w;
  if(x.type==='strength'&&n){ m.strength+=w; if(!x.items.warmup.length) m.noWarm.push(x.id); }
  if(x.type==='cardio') m.qual['Aerobic endurance']=(m.qual['Aerobic endurance']||0)+2*w;
  if(x.type==='mobility'){ m.qual['Mobility']=(m.qual['Mobility']||0)+2*w; m.qual['Flexibility']=(m.qual['Flexibility']||0)+1*w; }
  if(x.type==='skill'){ m.skill+=w; m.qual['Coordination']=(m.qual['Coordination']||0)+1*w; }
  SECTIONS.forEach(function(sc){ (x.items[sc.k]||[]).forEach(function(it){
   var ex=it.ex&&LIBMAP[it.ex]; if(!ex) return;
   m.pats[ex.p]=true; ex.q.forEach(function(q){ m.qual[q]=(m.qual[q]||0)+w; });
   var g=SET_GROUP[ex.p]; if((sc.k==='main'||sc.k==='acc')&&g&&isHardSet(it)) m.sets[g]+=setsOf(it)*w;
  }); });
 });
 if(rot){
  m.scheduled=L?nn:0; m.scheduledDays=L?nn:0; m.restDays=L?7-nn:7;
  if(L>1&&nn>=4){ for(var i=0;i<L;i++){ var a1=pp.sessions[ids[i]], a2=pp.sessions[ids[(i+1)%L]]; if(a1.int==='hard'&&a2.int==='hard'&&itemCount(a1)&&itemCount(a2)) m.hardAdj=true; } }
  m.unscheduled=Object.keys(pp.sessions).length-L;
 } else {
  m.scheduled=entries.length;
  for(var d=0;d<7;d++){ if(dayHas[d]) m.scheduledDays++; if(!dayHas[d]||dayRest[d]) m.restDays++; }
  for(var d2=0;d2<7;d2++){ if(m.hardDays[d2]&&m.hardDays[(d2+1)%7]) m.hardAdj=true; }
  m.unscheduled=(pp.tray||[]).filter(function(id){return pp.sessions[id];}).length;
 }
 m.strength=Math.round(m.strength*100)/100; m.hard=Math.round(m.hard*100)/100;
 return m;
}
function qualCover(m,q){ if(SKILLQ.indexOf(q)>-1) return m.skill>0?1:0; return Math.min(1,(m.qual[q]||0)/3); }
function gaugeScore(v,g){
 if(v<=0) return 0;
 if(v<g.min) return .6*v/g.min;
 if(g.lo>g.min&&v<g.lo) return .6+.4*(v-g.min)/(g.lo-g.min);
 if(v<=g.hi) return 1;
 if(v<=g.up) return 1-.2*(v-g.hi)/Math.max(1,g.up-g.hi);
 return Math.max(.5,.8-.3*(v-g.up)/g.up);
}
function gaugeStatus(v,g){
 if(v<=0) return 'None this week';
 if(v<g.min) return 'Below the minimum';
 if(v<g.lo) return 'Above the minimum, still building';
 if(v<=g.hi) return 'In the sweet spot';
 if(v<=g.up) return 'Above the sweet spot';
 return 'Past the useful limit';
}
function reviewGoals(){
 var names=S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='why';}).map(function(p){return p.name;});
 var defaulted=!names.length; if(defaulted) names=['General physical preparedness'];
 return {names:names.slice(0,5),defaulted:defaulted,extra:Math.max(0,names.length-5)};
}
function hasPrefs(){ return ctx.LS.getItem(PREFS_KEY)!==null; }
function reviewCompute(pp){
 var m=reviewMetrics(pp), gl=reviewGoals(), n=gl.names.length;
 var ws=RANK_W.slice(0,n), sw=ws.reduce(function(a,x){return a+x;},0); ws=ws.map(function(x){return x/sw;});
 var blend=blendGoalW(gl.names);
 var goals=gl.names.map(function(g,i){
  var qs=(GOAL_FOCUS[g]||[]).map(function(q){return {q:q,c:qualCover(m,q)};});
  var cover=qs.length?qs.reduce(function(a,x){return a+x.c;},0)/qs.length:0;
  return {name:g,weight:ws[i],cover:cover,qualities:qs};
 });
 var covVal=goals.reduce(function(a,g){return a+g.weight*g.cover;},0);
 var vals={cardio:m.cardioEq,strength:m.strength,legs:m.sets.Legs,push:m.sets.Push,pull:m.sets.Pull,hard:m.hard};
 var gauges=DOSE.map(function(g){
  var v=vals[g.k], applies=g.dom===null?true:(blend[g.dom]||0)>=.15;
  return Object.assign({},g,{v:Math.round(v*10)/10,s:gaugeScore(v,g),status:gaugeStatus(v,g),applies:applies});
 });
 var ap=gauges.filter(function(g){return g.applies;});
 var doseVal=ap.length?ap.reduce(function(a,g){return a+g.s;},0)/ap.length:0;
 // balance and recovery
 var bal=1, bl=[];
 if(!m.scheduled){ bal=0; bl.push('Nothing is scheduled yet.'); }
 else {
  if(m.hardAdj){ bal-=.25; bl.push('Two hard sessions sit on neighboring days.'); }
  if(m.restDays===0){ bal-=.25; bl.push('Every day has something demanding. Aim for at least one rest or easy day.'); }
  if(m.strength>=2){
   var need=[['Legs',['squat','single','hinge']],['Push',['push']],['Pull',['pull']]];
   need.forEach(function(x){ if(!x[1].some(function(p){return m.pats[p];})){ bal-=.12; bl.push('No '+x[0].toLowerCase()+' exercises in the week.'); } });
   var pu=m.sets.Push, pl=m.sets.Pull;
   if(pu>0&&pl>0){ var r=pu/pl; if(r<.6||r>1.6){ bal-=.12; bl.push('Push and pull sets are lopsided ('+pu+' push, '+pl+' pull).'); } }
  }
  if(!bl.length) bl.push('Hard days are spaced out, there is room to recover, and the main movement patterns are covered.');
  bal=Math.max(0,bal);
 }
 // fit with your life
 var pf=null, fit=null, fl=[];
 if(hasPrefs()){
  pf=loadPrefs(); var dd=Math.abs(m.scheduledDays-(+pf.days||3)); var dScore=Math.max(0,1-.25*dd);
  var avg=m.mins.length?m.mins.reduce(function(a,x){return a+x;},0)/m.mins.length:0, pm=+pf.minutes||40, rr=pm?avg/pm:1;
  var mScore=(rr>=.8&&rr<=1.25)?1:Math.max(0,1-Math.abs(rr-1));
  fit=m.scheduled?(dScore+mScore)/2:0;
  fl.push('You asked for '+(+pf.days||3)+' days a week and this week has '+m.scheduledDays+'.');
  fl.push('You asked for about '+pm+' minutes a session and sessions average '+Math.round(avg)+'.');
 } else fl.push('Answer the plan questions to score this. Until then it is left out.');
 var parts=[
  {k:'coverage',label:'Goal coverage',weight:PART_W.coverage,value:covVal,lines:goals.map(function(g){return g.name+': '+Math.round(g.cover*100)+'% of the qualities it depends on are trained this week.';})},
  {k:'dose',label:'Weekly dose',weight:PART_W.dose,value:doseVal,lines:ap.map(function(g){return g.label+': '+g.v+', '+g.status.toLowerCase()+'.';}).concat(gauges.filter(function(g){return !g.applies;}).map(function(g){return g.label+' is not central to your goals, so it is not scored.';}))},
  {k:'balance',label:'Balance and recovery',weight:PART_W.balance,value:bal,lines:bl},
  {k:'fit',label:'Fit with your life',weight:PART_W.fit,value:fit,lines:fl}
 ];
 var inc=parts.filter(function(x){return x.value!==null;}), tw=inc.reduce(function(a,x){return a+x.weight;},0);
 var score=Math.round(inc.reduce(function(a,x){return a+x.value*x.weight;},0)/tw*100);
 if(!m.scheduled) score=0;
 var gm={}; gauges.forEach(function(g){gm[g.k]=g;});
 return {score:score,parts:parts,gauges:gauges,gaugeMap:gm,goals:goals,goalInfo:gl,m:m,pf:pf};
}

/* ----- suggestions: ranked by how much they would move the score ----- */
function loadDismissed(){ try{ var v=JSON.parse(ctx.LS.getItem('ta2-dismissed')||'[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } }
function bestDayFor(pp,int){
 var best=0,bs=1e9;
 for(var i=0;i<7;i++){
  var n=(pp.days[i]||[]).length;
  var adj=[(i+1)%7,(i+6)%7].some(function(j){return (pp.days[j]||[]).some(function(id){return pp.sessions[id]&&pp.sessions[id].int==='hard';});});
  var sc=n*10+(int==='hard'&&adj?20:0)+((pp.days[i]||[]).some(function(id){return pp.sessions[id]&&pp.sessions[id].int==='hard';})&&int==='hard'?20:0);
  if(sc<bs){ bs=sc; best=i; }
 }
 return best;
}
function exForGroup(pp,group){
 var pats={Legs:['squat','single','hinge'],Push:['push'],Pull:['pull']}[group], A=planEquipSet(), used={};
 Object.keys(pp.sessions).forEach(function(id){ SECTIONS.forEach(function(sc){ pp.sessions[id].items[sc.k].forEach(function(it){ if(it.ex) used[it.ex]=1; }); }); });
 var c=LIB.filter(function(x){return pats.indexOf(x.p)>-1&&(x.sec==='main'||x.sec==='acc')&&x.eq.some(function(e){return A.has(e);});});
 return c.filter(function(x){return !used[x.id];})[0]||c[0]||null;
}
function strengthTarget(pp){
 var ids=Object.keys(pp.sessions).filter(function(id){return pp.sessions[id].type==='strength';});
 ids.sort(function(a,b){return (isPlaced(pp,a)?0:1)-(isPlaced(pp,b)?0:1);});
 return ids[0]||null;
}
function buildSuggestions(pp){
 var rv=reviewCompute(pp), m=rv.m, G=rv.gaugeMap, out=[], dis=loadDismissed(), idx=0;
 function add(sg){
  if(dis.indexOf(sg.key)>-1) return;
  sg.i=idx++; sg.delta=0;
  if(sg.apply){ var c=JSON.parse(JSON.stringify(pp)); try{ sg.apply(c); sg.delta=reviewCompute(c).score-rv.score; }catch(e){ return; } }
  out.push(sg);
 }
 if(m.scheduled){
  if(G.strength.applies&&m.strength<2) add({key:'add-strength',title:'Add a strength session',why:'You have '+(Math.round(m.strength*10)/10)+' strength session'+(m.strength===1?'':'s')+' a week. Two or three is where most people keep improving.',apply:function(p){ var x=suggestSession('strength',p); p.sessions[x.id]=x; p.tray=p.tray||[]; p.tray.push(x.id); if(isRot(p)){ rotAdd(p,x.id); p.perWeek=Math.min(7,perWeek(p)+1); } else placeSession(p,x.id,bestDayFor(p,x.int)); }});
  if(G.cardio.applies&&m.cardioEq<150) add({key:'add-cardio',title:'Add an aerobic session',why:'You have about '+Math.round(m.cardioEq)+' moderate-equivalent minutes. The guideline is at least 150 a week, and any amount helps.',apply:function(p){ var x=suggestSession('cardio',p); p.sessions[x.id]=x; p.tray=p.tray||[]; p.tray.push(x.id); if(isRot(p)){ rotAdd(p,x.id); p.perWeek=Math.min(7,perWeek(p)+1); } else placeSession(p,x.id,bestDayFor(p,x.int)); }});
  if(m.hardAdj) add({key:'hard-adjacent',title:'Ease one of two back-to-back hard days',why:'Hard sessions on neighboring days leave little time to recover. Making the second one moderate keeps the week honest.',apply:function(p){ if(isRot(p)){ var ri=rotIds(p); for(var q=0;q<ri.length;q++){ var s1=p.sessions[ri[q]], s2=p.sessions[ri[(q+1)%ri.length]]; if(s1.int==='hard'&&s2.int==='hard'&&s1!==s2){ s2.int='moderate'; return; } } return; } for(var d=0;d<7;d++){ var nx=(d+1)%7; var h1=(p.days[d]||[]).filter(function(id){return p.sessions[id]&&p.sessions[id].int==='hard';}); var h2=(p.days[nx]||[]).filter(function(id){return p.sessions[id]&&p.sessions[id].int==='hard';}); if(h1.length&&h2.length){ p.sessions[h2[0]].int='moderate'; return; } } }});
  if(m.restDays===0) add({key:'no-rest',title:'Make your lightest day easy',why:'Every day has something demanding. Recovery is when training pays off, so one easy or rest day helps.',apply:function(p){ if(isRot(p)){ p.perWeek=Math.max(1,perWeek(p)-1); return; } var best=-1,bm=1e9; for(var d=0;d<7;d++){ var ids=p.days[d]||[]; if(!ids.length) continue; var t=ids.reduce(function(a,id){return a+(+p.sessions[id].min||0);},0); if(t<bm){ bm=t; best=d; } } if(best>-1) (p.days[best]||[]).forEach(function(id){ p.sessions[id].int='easy'; }); }});
  if(m.strength>=1&&strengthTarget(pp)){
   [['Legs','legs'],['Push','push'],['Pull','pull']].forEach(function(g){
    if(!G[g[1]].applies) return;
    var have=m.sets[g[0]], ex=exForGroup(pp,g[0]); if(!ex) return;
    var other=g[0]==='Push'?m.sets.Pull:(g[0]==='Pull'?m.sets.Push:null);
    var lopsided=other!==null&&have>0&&other>0&&(have/other<.6);
    if(have<10||lopsided) add({key:'sets-'+g[0],title:(lopsided&&have>=10?'Balance push and pull':'Add '+g[0].toLowerCase()+' work'),why:'You have '+(have?have+' hard sets':'no hard sets')+' a week for '+g[0].toLowerCase()+'. About 10 to 20 is the sweet spot, and about 4 is where it starts to work.',apply:function(p){ var t=strengthTarget(p), e=exForGroup(p,g[0]); if(!t||!e) return; p.sessions[t].items[e.sec==='acc'?'acc':'main'].push(newItem(e.id)); }});
   });
  }
  if(m.noWarm.length) add({key:'warmups',title:'Add a warm-up to '+m.noWarm.length+' strength session'+(m.noWarm.length===1?'':'s'),why:'Not scored, but most people move better after a few minutes of easy movement.',apply:function(p){ Object.keys(p.sessions).forEach(function(id){ var x=p.sessions[id]; if(x.type==='strength'&&itemCount(x)&&!x.items.warmup.length) x.items.warmup.push(newItem('cars')); }); }});
  if(m.unscheduled) add({key:'tray-info',title:m.unscheduled+' session'+(m.unscheduled===1?' is':'s are')+' not scheduled',why:'The score counts only the week board. Give each a day, or keep them as spares.'});
  if(m.empty) add({key:'empty-info',title:m.empty+' scheduled session'+(m.empty===1?' has':'s have')+' no exercises',why:'Empty sessions add nothing to the score and cannot be started.'});
  if(rv.pf){
   if(m.scheduledDays!==(+rv.pf.days||3)) add({key:'days-info',title:'The week has '+m.scheduledDays+' training days, you asked for '+(+rv.pf.days||3),why:'Open a session to change its day, or add or remove one.'});
  }
 }
 out.sort(function(a,b){ return (b.delta-a.delta)||(a.i-b.i); });
 return out;
}

/* ----- expected results and confidence ----- */
var OUTCOMES=[
 {b:0,when:function(m){return (m.cov('Maximal strength')>=.4||m.cov('Hypertrophy')>=.4)&&m.str>=1;},t:'2 to 4 weeks',w:'Lifts feel smoother and weights start going up, mostly because your nervous system is learning the movements.',c:'high',vet:'If you already train consistently, progress is slower: think months, not weeks.'},
 {b:0,when:function(m){return m.modEq>=60;},t:'After single sessions',w:'A short-term lift in mood and a dip in anxiety, often within hours of training.',c:'moderate'},
 {b:1,when:function(m){return m.cov('Aerobic endurance')>=.4;},t:'4 to 8 weeks',w:'Everyday effort feels easier, heart rate at a given pace drops, and you recover faster between hard efforts.',c:'high'},
 {b:1,when:function(m){return m.cov('Hypertrophy')>=.4&&(m.legs+m.push+m.pull)>=12;},t:'6 to 12 weeks',w:'Measurable muscle growth, provided protein intake and sleep support it.',c:'moderate'},
 {b:1,when:function(m){return m.str>=1.5;},t:'8 to 12 weeks',w:'Strength gains that show up in daily life: carrying, stairs, getting up off the floor.',c:'high'},
 {b:1,when:function(m){return m.cov('Mobility')>=.4||m.cov('Flexibility')>=.4;},t:'3 to 8 weeks',w:'More range in the positions you train, like deep squats or reaching overhead.',c:'moderate'},
 {b:1,when:function(m){return m.cov('Balance')>=.4;},t:'6 to 12 weeks',w:'Steadier on one leg and on uneven ground. The strongest evidence is for fall prevention in older adults.',c:'moderate'},
 {b:1,when:function(m){return m.cov('Power')>=.4||m.cov('Speed')>=.4;},t:'4 to 8 weeks',w:'Faster, springier movement, as long as a strength base is in place.',c:'moderate'},
 {b:1,when:function(m,G){return (G.has('Mental health')||G.has('Stress resilience (life goal)')||G.has('Energy and vitality'))&&m.modEq>=60;},t:'4 to 12 weeks',w:'Steadier mood and less day-to-day fatigue. Effects are meaningful but modest, and not a substitute for care when symptoms are significant.',c:'moderate'},
 {b:2,when:function(m,G){return G.has('Weight management')||G.has('Aesthetics');},t:'Months',w:'Body composition changes depend mostly on nutrition. Training alone produces modest changes.',c:'high'},
 {b:2,when:function(m,G){return G.has('Longevity and healthspan')||G.has('Cognitive longevity');},t:'Years',w:'Lower long-term risk of losing physical and cognitive function. These benefits are protective and probabilistic, not guaranteed.',c:'high'},
 {b:2,when:function(m,G){return G.has('Skill development for its own sake')||G.has('Sense of purpose')||m.cov('Motor learning speed')>=.3;},t:'Varies',w:'Steady skill progress, which depends heavily on the skill, how often you practice, and coaching.',c:'moderate'}];
var OUT_GROUPS=['In the first weeks','In one to three months','Over months and years'];
function reviewOutcomes(rv){
 var m=rv.m, mm={cov:function(q){return qualCover(m,q);},modEq:m.cardioEq,str:m.strength,legs:m.sets.Legs,push:m.sets.Push,pull:m.sets.Pull};
 var G=new Set(rv.goals.map(function(g){return g.name;}));
 return OUTCOMES.filter(function(o){ return o.when(mm,G); });
}
function reviewConfidence(){
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 if(!plates.length) return {level:'Moderate',reasons:[],none:true};
 var val=function(t){return t==='high'?2:(t==='moderate'?1:0);}, sum=0, wsum=0, gi=0;
 plates.forEach(function(p){ var w=1; if(p.group==='why'){ w=gi===0?3:2; gi++; } sum+=val(p.tier)*w; wsum+=w; });
 var avg=sum/wsum, level=avg>=1.6?'High':(avg>=1.0?'Moderate':'Low');
 var reasons=plates.filter(function(p){return p.tier!=='high';}).sort(function(a,b){return val(a.tier)-val(b.tier);}).slice(0,4).map(function(p){return {name:p.name,tier:p.tier,text:p.conf};});
 return {level:level,reasons:reasons};
}

/* ----- the page ----- */
function pctTxt(v){ return Math.round(v*100)+'%'; }
function gaugeHTML(g){
 var pc=function(x){return Math.max(0,Math.min(100,x/g.max*100));};
 return '<div style="margin-top:16px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><span style="font-weight:500">'+esc(g.label)+'</span><span class="ta-data" style="font-size:14px">'+g.v+' <span class="ta-muted">'+esc(g.unit)+'</span></span></div>'+
  '<div class="ta-gauge" role="img" aria-label="'+esc(g.label+': '+g.v+', '+g.status)+'"><div class="ta-gauge__zone" style="left:'+pc(g.lo)+'%;width:'+Math.max(2,pc(g.hi)-pc(g.lo))+'%"></div><span class="ta-gauge__min" style="left:'+pc(g.min)+'%"></span><span class="ta-gauge__mark" style="left:'+pc(g.v)+'%"></span></div>'+
  '<div class="ta-muted ta-body-sm">'+esc(g.status)+(g.applies?'':'. Not central to your goals, so it is not scored')+'</div>'+
  '<details style="margin-top:4px"><summary class="ta-muted ta-body-sm" style="cursor:pointer">Why this range</summary><p class="ta-body-sm" style="margin:6px 0 0">'+esc(g.note)+' <span class="ta-muted">Source: '+esc(g.src)+'.</span></p></details></div>';
}
function reviewHTML(){
 var pp=ppLoad();
 if(!pp||!isCommitted()) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Plan review</h1><p class="ta-body-sm ta-muted">Save a plan first, then the review scores your week.</p><p><button class="ta-btn" data-nav="plan">Go to the plan</button></p></div>';
 var rv=reviewCompute(pp), m=rv.m, sg=buildSuggestions(pp), out=reviewOutcomes(rv), cf=reviewConfidence();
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

/* ===== Progress: baseline tests, logged-lift trends, block evidence ===== */
var TESTS_KEY='ta2-tests';
var PARQ_URL='https://hfjc.library.ubc.ca/index.php/HFJC/article/view/863';
var BASE_TESTS=[
 {id:'rhr',name:'Resting heart rate',unit:'bpm',opt:true,order:1,mins:2,guided:'count60',
  why:'A simple window on heart health and recovery. Across 46 studies of over a million people, higher resting heart rates went with higher long-term risk.',
  steps:['Best first thing in the morning, before coffee, after sitting quietly for 5 minutes.','Place two fingers on the inside of your wrist, just below your thumb. Press lightly until you feel the beat.','Tap Start and count every beat until the timer ends at 60 seconds.','Type in the number you counted.','If the beats feel uneven or irregular, mention it to your doctor.'],
  see:[['How to take your pulse (MedlinePlus)','https://medlineplus.gov/ency/imagepages/19974.htm']]},
 {id:'single-leg',name:'One-leg stance',unit:'seconds',base:true,order:2,mins:3,guided:'ols',
  why:'Balance. In a study of 1,702 adults aged 51 to 75, people who could not hold a one-leg stance for 10 seconds had a higher risk of dying over the next 7 years.',
  steps:['Stand barefoot next to a kitchen counter or wall you can grab if needed.','Stand on your chosen leg. Rest the front of your other foot on the back of your standing calf.','Keep your arms by your sides and look straight ahead.','Part 1: hold for 10 seconds. You get up to 3 tries.','Part 2: hold as long as you can, up to 60 seconds. Tap Stop the moment your foot touches down or you grab support.','Use the same leg every time you test.'],
  see:[['See the positions (CDC STEADI balance test)','https://www.cdc.gov/steadi/media/pdfs/STEADI-Assessment-4Stage-508.pdf'],['Read the study (British Journal of Sports Medicine)','https://bjsm.bmj.com/content/56/17/975']]},
 {id:'sit-stand',name:'30-second chair stand',unit:'reps',base:true,order:3,mins:2,guided:'timer',dur:30,
  why:'Leg strength and endurance: what you use for stairs, getting up off the floor, and staying independent as you age.',
  steps:['Use a sturdy chair with no arms, seat about 17 inches (43 cm) high, pushed against a wall. Use the same chair every time.','Sit in the middle of the seat, feet flat, arms crossed at the wrists against your chest.','Tap Start. On "Go", stand all the way up, then sit all the way back down.','Repeat as many times as you can in 30 seconds. Count out loud.','If you are more than halfway up when time ends, it counts. If you need your arms to stand, stop: enter 0 for now.'],
  see:[['See the test (CDC STEADI chair stand)','https://stacks.cdc.gov/view/cdc/157303/cdc_157303_DS1.pdf']]},
 {id:'pushups',name:'Paced push-ups',unit:'reps',base:true,order:4,mins:3,guided:'paced',dur:120,cap:80,
  variants:[['full','Full push-ups'],['knee','From the knees'],['incline','Hands on a counter or bench']],
  why:'Upper-body strength endurance. In a 10-year study of 1,104 men, those who could do more push-ups at this pace had far fewer heart events.',
  steps:['Pick your version: full push-ups, from the knees, or hands on a sturdy counter or bench. Use the same version every time.','Hands a little wider than your shoulders. Keep one straight line from your head to your heels (or knees).','Tap Start and put your phone where you can see or hear it. After a 5-second countdown, follow the cue: lower on "Down", press up on "Up".','That is one push-up every 1.5 seconds. Lower until your chest is close to the floor, then straighten your arms fully.','Keep going until you cannot keep up, your form breaks, or 2 minutes end. Then tap Stop and check the count.'],
  see:[['See a push-up done well (ACE exercise library)','https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/']]},
 {id:'walk12',name:'12-minute walk or run',unit:{lb:'mi',kg:'km'},base:true,order:5,mins:25,guided:'timer',dur:720,
  variants:[['walk','Walk'],['run','Run or walk-run']],
  why:'Aerobic fitness, the strongest fitness marker for long-term health. Across 123 studies, the 12-minute test was the best time-based field test.',
  steps:['Choose walk or run. Choose walk if you are new to exercise, coming back after a break, or unsure.','Warm up with 5 to 10 minutes of easy walking.','Use a track, a measured loop, a GPS watch or phone app, or a treadmill at 1% incline. Use the same route every time.','Tap Start and cover as much distance as you can at a steady pace you can hold for the full 12 minutes. The app calls out each minute.','When time ends, note your distance. Cool down with 5 minutes of easy walking.'],
  see:[['About the 12-minute test (Karlsruhe Institute of Technology)','https://www.ifss.kit.edu/more/english/Testothek_Cooper-Test.php']]},
 {id:'whtr',name:'Waist-to-height ratio',unit:'ratio',opt:true,order:6,mins:2,guided:'whtr',
  why:'A simple marker of fat around the middle, which carries more health risk than weight alone.',
  steps:['Stand up straight and relaxed, with your shirt lifted.','Find the top of your hip bone on each side.','Wrap the tape around your bare waist just above those points, level with the floor, snug but not pressing in.','Breathe out normally, then read the tape.','Enter your waist and your height. The app divides one by the other.'],
  see:[['See where the tape goes (American Heart Association)','https://professional.heart.org/en/-/media/PHD-Files/Education/CKMH-Obesity-Measuring-Waist-Circumference_030226.pdf?sc_lang=en']]},
 {id:'plank',name:'Plank hold',unit:'seconds',more:true,how:'Hold a plank with good form for as long as you can, and stop when your form breaks.'},
 {id:'sit-reach',name:'Sit-and-reach',unit:{lb:'in',kg:'cm'},more:true,how:'Sit with your legs straight and reach forward. Measure how far past your toes you get, and use the same method each time.'},
 {id:'weight',name:'Body weight',unit:{lb:'lb',kg:'kg'},body:true,how:'Weigh yourself at the same time of day, under the same conditions.'},
 {id:'waist',name:'Waist circumference',unit:{lb:'in',kg:'cm'},body:true,how:'Measure at the same spot, the same way, each time.'}];
var BASE_ORDER=BASE_TESTS.filter(function(t){return t.order;}).sort(function(a,b){return a.order-b.order;});
function howText(t){ return t.how||t.why||''; }
function variantLabel(t,v){ if(!t||!t.variants) return ''; var f=t.variants.filter(function(x){return x[0]===v;})[0]; return f?f[1]:(v==='legacy'?'Earlier format':''); }
function entryVariant(e){ if(e.variant) return e.variant; return e.test==='pushups'?'legacy':'std'; }
function loadTests(){ try{ var t=JSON.parse(ctx.LS.getItem(TESTS_KEY)||'null'); if(t&&Array.isArray(t.entries)){ t.custom=Array.isArray(t.custom)?t.custom:[]; return t; } }catch(e){} return {custom:[],entries:[]}; }
function saveTests(t){ ctx.LS.setItem(TESTS_KEY,JSON.stringify(t)); }
function allTests(){ return BASE_TESTS.concat(loadTests().custom.map(function(c){return {id:c.id,name:c.name,unit:c.unit,custom:true,how:'Your own test. Measure it the same way each time.'};})); }
function testById(id){ return allTests().filter(function(t){return t.id===id;})[0]||null; }
function testUnit(t){ return (t&&t.unit&&typeof t.unit==='object')?t.unit[unitPref()]:(t?t.unit:''); }
function todayStr(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function pgDate(str){ var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(str||''); if(!m) return ''; var d=new Date(+m[1],+m[2]-1,+m[3]), same=d.getFullYear()===new Date().getFullYear(); return d.toLocaleDateString(undefined,same?{month:'short',day:'numeric'}:{month:'short',day:'numeric',year:'numeric'}); }
function fmtNum(v){ return String(Math.round(v*100)/100); }
function signedNum(d){ return (d>0?'+':'')+fmtNum(d); }
function testEntries(tid){ return loadTests().entries.filter(function(e){return e.test===tid;}).sort(function(a,b){return a.date<b.date?-1:(a.date>b.date?1:0);}); }
function testDelta(es){
 if(!es.length) return null; var last=es[es.length-1], lv=entryVariant(last), same=es.filter(function(e){return e.unit===last.unit&&entryVariant(e)===lv;});
 if(same.length<2) return {single:true,last:last,mixed:es.length>same.length};
 var first=same[0]; return {first:first,last:last,d:Math.round((last.value-first.value)*100)/100,mixed:es.length>same.length};
}
function weeksSince(str){ var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(str||''); if(!m) return 0; return Math.floor((Date.now()-new Date(+m[1],+m[2]-1,+m[3]).getTime())/(7*86400000)); }
function topSet(sets){ var best=null; sets.forEach(function(x){ var v=[(x.load||0),(x.reps||0)]; if(!best||v[0]>best.v[0]||(v[0]===best.v[0]&&v[1]>best.v[1])) best={x:x,v:v}; }); return best?best.x:null; }
function exerciseHistory(pp,blockOnly){
 var by={}, order=[];
 pp.log.slice().reverse().forEach(function(l){
  if(!l.sets||!l.sets.length) return; if(blockOnly&&(l.block||1)!==blockOnly) return;
  groupSets(l.sets).forEach(function(g){ if(g.kind!=='reps') return; var top=topSet(g.sets); if(!top) return;
   if(!by[g.key]){ by[g.key]={key:g.key,name:g.name,points:[]}; order.push(g.key); }
   by[g.key].points.push({date:l.date,top:top});
  });
 });
 return order.map(function(k){return by[k];});
}
function fmtTop(x){ return (x.load?x.load+' '+(x.unit||'lb')+' \u00d7 ':'')+(x.reps==null?'?':x.reps); }
function exDelta(pts){
 if(pts.length<2) return null; var a=pts[0].top, z=pts[pts.length-1].top;
 if(a.load&&z.load&&a.unit===z.unit){ var d=Math.round((z.load-a.load)*100)/100; return d===0?'no change in load':signedNum(d)+' '+z.unit; }
 if(!a.load&&!z.load&&a.reps!=null&&z.reps!=null){ var r=z.reps-a.reps; return r===0?'no change in reps':signedNum(r)+' reps'; }
 return null;
}
function sparkHTML(vals,label){
 if(vals.length<2) return '';
 var w=96,h=24,mn=Math.min.apply(null,vals),mx=Math.max.apply(null,vals),rg=mx-mn;
 var pts=vals.map(function(v,i){ return [(2+(i/(vals.length-1))*(w-4)).toFixed(1),(rg?(h-3-((v-mn)/rg)*(h-6)):h/2).toFixed(1)]; });
 var lp=pts[pts.length-1];
 return '<svg viewBox="0 0 96 24" width="96" height="24" role="img" aria-label="'+esc(label)+'" style="flex:none"><polyline points="'+pts.map(function(q){return q.join(',');}).join(' ')+'" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="'+lp[0]+'" cy="'+lp[1]+'" r="2.2" fill="var(--ink)"/></svg>';
}
function liftRowHTML(h,opts){
 var pts=h.points, first=pts[0], last=pts[pts.length-1], dl=exDelta(pts);
 var useLoad=pts.some(function(q){return q.top.load>0;});
 var vals=pts.map(function(q){return useLoad?(q.top.load||0):(q.top.reps||0);});
 var label=h.name+' top set over '+pts.length+' sessions: '+fmtTop(first.top)+' to '+fmtTop(last.top);
 return '<div style="padding:12px 0;border-bottom:1px solid var(--rule)"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div style="min-width:0"><div style="font-weight:500">'+esc(h.name)+'</div>'+
  (pts.length>1?'<div class="ta-data" style="font-size:15px;margin-top:4px">'+esc(fmtTop(first.top))+' \u2192 '+esc(fmtTop(last.top))+(dl?' <span class="ta-muted">('+esc(dl)+')</span>':'')+'</div><div class="ta-muted ta-body-sm" style="margin-top:2px">'+esc(pgDate(first.date))+' to '+esc(pgDate(last.date))+' \u00b7 '+pts.length+' sessions</div>':
   '<div class="ta-data" style="font-size:15px;margin-top:4px">'+esc(fmtTop(first.top))+'</div><div class="ta-muted ta-body-sm" style="margin-top:2px">Logged once, on '+esc(pgDate(first.date))+'. Do it again to see change.</div>')+'</div>'+
  sparkHTML(vals,label)+'</div></div>';
}
function testRowHTML(t){
 var es=testEntries(t.id), dl=testDelta(es), unit=testUnit(t), last=es[es.length-1];
 var line='';
 if(dl&&!dl.single) line='<div class="ta-data" style="font-size:15px;margin-top:4px">'+fmtNum(dl.first.value)+' \u2192 '+fmtNum(dl.last.value)+' '+esc(dl.last.unit==='ratio'?'':dl.last.unit)+' <span class="ta-muted">('+(dl.d===0?'no change':signedNum(dl.d))+')</span></div><div class="ta-muted ta-body-sm" style="margin-top:2px">'+esc(pgDate(dl.first.date))+' to '+esc(pgDate(dl.last.date))+(t.variants&&dl.last.variant?' \u00b7 '+esc(variantLabel(t,dl.last.variant)):'')+'</div>';
 else if(last) line='<div class="ta-data" style="font-size:15px;margin-top:4px">'+esc(fmtResult(t.id,last))+'</div><div class="ta-muted ta-body-sm" style="margin-top:2px">Measured '+esc(pgDate(last.date))+'. Measure again to see change.</div>';
 else line='<div class="ta-muted ta-body-sm" style="margin-top:4px">Not measured yet.</div>';
 var hl=last?healthLine(t.id,last):'';
 var mixed=dl&&dl.mixed?'<div class="ta-muted ta-body-sm" style="margin-top:2px">Some entries use a different unit or version of the test, so they are left out of the change.</div>':'';
 var due=(last&&weeksSince(last.date)>=4)?'<div class="ta-muted ta-body-sm" style="margin-top:2px">Last measured '+weeksSince(last.date)+' weeks ago. Retest when you are ready.</div>':'';
 var hist=es.length?'<details style="margin-top:6px"><summary class="ta-muted ta-body-sm" style="cursor:pointer">History ('+es.length+')</summary>'+es.slice().reverse().map(function(e){ return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0"><span class="ta-body-sm">'+esc(pgDate(e.date))+': '+esc(fmtResult(t.id,e))+(e.note?' <span class="ta-muted">'+esc(e.note)+'</span>':'')+'</span><button class="ta-btn ta-btn--text" style="padding:0;min-height:32px" data-act="mt-del" data-id="'+e.id+'">'+(mSheet.delId===e.id?'Tap again to remove':'Remove')+'</button></div>'; }).join('')+'</details>':'';
 var btn=t.guided?'<button class="ta-btn ta-btn--quiet" data-act="t-open" data-id="'+t.id+'">'+(es.length?'Retest':'Start test')+'</button>':'<button class="ta-btn ta-btn--quiet" data-act="mt-add" data-test="'+esc(t.id)+'">'+(es.length?'Add a measurement':'Measure')+'</button>';
 return '<div style="padding:12px 0;border-bottom:1px solid var(--rule)"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><span style="font-weight:500">'+esc(t.name)+(t.opt?' <span class="ta-muted ta-body-sm">optional</span>':'')+'</span>'+btn+'</div>'+
  '<div class="ta-muted ta-body-sm" style="margin-top:2px">'+esc(t.guided?(t.why||''):howText(t))+(!t.guided&&unit&&unit!=='ratio'?' In '+esc(unit)+'.':'')+'</div>'+line+(hl?'<div class="ta-body-sm" style="margin-top:4px">'+esc(hl)+'</div>':'')+mixed+due+hist+
  (t.guided&&t.guided!=='whtr'?'<div style="margin-top:4px"><button class="ta-btn ta-btn--text" style="padding:0;min-height:32px" data-act="mt-add" data-test="'+esc(t.id)+'">Enter a result by hand</button></div>':'')+
  (t.custom?'<div style="margin-top:4px"><button class="ta-btn ta-btn--text" style="padding:0;min-height:32px" data-act="mt-rmtest" data-test="'+esc(t.id)+'">'+(mSheet.delTest===t.id?'Tap again to delete this test':'Delete this test')+'</button></div>':'')+'</div>';
}
function progressHTML(){
 var pp=ppLoad(), logs=pp?pp.log.filter(function(l){return l.sets&&l.sets.length;}):[];
 var hist=pp?exerciseHistory(pp,0):[]; hist.sort(function(a,b){return a.points[a.points.length-1].date<b.points[b.points.length-1].date?1:-1;});
 var nSets=logs.reduce(function(a,l){return a+l.sets.length;},0), first=logs.length?logs[logs.length-1]:null;
 var tests=allTests(), core=BASE_ORDER, more=tests.filter(function(t){return t.more;}), body=tests.filter(function(t){return t.body;}), custom=tests.filter(function(t){return t.custom;});
 return '<div class="ta-entry" style="max-width:720px"><div class="no-print"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="today">Back to Today</button></div>'+
  '<h1 class="ta-display" style="font-size:28px;margin:14px 0 4px">Your progress</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0">Your own numbers, side by side. Nothing here is scored or graded, and it only shows what you have logged.</p>'+
  '<div class="ta-rv-sec"><h2 class="ta-title">Since you started</h2>'+(logs.length?'<p class="ta-body-sm" style="margin:6px 0 0">'+logs.length+' session'+(logs.length===1?'':'s')+' logged, '+nSets+' set'+(nSets===1?'':'s')+', starting '+esc(pgDate((first.date||'').slice(0,10)))+'.</p>':'<p class="ta-muted ta-body-sm" style="margin:6px 0 0">Nothing logged yet. Finish a session and it appears here.</p>')+'</div>'+
  '<div class="ta-rv-sec"><h2 class="ta-title">Your lifts and exercises</h2><p class="ta-muted ta-body-sm" style="margin:0">The top set is your heaviest set, and the most reps at that weight. Bodyweight exercises use reps.</p>'+(hist.length?hist.map(function(h){return liftRowHTML(h);}).join(''):'<p class="ta-muted ta-body-sm" style="margin:10px 0 0">Log a session with load and reps and your lifts show up here.</p>')+'</div>'+
  '<div class="ta-rv-sec"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2 class="ta-title" style="margin:0">Your baseline</h2><button class="ta-btn ta-btn--text" style="padding:0" data-nav="baseline">Open baseline</button></div><p class="ta-muted ta-body-sm" style="margin:4px 0 0">Four tests plus two optional ones. Each test has step-by-step instructions, a timer, and a link to see it done. Use the same method each time.</p>'+core.map(testRowHTML).join('')+
  (more.length?'<details style="margin-top:14px"><summary class="ta-body-sm" style="cursor:pointer">More tests</summary>'+more.map(testRowHTML).join('')+'</details>':'')+
  '<details style="margin-top:10px"><summary class="ta-body-sm" style="cursor:pointer">Body measurements (optional)</summary><p class="ta-muted ta-body-sm" style="margin:8px 0 0">Skip these if tracking numbers is not helpful for you. There are no targets here and nothing is compared to a norm.</p>'+body.map(testRowHTML).join('')+'</details>'+
  '<div style="margin-top:14px">'+(custom.length?custom.map(testRowHTML).join(''):'')+'<button class="ta-btn ta-btn--quiet" data-act="mt-new" style="margin-top:8px">Add your own test</button></div></div></div>';
}
var mSheet={open:false,mode:'add',test:null,delId:null,delTest:null,err:'',variant:null,pass:null};
function measureSheetHTML(){
 var wrap0='<div class="ta-scrim" data-act="mt-close"></div><div class="ta-sheetwrap" style="max-width:520px"><div class="ta-sheet ta-enter" style="max-height:90vh;overflow:auto" role="dialog" aria-modal="true" aria-label="Measurement">', wrap1='</div></div>';
 if(mSheet.mode==='custom') return wrap0+'<h2 class="ta-title" style="margin:0 0 6px">Add your own test</h2><p class="ta-muted ta-body-sm" style="margin:0 0 12px">Name it and say what you measure it in. You will log it the same way each time.</p>'+
  '<label class="ta-body-sm ta-muted" style="display:block;margin-bottom:10px">Name<input id="mt-cname" class="ta-in" maxlength="40" placeholder="For example, Box jump height"></label><label class="ta-body-sm ta-muted" style="display:block">Unit<input id="mt-cunit" class="ta-in" maxlength="12" placeholder="For example, in"></label>'+
  '<p id="mt-err" class="ta-body-sm" style="margin:10px 0 0;min-height:20px" role="alert">'+esc(mSheet.err)+'</p><div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="mt-close">Cancel</button><button class="ta-btn ta-btn--commit" style="flex:1" data-act="mt-create">Add test</button></div>'+wrap1;
 var tests=allTests(), t=testById(mSheet.test);
 var chips=t?'':'<div class="ta-body-sm ta-muted" style="margin:0 0 6px">Which test?</div><div class="ta-lenses" style="flex-wrap:wrap;margin-bottom:14px">'+tests.map(function(x){return '<button class="ta-lens" data-act="mt-pick" data-test="'+esc(x.id)+'" aria-pressed="false">'+esc(x.name)+'</button>';}).join('')+'</div>';
 return wrap0+'<h2 class="ta-title" style="margin:0 0 6px">'+(t?esc(t.name):'Add a measurement')+'</h2>'+(t?'<p class="ta-muted ta-body-sm" style="margin:0 0 12px">'+esc(howText(t))+'</p>':'')+chips+
  (t&&t.variants?'<div class="ta-body-sm ta-muted" style="margin:0 0 6px">Version</div><div class="ta-lenses" style="flex-wrap:wrap;margin-bottom:12px">'+t.variants.map(function(v){return '<button class="ta-lens" data-act="mt-variant" data-v="'+v[0]+'" aria-pressed="'+(mSheet.variant===v[0])+'">'+esc(v[1])+'</button>';}).join('')+'</div>':'')+
  (t&&t.guided==='ols'?'<div class="ta-body-sm ta-muted" style="margin:0 0 6px">Did you hold one leg for 10 seconds?</div><div class="ta-lenses" style="margin-bottom:12px">'+[[1,'Yes'],[0,'Not yet']].map(function(v){return '<button class="ta-lens" data-act="mt-pass" data-v="'+v[0]+'" aria-pressed="'+(mSheet.pass===!!v[0])+'">'+v[1]+'</button>';}).join('')+'</div>':'')+
  (t?'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="ta-body-sm ta-muted">Value ('+esc(testUnit(t))+')<input id="mt-value" class="ta-in" inputmode="decimal" aria-label="Value"></label><label class="ta-body-sm ta-muted">Date<input id="mt-date" class="ta-in" type="date" value="'+todayStr()+'" max="'+todayStr()+'"></label></div><label class="ta-body-sm ta-muted" style="display:block;margin-top:10px">Note (optional)<input id="mt-note" class="ta-in" maxlength="80" placeholder="For example, after a poor night of sleep"></label>':'')+
  '<p id="mt-err" class="ta-body-sm" style="margin:10px 0 0;min-height:20px" role="alert">'+esc(mSheet.err)+'</p><div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="mt-close">Cancel</button>'+(t?'<button class="ta-btn ta-btn--commit" style="flex:1" data-act="mt-save">Save</button>':'')+'</div>'+wrap1;
}
function blockEvidenceHTML(pp,blk){
 var logs=pp.log.filter(function(l){return (l.block||1)===blk;}), withSets=logs.filter(function(l){return l.sets&&l.sets.length;}), nSets=withSets.reduce(function(a,l){return a+l.sets.length;},0);
 var hist=exerciseHistory(pp,blk).filter(function(h){return h.points.length>1;});
 var tests=allTests().filter(function(t){return testEntries(t.id).length;});
 var quickNone=!tests.length;
 var lifts=hist.length?hist.slice(0,6).map(function(h){ var dl=exDelta(h.points); return '<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--rule)"><span>'+esc(h.name)+'</span><span class="ta-data ta-body-sm">'+esc(fmtTop(h.points[0].top))+' \u2192 '+esc(fmtTop(h.points[h.points.length-1].top))+(dl?' <span class="ta-muted">('+esc(dl)+')</span>':'')+'</span></div>'; }).join('')+(hist.length>6?'<div class="ta-muted ta-body-sm" style="margin-top:6px">And '+(hist.length-6)+' more in Your progress.</div>':''):'<p class="ta-muted ta-body-sm" style="margin:6px 0 0">Log the same exercise in two sessions to see change here.</p>';
 var testRows=tests.length?tests.map(function(t){ var es=testEntries(t.id), dl=testDelta(es), l=es[es.length-1]; return '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--rule)"><span><span>'+esc(t.name)+'</span><span class="ta-muted ta-body-sm" style="display:block">'+(dl&&!dl.single?fmtNum(dl.first.value)+' \u2192 '+fmtNum(dl.last.value)+' '+esc(dl.last.unit)+' ('+(dl.d===0?'no change':signedNum(dl.d))+')':'Measured '+esc(pgDate(l.date))+': '+fmtNum(l.value)+' '+esc(l.unit))+'</span></span><button class="ta-btn ta-btn--quiet" data-act="mt-add" data-test="'+esc(t.id)+'">Retest</button></div>'; }).join(''):'<p class="ta-muted ta-body-sm" style="margin:6px 0 0">You have not set a baseline yet. Add one now and next block will show your change.</p><button class="ta-btn ta-btn--quiet" data-act="mt-add" style="margin-top:8px">Set a baseline</button>';
 return '<div class="ta-panel" style="margin:0 0 20px;padding:14px 16px;border-radius:8px"><div class="ta-display" style="font-size:19px">What your numbers show</div>'+
  '<div class="ta-body-sm" style="margin:6px 0 10px">'+withSets.length+' session'+(withSets.length===1?'':'s')+' with sets logged, '+nSets+' set'+(nSets===1?'':'s')+' in all.</div>'+
  '<div style="font-weight:500;font-size:14px">Your lifts this block</div>'+lifts+
  '<div style="font-weight:500;font-size:14px;margin-top:14px">Baseline tests</div>'+testRows+
  '<p style="margin:12px 0 0"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="progress">See all of your progress</button></p></div>';
}

/* ===== Guided baseline tests ===== */
var TEST_Q={pushups:['Maximal strength','Hypertrophy','Work capacity'],'sit-stand':['Maximal strength','Power','Work capacity'],'single-leg':['Balance','Proprioception','Coordination'],walk12:['Aerobic endurance','Work capacity'],rhr:['Aerobic endurance','Vagal tone / HRV'],whtr:[]};
var T_RANGE={pushups:[0,80,1],'sit-stand':[0,60,1],rhr:[25,220,1],'single-leg':[0,60,0.1]};
function soundOn(){ return ctx.LS.getItem('ta2-test-sound')!=='0'; }
function beep(f,d){ if(!soundOn()) return; try{ if(!S.actx){ var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return; S.actx=new AC(); } if(S.actx.state==='suspended'&&S.actx.resume) S.actx.resume(); var o=S.actx.createOscillator(), g=S.actx.createGain(); o.frequency.value=f||880; g.gain.value=0.15; o.connect(g); g.connect(S.actx.destination); o.start(); o.stop(S.actx.currentTime+(d||0.1)); }catch(e){} }
function buzz(ms){ try{ if(navigator.vibrate) navigator.vibrate(ms||60); }catch(e){} }
function setTxt(id,v){ var el=document.getElementById(id); if(el&&el.textContent!==v) el.textContent=v; }
function fmtClock(ms){ var sec=Math.max(0,Math.ceil(ms/1000)); return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'); }
function clearT(){ if(S.tRun.timer){ clearInterval(S.tRun.timer); S.tRun.timer=null; } }
function isLiveTestPhase(){ return ['ready','run','ols10','olsmax'].indexOf(S.tRun.phase)>-1||S.tRun.phase==='olsask'; }
function latestEntry(tid){ var es=testEntries(tid); return es.length?es[es.length-1]:null; }
function initTest(id){ clearT(); var keepSeq=S.tRun.seq; S.tRun={id:id,phase:'brief',variant:null,leg:ctx.LS.getItem('ta2-ols-leg')||null,timer:null,err:'',count:null,value:null,olsTries:0,olsPass:null,seq:keepSeq,saved:null};
 var last=latestEntry(id); if(last&&last.variant&&last.variant!=='legacy') S.tRun.variant=last.variant; }
function keyTests(){
 var gs=goalPlates().slice(0,2).map(function(p){return p.name;}), qs={}, out={};
 gs.forEach(function(g){ (GOAL_FOCUS[g]||[]).forEach(function(q){ qs[q]=g; }); });
 Object.keys(TEST_Q).forEach(function(tid){ var hit=TEST_Q[tid].filter(function(q){return qs[q];})[0]; if(hit) out[tid]=qs[hit]; });
 return out;
}
function baselineProfile(){
 var p={}, pu=latestEntry('pushups');
 if(pu&&pu.variant&&pu.variant!=='legacy'){
  var n=pu.value, v=pu.variant;
  if(v==='full'&&n<5) p.push={level:'incline',reps:'8-12'};
  else if(v==='full') p.push={level:'full',reps:String(Math.max(3,Math.min(20,Math.round(n*0.6))))};
  else if(v==='knee') p.push={level:'knee',reps:String(Math.max(5,Math.min(15,Math.round(n*0.6))))};
  else p.push={level:'incline',reps:String(Math.max(6,Math.min(15,Math.round(n*0.6))))};
 }
 var cs=latestEntry('sit-stand'); if(cs&&cs.value<8) p.legs='sts';
 var ol=latestEntry('single-leg'); if(ol&&ol.pass===false) p.balance=true;
 var wr=latestEntry('walk12'); if(wr&&(wr.variant==='walk'||wr.variant==='run')) p.cardio=wr.variant;
 return p;
}
var PUSH_NAMES={full:'Push-up',knee:'Knee push-up',incline:'Incline push-up (hands on a counter or bench)'};
function applyBaselineStrength(s,p){
 if(!s||!s.items) return s; p=p||{};
 if(p.push){ ['main','acc'].forEach(function(k){ (s.items[k]||[]).forEach(function(it){ if(it.ex==='pushup'){ it.name=PUSH_NAMES[p.push.level]; it.reps=p.push.reps; } }); }); }
 if(p.legs==='sts'){ var arr=s.items.main||[]; for(var i=0;i<arr.length;i++){ var ex=arr[i].ex&&LIBMAP[arr[i].ex]; if(ex&&ex.p==='squat'){ var ni=newItem(null,'Chair sit-to-stand'); ni.sets=arr[i].sets; ni.eff=arr[i].eff; ni.reps='8-10'; ni.baseline='sts'; arr[i]=ni; break; } } }
 if(p.balance&&s.type==='strength'){ var w=s.items.warmup=s.items.warmup||[]; if(!w.some(function(it){return it.ex==='slbal';})) w.push(newItem('slbal')); }
 return s;
}
var _buildStrength0=buildStrength;
var _buildCardio0=buildCardio;
function baselineInsights(p){
 var out=[];
 if(p.push) out.push('Push-ups in your plan start as '+({full:'full push-ups',knee:'knee push-ups',incline:'incline push-ups, hands on a counter or bench'})[p.push.level]+', '+p.push.reps+' reps a set.');
 if(p.legs==='sts') out.push('Your leg work starts with chair sit-to-stands in place of squats, until your chair stand count rises.');
 if(p.balance) out.push('A short single-leg balance hold is added to the warm-up of your strength sessions.');
 if(p.cardio) out.push('Easy cardio sessions use '+(p.cardio==='run'?'running':'walking')+', matching how you did the 12-minute test.');
 return out;
}
function healthLine(tid,e){
 if(!e) return '';
 if(tid==='single-leg'&&e.pass!=null) return e.pass?'You held one leg for 10 seconds.':'You did not hold one leg for 10 seconds on this test. In the study, this was more common with age and linked to higher risk after 50. Balance work is added to your warm-ups.';
 if(tid==='whtr') return e.value<0.5?'Your waist is less than half your height. UK health guidance (NICE) suggests keeping it under 0.5.':'Your waist is at least half your height. UK health guidance (NICE) suggests keeping it under 0.5.';
 return '';
}
function fmtResult(tid,e){
 if(!e) return '';
 var t=testById(tid), ev=entryVariant(e), v=t&&t.variants&&ev!=='std'?' \u00b7 '+variantLabel(t,ev):'';
 if(tid==='whtr') return fmtNum(e.value)+(e.extra?' (waist '+fmtNum(e.extra.waist)+' '+e.extra.unit+', height '+fmtNum(e.extra.height)+' '+e.extra.unit+')':'');
 if(tid==='single-leg') return fmtNum(e.value)+' seconds'+(e.leg?' on the '+e.leg+' leg':'')+(e.pass!=null?(e.pass?', 10-second hold: yes':', 10-second hold: not yet'):'');
 return fmtNum(e.value)+' '+e.unit+v;
}
function durFor(t,phase){ if(phase==='ols10') return 10; if(phase==='olsmax') return 60; if(t.guided==='paced') return t.dur; if(t.guided==='timer') return t.dur; if(t.guided==='count60') return 60; return 0; }
function tBegin(phase,ready){
 var t=testById(S.tRun.id); if(!t) return;
 S.tRun.phase=phase; var now=Date.now(); S.tRun.readyUntil=now+ready*1000; S.tRun.startedAt=S.tRun.readyUntil; S.tRun.dur=durFor(t,phase)*1000;
 S.tRun.lastBeat=-1; S.tRun.lastSec=-1; S.tRun.lastMin=0; S.tRun.started=false; clearT(); S.tRun.timer=setInterval(tTick,100); requestWake(); render();
}
function tStart(){
 var t=testById(S.tRun.id); if(!t) return;
 if(t.variants&&!S.tRun.variant){ S.tRun.err='Choose a version first.'; render(); return; }
 if(t.guided==='ols'&&!S.tRun.leg){ S.tRun.err='Choose a leg first.'; render(); return; }
 if(!ctx.LS.getItem('ta2-test-safety')){ S.tSafetyOpen=true; S.tSafetyThen='start'; render(); return; }
 beep(1,0.001); S.tRun.err=''; S.tRun.count=null; S.tRun.value=null;
 if(t.guided==='ols'){ S.tRun.olsTries=0; S.tRun.olsPass=null; ctx.LS.setItem('ta2-ols-leg',S.tRun.leg); tBegin('ols10',3); }
 else tBegin('run',t.guided==='paced'?5:3);
}
function tFinish(count){ clearT(); releaseWake(); beep(990,0.4); buzz(300); S.tRun.count=count; S.tRun.phase='enter'; render(); }
function tTick(){
 var t=testById(S.tRun.id); if(!t||S.current.view!=='test'){ clearT(); return; }
 var now=Date.now();
 if(now<S.tRun.readyUntil){ var r=Math.ceil((S.tRun.readyUntil-now)/1000); setTxt('t-clock',String(r)); setTxt('t-cue','Get ready'); if(r!==S.tRun.lastSec){ S.tRun.lastSec=r; beep(440,0.08); } return; }
 var el=now-S.tRun.startedAt, left=Math.max(0,S.tRun.dur-el);
 if(!S.tRun.started){ S.tRun.started=true; S.tRun.lastSec=-1; beep(990,0.25); buzz(150); setTxt('t-cue',(S.tRun.phase==='ols10'||S.tRun.phase==='olsmax')?'Hold':'Go'); var sb=document.getElementById('t-stop'); if(sb) sb.hidden=false; }
 if(S.tRun.phase==='olsmax'){ setTxt('t-clock',(Math.floor(el/100)/10).toFixed(1)); if(el>=60000){ tFinishOls(60); } return; }
 if(t.guided==='paced'&&S.tRun.phase==='run'){
  var beat=Math.floor(el/750); if(beat!==S.tRun.lastBeat){ S.tRun.lastBeat=beat; var down=beat%2===0; setTxt('t-cue',down?'Down':'Up'); beep(down?520:780,0.07); buzz(40); }
  var reps=Math.min(t.cap,Math.floor(el/1500)); setTxt('t-count',String(reps));
  setTxt('t-clock',fmtClock(left));
  if(reps>=t.cap||left<=0){ tFinish(reps); }
  return;
 }
 setTxt('t-clock',fmtClock(left));
 if(t.id==='walk12'){ var m=Math.floor(el/60000); if(m>S.tRun.lastMin&&left>0){ S.tRun.lastMin=m; beep(880,0.2); buzz(200); setTxt('t-cue',(12-m)+' minute'+(12-m===1?'':'s')+' left'); } }
 if(left<=10000&&left>0){ var s10=Math.ceil(left/1000); if(s10!==S.tRun.lastSec){ S.tRun.lastSec=s10; beep(660,0.05); } }
 if(left<=0){
  if(S.tRun.phase==='ols10'){ clearT(); beep(990,0.3); buzz(300); S.tRun.phase='olsask'; render(); return; }
  tFinish(null);
 }
}
function tFinishOls(sec){ clearT(); releaseWake(); beep(990,0.3); buzz(200); S.tRun.value=Math.round(sec*10)/10; S.tRun.phase='enter'; render(); }
function testLinksHTML(t){ return (t.see||[]).map(function(l){ return '<p style="margin:6px 0 0"><a class="ta-btn ta-btn--text" style="padding:0" href="'+esc(l[1])+'" target="_blank" rel="noopener noreferrer">'+esc(l[0])+' \u2197</a></p>'; }).join(''); }
function tBackNav(){ return S.tRun.seq?'baseline':'progress'; }
function testBriefHTML(t){
 var last=latestEntry(t.id), key=keyTests()[t.id];
 var chips='';
 if(t.variants) chips+='<div class="ta-label" style="margin:18px 0 8px">Version</div><div class="ta-lenses" style="flex-wrap:wrap">'+t.variants.map(function(v){return '<button class="ta-lens" data-act="t-variant" data-v="'+v[0]+'" aria-pressed="'+(S.tRun.variant===v[0])+'">'+esc(v[1])+'</button>';}).join('')+'</div>'+(last&&last.variant&&last.variant!=='legacy'&&S.tRun.variant&&S.tRun.variant!==last.variant?'<p class="ta-muted ta-body-sm" style="margin:8px 0 0">Last time you did '+esc(variantLabel(t,last.variant).toLowerCase())+'. A different version is tracked separately.</p>':'');
 if(t.guided==='ols') chips+='<div class="ta-label" style="margin:18px 0 8px">Standing leg</div><div class="ta-lenses">'+[['left','Left'],['right','Right']].map(function(v){return '<button class="ta-lens" data-act="t-leg" data-v="'+v[0]+'" aria-pressed="'+(S.tRun.leg===v[0])+'">'+v[1]+'</button>';}).join('')+'</div>';
 var form='';
 if(t.guided==='whtr'){
  var u=unitPref()==='kg'?'cm':'in', h=ctx.LS.getItem('ta2-height-'+u)||'';
  form='<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px"><label class="ta-body-sm ta-muted">Waist ('+u+')<input id="t-waist" class="ta-in" inputmode="decimal"></label><label class="ta-body-sm ta-muted">Height ('+u+')<input id="t-height" class="ta-in" inputmode="decimal" value="'+esc(h)+'"></label></div>';
 }
 return '<div class="ta-entry" style="max-width:640px"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="'+tBackNav()+'">Back</button>'+
  '<div class="ta-muted ta-body-sm" style="margin-top:14px">'+(t.opt?'Optional \u00b7 ':'')+'About '+t.mins+' minute'+(t.mins===1?'':'s')+(key?' \u00b7 Key for your goal: '+esc(key):'')+'</div>'+
  '<h1 class="ta-display" style="font-size:28px;margin:6px 0 6px">'+esc(t.name)+'</h1>'+
  '<p class="ta-body-sm" style="margin:0">'+esc(t.why)+'</p>'+
  (last?'<p class="ta-muted ta-body-sm" style="margin:10px 0 0">Last time ('+esc(pgDate(last.date))+'): '+esc(fmtResult(t.id,last))+'</p>':'')+
  chips+
  '<h2 class="ta-title" style="font-size:18px;margin:22px 0 8px">How to do it</h2><ol style="margin:0;padding-left:22px">'+t.steps.map(function(x){return '<li class="ta-body-sm" style="margin:0 0 8px">'+esc(x)+'</li>';}).join('')+'</ol>'+
  testLinksHTML(t)+form+
  '<p class="ta-muted ta-body-sm" style="margin:16px 0 0">Stop right away if you feel chest pain, dizziness, faintness, or unusual shortness of breath. <button class="ta-btn ta-btn--text" style="padding:0;min-height:0" data-act="t-safety">Safety notes</button></p>'+
  (t.guided!=='whtr'?'<div class="ta-lenses" style="margin-top:14px"><button class="ta-lens" data-act="t-sound" aria-pressed="'+soundOn()+'">Sound cues</button></div>':'')+
  (S.tRun.err?'<p class="ta-body-sm" role="alert" style="margin:14px 0 0;color:var(--danger)">'+esc(S.tRun.err)+'</p>':'')+
  '<div style="margin-top:20px"><button class="ta-btn ta-btn--commit ta-btn--block" data-act="'+(t.guided==='whtr'?'t-savewhtr':'t-start')+'">'+(t.guided==='whtr'?'Save':'Start')+'</button></div>'+
  (t.guided!=='whtr'?'<p style="margin:10px 0 0;text-align:center"><button class="ta-btn ta-btn--text" data-act="mt-add" data-test="'+t.id+'">Already did it? Enter a result</button></p>':'')+
  '</div>';
}
function testLiveHTML(t){
 var ph=S.tRun.phase, gym='min-height:100vh;padding:24px 18px;display:flex;flex-direction:column;gap:12px';
 var title='<div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--gym-muted);font-size:14px">'+esc(t.name)+(S.tRun.variant?' \u00b7 '+esc(variantLabel(t,S.tRun.variant)):'')+(S.tRun.leg&&t.guided==='ols'?' \u00b7 '+esc(S.tRun.leg)+' leg':'')+'</span><button class="ta-btn ta-btn--text" style="color:var(--gym-muted);padding:0;min-height:44px" data-act="t-cancel">Cancel</button></div>';
 if(ph==='olsask'){
  var left=3-S.tRun.olsTries-1;
  return '<div class="ta-gym" style="'+gym+'">'+title+'<h1 class="ta-display" style="font-size:28px;margin:24px 0 4px">Did you hold it for the full 10 seconds?</h1><p style="color:var(--gym-muted);font-size:15px;margin:0 0 16px">No touching down with the other foot, and no grabbing support.</p><div style="flex:1"></div>'+
   '<button class="ta-btn ta-btn--commit ta-btn--xl" data-act="t-olsyes">Yes, I held it</button>'+
   (left>0?'<button class="ta-btn ta-btn--xl" style="background:transparent;color:var(--gym-text);border-color:var(--gym-muted)" data-act="t-olsretry">No, try again ('+left+' '+(left===1?'try':'tries')+' left)</button>':'<button class="ta-btn ta-btn--xl" style="background:transparent;color:var(--gym-text);border-color:var(--gym-muted)" data-act="t-olsno">Not this time, go to part 2</button>')+'</div>';
 }
 if(ph==='olspart2'){
  return '<div class="ta-gym" style="'+gym+'">'+title+'<h1 class="ta-display" style="font-size:28px;margin:24px 0 4px">Part 2: hold as long as you can</h1><p style="color:var(--gym-muted);font-size:15px;margin:0">Same position, up to 60 seconds. Tap Stop the moment your foot touches down or you grab support. You can tap with a hand.</p><div style="flex:1"></div><button class="ta-btn ta-btn--commit ta-btn--xl" data-act="t-olsgo">Start part 2</button></div>';
 }
 var paced=t.guided==='paced'&&ph==='run', holding=ph==='olsmax';
 var hint=paced?'Lower on Down, press up on Up. Tap Stop when you cannot keep pace.':(holding?'Tap Stop when your foot touches down.':(ph==='ols10'?'Hold still. The phone beeps at 10 seconds.':(t.id==='sit-stand'?'Stand up fully and sit back down. Count out loud.':(t.id==='rhr'?'Count every beat you feel.':'Keep a steady pace you can hold to the end.'))));
 return '<div class="ta-gym" style="'+gym+';text-align:center">'+title+
  '<div id="t-cue" class="ta-display" style="font-size:44px;margin-top:40px" aria-live="assertive">Get ready</div>'+
  '<div id="t-clock" class="ta-data-hero" style="margin:12px 0" aria-live="off"></div>'+
  (paced?'<div style="color:var(--gym-muted);font-size:15px">Paced push-ups counted</div><div id="t-count" class="ta-display" style="font-size:40px">0</div>':'')+
  '<p style="color:var(--gym-muted);font-size:15px;margin:8px 0 0">'+esc(hint)+'</p><div style="flex:1"></div>'+
  '<button id="t-stop" class="ta-btn ta-btn--commit ta-btn--xl" data-act="t-stop"'+(S.tRun.started?'':' hidden')+'>'+(holding?'Stop':(paced?'Stop, I am done':'Stop early'))+'</button></div>';
}
function testEnterHTML(t){
 var u=testUnit(t), val='', msg='';
 if(t.id==='pushups'){ val=S.tRun.count!=null?String(S.tRun.count):''; msg='The app counted '+(S.tRun.count||0)+' paced push-ups. If you stopped keeping pace earlier, lower the number to the last one you did in time with good form.'; }
 else if(t.id==='sit-stand'){ msg='How many times did you stand all the way up?'; }
 else if(t.id==='walk12'){ msg='How far did you go in 12 minutes, in '+u+'?'; }
 else if(t.id==='rhr'){ msg='How many beats did you count in 60 seconds?'; }
 else if(t.id==='single-leg'){ val=S.tRun.value!=null?String(S.tRun.value):''; msg='You held part 2 for '+(S.tRun.value||0)+' seconds. Adjust it if you tapped Stop late.'; }
 var extra=t.id==='walk12'?'<label class="ta-body-sm ta-muted" style="display:block;margin-top:10px">Route or treadmill (so you can repeat it)<input id="t-route" class="ta-in" maxlength="60" value="'+esc(ctx.LS.getItem('ta2-walk-route')||'')+'" placeholder="For example, school track, 4 laps"></label>':'';
 return '<div class="ta-entry" style="max-width:560px"><h1 class="ta-display" style="font-size:28px;margin:8px 0 6px">'+esc(t.name)+'</h1><p class="ta-body-sm" style="margin:0 0 14px">'+esc(msg)+'</p>'+
  '<label class="ta-body-sm ta-muted" style="display:block">Result'+(u&&u!=='ratio'?' ('+esc(u)+')':'')+'<input id="t-val" class="ta-in" style="height:52px;font-size:24px" inputmode="'+(t.id==='walk12'||t.id==='single-leg'?'decimal':'numeric')+'" value="'+esc(val)+'"></label>'+extra+
  '<label class="ta-body-sm ta-muted" style="display:block;margin-top:10px">Note (optional)<input id="t-note" class="ta-in" maxlength="80" placeholder="For example, tired after a poor night"></label>'+
  (S.tRun.err?'<p class="ta-body-sm" role="alert" style="margin:12px 0 0;color:var(--danger)">'+esc(S.tRun.err)+'</p>':'')+
  '<div style="display:flex;gap:8px;margin-top:18px"><button class="ta-btn ta-btn--quiet" data-act="t-discard">Discard</button><button class="ta-btn ta-btn--commit" style="flex:1" data-act="t-save">Save result</button></div></div>';
}
function prevEntry(tid,e){ var es=testEntries(tid).filter(function(x){return x.id!==e.id&&entryVariant(x)===entryVariant(e)&&x.unit===e.unit;}); return es.length?es[es.length-1]:null; }
function nextBaselineTest(afterId){ var ids=BASE_ORDER.map(function(t){return t.id;}), i=ids.indexOf(afterId); return i>-1&&i<ids.length-1?testById(ids[i+1]):null; }
function testDoneHTML(t){
 var e=S.tRun.saved, prev=e?prevEntry(t.id,e):null, hl=healthLine(t.id,e), ins=baselineInsights(baselineProfile()), next=S.tRun.seq?nextBaselineTest(t.id):null;
 var ch='';
 if(prev){ var d=Math.round((e.value-prev.value)*100)/100; ch='<p class="ta-body-sm" style="margin:8px 0 0">Last time ('+esc(pgDate(prev.date))+'): '+fmtNum(prev.value)+'. Change: '+(d===0?'no change':signedNum(d))+'.</p>'; }
 var affects={pushups:1,'sit-stand':1,'single-leg':1,walk12:1}[t.id];
 return '<div class="ta-entry" style="max-width:600px"><div class="ta-muted ta-body-sm">Saved</div><h1 class="ta-display" style="font-size:28px;margin:6px 0 6px">'+esc(t.name)+'</h1>'+
  '<div class="ta-display" style="font-size:34px">'+esc(fmtResult(t.id,e))+'</div>'+ch+
  (hl?'<p class="ta-body-sm" style="margin:10px 0 0">'+esc(hl)+'</p>':'')+
  (affects&&ins.length?'<div class="ta-panel" style="margin-top:18px;padding:14px 16px;border-radius:8px"><div style="font-weight:500">What this means for your plan</div>'+ins.map(function(x){return '<div class="ta-body-sm" style="margin-top:6px">'+esc(x)+'</div>';}).join('')+'<div class="ta-muted ta-body-sm" style="margin-top:8px">Starting points only. Change anything in a session. New plans and rebuilt blocks use these automatically.</div>'+(isCommitted()?'<button class="ta-btn ta-btn--quiet" style="margin-top:10px" data-act="bl-apply">Apply to my current sessions</button>':'')+'</div>':'')+
  '<div style="margin-top:22px;display:flex;flex-direction:column;gap:10px">'+(next?'<button class="ta-btn ta-btn--commit ta-btn--block" data-act="t-next" data-id="'+next.id+'">Next: '+esc(next.name)+(next.opt?' (optional)':'')+'</button><button class="ta-btn ta-btn--text ta-btn--block" data-nav="baseline">Finish for now</button>':'<button class="ta-btn ta-btn--commit ta-btn--block" data-nav="'+tBackNav()+'">Done</button>')+'</div></div>';
}
function testViewHTML(){
 var t=testById(S.tRun.id);
 if(!t||!t.guided) return {full:false,html:'<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Test not found</h1><p><button class="ta-btn" data-nav="baseline">Back to your baseline</button></p></div>'};
 var ph=S.tRun.phase;
 if(ph==='brief') return {full:false,html:testBriefHTML(t)};
 if(ph==='enter') return {full:false,html:testEnterHTML(t)};
 if(ph==='done') return {full:false,html:testDoneHTML(t)};
 return {full:true,html:testLiveHTML(t)};
}
function baselinePageHTML(){
 var keys=keyTests(), core=BASE_ORDER.filter(function(t){return !t.opt;}), nextT=BASE_ORDER.filter(function(t){return !latestEntry(t.id)&&!t.opt;})[0]||BASE_ORDER.filter(function(t){return !latestEntry(t.id);})[0];
 var rows=BASE_ORDER.map(function(t){
  var e=latestEntry(t.id), due=e&&weeksSince(e.date)>=4;
  return '<div style="padding:12px 0;border-bottom:1px solid var(--rule);display:flex;justify-content:space-between;align-items:center;gap:12px"><div style="min-width:0"><div style="font-weight:500">'+esc(t.name)+(t.opt?' <span class="ta-muted ta-body-sm">optional</span>':'')+'</div>'+
   '<div class="ta-muted ta-body-sm" style="margin-top:2px">'+(e?esc(fmtResult(t.id,e))+' \u00b7 '+esc(pgDate(e.date))+(due?' \u00b7 ready to retest':''):'Not done yet \u00b7 about '+t.mins+' min')+(keys[t.id]?' \u00b7 key for '+esc(keys[t.id]):'')+'</div></div>'+
   '<button class="ta-btn ta-btn--quiet" data-act="t-open" data-id="'+t.id+'">'+(e?'Retest':'Start')+'</button></div>';
 }).join('');
 var ins=baselineInsights(baselineProfile());
 return '<div class="ta-entry" style="max-width:680px"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="progress">Your progress</button>'+
  '<h1 class="ta-display" style="font-size:28px;margin:14px 0 6px">Your baseline</h1>'+
  '<p class="ta-body-sm" style="margin:0">Four short tests, plus two optional ones. They set your starting levels and let you see your own change later. About 35 minutes all together, or do one at a time. Retest every 4 to 6 weeks.</p>'+
  '<p class="ta-muted ta-body-sm" style="margin:8px 0 0">Done in this order, balance comes before you are tired and the walk or run comes last. <button class="ta-btn ta-btn--text" style="padding:0;min-height:0" data-act="t-safety">Safety notes</button></p>'+
  (nextT?'<div style="margin:18px 0 6px"><button class="ta-btn ta-btn--commit ta-btn--block" data-act="t-open" data-id="'+nextT.id+'">Start: '+esc(nextT.name)+'</button></div>':'<p class="ta-body-sm" style="margin:18px 0 6px">Every test has a result. Retest any of them below when you are ready.</p>')+
  '<div style="margin-top:8px">'+rows+'</div>'+
  '<div class="ta-panel" style="margin-top:22px;padding:14px 16px;border-radius:8px"><div style="font-weight:500">How your results shape your plan</div>'+(ins.length?ins.map(function(x){return '<div class="ta-body-sm" style="margin-top:6px">'+esc(x)+'</div>';}).join(''):'<div class="ta-muted ta-body-sm" style="margin-top:6px">After your first tests, your push-up level, leg work, balance work, and cardio type are set from your own results.</div>')+
  (ins.length&&isCommitted()?'<button class="ta-btn ta-btn--quiet" style="margin-top:10px" data-act="bl-apply">Apply to my current sessions</button>':'')+'</div>'+
  '<p class="ta-muted ta-body-sm" style="margin:16px 0 0">Results are your own numbers, shown side by side. The only health lines shown are the 10-second balance hold and waist under half your height, both from published research or guidance.</p></div>';
}
function safetySheetHTML(){
 return '<div class="ta-scrim" data-act="t-safety-close"></div><div class="ta-sheetwrap" style="max-width:560px"><div class="ta-sheet ta-enter" style="max-height:88vh;overflow:auto" role="dialog" aria-modal="true" aria-label="Before you test">'+
  '<h2 class="ta-title" style="margin:0 0 8px">Before you test</h2>'+
  '<p class="ta-body-sm" style="margin:0 0 8px">These tests are safe for most people. Please check with a doctor first if a doctor has told you that you have a heart condition or high blood pressure, if you get chest pain, or if you have lost your balance from dizziness or fainted in the past year.</p>'+
  '<p class="ta-body-sm" style="margin:0 0 8px">The standard self-check is the free PAR-Q+ questionnaire (7 questions). <a href="'+PARQ_URL+'" target="_blank" rel="noopener noreferrer">About the PAR-Q+ \u2197</a></p>'+
  '<p class="ta-body-sm" style="margin:0 0 8px">During any test, stop right away if you feel chest pain, dizziness, faintness, or unusual shortness of breath.</p>'+
  '<p class="ta-body-sm" style="margin:0 0 14px">Do the balance test next to a counter or wall. For the 12-minute test, choose walking if you are new to exercise, coming back after a break, or unsure.</p>'+
  '<div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="t-safety-close">Not now</button><button class="ta-btn ta-btn--commit" style="flex:1" data-act="t-safety-ok">I understand</button></div></div></div>';
}

/* ===== Session summary ===== */
function groupSets(sets){ var out=[],idx={}; sets.forEach(function(x){ if(idx[x.key]===undefined){ idx[x.key]=out.length; out.push({key:x.key,name:x.name,kind:x.kind,sets:[]}); } out[idx[x.key]].sets.push(x); }); return out; }
function summaryHTML(){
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
  '<div style="margin-top:24px"><button class="ta-btn ta-btn--commit ta-btn--block" data-nav="today">Back to Today</button><p style="margin:12px 0 0;text-align:center"><button class="ta-btn ta-btn--text" data-nav="progress">See your progress</button></p></div></div>';
}

/* ===== Gym mode ===== */
var gym={sid:null,dayIdx:null,light:false,i:0,setNo:1,resting:false,restLeft:0,restEndsAt:0,startedAt:0,timer:null,elapsed:0,elTimer:null,editing:false,leaving:false,done:[],load:'',reps:'',allDone:false};
function gymSession(){
 var pp=loadPractice(); if(!pp) return null;
 var s=pp.sessions[gym.sid]; if(!s) return null;
 return gym.light?lighten(s):s;
}
function unitPref(){ return ctx.LS.getItem('ta2-units')==='kg'?'kg':'lb'; }
function setKind(it){ return /\d+\s*(min|sec|s)\b/i.test(it.reps||'')?'time':'reps'; }
function repsTarget(it){ var m=/(\d+)/.exec(it.reps||''); return m?+m[1]:''; }
function itemKey(it){ return it.ex?('ex:'+it.ex):('nm:'+String(it.name||'').trim().toLowerCase()); }
function numOrNull(v,lo,hi){ var n=parseFloat(v); if(isNaN(n)) return null; return Math.max(lo,Math.min(hi,n)); }
function fmtSet(x){ if(x.kind==='time') return 'done'; var r=(x.reps==null?'?':x.reps); return (x.load?x.load+' '+(x.unit||'lb')+' \u00d7 ':'')+r; }
function lastPerf(pp,it,skip){
 var k=itemKey(it);
 for(var i=(skip||0);i<pp.log.length;i++){ var l=pp.log[i]; if(!l.sets||!l.sets.length) continue; var m=l.sets.filter(function(x){return x.key===k;}); if(m.length) return {sets:m,date:l.date}; }
 return null;
}
function prefill(pp,it,setNo){
 if(setKind(it)!=='reps') return {load:'',reps:''};
 var lp=pp?lastPerf(pp,it):null, unit=unitPref();
 if(lp){ var pick=lp.sets.filter(function(x){return x.set===setNo;})[0]||lp.sets[lp.sets.length-1]; return {load:(pick.unit===unit&&pick.load!=null)?String(pick.load):'',reps:pick.reps!=null?String(pick.reps):String(repsTarget(it))}; }
 return {load:'',reps:String(repsTarget(it))};
}
function resetPrefill(){
 var s=gymSession(); if(!s) return; var flat=flatItems(s), cur=flat[Math.min(gym.i,flat.length-1)]; if(!cur) return;
 var pf=prefill(loadPractice(),cur.item,gym.setNo); gym.load=pf.load; gym.reps=pf.reps;
}
function setEntryHTML(it){
 if(gym.resting||gym.editing||setKind(it)!=='reps') return '';
 var lp=lastPerf(loadPractice(),it), unit=unitPref();
 var line=lp?'<div class="ta-muted" style="font-size:14px;margin-top:14px">Last time: '+lp.sets.map(fmtSet).map(esc).join(', ')+'</div>':'';
 var box=function(label,id,val,dec,inc,mode,extra){ return '<div style="flex:1;min-width:0"><div class="ta-muted" style="font-size:13px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center"><span>'+label+'</span>'+(extra||'')+'</div><div class="ta-step"><button class="ta-btn" data-act="'+dec+'" aria-label="Lower '+label.toLowerCase()+'">\u2212</button><input id="'+id+'" inputmode="'+mode+'" enterkeyhint="done" value="'+esc(val)+'" aria-label="'+label+'"><button class="ta-btn" data-act="'+inc+'" aria-label="Raise '+label.toLowerCase()+'">+</button></div></div>'; };
 return line+'<div style="display:flex;gap:12px;margin-top:14px">'+box('Load','gym-load',gym.load,'gym-load-dec','gym-load-inc','decimal','<button class="ta-btn ta-btn--text" style="min-height:28px;padding:0;color:var(--gym-muted)" data-act="gym-unit" aria-label="Switch between pounds and kilograms">'+unit+'</button>')+box('Reps','gym-reps',gym.reps,'gym-reps-dec','gym-reps-inc','numeric')+'</div>';
}
function gymHTML(){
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
   '<div style="margin:20px 0"><label class="ta-body-sm">Sets<br><input id="gym-sets" class="ta-search" style="height:40px;margin-top:4px" value="'+esc(it.sets)+'"></label><br><br><label class="ta-body-sm">Reps / time<br><input id="gym-reps" class="ta-search" style="height:40px;margin-top:4px" value="'+esc(it.reps)+'"></label></div>':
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
var GYM_KEY='ta2-gym-state';
function requestWake(){ try{ if(navigator.wakeLock&&navigator.wakeLock.request){ navigator.wakeLock.request('screen').then(function(x){ S.wakeSentinel=x; }).catch(function(){}); } }catch(e){} }
function releaseWake(){ try{ if(S.wakeSentinel){ S.wakeSentinel.release(); S.wakeSentinel=null; } }catch(e){} }
function saveGym(){
 if(!gym.sid){ ctx.LS.removeItem(GYM_KEY); return; }
 ctx.LS.setItem(GYM_KEY,JSON.stringify({sid:gym.sid,dayIdx:gym.dayIdx,light:gym.light,i:gym.i,setNo:gym.setNo,resting:gym.resting,restEndsAt:gym.restEndsAt,startedAt:gym.startedAt,done:gym.done,load:gym.load,reps:gym.reps,allDone:gym.allDone,savedAt:Date.now()}));
}
/* Timers are computed from timestamps, so a locked phone or a backgrounded tab cannot freeze them. */
function gymSync(){
 if(!gym.sid) return;
 if(gym.startedAt) gym.elapsed=Math.max(0,Math.floor((Date.now()-gym.startedAt)/1000));
 if(gym.resting){
  gym.restLeft=Math.max(0,Math.ceil((gym.restEndsAt-Date.now())/1000));
  if(gym.restLeft<=0){ gym.resting=false; if(gym.timer){ clearInterval(gym.timer); gym.timer=null; } saveGym(); }
 }
}
function gymTick(){
 gymSync();
 var app=document.getElementById('app'); if(app.querySelector('.ta-gym')&&!gym.leaving) render();
}
function startGymTimers(){
 if(gym.elTimer) clearInterval(gym.elTimer);
 gym.elTimer=setInterval(function(){
  var was=gym.resting; gymSync();
  if(was&&!gym.resting){ render(); return; }
  var el=document.querySelector('.ta-gym .ta-data.ta-muted'); if(el&&!gym.leaving) el.textContent=Math.floor(gym.elapsed/60)+':'+String(gym.elapsed%60).padStart(2,'0');
 },1000);
 requestWake();
}
function stopGymTimers(){
 if(gym.elTimer){ clearInterval(gym.elTimer); gym.elTimer=null; }
 if(gym.timer){ clearInterval(gym.timer); gym.timer=null; }
 releaseWake();
}
function endGym(){ stopGymTimers(); gym.sid=null; gym.leaving=false; gym.resting=false; gym.allDone=false; gym.done=[]; gym.load=''; gym.reps=''; saveGym(); location.hash='today'; }
function finishGym(){
 S.loggedSets=0; gymSync();
 var pp=loadPractice();
 if(pp){
  var sn=pp.sessions[gym.sid];
  pp.log.unshift({sessionId:gym.sid,dayIdx:gym.dayIdx,date:new Date().toISOString(),week:weekNumber(pp),block:pp.block||1,name:sn?sn.name:'Session',dur:gym.elapsed,sets:gym.done.slice()});
  S.loggedSets=gym.done.length;
  if(isRot(pp)){ var ri=rotIds(pp), ix=ri.indexOf(gym.sid); if(ix>-1) pp.cursor=(ix+1)%ri.length; }
  savePractice(pp);
 }
 endGym();
 if(S.loggedSets>0) location.hash='summary';
}
/* A session in progress survives a reload, a phone lock, or a closed tab for up to 8 hours. */
function restoreGym(){
 var raw=ctx.LS.getItem(GYM_KEY); if(!raw) return;
 try{
  var g=JSON.parse(raw), pp=loadPractice();
  var fresh=g&&g.savedAt&&(Date.now()-g.savedAt)<8*3600*1000;
  if(!g||!g.sid||!fresh||!pp||!pp.sessions||!pp.sessions[g.sid]){ ctx.LS.removeItem(GYM_KEY); return; }
  gym.sid=g.sid; gym.dayIdx=+g.dayIdx; gym.light=!!g.light; gym.i=+g.i||0; gym.setNo=+g.setNo||1;
  gym.startedAt=+g.startedAt||Date.now(); gym.resting=!!g.resting; gym.restEndsAt=+g.restEndsAt||0; gym.editing=false; gym.leaving=false;
  gym.done=Array.isArray(g.done)?g.done:[]; gym.load=g.load==null?'':String(g.load); gym.reps=g.reps==null?'':String(g.reps); gym.allDone=!!g.allDone&&gym.done.length>0;
  gymSync();
  if(gym.resting){ gym.timer=setInterval(gymTick,1000); }
  startGymTimers();
  if(location.hash.indexOf('#plate:')!==0) location.hash='gym:'+gym.sid;
 }catch(e){ ctx.LS.removeItem(GYM_KEY); gym.sid=null; }
}

/* ===== Backup and restore ===== */
var BACKUP_KEYS=['ta2-draft-plan','ta2-committed','ta2-last-visit','ta2-lens-chosen','ta2-plan-prefs','ta2-practice-plan','ta2-start-choice','ta2-theme','ta2-dismissed','ta2-previous-week','ta2-units','ta2-tests','ta2-height-in','ta2-height-cm','ta2-ols-leg','ta2-walk-route','ta2-test-sound','ta2-test-safety','ta2-baseline-dismissed'];
var LASTBACKUP_KEY='ta2-last-backup';
function exportPayload(){
 return exportBackup(ctx.store.db,{now:new Date().toISOString(),theme:ctx.LS.getItem('ta2-theme')});
}
function parseBackup(text){
 return readBackup(text,{now:function(){return new Date().toISOString();},newId:newId,exerciseIndex:ctx.deps.exerciseIndex,isGoalPlate:ctx.deps.isGoalPlate});
}
function applyBackup(b){
 ctx.store.setDb(b.db,{persist:true}); ctx.LS.invalidate();
 if(b.theme) ctx.LS.setItem('ta2-theme',b.theme);
 stopGymTimers(); gym.sid=null; gym.leaving=false; gym.resting=false;
 S.PLAN=loadPlan(); S.sessionBackCached=null; S.startMode=null;
 try{ var t=ctx.LS.getItem('ta2-theme'); if(t) document.documentElement.setAttribute('data-theme',t); }catch(e){}
}
function fmtBackup(){
 var v=ctx.LS.getItem(LASTBACKUP_KEY); if(!v) return 'You have not backed up yet.';
 var d=new Date(+v); return 'Last backup: '+d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})+'.';
}
function savedLineText(){
 var st=ctx.store.status();
 if(st.kind==='memory') return 'Not saved on this device. ';
 if(st.error) return 'Could not save just now. Your changes are kept while this page is open. ';
 var when=st.lastSavedAt?' Last saved '+new Date(st.lastSavedAt).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+'.':'';
 return 'Saved on this device.'+when+' ';
}
function dataLinkHTML(){
 return '<p class="ta-muted ta-body-sm" style="margin:36px 0 0;text-align:center"><span id="save-line">'+esc(savedLineText())+'</span><button class="ta-btn ta-btn--text" data-act="opendata">Back up or restore</button></p>';
}
function dataSheetHTML(){
 return '<div class="ta-scrim" data-act="closedata"></div><div class="ta-sheetwrap"><div class="ta-sheet ta-enter" style="max-height:88vh;overflow:auto">'+
  '<h2 class="ta-title" style="margin:0 0 6px">Your data</h2>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 14px">'+(storageOK()?'Your plan and your logs are kept in this browser, on this device. Nothing is sent anywhere. Clearing site data removes it, and some phones clear it by themselves if the app is not opened for a while. Adding the app to your home screen and keeping a backup file are what protect it.':'This browser is not saving anything right now. Copy a backup below before you close this page.')+' '+fmtBackup()+'</p>'+
  '<div style="display:flex;gap:10px;margin-bottom:12px"><button class="ta-btn ta-btn--commit" style="flex:1" data-act="export-file">Download backup</button><button class="ta-btn ta-btn--quiet" style="flex:1" data-act="export-copy">Copy as text</button></div>'+
  '<textarea id="backup-text" class="ta-search" style="height:96px;align-items:flex-start;padding-top:10px;width:100%" placeholder="Backup text appears here. To restore, paste a backup here." aria-label="Backup text"></textarea>'+
  '<div style="display:flex;gap:10px;margin-top:10px"><button class="ta-btn ta-btn--quiet" style="flex:1" data-act="restore-text">Restore from text</button><label class="ta-btn ta-btn--quiet" style="flex:1;cursor:pointer;justify-content:center;position:relative;overflow:hidden">Restore from file<input id="backup-file" type="file" accept=".json,application/json" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>'+
  '<p id="backup-status" class="ta-body-sm" style="margin:12px 0 0;min-height:20px" role="status"></p>'+
  '<button class="ta-btn ta-btn--text ta-btn--block" style="margin-top:6px" data-act="closedata">Close</button>'+
  '</div></div>';
}
function backupStatus(msg,bad){ var el=document.getElementById('backup-status'); if(el){ el.textContent=msg; el.style.color=bad?'var(--danger)':'inherit'; } }

/* =========================================================================
   START CHOICE: brought back at the user's explicit request after the
   redesign shipped without it. Three ways in: a free-text parser, a short
   guided form, and starting blank in the Atlas (the artifact's own default
   path, unchanged). Whichever path adds plates, it adds them through the
   same toggleFocused() mechanism the Atlas itself uses, so a describe- or
   questions-built plan is not a different kind of thing, just a faster way
   to reach the same draft plan you could have built by hand.
   ========================================================================= */
var PREFS_KEY='ta2-plan-prefs';
var STARTCHOICE_KEY='ta2-start-choice';
function loadPrefs(){ try{ var s=ctx.LS.getItem(PREFS_KEY); return s?JSON.parse(s):{days:3,minutes:40}; }catch(e){ return {days:3,minutes:40}; } }
function savePrefs(p){ try{ ctx.LS.setItem(PREFS_KEY,JSON.stringify(p)); }catch(e){} }
function hasStartChoice(){ try{ return !!ctx.LS.getItem(STARTCHOICE_KEY); }catch(e){ return false; } }
function markStartChoice(){ try{ ctx.LS.setItem(STARTCHOICE_KEY,'1'); }catch(e){} }

var GOAL_HINTS=[
 [/lose weight|weight loss|lean out|drop (some )?(weight|pounds|fat)|cut fat|slim down|get leaner/i,'Weight management'],
 [/look (better|good|jacked|toned|ripped)|build muscle|get (jacked|toned|ripped|bigger)|gain muscle|bigger arms|six.?pack|my physique/i,'Aesthetics'],
 [/general fitness|overall fitness|get (in shape|fit)|well.?rounded|all.?around fitness/i,'General physical preparedness'],
 [/live longer|longevity|healthspan|age well|long.?term health/i,'Longevity and healthspan'],
 [/mental health|my depression|my mood|feel better mentally|clear my head/i,'Mental health'],
 [/(my |the )?stress|overwhelm|burn.?out|feel calmer|my anxiet/i,'Stress resilience (life goal)'],
 [/more energy|energy levels|feel more alive|vitality|tired all the time|less fatigue/i,'Energy and vitality'],
 [/prevent injur|stay injury.?free|injury prevention|protect my (knees|back|joints)/i,'Injury prevention and resilience'],
 [/mobility|move better|flexib|feel (less )?stiff|range of motion/i,'Mobility and movement quality'],
 [/rehab|recover(ing)? from (an? )?(injury|surgery)|physical therapy|prehab/i,'Rehabilitation and prehab'],
 [/train for a (race|marathon|triathlon|game|season)|for (my )?(sport|soccer|basketball|golf|tennis)/i,'Sport-specific preparation'],
 [/meet people|more social|with friends|group setting/i,'Social connection'],
 [/brain health|cognitive|my memory|sharp mind/i,'Cognitive longevity'],
 [/sense of purpose|more meaning in/i,'Sense of purpose'],
 [/learn a new skill|just for fun|try something new/i,'Skill development for its own sake']
];
var EQUIP_HINTS=[
 [/barbell/i,'Barbell'],[/dumbbells?/i,'Dumbbells'],[/kettlebells?/i,'Kettlebell'],
 [/\bmachines?\b/i,'Machines'],[/\bcables?\b/i,'Cables'],
 [/bodyweight|no equipment|just my body/i,'Bodyweight'],
 [/resistance bands?|\bbands\b/i,'Resistance bands'],[/\bsled\b/i,'Sled'],
 [/treadmill|elliptical|rowing machine|stationary bike|exercise bike|spin bike/i,'Cardio machines (ergs)'],
 [/sandbag|odd object|farmer.?s? carr(y|ies)/i,'Odd objects']
];
var HARD_HINT=/intervals|sprints|\bhiit\b|short and hard/i;
var STEADY_HINT=/long run|steady state|long walks|zone ?2|easy cardio/i;
var WORDNUM={one:1,two:2,three:3,four:4,five:5,six:6,seven:7};
function daysFromText(t){
 var m=t.match(/(\d|one|two|three|four|five|six|seven)\s*(?:times|days?)\s*(?:a|per|each)\s*week/i);
 if(m) return Math.max(1,Math.min(7,+m[1]||WORDNUM[m[1].toLowerCase()]));
 if(/every day|daily|each day/i.test(t)) return 7;
 if(/most days/i.test(t)) return 5;
 if(/couple( of)? times a week|twice a week|two times a week/i.test(t)) return 2;
 if(/once a week/i.test(t)) return 1;
 if(/a few times a week/i.test(t)) return 3;
 return null;
}
function minutesFromText(t){
 var m=t.match(/(\d+)\s*(?:minutes|mins|min)\b/i), n=null;
 if(m) n=+m[1];
 else if(/half (an )?hour/i.test(t)) n=30;
 else if(/an? hour\b|one hour/i.test(t)) n=60;
 else if(/quick|short on time|not much time/i.test(t)) n=15;
 return n;
}
function parseFreeText(raw){
 var t=' '+raw.toLowerCase()+' ';
 var goals=[], equip=[];
 GOAL_HINTS.forEach(function(pair){ if(pair[0].test(t) && goals.indexOf(pair[1])<0) goals.push(pair[1]); });
 EQUIP_HINTS.forEach(function(pair){ if(pair[0].test(t) && equip.indexOf(pair[1])<0) equip.push(pair[1]); });
 var days=daysFromText(t), minutes=minutesFromText(t);
 var hard=HARD_HINT.test(t), steady=STEADY_HINT.test(t);
 var intensity=hard?'HIIT':(steady?'Zone 2 / easy steady cardio':null);
 return {goals:goals,equip:equip,days:days,minutes:minutes,intensity:intensity};
}

/* ===== Applying parsed or answered signals to the draft plan ===== */
function addPlatesByName(names){
 names.forEach(function(n){ var p=byName[n]; if(p && S.PLAN.indexOf(p.no)<0) S.PLAN.push(p.no); });
 savePlan(S.PLAN);
}
function applyIntake(result){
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
function startOptionsHTML(){
 var card='cursor:pointer;text-align:left;width:100%;display:block;font:inherit;color:inherit';
 return '<button class="ta-panel" style="margin-bottom:14px;'+card+'" data-act="start-describe"><span class="ta-display" style="display:block;font-size:19px">Describe what you want</span><span class="ta-muted ta-body-sm" style="display:block;margin:6px 0 0">Write a sentence or two. We will pick a starting set of plates for you.</span></button>'+
  '<button class="ta-panel" style="margin-bottom:14px;'+card+'" data-act="start-questions"><span class="ta-display" style="display:block;font-size:19px">Answer a few questions</span><span class="ta-muted ta-body-sm" style="display:block;margin:6px 0 0">Rank up to five goals, then time and equipment. About a minute.</span></button>'+
  '<button class="ta-panel" style="'+card+'" data-act="start-blank"><span class="ta-display" style="display:block;font-size:19px">Start from scratch</span><span class="ta-muted ta-body-sm" style="display:block;margin:6px 0 0">Start with a blank week and build it session by session.</span></button>';
}
function startChoiceHTML(){
 if(S.startMode==='describe') return describeHTML();
 if(S.startMode==='questions') return questionsHTML();
 return '<div class="ta-entry" style="max-width:560px">'+
  '<h1 class="ta-display" style="font-size:32px;margin:0 0 10px">What do you want from training?</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 24px">'+(S.PLAN.length?'Anything you pick here is added to the '+S.PLAN.length+' plate'+(S.PLAN.length===1?'':'s')+' already in your draft.':'Pick whichever gets you moving fastest. Nothing here is final, you can change everything by hand afterward.')+'</p>'+
  startOptionsHTML()+
  (S.PLAN.length?'<p style="margin:20px 0 0"><button class="ta-btn ta-btn--text" data-nav="plan">Back to your plan</button></p>':'')+
  '</div>';
}
function describeHTML(){
 return '<div class="ta-entry" style="max-width:560px">'+
  '<h1 class="ta-display" style="font-size:28px;margin:0 0 10px">Describe what you want</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 16px">For example: I want to lose weight and feel less stressed. I can train about 4 days a week, 30 minutes, mostly dumbbells at home.</p>'+
  '<textarea id="describe-text" class="ta-search" style="height:120px;align-items:flex-start;padding-top:10px;width:100%" placeholder="Write a sentence or two"></textarea>'+
  '<div style="display:flex;gap:10px;margin-top:14px"><button class="ta-btn ta-btn--quiet" data-act="start-back">Back</button><button class="ta-btn ta-btn--commit" data-act="describe-go">Show my starting plan</button></div>'+
  '</div>';
}
function rankRowsHTML(names){
 var n=names.length, ws=rankWeights(n);
 return names.map(function(nm,i){
  return '<div class="ta-panel" style="display:flex;align-items:center;gap:10px;padding:10px 12px;margin-bottom:8px;border-radius:8px"><span class="ta-display" style="font-size:22px;width:24px;text-align:center">'+(i+1)+'</span>'+
   '<span style="flex:1;min-width:0"><span style="font-weight:500">'+esc(nm)+'</span><span class="ta-muted ta-body-sm" style="display:block">'+Math.round(ws[i]*100)+'% of the plan</span></span>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="q-up" data-name="'+esc(nm)+'" aria-label="Rank higher"'+(i===0?' disabled':'')+'>\u2191</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="q-down" data-name="'+esc(nm)+'" aria-label="Rank lower"'+(i===n-1?' disabled':'')+'>\u2193</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="q-remove" data-name="'+esc(nm)+'" aria-label="Remove '+esc(nm)+'">\u00d7</button></div>';
 }).join('');
}
function questionsHTML(){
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
function headerHTML(){
 return '<header class="ta-header ta-desktop-only"><span class="ta-display" style="font-size:20px">Training Atlas</span>'+
  '<nav><a data-nav="atlas" aria-current="'+(S.current.view==='atlas'?'page':'false')+'">Atlas</a>'+
  '<a data-nav="plan" aria-current="'+((S.current.view==='plan'||S.current.view==='week'||S.current.view==='review')?'page':'false')+'">Plan</a>'+
  '<a data-nav="today" aria-current="'+((S.current.view==='today'||S.current.view==='summary'||S.current.view==='progress'||S.current.view==='baseline'||S.current.view==='test')?'page':'false')+'">Today</a></nav>'+
  '<button class="ta-theme-toggle" data-act="theme" aria-label="Switch theme">'+(currentTheme()==='dark'?'\u2600':'\u263D')+'</button></header>';
}
function navHTML(){
 if(S.current.view==='gym'||(S.current.view==='test'&&S.testFull)) return '';
 return '<nav class="ta-nav"><a data-nav="atlas" aria-current="'+(S.current.view==='atlas'?'page':'false')+'">Atlas</a>'+
  '<a data-nav="plan" aria-current="'+((S.current.view==='plan'||S.current.view==='week'||S.current.view==='review')?'page':'false')+'">Plan</a>'+
  '<a data-nav="today" aria-current="'+((S.current.view==='today'||S.current.view==='summary'||S.current.view==='progress'||S.current.view==='baseline'||S.current.view==='test')?'page':'false')+'">Today</a></nav>';
}
function reviewIsDue(){ var pp=loadPractice(); return pp && weekNumber(pp)>=pp.weeks; }
function replanPromptHTML(){
 var pp=loadPractice(), blk=pp.block||1;
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 var done=pp.log.filter(function(l){return (l.block||1)===blk;}).length;
 var per=isRot(pp)?perWeek(pp):(function(){ var n=0; for(var i=0;i<7;i++) n+=(pp.days[i]||[]).length; return n; })();
 var opt=function(act,title,body,cls){ return '<button class="ta-panel" style="display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin-bottom:12px;'+(cls||'')+'" data-act="'+act+'"><span class="ta-display" style="display:block;font-size:19px">'+title+'</span><span class="ta-muted ta-body-sm" style="display:block;margin:6px 0 0">'+body+'</span></button>'; };
 return '<div class="ta-entry" style="max-width:640px">'+
  '<h1 class="ta-display" style="font-size:26px;margin:0 0 4px">Time to plan your next block.</h1>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 20px">Block '+blk+' is done. You logged '+done+' session'+(done===1?'':'s')+' over '+pp.weeks+' weeks, and the plan had room for about '+(per*pp.weeks)+'. Here is what your own numbers show. Your history stays either way.</p>'+
  blockEvidenceHTML(pp,blk)+
  opt('replan-keep','Keep my sessions','Start block '+(blk+1)+' with your sessions exactly as you edited them.','border-color:var(--rule-strong)')+
  opt('replan-rebuild','Rebuild from my plates','Builds a fresh week from the plates below. Sessions you edited by hand are replaced, and your old week is saved so you can restore it.')+
  '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:6px 0 18px"><button class="ta-btn ta-btn--quiet" data-nav="atlas">Adjust the plates first</button><button class="ta-btn ta-btn--quiet" data-nav="start">Describe or answer questions</button><button class="ta-btn ta-btn--quiet" data-nav="review">See the review</button></div>'+
  '<div class="ta-tiles">'+(plates.length?plates.map(function(p){return tileHTML(p,{});}).join(''):'<p class="ta-muted ta-body-sm">No plates in your draft right now, a rebuild will use general defaults.</p>')+'</div>'+
  '</div>';
}
function planRouteHTML(){
 if(!isCommitted()) return draftPlanHTML();
 if(reviewIsDue()) return replanPromptHTML();
 return weekBoardHTML();
}

/* Everything that happens once, at start, in the order the original file ran it. */
export function startApp(LS, store, deps, reload){
 ctx.LS=LS; ctx.store=store; ctx.deps=deps; ctx.reload=reload;

 window.TrainingAtlas={enso:enso,coverage:coverage,seal:seal,evidenceWords:WORDS};
  PLATES.forEach(function(p){byNo[p.no]=p;});
  PLATES.forEach(function(p){byName[p.name]=p;});
 S.PLAN=loadPlan();
 S.lastIntakeSkipped=0;
 S.current={view:'atlas'};
 S.gateOpen=false; S.gateMode=null;
 S.stampQueue=null;
  LIB.forEach(x=>{LIBMAP[x.id]=x;});
  SECTIONS.forEach(s=>{SECMAP[s.k]=s;});
 S.sessionBackCached=null;
 S.sheetAnim=false;
 S.undoStack=[];
 S.tRun={id:null,phase:'brief',variant:null,leg:null,timer:null,err:'',count:null,value:null,olsTries:0,olsPass:null,seq:false,saved:null};
 S.tSafetyOpen=false; S.tSafetyThen=null;
 S.actx=null;

 buildStrength=function(d,goal,mins,alt){ return applyBaselineStrength(_buildStrength0(d,goal,mins,alt),baselineProfile()); };

 buildCardio=function(d,mins,hard){ var p=baselineProfile(); if(p.cardio&&!hard&&(!d||!(d.likes||[]).length)){ d=Object.assign({},d||{},{likes:[p.cardio==='run'?'Running':'Walking or hiking']}); } return _buildCardio0(d,mins,hard); };
 S.wakeSentinel=null;
 S.loggedSets=0;
 S.dataOpen=false; S.restoreArmed=false;
 S.startMode=null;
 S.qState={goals:[],days:3,minutes:40,equip:[]};
 S.testFull=false;

 document.addEventListener('click',function(e){
  var qgoal=e.target.closest('[data-q-goal]');
  if(qgoal){ var n=qgoal.dataset.qGoal, i=S.qState.goals.indexOf(n); if(i>-1) S.qState.goals.splice(i,1); else if(S.qState.goals.length<5) S.qState.goals.push(n); else { toast('Five is the most. Remove one first.'); return; } render(); return; }
  var qdays=e.target.closest('[data-q-days]');
  if(qdays){ S.qState.days=+qdays.dataset.qDays; render(); return; }
  var qmin=e.target.closest('[data-q-min]');
  if(qmin){ S.qState.minutes=+qmin.dataset.qMin; render(); return; }
  var qequip=e.target.closest('[data-q-equip]');
  if(qequip){ var en=qequip.dataset.qEquip, ei=S.qState.equip.indexOf(en); if(ei>-1) S.qState.equip.splice(ei,1); else S.qState.equip.push(en); render(); return; }
  var nav=e.target.closest('[data-nav]');
  if(nav){ e.preventDefault(); S.startMode=null; location.hash=nav.dataset.nav; render(); window.scrollTo(0,0); return; }
  var open=e.target.closest('[data-open]');
  if(open){ location.hash='plate:'+open.dataset.open; render(); window.scrollTo(0,0); return; }
  var showall=e.target.closest('[data-showall]');
  if(showall){ atlasState.shown[showall.dataset.showall]=!atlasState.shown[showall.dataset.showall]; render(); return; }
  var tab=e.target.closest('[data-tab]');
  if(tab){ atlasState.tab=tab.dataset.tab; render(); return; }
  var lens=e.target.closest('[data-lens]');
  if(lens){ atlasState.lens=lens.dataset.lens; markLensChosen(); render(); return; }
  var act=e.target.closest('[data-act]');
  if(act){
   var a=act.dataset.act;
   if(a==='theme'){ setTheme(currentTheme()==='dark'?'light':'dark'); render(); return; }
   if(a==='toggleplan'){
    var no=act.dataset.no, added=toggleFocused(no);
    render();
    if(added){ S.stampQueue=no; toast('Added to your draft plan.'); }
    else toast('Removed from your draft plan.');
    return;
   }
   if(a==='share'){
    var url=location.origin+location.pathname+'#plate:'+act.dataset.no;
    if(navigator.clipboard) navigator.clipboard.writeText(url).then(function(){toast('Link copied.');});
    else toast(url);
    return;
   }
   if(a==='set-mode'){
    var mv=act.dataset.v;
    mutate(function(pp){
     if(mv==='rotation'){
      if(!Array.isArray(pp.cycle)||!rotIds(pp).length){ pp.cycle=[]; for(var d=0;d<7;d++){ (pp.days[d]||[]).forEach(function(id){ if(pp.sessions[id]) pp.cycle.push(id); }); } }
      if(!pp.perWeek){ var nd=0; for(var e=0;e<7;e++){ if((pp.days[e]||[]).length) nd++; } pp.perWeek=Math.max(1,Math.min(7,nd||3)); }
      pp.cursor=pp.cursor||0;
     }
     pp.mode=mv;
    });
    render(); return;
   }
   if(a==='rot-up'||a==='rot-down'){
    var rid=act.dataset.id;
    mutate(function(pp){ var ids=rotIds(pp), i=ids.indexOf(rid), j=i+(a==='rot-up'?-1:1); if(i<0||j<0||j>=ids.length) return; var cur=ids[(pp.cursor||0)%ids.length]; var t=ids[j]; ids[j]=ids[i]; ids[i]=t; pp.cycle=ids; pp.cursor=ids.indexOf(cur); });
    render(); return;
   }
   if(a==='rot-remove'){ var rr=act.dataset.id; mutate(function(pp){ var ids=rotIds(pp), cur=ids[(pp.cursor||0)%Math.max(1,ids.length)]; rotRemove(pp,rr); var ni=rotIds(pp); pp.cursor=Math.max(0,ni.indexOf(cur)); }); render(); return; }
   if(a==='rot-add'){ var ra=act.dataset.id; mutate(function(pp){ rotAdd(pp,ra); }); render(); return; }
   if(a==='pw-inc'||a==='pw-dec'){ mutate(function(pp){ pp.perWeek=Math.max(1,Math.min(7,perWeek(pp)+(a==='pw-inc'?1:-1))); }); render(); return; }
   if(a==='rot-skip'){ mutate(function(pp){ var ids=rotIds(pp); if(ids.length) pp.cursor=((pp.cursor||0)+1)%ids.length; }); render(); return; }
   if(a==='s-rot'){ var sr2=sheet.id, want=act.dataset.v==='1'; mutate(function(pp){ if(want) rotAdd(pp,sr2); else rotRemove(pp,sr2); }); render(); return; }
   if(a==='q-next'){ S.qState.step=2; render(); window.scrollTo(0,0); return; }
   if(a==='q-back'){ S.qState.step=1; render(); window.scrollTo(0,0); return; }
   if(a==='q-up'||a==='q-down'){ var qi=S.qState.goals.indexOf(act.dataset.name), qj=qi+(a==='q-up'?-1:1); if(qi>-1&&qj>=0&&qj<S.qState.goals.length){ var qt=S.qState.goals[qj]; S.qState.goals[qj]=S.qState.goals[qi]; S.qState.goals[qi]=qt; } render(); return; }
   if(a==='q-remove'){ var qr=S.qState.goals.indexOf(act.dataset.name); if(qr>-1) S.qState.goals.splice(qr,1); render(); return; }
   if(a==='goalrm'){ var gno=act.dataset.no; S.PLAN=S.PLAN.filter(function(n){return n!==gno;}); savePlan(S.PLAN); render(); return; }
   if(a==='goalup'||a==='goaldown'){ if(moveGoal(act.dataset.no,a==='goalup'?-1:1)) render(); return; }
   if(a==='replan-keep'){
    var blk=0;
    mutate(function(pp){ pp.block=(pp.block||1)+1; blk=pp.block; pp.createdAt=new Date().toISOString(); pp.cursor=0; });
    S.sessionBackCached=null; location.hash='today'; render(); toast('Block '+blk+' started. Your sessions are unchanged.'); return;
   }
   if(a==='replan-rebuild'){
    var old=loadPractice(), np=buildPracticePlan(S.PLAN.slice());
    if(old){
     ctx.LS.setItem('ta2-previous-week',JSON.stringify({days:old.days,sessions:old.sessions,tray:old.tray||[],mode:old.mode||'week',cycle:old.cycle||[],perWeek:old.perWeek||0}));
     np.log=old.log||[]; np.block=(old.block||1)+1;
    }
    savePractice(np); S.sessionBackCached=null; location.hash='today'; render(); toast('New block built from your plates. Your old week is saved.'); return;
   }
   if(a==='restore-prev'){
    var raw=ctx.LS.getItem('ta2-previous-week'), pv=null; try{ pv=JSON.parse(raw); }catch(err){}
    if(pv&&pv.sessions&&pv.days){ mutate(function(pp){ pp.days=pv.days; pp.sessions=pv.sessions; pp.tray=pv.tray||[]; pp.mode=pv.mode||'week'; pp.cycle=pv.cycle||[]; pp.perWeek=pv.perWeek||0; pp.cursor=0; }); ctx.LS.removeItem('ta2-previous-week'); render(); toast('Previous week restored.'); }
    else { ctx.LS.removeItem('ta2-previous-week'); render(); }
    return;
   }
   if(a==='drop-prev'){ ctx.LS.removeItem('ta2-previous-week'); render(); return; }
   if(a==='baseline-dismiss'){ ctx.LS.setItem('ta2-baseline-dismissed','1'); render(); return; }
   if(a==='mt-add'){ if(act.dataset.test==='whtr'){ initTest('whtr'); location.hash='test:whtr'; render(); return; } mSheet.open=true; mSheet.mode='add'; mSheet.test=act.dataset.test||null; mSheet.err=''; var lt=mSheet.test&&latestEntry(mSheet.test); mSheet.variant=lt&&lt.variant&&lt.variant!=='legacy'?lt.variant:null; mSheet.pass=null; render(); return; }
   if(a==='mt-variant'){ mSheet.variant=act.dataset.v; render(); return; }
   if(a==='mt-pass'){ mSheet.pass=act.dataset.v==='1'; render(); return; }
   if(a==='mt-new'){ mSheet.open=true; mSheet.mode='custom'; mSheet.err=''; render(); return; }
   if(a==='mt-close'){ mSheet.open=false; mSheet.err=''; render(); return; }
   if(a==='mt-pick'){ if(act.dataset.test==='whtr'){ mSheet.open=false; initTest('whtr'); location.hash='test:whtr'; render(); return; } mSheet.test=act.dataset.test; mSheet.err=''; mSheet.variant=null; mSheet.pass=null; render(); return; }
   if(a==='mt-save'){
    var mt=testById(mSheet.test); if(!mt) return;
    var vv=(document.getElementById('mt-value').value||'').trim(), dd=(document.getElementById('mt-date').value||'').trim(), nn=(document.getElementById('mt-note').value||'').trim().slice(0,80);
    var num=parseFloat(vv), err='';
    if(!vv||isNaN(num)||!/^-?\d*\.?\d+$/.test(vv)) err='Enter the number you measured.';
    else if(num<0||num>100000) err='That number is outside what makes sense. Check it and try again.';
    else if(!/^\d{4}-\d{2}-\d{2}$/.test(dd)||isNaN(new Date(dd+'T00:00:00').getTime())) err='Pick a date.';
    else if(dd>todayStr()) err='The date cannot be in the future.';
    else if(dd<'2000-01-01') err='That date is too far back.';
    else if(mt.variants&&!mSheet.variant) err='Choose which version you did.';
    else if(mt.guided==='ols'&&mSheet.pass===null) err='Say whether you held one leg for 10 seconds.';
    else if(T_RANGE[mt.id]&&(num<T_RANGE[mt.id][0]||num>T_RANGE[mt.id][1])) err='That number is outside what this test allows ('+T_RANGE[mt.id][0]+' to '+T_RANGE[mt.id][1]+').';
    if(err){ mSheet.err=err; var er=document.getElementById('mt-err'); if(er) er.textContent=err; return; }
    var tt=loadTests(); var ne={id:uid(),test:mt.id,date:dd,value:Math.round(num*100)/100,unit:testUnit(mt),note:nn}; if(mt.variants) ne.variant=mSheet.variant; if(mt.guided==='ols') ne.pass=mSheet.pass; tt.entries.push(ne); saveTests(tt);
    mSheet.open=false; mSheet.err=''; render(); toast('Saved.'); return;
   }
   if(a==='mt-create'){
    var cn=(document.getElementById('mt-cname').value||'').trim(), cu=(document.getElementById('mt-cunit').value||'').trim(), cerr='';
    if(!cn) cerr='Give the test a name.'; else if(!cu) cerr='Say what it is measured in.'; else if(allTests().some(function(x){return x.name.toLowerCase()===cn.toLowerCase();})) cerr='You already have a test with that name.';
    if(cerr){ mSheet.err=cerr; var ce=document.getElementById('mt-err'); if(ce) ce.textContent=cerr; return; }
    var t2=loadTests(); var nid='c-'+uid(); t2.custom.push({id:nid,name:cn.slice(0,40),unit:cu.slice(0,12)}); saveTests(t2);
    mSheet.mode='add'; mSheet.test=nid; mSheet.err=''; render(); return;
   }
   if(a==='mt-del'){
    var did=act.dataset.id;
    if(mSheet.delId!==did){ mSheet.delId=did; render(); return; }
    var t3=loadTests(); t3.entries=t3.entries.filter(function(e){return e.id!==did;}); saveTests(t3); mSheet.delId=null; render(); toast('Removed.'); return;
   }
   if(a==='mt-rmtest'){
    var rid=act.dataset.test;
    if(mSheet.delTest!==rid){ mSheet.delTest=rid; render(); return; }
    var t4=loadTests(); t4.custom=t4.custom.filter(function(c){return c.id!==rid;}); t4.entries=t4.entries.filter(function(e){return e.test!==rid;}); saveTests(t4); mSheet.delTest=null; render(); toast('Test deleted.'); return;
   }
   if(a==='t-open'){ S.tRun.seq=S.current.view==='baseline'||S.tRun.seq; initTest(act.dataset.id); location.hash='test:'+act.dataset.id; render(); window.scrollTo(0,0); return; }
   if(a==='t-next'){ S.tRun.seq=true; initTest(act.dataset.id); location.hash='test:'+act.dataset.id; render(); window.scrollTo(0,0); return; }
   if(a==='t-variant'){ S.tRun.variant=act.dataset.v; S.tRun.err=''; render(); return; }
   if(a==='t-leg'){ S.tRun.leg=act.dataset.v; S.tRun.err=''; render(); return; }
   if(a==='t-sound'){ ctx.LS.setItem('ta2-test-sound',soundOn()?'0':'1'); render(); return; }
   if(a==='t-safety'){ S.tSafetyOpen=true; S.tSafetyThen=null; render(); return; }
   if(a==='t-safety-close'){ S.tSafetyOpen=false; S.tSafetyThen=null; render(); return; }
   if(a==='t-safety-ok'){ ctx.LS.setItem('ta2-test-safety',new Date().toISOString()); S.tSafetyOpen=false; var then=S.tSafetyThen; S.tSafetyThen=null; if(then==='start') tStart(); else render(); return; }
   if(a==='t-start'){ tStart(); return; }
   if(a==='t-cancel'){ clearT(); releaseWake(); S.tRun.phase='brief'; render(); toast('Test cancelled. Nothing was saved.'); return; }
   if(a==='t-stop'){
    var tt=testById(S.tRun.id); if(!S.tRun.started) return;
    if(S.tRun.phase==='olsmax'){ tFinishOls((Date.now()-S.tRun.startedAt)/1000); return; }
    if(tt&&tt.guided==='paced'){ tFinish(Math.min(tt.cap,Math.floor((Date.now()-S.tRun.startedAt)/1500))); return; }
    tFinish(null); return;
   }
   if(a==='t-olsyes'){ S.tRun.olsPass=true; S.tRun.phase='olspart2'; render(); return; }
   if(a==='t-olsretry'){ S.tRun.olsTries++; tBegin('ols10',3); return; }
   if(a==='t-olsno'){ S.tRun.olsPass=false; S.tRun.phase='olspart2'; render(); return; }
   if(a==='t-olsgo'){ tBegin('olsmax',3); return; }
   if(a==='t-discard'){ S.tRun.phase='brief'; S.tRun.err=''; render(); toast('Result discarded.'); return; }
   if(a==='t-save'||a==='t-savewhtr'){
    var t5=testById(S.tRun.id); if(!t5) return;
    var entry={id:uid(),test:t5.id,date:todayStr(),unit:testUnit(t5),note:'',cond:{when:(function(h){return h<12?'morning':(h<17?'afternoon':'evening');})(new Date().getHours())}};
    var err='';
    if(a==='t-savewhtr'){
     var wv=parseFloat((document.getElementById('t-waist').value||'').trim()), hv=parseFloat((document.getElementById('t-height').value||'').trim()), cmU=unitPref()==='kg';
     var wr=cmU?[38,203]:[15,80], hr=cmU?[120,245]:[48,96];
     if(isNaN(wv)||wv<wr[0]||wv>wr[1]) err='Enter your waist in '+(cmU?'cm':'inches')+' (between '+wr[0]+' and '+wr[1]+').';
     else if(isNaN(hv)||hv<hr[0]||hv>hr[1]) err='Enter your height in '+(cmU?'cm':'inches')+' (between '+hr[0]+' and '+hr[1]+').';
     if(err){ S.tRun.err=err; render(); return; }
     ctx.LS.setItem('ta2-height-'+(cmU?'cm':'in'),String(hv));
     entry.value=Math.round(wv/hv*100)/100; entry.unit='ratio'; entry.extra={waist:Math.round(wv*10)/10,height:Math.round(hv*10)/10,unit:cmU?'cm':'in'};
    } else {
     var raw=(document.getElementById('t-val').value||'').trim(), num=parseFloat(raw), rg=T_RANGE[t5.id];
     if(t5.id==='walk12') rg=unitPref()==='kg'?[0.2,5,0.01]:[0.1,3,0.01];
     if(!raw||isNaN(num)||!/^\d*\.?\d+$/.test(raw)) err='Enter the number from your test.';
     else if(num<rg[0]||num>rg[1]) err='That number is outside what this test allows ('+rg[0]+' to '+rg[1]+'). Check it and try again.';
     else if(rg[2]===1&&Math.round(num)!==num) err='Use a whole number.';
     if(err){ S.tRun.err=err; render(); return; }
     entry.value=rg[2]===1?num:Math.round(num*100)/100;
     entry.note=((document.getElementById('t-note')||{}).value||'').trim().slice(0,80);
     if(t5.variants) entry.variant=S.tRun.variant;
     if(t5.guided==='ols'){ entry.leg=S.tRun.leg; entry.pass=S.tRun.olsPass===true; }
     if(t5.id==='walk12'){ var rt=((document.getElementById('t-route')||{}).value||'').trim().slice(0,60); entry.cond.route=rt; if(rt) ctx.LS.setItem('ta2-walk-route',rt); }
    }
    var tsx=loadTests(); tsx.entries.push(entry); saveTests(tsx);
    S.tRun.saved=entry; S.tRun.err=''; S.tRun.phase='done'; render(); window.scrollTo(0,0); return;
   }
   if(a==='bl-apply'){
    var prof=baselineProfile(), nS=0;
    mutate(function(pp){ Object.keys(pp.sessions).forEach(function(id){ var x=pp.sessions[id]; if(x.type==='strength'){ applyBaselineStrength(x,prof); nS++; } }); });
    render(); toast(nS?'Applied to '+nS+' strength session'+(nS===1?'':'s')+'. Undo is on the week board.':'No strength sessions to update.'); return;
   }
   if(a==='print'){ try{ window.print(); }catch(err){ toast('Printing is not available here.'); } return; }
   if(a==='rv-apply'){
    var key=act.dataset.key, done=false;
    mutate(function(pp){ var sg=buildSuggestions(pp).filter(function(x){return x.key===key;})[0]; if(sg&&sg.apply){ sg.apply(pp); done=true; } });
    render(); if(done) toast('Applied. Undo is on the week board and here.'); return;
   }
   if(a==='rv-dismiss'){ var dm=loadDismissed(); if(dm.indexOf(act.dataset.key)<0) dm.push(act.dataset.key); ctx.LS.setItem('ta2-dismissed',JSON.stringify(dm)); render(); return; }
   if(a==='rv-restore'){ ctx.LS.removeItem('ta2-dismissed'); render(); return; }
   if(a==='opensession'){ sheet.id=act.dataset.id; sheet.q=''; sheet.all=false; sheet.mine=true; openSheet('edit'); render(); return; }
   if(a==='closesession'){ sheet.open=false; sheet.confirmDelete=false; render(); return; }
   if(a==='addsession'){ openSheet('new'); render(); return; }
   if(a==='undo'){ if(undoLast()){ render(); toast('Undone.'); } return; }
   if(a==='newsess'){
    var ty=act.dataset.type, how=act.dataset.how;
    mutate(function(pp){
     var ns=(how==='suggest')?suggestSession(ty,pp):newSession({name:TYPES[ty].label,type:ty,int:(ty==='recovery'||ty==='mobility')?'easy':'moderate',min:40});
     pp.sessions[ns.id]=ns; pp.tray=pp.tray||[]; pp.tray.push(ns.id); if(isRot(pp)) rotAdd(pp,ns.id); sheet.id=ns.id;
    });
    openSheet('edit'); render(); return;
   }
   if(a==='s-type'||a==='s-int'||a==='s-day'){
    var v=act.dataset.v, sid=sheet.id;
    mutate(function(pp){ var ss=pp.sessions[sid]; if(!ss) return; if(a==='s-type') ss.type=v; else if(a==='s-int') ss.int=v; else placeSession(pp,sid,+v); });
    render(); return;
   }
   if(a==='itemup'||a==='itemdown'||a==='itemrm'){
    var iid=act.dataset.item, sid2=sheet.id;
    mutate(function(pp){ var ss=pp.sessions[sid2]; if(!ss) return; var f=findItem(ss,iid); if(!f) return;
     if(a==='itemrm') f.arr.splice(f.idx,1);
     else { var j=f.idx+(a==='itemup'?-1:1); if(j<0||j>=f.arr.length) return; var t=f.arr[j]; f.arr[j]=f.arr[f.idx]; f.arr[f.idx]=t; }
    });
    render(); return;
   }
   if(a==='pickex'){ sheet.sec=act.dataset.sec; sheet.q=''; sheet.all=false; openSheet('pick'); render(); return; }
   if(a==='pickback'){ sheet.mode='edit'; render(); return; }
   if(a==='pick-all'){ sheet.all=!sheet.all; render(); return; }
   if(a==='pick-mine'){ sheet.mine=!sheet.mine; render(); return; }
   if(a==='pick-add'||a==='pick-free'){
    var nm=null, exid=null;
    if(a==='pick-add'){ exid=act.dataset.ex; nm=LIBMAP[exid]&&LIBMAP[exid].n; }
    else { var pf=document.getElementById('pick-free'); nm=(pf&&pf.value||'').trim(); if(!nm){ toast('Type a name first.'); return; } }
    var sid3=sheet.id, sec3=sheet.sec;
    mutate(function(pp){ var ss=pp.sessions[sid3]; if(!ss) return; ss.items[sec3].push(newItem(exid,nm)); });
    sheet.mode='edit'; S.sheetAnim=true; render(); toast((nm||'Exercise')+' added.'); return;
   }
   if(a==='s-dup'){
    var sid4=sheet.id;
    mutate(function(pp){ var src=pp.sessions[sid4]; if(!src) return; var cp=JSON.parse(JSON.stringify(src)); cp.id=uid(); cp.name=src.name+' copy';
     SECTIONS.forEach(function(sc){ cp.items[sc.k].forEach(function(it){ it.id=uid(); }); });
     pp.sessions[cp.id]=cp; pp.tray=pp.tray||[]; pp.tray.push(cp.id); sheet.id=cp.id; });
    S.sheetAnim=true; render(); toast('Duplicated. The copy is in Not scheduled.'); return;
   }
   if(a==='s-del'){
    if(!sheet.confirmDelete){ sheet.confirmDelete=true; render(); return; }
    var sid5=sheet.id;
    mutate(function(pp){ detach(pp,sid5); rotRemove(pp,sid5); delete pp.sessions[sid5]; });
    sheet.open=false; sheet.confirmDelete=false; render(); toast('Session deleted. Undo is on the week board.'); return;
   }
   if(a==='opendata'){ S.dataOpen=true; S.restoreArmed=false; render(); return; }
   if(a==='closedata'){ S.dataOpen=false; S.restoreArmed=false; render(); return; }
   if(a==='export-file'||a==='export-copy'){
    var json=exportPayload(), tb=document.getElementById('backup-text');
    if(tb){ tb.value=json; }
    if(a==='export-file'){
     try{
      var blob=new Blob([json],{type:'application/json'}), url=URL.createObjectURL(blob), lk=document.createElement('a');
      lk.href=url; lk.download='training-atlas-backup-'+new Date().toISOString().slice(0,10)+'.json'; document.body.appendChild(lk); lk.click(); lk.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); },1000);
      ctx.LS.setItem(LASTBACKUP_KEY,String(Date.now()));
      backupStatus('Download started. If no file appears, use Copy as text instead.');
     }catch(err){ backupStatus('This browser blocked the download. Copy the text above and save it somewhere safe.',true); }
     return;
    }
    if(tb){ tb.focus(); tb.select(); }
    if(navigator.clipboard&&navigator.clipboard.writeText){
     navigator.clipboard.writeText(json).then(function(){ ctx.LS.setItem(LASTBACKUP_KEY,String(Date.now())); backupStatus('Copied. Paste it into a note to yourself.'); }).catch(function(){ backupStatus('Could not copy automatically. Select the text above and copy it.',true); });
    } else { backupStatus('Select the text above and copy it.',true); }
    return;
   }
   if(a==='restore-text'){
    var rt=document.getElementById('backup-text'), txt2=(rt&&rt.value||'').trim();
    if(!txt2){ backupStatus('Paste a backup into the box first.',true); return; }
    var pr=parseBackup(txt2);
    if(pr.error){ S.restoreArmed=false; backupStatus(pr.error,true); return; }
    if(!S.restoreArmed){ S.restoreArmed=true; backupStatus('This replaces the plan on this device. Tap Restore from text again to continue.'); return; }
    applyBackup(pr); S.restoreArmed=false; S.dataOpen=false;
    location.hash=isCommitted()?'today':(S.PLAN.length?'plan':'atlas'); render(); toast('Backup restored.');
    return;
   }
   if(a==='opengate'){ S.gateMode=null; S.gateOpen=true; render(); return; }
   if(a==='closegate'){ S.gateOpen=false; S.gateMode=null; render(); return; }
   if(a==='commitblank'){
    var bp={createdAt:new Date().toISOString(),weeks:BLOCK_WEEKS,days:{0:[],1:[],2:[],3:[],4:[],5:[],6:[]},sessions:{},tray:[],log:[],mode:'week',block:1};
    savePractice(bp); S.undoStack=[]; S.sessionBackCached=null;
    try{ ctx.LS.setItem(COMMIT_KEY,'1'); }catch(err){}
    markStartChoice(); S.gateOpen=false; S.gateMode=null; sheet.open=false;
    location.hash='plan'; render(); toast('Blank plan ready. Add your first session.');
    return;
   }
   if(a==='start-describe'){ S.startMode='describe'; if(S.current.view!=='startchoice') location.hash='start'; render(); window.scrollTo(0,0); return; }
   if(a==='start-questions'){ S.startMode='questions'; S.qState={goals:goalPlates().map(function(p){return p.name;}).slice(0,5),days:(loadPrefs().days||3),minutes:(loadPrefs().minutes||40),equip:S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='how'&&p.cat==='modality';}).map(function(p){return p.name;}),step:1}; if(S.current.view!=='startchoice') location.hash='start'; render(); window.scrollTo(0,0); return; }
   if(a==='start-back'){ S.startMode=null; render(); return; }
   if(a==='start-blank'){ S.startMode=null; S.gateMode='blank'; S.gateOpen=true; render(); return; }
   if(a==='describe-go'){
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
   if(a==='questions-go'){
    var added2=applyIntake({ranked:true,goals:S.qState.goals.slice(),days:S.qState.days,minutes:S.qState.minutes,equip:S.qState.equip.slice()});
    S.startMode=null;
    location.hash='plan';
    render();
    toast(added2.length?(S.qState.goals.length?'Goals ranked. ':'')+added2.length+' plate'+(added2.length===1?'':'s')+' in your draft.'+(isCommitted()&&!reviewIsDue()?' They join your plan at your next block review.':''):'Nothing selected. Add plates by hand below.');
    return;
   }
   if(a==='commitgate'){
    var pp=buildPracticePlan(S.PLAN.slice());
    savePractice(pp);
    try{ ctx.LS.setItem(COMMIT_KEY,'1'); }catch(err){}
    S.gateOpen=false;
    location.hash='today';
    render();
    toast('Plan saved. Your week is scheduled.');
    return;
   }
   if(a==='blockreview'){ location.hash='atlas'; markLensChosen(); render(); toast('Your plan is sealed in the Atlas. Add or remove plates, then update your plan from the Plan tab when ready.'); return; }
   if(a==='startsession'){
    var pp0=loadPractice(), s0=pp0&&pp0.sessions[act.dataset.id];
    if(!s0||!itemCount(s0)){ toast('Add an exercise to this session first.'); return; }
    sheet.open=false;
    gym.sid=act.dataset.id; gym.dayIdx=+act.dataset.day; gym.light=act.dataset.light==='1';
    gym.i=0; gym.setNo=1; gym.resting=false; gym.restLeft=0; gym.elapsed=0; gym.editing=false;
    location.hash='gym:'+gym.sid;
    gym.startedAt=Date.now(); gym.restEndsAt=0; gym.leaving=false; gym.done=[]; gym.allDone=false; if(gym.timer){ clearInterval(gym.timer); gym.timer=null; }
    resetPrefill();
    saveGym();
    render();
    startGymTimers();
    return;
   }
   if(a==='gymedit'){
    if(gym.editing){
     var s=gymSession(), flat=flatItems(s), cur=flat[gym.i];
     var se=document.getElementById('gym-sets'), re=document.getElementById('gym-reps');
     if(se) cur.item.sets=se.value; if(re) cur.item.reps=re.value;
     var pp=loadPractice(); if(pp){ savePractice(pp); }
    }
    gym.editing=!gym.editing; render(); return;
   }
   if(a==='gymleave'){ gym.leaving=true; render(); return; }
   if(a==='gymkeep'){ gym.leaving=false; render(); return; }
   if(a==='gymfinish'){ var nset=gym.done.length; toast('Session logged. '+nset+' set'+(nset===1?'':'s')+'.'); finishGym(); render(); return; }
   if(a==='gymdiscard'){ endGym(); render(); toast('Session discarded.'); return; }
   if(a==='gymdone'){
    var s=gymSession(); if(!s) return;
    var flat=flatItems(s), cur=flat[gym.i], total=setsOf(cur.item);
    if(gym.resting){ gym.resting=false; if(gym.timer){ clearInterval(gym.timer); gym.timer=null; } saveGym(); render(); return; }
    var kind=setKind(cur.item), en={key:itemKey(cur.item),name:cur.item.name,ex:cur.item.ex||null,i:gym.i,set:gym.setNo,kind:kind,t:Date.now()};
    if(kind==='reps'){ en.load=numOrNull(gym.load,0,2000); en.reps=numOrNull(gym.reps,0,999); en.unit=unitPref(); } else { en.target=cur.item.reps||''; }
    gym.done.push(en);
    if(gym.setNo<total){ gym.setNo++; gym.resting=true; gym.restLeft=restSeconds(cur.item.rest); gym.restEndsAt=Date.now()+gym.restLeft*1000; if(gym.timer) clearInterval(gym.timer); gym.timer=setInterval(gymTick,1000); saveGym(); render(); return; }
    if(gym.i<flat.length-1){ gym.i++; gym.setNo=1; resetPrefill(); saveGym(); render(); return; }
    gym.allDone=true; saveGym(); render(); return;
   }
   if(a==='gymundo'){
    if(!gym.done.length) return;
    var last=gym.done.pop(); gym.allDone=false; gym.leaving=false; gym.resting=false;
    if(gym.timer){ clearInterval(gym.timer); gym.timer=null; }
    gym.i=last.i; gym.setNo=last.set; gym.load=last.load==null?'':String(last.load); gym.reps=last.reps==null?'':String(last.reps);
    saveGym(); render(); toast('Last set removed.'); return;
   }
   if(a==='gym-load-inc'||a==='gym-load-dec'||a==='gym-reps-inc'||a==='gym-reps-dec'){
    var isLoad=a.indexOf('load')>-1, dir=a.slice(-3)==='inc'?1:-1, step=isLoad?(unitPref()==='kg'?2.5:5):1;
    var cv=parseFloat(isLoad?gym.load:gym.reps); if(isNaN(cv)) cv=0;
    var nv=Math.max(0,Math.round((cv+dir*step)*100)/100); nv=Math.min(isLoad?2000:999,nv);
    if(isLoad) gym.load=String(nv); else gym.reps=String(nv);
    var inp=document.getElementById(isLoad?'gym-load':'gym-reps'); if(inp) inp.value=isLoad?gym.load:gym.reps;
    saveGym(); return;
   }
   if(a==='gym-unit'){ ctx.LS.setItem('ta2-units',unitPref()==='kg'?'lb':'kg'); render(); return; }
  }
 });

 document.addEventListener('change',function(e){
  var t=e.target; if(!t||!t.dataset) return;
  if(t.dataset.f){
   var f=t.dataset.f, v=t.value, sid=sheet.id;
   if(f==='name'){ v=v.trim(); if(!v){ toast('A session needs a name.'); t.value=(ppLoad().sessions[sid]||{}).name||''; return; } }
   if(f==='min'){ var n=parseInt(v,10); if(isNaN(n)||n<5||n>240){ toast('Minutes must be between 5 and 240.'); t.value=(ppLoad().sessions[sid]||{}).min||''; return; } v=n; }
   mutate(function(pp){ var ss=pp.sessions[sid]; if(ss) ss[f]=v; }); return;
  }
  if(t.dataset.itf){
   var k=t.dataset.itf, val=t.value, iid=t.dataset.item, sid2=sheet.id;
   if(k==='sets'){ var m=parseInt(val,10); if(isNaN(m)||m<1||m>20){ toast('Sets must be a whole number from 1 to 20.'); var cur=findItem(ppLoad().sessions[sid2],iid); t.value=cur?cur.item.sets:''; return; } val=String(m); t.value=val; }
   if(k==='name'){ val=val.trim(); if(!val){ toast('An exercise needs a name.'); var cur2=findItem(ppLoad().sessions[sid2],iid); t.value=cur2?cur2.item.name:''; return; } }
   mutate(function(pp){ var ss=pp.sessions[sid2]; if(!ss) return; var fi=findItem(ss,iid); if(fi) fi.item[k]=val; }); return;
  }
  if(e.target&&e.target.id==='backup-file'){
   var f=e.target.files&&e.target.files[0]; if(!f) return;
   if(f.size>3000000){ backupStatus('That file is too large to be a backup.',true); return; }
   var fr=new FileReader();
   fr.onload=function(){ var tb=document.getElementById('backup-text'); if(tb) tb.value=String(fr.result||''); S.restoreArmed=false; backupStatus('Backup loaded. Tap Restore from text to replace the plan on this device.'); };
   fr.onerror=function(){ backupStatus('Could not read that file.',true); };
   fr.readAsText(f);
  }
 });

 document.addEventListener('input',function(e){
  if(e.target.id==='gym-load'){ gym.load=e.target.value; saveGym(); return; }
  if(e.target.id==='gym-reps'){ gym.reps=e.target.value; saveGym(); return; }
  if(e.target.id==='backup-text'){ S.restoreArmed=false; return; }
  if(e.target.id==='pick-q'){ sheet.q=e.target.value; var pl=document.getElementById('pick-list'); if(pl) pl.innerHTML=pickListHTML(); return; }
  if(e.target.id==='q-desktop'||e.target.id==='q-phone'){
   atlasState.q=e.target.value;
   var tbl=document.getElementById('atlas-table');
   if(tbl) tbl.innerHTML=atlasTableHTML();
  }
 });

 window.addEventListener('hashchange',render);

 document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){
   if(S.dataOpen){ S.dataOpen=false; render(); return; }
   if(S.tSafetyOpen){ S.tSafetyOpen=false; S.tSafetyThen=null; render(); return; }
   if(mSheet.open){ mSheet.open=false; render(); return; }
   if(sheet.open){ if(sheet.mode==='pick') sheet.mode='edit'; else sheet.open=false; render(); return; }
   if(S.gateOpen){ S.gateOpen=false; S.gateMode=null; render(); return; }
  }
  if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.matches&&e.target.matches('[role="button"][data-act]')){ e.preventDefault(); e.target.click(); }
 });

 document.addEventListener('visibilitychange',function(){
  if(document.visibilityState==='visible'&&gym.sid){ gymSync(); requestWake(); var ap=document.getElementById('app'); if(ap&&ap.querySelector('.ta-gym')) render(); }
 });

 wireWeekDrag();

 restoreGym();

 render();

 ctx.store.onChange(function(){ var el=document.getElementById('save-line'); if(el){ var t=savedLineText(); if(el.textContent!==t) el.textContent=t; } });

 document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden') ctx.store.flush(); });

 window.addEventListener('pagehide',function(){ ctx.store.flush(); });

 watchOtherTabs(window,ctx.store,function(){ if(ctx.reload) ctx.reload().then(function(){ S.PLAN=loadPlan(); render(); }); });

/* ===== Test hooks (test build only; removed from the real build) ===== */
 if (typeof __TA_TEST__ !== 'undefined' && __TA_TEST__) {
   window.__ta = { legacy: ctx.LS, store: ctx.store };
   const hooks = {
     render: [() => render], tTick: [() => tTick], gymTick: [() => gymTick], gymSession: [() => gymSession],
     keyTests: [() => keyTests], savePlan: [() => savePlan], reviewCompute: [() => reviewCompute], ppLoad: [() => ppLoad],
     parseFreeText: [() => parseFreeText],
     tRun: [() => S.tRun], mSheet: [() => mSheet], gym: [() => gym],
     LIB: [() => LIB], LIBMAP: [() => LIBMAP], PLATES: [() => PLATES], byNo: [() => byNo], byName: [() => byName],
     PLAN: [() => S.PLAN, v => { S.PLAN = v; }], dataOpen: [() => S.dataOpen, v => { S.dataOpen = v; }]
   };
   for (const name of Object.keys(hooks)) {
     const [get, set] = hooks[name];
     Object.defineProperty(window, name, { configurable: true, get, set: set || (() => { throw new Error(name + ' is read-only from tests'); }) });
   }
 }
}
