import { isPlanned } from '../app/data-access.js';
import { entryHooksHTML } from '../app/entry-hooks.js';
import { esc } from '../app/html.js';
import { CHANGE_IT, Q_META, TIER_TO_WORD, catLabel } from './labels.js';
import { GOAL_FOCUS, GOAL_HOW, PLATES, byNo } from '../data/atlas.js';
import { WORDS, enso } from '../design/motifs.js';

/* ===== Entry page ===== */
export function relatedGoalsFor(p){
 if(p.group==='what'){
  return PLATES.filter(function(w){return w.group==='why' && (GOAL_FOCUS[w.name]||[]).indexOf(p.name)>-1;});
 }
 if(p.group==='how'){
  return PLATES.filter(function(w){return w.group==='why' && (GOAL_HOW[w.name]||[]).indexOf(p.name)>-1;});
 }
 return [];
}
export function relatedTraditionsFor(p){
 if(p.group==='where') return [];
 var qualWords=[p.name.toLowerCase()];
 return PLATES.filter(function(w){ return w.group==='where' && w.qual && qualWords.some(function(q){return (w.qual||'').toLowerCase().indexOf(q)>-1;}); });
}
export function evidencePanelHTML(p){
 var ring=p.ring, word=WORDS[ring]||TIER_TO_WORD[ring];
 var change=CHANGE_IT[ring]||'Not yet drafted for this rating.';
 return '<div class="ta-evidence"><div>'+enso(ring,64)+'</div><div><div class="ta-evidence__word">'+esc(word)+'</div><dl>'+
  '<div><dt>Why this rating</dt><dd>'+esc(p.conf||'')+'</dd></div>'+
  '<div><dt>What would change it</dt><dd>'+esc(change)+'</dd></div>'+
  '<div><dt class="ta-data" style="font-size:11px">Sources: not yet catalogued \u00b7 not yet reviewed</dt></div>'+
  '</dl></div></div>';
}
export function entryHTML(no){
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
  entryHooksHTML(p)+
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
