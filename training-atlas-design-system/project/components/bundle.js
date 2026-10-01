/* @ds-bundle: {"format":4,"namespace":"TrainingAtlas","components":[{"name":"enso"},{"name":"coverage"},{"name":"seal"}]} */
(function(){
var WORDS=["","Anecdotal","Emerging","Moderate","Strong","Very strong"];
function enso(score,size){size=size||64;var r=38,C=2*Math.PI*r,f=Math.max(0,Math.min(5,score))/5;
return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 100 100" role="img" aria-label="Evidence '+score+' of 5, '+WORDS[score]+'"><circle cx="50" cy="50" r="'+r+'" fill="none" stroke="var(--rule)" stroke-width="2"/><circle cx="50" cy="50" r="'+r+'" fill="none" stroke="var(--ink)" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(C*f*0.92)+' '+C+'" transform="rotate(-100 50 50)"/><text x="50" y="57" text-anchor="middle" font-family="DM Mono, monospace" font-size="17" fill="var(--ink)">'+score+'/5</text></svg>';}
function coverage(parts,size){size=size||140;var r=58,C=2*Math.PI*r,total=0,covered=0,a=-90,s='<svg width="'+size+'" height="'+size+'" viewBox="0 0 150 150" role="img" aria-label="Plan coverage">';
parts.forEach(function(p){total+=p.total;covered+=p.covered;});
parts.forEach(function(p){var span=360*p.total/total-4,cov=span*p.covered/p.total;
s+='<circle cx="75" cy="75" r="'+r+'" fill="none" stroke="var(--'+p.group+')" stroke-opacity=".22" stroke-width="12" stroke-dasharray="'+(C*span/360)+' '+C+'" transform="rotate('+a+' 75 75)"/>';
if(cov>0)s+='<circle cx="75" cy="75" r="'+r+'" fill="none" stroke="var(--'+p.group+')" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+(C*cov/360)+' '+C+'" transform="rotate('+a+' 75 75)"/>';a+=span+4;});
s+='<text x="75" y="80" text-anchor="middle" font-family="Shippori Mincho, serif" font-size="26" fill="var(--ink)">'+Math.round(100*covered/total)+'%</text></svg>';return s;}
function seal(text,stamping){return '<span class="ta-seal'+(stamping?' is-stamping':'')+'">'+(text||'in<br>plan')+'</span>';}
window.TrainingAtlas={enso:enso,coverage:coverage,seal:seal,evidenceWords:WORDS};
})();
