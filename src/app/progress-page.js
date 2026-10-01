import { allTests, ppLoad, testById, testEntries, testUnit } from './data-access.js';
import { esc, pgDate, sparkHTML, todayStr } from './html.js';
import { BASE_ORDER, healthLine, howText, variantLabel } from '../engine/baseline.js';
import { entryVariant, exDelta, exerciseHistory, fmtNum, fmtTop, signedNum, testDelta, weeksSince } from '../engine/progress.js';

export function liftRowHTML(h,opts){
 var pts=h.points, first=pts[0], last=pts[pts.length-1], dl=exDelta(pts);
 var useLoad=pts.some(function(q){return q.top.load>0;});
 var vals=pts.map(function(q){return useLoad?(q.top.load||0):(q.top.reps||0);});
 var label=h.name+' top set over '+pts.length+' sessions: '+fmtTop(first.top)+' to '+fmtTop(last.top);
 return '<div style="padding:12px 0;border-bottom:1px solid var(--rule)"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div style="min-width:0"><div style="font-weight:500">'+esc(h.name)+'</div>'+
  (pts.length>1?'<div class="ta-data" style="font-size:15px;margin-top:4px">'+esc(fmtTop(first.top))+' \u2192 '+esc(fmtTop(last.top))+(dl?' <span class="ta-muted">('+esc(dl)+')</span>':'')+'</div><div class="ta-muted ta-body-sm" style="margin-top:2px">'+esc(pgDate(first.date))+' to '+esc(pgDate(last.date))+' \u00b7 '+pts.length+' sessions</div>':
   '<div class="ta-data" style="font-size:15px;margin-top:4px">'+esc(fmtTop(first.top))+'</div><div class="ta-muted ta-body-sm" style="margin-top:2px">Logged once, on '+esc(pgDate(first.date))+'. Do it again to see change.</div>')+'</div>'+
  sparkHTML(vals,label)+'</div></div>';
}
export function testRowHTML(t){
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
export function progressHTML(){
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
export var mSheet={open:false,mode:'add',test:null,delId:null,delTest:null,err:'',variant:null,pass:null};
export function measureSheetHTML(){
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
export function blockEvidenceHTML(pp,blk){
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
export function fmtResult(tid,e){
 if(!e) return '';
 var t=testById(tid), ev=entryVariant(e), v=t&&t.variants&&ev!=='std'?' \u00b7 '+variantLabel(t,ev):'';
 if(tid==='whtr') return fmtNum(e.value)+(e.extra?' (waist '+fmtNum(e.extra.waist)+' '+e.extra.unit+', height '+fmtNum(e.extra.height)+' '+e.extra.unit+')':'');
 if(tid==='single-leg') return fmtNum(e.value)+' seconds'+(e.leg?' on the '+e.leg+' leg':'')+(e.pass!=null?(e.pass?', 10-second hold: yes':', 10-second hold: not yet'):'');
 return fmtNum(e.value)+' '+e.unit+v;
}
