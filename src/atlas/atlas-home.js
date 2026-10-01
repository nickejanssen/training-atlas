import { S } from '../app/context.js';
import { isPlanned } from '../app/data-access.js';
import { esc } from '../app/html.js';
import { Q_META, catLabel } from './labels.js';
import { GOAL_FOCUS, GOAL_HOW, PLATES } from '../data/atlas.js';

/* ===== Category grouping for a group (what/how/why/where), built from real data ===== */
export function categoriesFor(group){
 var plates=PLATES.filter(function(p){return p.group===group;});
 var order=[],byCat={};
 plates.forEach(function(p){ var c=catLabel(p); if(!byCat[c]){byCat[c]=[];order.push(c);} byCat[c].push(p); });
 return order.map(function(c){return {label:c,plates:byCat[c]};});
}

/* ===== Suggestion logic =====
   GOAL_FOCUS maps a goal (why) to what-side qualities (existing data).
   GOAL_HOW maps a goal (why) to how-side methods (authored for this rebuild; first draft, needs review). */
export function suggestedNamesForLens(lensGoalName){
 if(!lensGoalName) return [];
 return (GOAL_FOCUS[lensGoalName]||[]).concat(GOAL_HOW[lensGoalName]||[]);
}
export function tileHTML(p,opts){
 opts=opts||{};
 var planned=isPlanned(p.no);
 var suggested=!planned && opts.suggested && opts.suggested.indexOf(p.name)>-1;
 var dim=opts.dim;
 var label=p.no+', '+p.name+(planned?', in your plan':suggested?', suggested':'');
 return '<button class="ta-tile'+(planned?' is-planned':'')+(suggested?' is-suggested':'')+(dim?' is-dim':'')+'" data-group="'+p.group+'" data-open="'+p.no+'" aria-label="'+esc(label)+'"><span class="ta-tile__no">'+p.no+'</span>'+esc(p.name)+'<span class="ta-tile__mark"></span></button>';
}

/* ===== Search / lens filtering (dim, never remove; matches spec exactly) ===== */
export function matches(p,q){ if(!q) return true; q=q.toLowerCase(); return p.name.toLowerCase().indexOf(q)>-1 || p.no.indexOf(q)>-1; }

/* ===== Atlas table (desktop/tablet: 4 columns; phone: tabs, one active column) ===== */
export var atlasState={ q:'', lens:'', tab:'what', shown:{} };
export function colHTML(group,active){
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
export function atlasTableHTML(){
 return ['what','how','why','where'].map(function(g){return colHTML(g,g===atlasState.tab);}).join('');
}
export function lensListHTML(){
 var lenses=PLATES.filter(function(p){return p.group==='why';}).map(function(p){return p.name;});
 var all=['All'].concat(lenses);
 return all.map(function(name){
  var isAll=name==='All';
  var pressed=isAll?!atlasState.lens:atlasState.lens===name;
  return '<button class="ta-lens" data-lens="'+esc(isAll?'':name)+'" aria-pressed="'+pressed+'">'+esc(name)+'</button>';
 }).join('');
}

/* Header / nav: see boot.js (headerHTML/navHTML), defined after Today/Plan/Gym are available. */

/* ===== Atlas Home (desktop hero + phone goal question, same data) ===== */
export function atlasHomeHTML(){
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
