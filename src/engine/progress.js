export function entryVariant(e){ if(e.variant) return e.variant; return e.test==='pushups'?'legacy':'std'; }
export function fmtNum(v){ return String(Math.round(v*100)/100); }
export function signedNum(d){ return (d>0?'+':'')+fmtNum(d); }
export function testDelta(es){
 if(!es.length) return null; var last=es[es.length-1], lv=entryVariant(last), same=es.filter(function(e){return e.unit===last.unit&&entryVariant(e)===lv;});
 if(same.length<2) return {single:true,last:last,mixed:es.length>same.length};
 var first=same[0]; return {first:first,last:last,d:Math.round((last.value-first.value)*100)/100,mixed:es.length>same.length};
}
export function weeksSince(str){ var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(str||''); if(!m) return 0; return Math.floor((Date.now()-new Date(+m[1],+m[2]-1,+m[3]).getTime())/(7*86400000)); }
export function topSet(sets){ var best=null; sets.forEach(function(x){ var v=[(x.load||0),(x.reps||0)]; if(!best||v[0]>best.v[0]||(v[0]===best.v[0]&&v[1]>best.v[1])) best={x:x,v:v}; }); return best?best.x:null; }
export function exerciseHistory(pp,blockOnly){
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
export function fmtTop(x){ return (x.load?x.load+' '+(x.unit||'lb')+' \u00d7 ':'')+(x.reps==null?'?':x.reps); }
export function exDelta(pts){
 if(pts.length<2) return null; var a=pts[0].top, z=pts[pts.length-1].top;
 if(a.load&&z.load&&a.unit===z.unit){ var d=Math.round((z.load-a.load)*100)/100; return d===0?'no change in load':signedNum(d)+' '+z.unit; }
 if(!a.load&&!z.load&&a.reps!=null&&z.reps!=null){ var r=z.reps-a.reps; return r===0?'no change in reps':signedNum(r)+' reps'; }
 return null;
}

/* ===== Session summary ===== */
export function groupSets(sets){ var out=[],idx={}; sets.forEach(function(x){ if(idx[x.key]===undefined){ idx[x.key]=out.length; out.push({key:x.key,name:x.name,kind:x.kind,sets:[]}); } out[idx[x.key]].sets.push(x); }); return out; }
export function fmtSet(x){ if(x.kind==='time') return 'done'; var r=(x.reps==null?'?':x.reps); return (x.load?x.load+' '+(x.unit||'lb')+' \u00d7 ':'')+r; }
