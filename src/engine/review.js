import { S } from '../app/context.js';
import { hasPrefs, loadDismissed, loadPrefs, planEquipSet } from '../app/data-access.js';
import { GOAL_FOCUS, byNo } from '../data/atlas.js';
import { LIB, LIBMAP } from '../data/library.js';
import { HARD_MSG, RANK_W, SECTIONS } from './constants.js';
import { blendGoalW, newItem, suggestSession } from './plan-builder.js';
import { isPlaced, isRot, itemCount, perWeek, placeSession, rotAdd, rotIds, setsOf, whereIs } from './schedule.js';

export function sessionNotes(pp,s){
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

/* ===== Review: score, dose gauges, suggestions, expected results, report ===== */
export var DOSE=[
 {k:'cardio',label:'Aerobic minutes',unit:'moderate-equivalent minutes a week',min:75,lo:150,hi:300,up:300,max:450,dom:'cardio',src:'WHO 2020 physical activity guidelines',note:'Moderate effort counts as is, hard counts double, and easy counts half. Any amount helps. The guideline is at least 150 moderate minutes a week, and health returns flatten past about 300.'},
 {k:'strength',label:'Strength sessions',unit:'a week',min:1,lo:2,hi:3,up:4,max:6,dom:'strength',src:'Working range, to be confirmed in the evidence review',note:'One session a week maintains strength. Two or three keep it improving. The upper value of four is a working number, not a research finding.'},
 {k:'legs',label:'Leg sets',unit:'hard sets a week',min:4,lo:10,hi:20,up:20,max:32,dom:'strength',src:'Working range, to be confirmed in the evidence review',note:'Squats, lunges, and hinges, sets stopped about 3 reps short of failure or harder. About 4 a week starts to work, 10 to 20 is the sweet spot, and past about 20 gains shrink while recovery costs rise.'},
 {k:'push',label:'Push sets',unit:'hard sets a week',min:4,lo:10,hi:20,up:20,max:32,dom:'strength',src:'Working range, to be confirmed in the evidence review',note:'Chest, shoulders, and triceps. Sweet spot around 10 to 20 hard sets a week.'},
 {k:'pull',label:'Pull sets',unit:'hard sets a week',min:4,lo:10,hi:20,up:20,max:32,dom:'strength',src:'Working range, to be confirmed in the evidence review',note:'Back and biceps. Sweet spot around 10 to 20 hard sets a week.'},
 {k:'hard',label:'Hard sessions',unit:'a week',min:1,lo:1,hi:2,up:3,max:5,dom:null,src:'Working range, to be confirmed in the evidence review',note:'One or two hard sessions drive most fitness gains. Past three, recovery is usually the limit.'}];
export var SET_GROUP={squat:'Legs',single:'Legs',hinge:'Legs',push:'Push',pull:'Pull'};
export var SKILLQ=['Co-regulation','Team coordination','Movement vocabulary','Motor learning speed'];
export var PART_W={coverage:.35,dose:.25,balance:.20,fit:.20};
export function isHardSet(it){ var e=it.eff||''; var m=/(\d+)\s*reps?\s*left/i.exec(e); if(m) return +m[1]<=3; return !/easy/i.test(e); }
export function reviewMetrics(pp){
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
export function qualCover(m,q){ if(SKILLQ.indexOf(q)>-1) return m.skill>0?1:0; return Math.min(1,(m.qual[q]||0)/3); }
export function gaugeScore(v,g){
 if(v<=0) return 0;
 if(v<g.min) return .6*v/g.min;
 if(g.lo>g.min&&v<g.lo) return .6+.4*(v-g.min)/(g.lo-g.min);
 if(v<=g.hi) return 1;
 if(v<=g.up) return 1-.2*(v-g.hi)/Math.max(1,g.up-g.hi);
 return Math.max(.5,.8-.3*(v-g.up)/g.up);
}
export function gaugeStatus(v,g){
 if(v<=0) return 'None this week';
 if(v<g.min) return 'Below the minimum';
 if(v<g.lo) return 'Above the minimum, still building';
 if(v<=g.hi) return 'In the sweet spot';
 if(v<=g.up) return 'Above the sweet spot';
 return 'Past the useful limit';
}
export function reviewGoals(){
 var names=S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='why';}).map(function(p){return p.name;});
 var defaulted=!names.length; if(defaulted) names=['General physical preparedness'];
 return {names:names.slice(0,5),defaulted:defaulted,extra:Math.max(0,names.length-5)};
}
export function reviewCompute(pp){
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
export function bestDayFor(pp,int){
 var best=0,bs=1e9;
 for(var i=0;i<7;i++){
  var n=(pp.days[i]||[]).length;
  var adj=[(i+1)%7,(i+6)%7].some(function(j){return (pp.days[j]||[]).some(function(id){return pp.sessions[id]&&pp.sessions[id].int==='hard';});});
  var sc=n*10+(int==='hard'&&adj?20:0)+((pp.days[i]||[]).some(function(id){return pp.sessions[id]&&pp.sessions[id].int==='hard';})&&int==='hard'?20:0);
  if(sc<bs){ bs=sc; best=i; }
 }
 return best;
}
export function exForGroup(pp,group){
 var pats={Legs:['squat','single','hinge'],Push:['push'],Pull:['pull']}[group], A=planEquipSet(), used={};
 Object.keys(pp.sessions).forEach(function(id){ SECTIONS.forEach(function(sc){ pp.sessions[id].items[sc.k].forEach(function(it){ if(it.ex) used[it.ex]=1; }); }); });
 var c=LIB.filter(function(x){return pats.indexOf(x.p)>-1&&(x.sec==='main'||x.sec==='acc')&&x.eq.some(function(e){return A.has(e);});});
 return c.filter(function(x){return !used[x.id];})[0]||c[0]||null;
}
export function strengthTarget(pp){
 var ids=Object.keys(pp.sessions).filter(function(id){return pp.sessions[id].type==='strength';});
 ids.sort(function(a,b){return (isPlaced(pp,a)?0:1)-(isPlaced(pp,b)?0:1);});
 return ids[0]||null;
}
export function buildSuggestions(pp){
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
export var OUTCOMES=[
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
export var OUT_GROUPS=['In the first weeks','In one to three months','Over months and years'];
export function reviewOutcomes(rv){
 var m=rv.m, mm={cov:function(q){return qualCover(m,q);},modEq:m.cardioEq,str:m.strength,legs:m.sets.Legs,push:m.sets.Push,pull:m.sets.Pull};
 var G=new Set(rv.goals.map(function(g){return g.name;}));
 return OUTCOMES.filter(function(o){ return o.when(mm,G); });
}
export function reviewConfidence(){
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 if(!plates.length) return {level:'Moderate',reasons:[],none:true};
 var val=function(t){return t==='high'?2:(t==='moderate'?1:0);}, sum=0, wsum=0, gi=0;
 plates.forEach(function(p){ var w=1; if(p.group==='why'){ w=gi===0?3:2; gi++; } sum+=val(p.tier)*w; wsum+=w; });
 var avg=sum/wsum, level=avg>=1.6?'High':(avg>=1.0?'Moderate':'Low');
 var reasons=plates.filter(function(p){return p.tier!=='high';}).sort(function(a,b){return val(a.tier)-val(b.tier);}).slice(0,4).map(function(p){return {name:p.name,tier:p.tier,text:p.conf};});
 return {level:level,reasons:reasons};
}
