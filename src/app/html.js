/* ===== Tile / plate rendering ===== */
export function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }

/* A short message. Given undo (a function), it also shows an Undo button and stays a little longer. */
export function toast(msg,undo){
 var box=document.getElementById('toast-root');
 var t=document.createElement('div');
 t.className='ta-panel ta-body-sm';
 t.style.cssText='position:fixed;left:50%;bottom:80px;transform:translateX(-50%);z-index:40;padding:10px 16px;box-shadow:var(--shadow-sheet)';
 if(undo){
  var b=document.createElement('button');
  b.className='ta-btn ta-btn--text'; b.setAttribute('data-toast-undo',''); b.textContent='Undo';
  b.addEventListener('click',function(){ t.remove(); undo(); });
  t.appendChild(document.createTextNode(msg+' ')); t.appendChild(b);
 } else t.textContent=msg;
 box.appendChild(t);
 setTimeout(function(){t.remove();},undo?6000:2600);
}

/* ----- session sheet ----- */
export function chipRow(list,act,cur,extra){ return list.map(function(o){ return '<button class="ta-lens" data-act="'+act+'" data-v="'+o[0]+'" aria-pressed="'+(String(cur)===String(o[0]))+'">'+esc(o[1])+'</button>'; }).join(''); }
export function fieldHTML(label,attr,val){ return '<label class="ta-body-sm ta-muted" style="display:flex;flex-direction:column;gap:3px;min-width:0">'+label+'<input class="ta-in" '+attr+' value="'+esc(val)+'"></label>'; }

/* ----- the page ----- */
export function pctTxt(v){ return Math.round(v*100)+'%'; }
export function todayStr(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
export function pgDate(str){ var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(str||''); if(!m) return ''; var d=new Date(+m[1],+m[2]-1,+m[3]), same=d.getFullYear()===new Date().getFullYear(); return d.toLocaleDateString(undefined,same?{month:'short',day:'numeric'}:{month:'short',day:'numeric',year:'numeric'}); }
export function sparkHTML(vals,label){
 if(vals.length<2) return '';
 var w=96,h=24,mn=Math.min.apply(null,vals),mx=Math.max.apply(null,vals),rg=mx-mn;
 var pts=vals.map(function(v,i){ return [(2+(i/(vals.length-1))*(w-4)).toFixed(1),(rg?(h-3-((v-mn)/rg)*(h-6)):h/2).toFixed(1)]; });
 var lp=pts[pts.length-1];
 return '<svg viewBox="0 0 96 24" width="96" height="24" role="img" aria-label="'+esc(label)+'" style="flex:none"><polyline points="'+pts.map(function(q){return q.join(',');}).join(' ')+'" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="'+lp[0]+'" cy="'+lp[1]+'" r="2.2" fill="var(--ink)"/></svg>';
}
export function setTxt(id,v){ var el=document.getElementById(id); if(el&&el.textContent!==v) el.textContent=v; }
export function fmtClock(ms){ var sec=Math.max(0,Math.ceil(ms/1000)); return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'); }
