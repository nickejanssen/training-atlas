import { SECTIONS } from './constants.js';

export function weekNumber(pp){ var created=new Date(pp.createdAt); var days=Math.floor((Date.now()-created.getTime())/86400000); return Math.min(pp.weeks, Math.floor(days/7)+1); }
export function todayIndex(){ var js=new Date().getDay(); return js===0?6:js-1; }
export function itemCount(s){ return SECTIONS.reduce(function(a,sec){return a+s.items[sec.k].length;},0); }
export function flatItems(s){ var out=[]; SECTIONS.forEach(function(sec){ s.items[sec.k].forEach(function(it){ out.push({item:it,sec:sec.k}); }); }); return out; }
export function restSeconds(rest){ if(!rest) return 60; var m=rest.match(/(\d+)\s*min/); if(m) return (+m[1])*60; var s=rest.match(/(\d+)\s*s/); if(s) return +s[1]; return 60; }
export function setsOf(it){ var n=parseInt(it.sets,10); return isNaN(n)?1:n; }

/* ===== Today ===== */
export function nextSessionForToday(pp){
 if(isRot(pp)){ var ri=rotIds(pp); if(!ri.length) return null; return {id:ri[(pp.cursor||0)%ri.length],dayIdx:-1}; }
 var t=todayIndex();
 var ids=pp.days[t];
 if(ids&&ids.length) return {id:ids[0],dayIdx:t};
 for(var i=1;i<=7;i++){ var idx=(t+i)%7; if(pp.days[idx]&&pp.days[idx].length) return {id:pp.days[idx][0],dayIdx:idx}; }
 return null;
}
export function isDoneThisWeek(pp,dayIdx){
 var wk=weekNumber(pp);
 return pp.log.some(function(l){ return l.dayIdx===dayIdx && l.week===wk && (l.block||1)===(pp.block||1); });
}
export function isRot(pp){ return !!pp&&pp.mode==='rotation'; }
export function rotIds(pp){ return (pp.cycle||[]).filter(function(id){return pp.sessions[id];}); }
export function perWeek(pp){ var n=+pp.perWeek; if(!n||n<1) n=Math.max(1,Math.min(7,rotIds(pp).length||3)); return Math.min(7,Math.round(n)); }
export function rotAdd(pp,id){ pp.cycle=pp.cycle||[]; if(pp.cycle.indexOf(id)<0) pp.cycle.push(id); }
export function rotRemove(pp,id){ pp.cycle=(pp.cycle||[]).filter(function(x){return x!==id;}); if((pp.cursor||0)>=rotIds(pp).length) pp.cursor=0; }
export function weekStartMs(){ var d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-((d.getDay()+6)%7)); return d.getTime(); }
export function doneThisCalWeek(pp){ var t0=weekStartMs(); return pp.log.filter(function(l){ return (l.block||1)===(pp.block||1)&&new Date(l.date).getTime()>=t0; }).length; }
export function isPlaced(pp,id){ return isRot(pp)?(pp.cycle||[]).indexOf(id)>-1:whereIs(pp,id)>=0; }
export function whereIs(pp,id){ for(var i=0;i<7;i++){ if((pp.days[i]||[]).indexOf(id)>-1) return i; } return (pp.tray||[]).indexOf(id)>-1?-1:-2; }
export function detach(pp,id){ for(var i=0;i<7;i++){ pp.days[i]=(pp.days[i]||[]).filter(function(x){return x!==id;}); } pp.tray=(pp.tray||[]).filter(function(x){return x!==id;}); }
export function placeSession(pp,id,where){ detach(pp,id); if(where>=0&&where<=6){ pp.days[where]=pp.days[where]||[]; pp.days[where].push(id); } else { pp.tray=pp.tray||[]; pp.tray.push(id); } }
export function findItem(s,id){ for(var i=0;i<SECTIONS.length;i++){ var arr=s.items[SECTIONS[i].k]; for(var j=0;j<arr.length;j++){ if(arr[j].id===id) return {arr:arr,idx:j,item:arr[j]}; } } return null; }
