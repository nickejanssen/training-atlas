import { currentProfile, goalNames } from './data-access.js';
import { ctx, S } from './context.js';
import { isCommitted, latestEntry, prevEntry, testById, testUnit, unitPref } from './data-access.js';
import { releaseWake, requestWake } from './gym.js';
import { esc, fmtClock, pgDate, setTxt } from './html.js';
import { fmtResult } from './progress-page.js';
import { render } from './router.js';
import { BASE_ORDER, PARQ_URL, baselineInsights, durFor, healthLine, keyTests, nextBaselineTest, variantLabel } from '../engine/baseline.js';
import { fmtNum, signedNum, weeksSince } from '../engine/progress.js';

export function soundOn(){ return ctx.LS.getItem('ta2-test-sound')!=='0'; }
export function beep(f,d){ if(!soundOn()) return; try{ if(!S.actx){ var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return; S.actx=new AC(); } if(S.actx.state==='suspended'&&S.actx.resume) S.actx.resume(); var o=S.actx.createOscillator(), g=S.actx.createGain(); o.frequency.value=f||880; g.gain.value=0.15; o.connect(g); g.connect(S.actx.destination); o.start(); o.stop(S.actx.currentTime+(d||0.1)); }catch(e){} }
export function buzz(ms){ try{ if(navigator.vibrate) navigator.vibrate(ms||60); }catch(e){} }
export function clearT(){ if(S.tRun.timer){ clearInterval(S.tRun.timer); S.tRun.timer=null; } }
export function isLiveTestPhase(){ return ['ready','run','ols10','olsmax'].indexOf(S.tRun.phase)>-1||S.tRun.phase==='olsask'; }
export function initTest(id){ clearT(); var keepSeq=S.tRun.seq; S.tRun={id:id,phase:'brief',variant:null,leg:ctx.LS.getItem('ta2-ols-leg')||null,timer:null,err:'',count:null,value:null,olsTries:0,olsPass:null,seq:keepSeq,saved:null};
 var last=latestEntry(id); if(last&&last.variant&&last.variant!=='legacy') S.tRun.variant=last.variant; }
export function tBegin(phase,ready){
 var t=testById(S.tRun.id); if(!t) return;
 S.tRun.phase=phase; var now=Date.now(); S.tRun.readyUntil=now+ready*1000; S.tRun.startedAt=S.tRun.readyUntil; S.tRun.dur=durFor(t,phase)*1000;
 S.tRun.lastBeat=-1; S.tRun.lastSec=-1; S.tRun.lastMin=0; S.tRun.started=false; clearT(); S.tRun.timer=setInterval(tTick,100); requestWake(); render();
}
export function tStart(){
 var t=testById(S.tRun.id); if(!t) return;
 if(t.variants&&!S.tRun.variant){ S.tRun.err='Choose a version first.'; render(); return; }
 if(t.guided==='ols'&&!S.tRun.leg){ S.tRun.err='Choose a leg first.'; render(); return; }
 if(!ctx.LS.getItem('ta2-test-safety')){ S.tSafetyOpen=true; S.tSafetyThen='start'; render(); return; }
 beep(1,0.001); S.tRun.err=''; S.tRun.count=null; S.tRun.value=null;
 if(t.guided==='ols'){ S.tRun.olsTries=0; S.tRun.olsPass=null; ctx.LS.setItem('ta2-ols-leg',S.tRun.leg); tBegin('ols10',3); }
 else tBegin('run',t.guided==='paced'?5:3);
}
export function tFinish(count){ clearT(); releaseWake(); beep(990,0.4); buzz(300); S.tRun.count=count; S.tRun.phase='enter'; render(); }
export function tTick(){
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
export function tFinishOls(sec){ clearT(); releaseWake(); beep(990,0.3); buzz(200); S.tRun.value=Math.round(sec*10)/10; S.tRun.phase='enter'; render(); }
export function testLinksHTML(t){ return (t.see||[]).map(function(l){ return '<p style="margin:6px 0 0"><a class="ta-btn ta-btn--text" style="padding:0" href="'+esc(l[1])+'" target="_blank" rel="noopener noreferrer">'+esc(l[0])+' \u2197</a></p>'; }).join(''); }
export function tBackNav(){ return S.tRun.seq?'baseline':'progress'; }
export function testBriefHTML(t){
 var last=latestEntry(t.id), key=keyTests(goalNames())[t.id];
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
export function testLiveHTML(t){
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
export function testEnterHTML(t){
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
export function testDoneHTML(t){
 var e=S.tRun.saved, prev=e?prevEntry(t.id,e):null, hl=healthLine(t.id,e), ins=baselineInsights(currentProfile()), next=S.tRun.seq?nextBaselineTest(t.id):null;
 var ch='';
 if(prev){ var d=Math.round((e.value-prev.value)*100)/100; ch='<p class="ta-body-sm" style="margin:8px 0 0">Last time ('+esc(pgDate(prev.date))+'): '+fmtNum(prev.value)+'. Change: '+(d===0?'no change':signedNum(d))+'.</p>'; }
 var affects={pushups:1,'sit-stand':1,'single-leg':1,walk12:1}[t.id];
 return '<div class="ta-entry" style="max-width:600px"><div class="ta-muted ta-body-sm">Saved</div><h1 class="ta-display" style="font-size:28px;margin:6px 0 6px">'+esc(t.name)+'</h1>'+
  '<div class="ta-display" style="font-size:34px">'+esc(fmtResult(t.id,e))+'</div>'+ch+
  (hl?'<p class="ta-body-sm" style="margin:10px 0 0">'+esc(hl)+'</p>':'')+
  (affects&&ins.length?'<div class="ta-panel" style="margin-top:18px;padding:14px 16px;border-radius:8px"><div style="font-weight:500">What this means for your plan</div>'+ins.map(function(x){return '<div class="ta-body-sm" style="margin-top:6px">'+esc(x)+'</div>';}).join('')+'<div class="ta-muted ta-body-sm" style="margin-top:8px">Starting points only. Change anything in a session. New plans and rebuilt blocks use these automatically.</div>'+(isCommitted()?'<button class="ta-btn ta-btn--quiet" style="margin-top:10px" data-act="bl-apply">Apply to my current sessions</button>':'')+'</div>':'')+
  '<div style="margin-top:22px;display:flex;flex-direction:column;gap:10px">'+(next?'<button class="ta-btn ta-btn--commit ta-btn--block" data-act="t-next" data-id="'+next.id+'">Next: '+esc(next.name)+(next.opt?' (optional)':'')+'</button><button class="ta-btn ta-btn--text ta-btn--block" data-nav="baseline">Finish for now</button>':'<button class="ta-btn ta-btn--commit ta-btn--block" data-nav="'+tBackNav()+'">Done</button>')+'</div></div>';
}
export function testViewHTML(){
 var t=testById(S.tRun.id);
 if(!t||!t.guided) return {full:false,html:'<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Test not found</h1><p><button class="ta-btn" data-nav="baseline">Back to your baseline</button></p></div>'};
 var ph=S.tRun.phase;
 if(ph==='brief') return {full:false,html:testBriefHTML(t)};
 if(ph==='enter') return {full:false,html:testEnterHTML(t)};
 if(ph==='done') return {full:false,html:testDoneHTML(t)};
 return {full:true,html:testLiveHTML(t)};
}
export function baselinePageHTML(){
 var keys=keyTests(goalNames()), core=BASE_ORDER.filter(function(t){return !t.opt;}), nextT=BASE_ORDER.filter(function(t){return !latestEntry(t.id)&&!t.opt;})[0]||BASE_ORDER.filter(function(t){return !latestEntry(t.id);})[0];
 var rows=BASE_ORDER.map(function(t){
  var e=latestEntry(t.id), due=e&&weeksSince(e.date)>=4;
  return '<div style="padding:12px 0;border-bottom:1px solid var(--rule);display:flex;justify-content:space-between;align-items:center;gap:12px"><div style="min-width:0"><div style="font-weight:500">'+esc(t.name)+(t.opt?' <span class="ta-muted ta-body-sm">optional</span>':'')+'</div>'+
   '<div class="ta-muted ta-body-sm" style="margin-top:2px">'+(e?esc(fmtResult(t.id,e))+' \u00b7 '+esc(pgDate(e.date))+(due?' \u00b7 ready to retest':''):'Not done yet \u00b7 about '+t.mins+' min')+(keys[t.id]?' \u00b7 key for '+esc(keys[t.id]):'')+'</div></div>'+
   '<button class="ta-btn ta-btn--quiet" data-act="t-open" data-id="'+t.id+'">'+(e?'Retest':'Start')+'</button></div>';
 }).join('');
 var ins=baselineInsights(currentProfile());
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
export function safetySheetHTML(){
 return '<div class="ta-scrim" data-act="t-safety-close"></div><div class="ta-sheetwrap" style="max-width:560px"><div class="ta-sheet ta-enter" style="max-height:88vh;overflow:auto" role="dialog" aria-modal="true" aria-label="Before you test">'+
  '<h2 class="ta-title" style="margin:0 0 8px">Before you test</h2>'+
  '<p class="ta-body-sm" style="margin:0 0 8px">These tests are safe for most people. Please check with a doctor first if a doctor has told you that you have a heart condition or high blood pressure, if you get chest pain, or if you have lost your balance from dizziness or fainted in the past year.</p>'+
  '<p class="ta-body-sm" style="margin:0 0 8px">The standard self-check is the free PAR-Q+ questionnaire (7 questions). <a href="'+PARQ_URL+'" target="_blank" rel="noopener noreferrer">About the PAR-Q+ \u2197</a></p>'+
  '<p class="ta-body-sm" style="margin:0 0 8px">During any test, stop right away if you feel chest pain, dizziness, faintness, or unusual shortness of breath.</p>'+
  '<p class="ta-body-sm" style="margin:0 0 14px">Do the balance test next to a counter or wall. For the 12-minute test, choose walking if you are new to exercise, coming back after a break, or unsure.</p>'+
  '<div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="t-safety-close">Not now</button><button class="ta-btn ta-btn--commit" style="flex:1" data-act="t-safety-ok">I understand</button></div></div></div>';
}
