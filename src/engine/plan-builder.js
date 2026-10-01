import { S } from '../app/context.js';
import { loadPrefs } from '../app/data-access.js';
import { GOAL_FOCUS, byNo } from '../data/atlas.js';
import { LIB, LIBMAP } from '../data/library.js';
import { applyBaselineStrength, baselineProfile } from './baseline.js';
import { BLOCK_WEEKS, DAY_POS, GOAL_W, RANK_W, SECTIONS, SKILL_NAMES } from './constants.js';

/* ===== Draft plan / plan gate ===== */
export function rankWeights(n){ var ws=RANK_W.slice(0,n), sum=ws.reduce(function(a,x){return a+x;},0); return ws.map(function(x){return x/sum;}); }
export function starterPreview(goalNames,days){
 var goals=goalNames.length?goalNames.slice(0,5):['General physical preparedness'];
 var w=blendGoalW(goals), seq=sequence(counts(w,Math.max(1,Math.min(7,days||3)))), sc=seq.filter(function(t){return t==='strength';}).length, sA=0;
 var names=seq.map(function(t){ if(t==='strength'){ var nm=sc>1?'Strength '+(sA%2===0?'A':'B'):'Strength'; sA++; return nm; } return {cardio:'Cardio',mobility:'Mobility',skill:'Skill or sport'}[t]||t; });
 return {names:names,mix:w,goals:goals};
}
export const uid=()=>Math.random().toString(36).slice(2,10);
export function blendGoalW(goals){ const n=Math.max(1,goals.length); const ws=RANK_W.slice(0,n); const sum=ws.reduce((a,x)=>a+x,0); const norm=ws.map(x=>x/sum); const out={strength:0,cardio:0,mobility:0,skill:0}; goals.forEach((g,i)=>{ const w=GOAL_W[g]||GOAL_W['General physical preparedness']; Object.keys(w).forEach(k=>{ out[k]=(out[k]||0)+w[k]*norm[i]; }); }); return out; }
export function blendFocus(goals){ const out=[]; goals.forEach(g=>{ (GOAL_FOCUS[g]||[]).forEach(f=>{ if(!out.includes(f)) out.push(f); }); }); return out; }
export function avail(d){ const s=new Set((d&&d.equip&&d.equip.length)?d.equip:['Bodyweight']); s.add('Bodyweight'); return s; }
export function pickEx(pattern,sec,d,alt){
 const A=avail(d); const vet=d&&(d.exp==='steady'||d.exp==='vet');
 const pref=vet?['Barbell','Dumbbells','Kettlebell','Machines','Cables','Bodyweight','Resistance bands','Cardio machines (ergs)','Odd objects','Sled']:['Dumbbells','Kettlebell','Machines','Cables','Bodyweight','Resistance bands','Barbell','Cardio machines (ergs)','Odd objects','Sled'];
 const c=LIB.filter(x=>x.p===pattern&&(!sec||x.sec===sec)&&x.eq.some(e=>A.has(e)));
 const score=x=>Math.min(...x.eq.filter(e=>A.has(e)).map(e=>{ const i=pref.indexOf(e); return i<0?20:i; }));
 c.sort((a,b)=>score(a)-score(b));
 return c.length?c[Math.min(alt||0,c.length-1)]:null;
}

export function counts(w,n){ const keys=Object.keys(w); const raw=keys.map(k=>w[k]*n); const fl=raw.map(Math.floor); const rem=n-fl.reduce((a,b)=>a+b,0); const order=keys.map((k,i)=>[raw[i]-fl[i],i]).sort((a,b)=>b[0]-a[0]); for(let j=0;j<rem;j++) fl[order[j%order.length][1]]++; const out={}; keys.forEach((k,i)=>{out[k]=fl[i];}); if(n>=2&&(w.strength||0)>=.2&&!out.strength){ const big=keys.filter(k=>k!=='strength').sort((a,b)=>out[b]-out[a])[0]; out[big]--; out.strength=1; } if(n>=3&&(w.strength||0)>=.2&&out.strength<2){ const big=keys.filter(k=>k!=='strength'&&out[k]>0).sort((a,b)=>out[b]-out[a])[0]; if(big){ out[big]--; out.strength=2; } } return out; }
export function sequence(c){ const S=Array(c.strength||0).fill('strength'); const O=[]; const oth=['cardio','mobility','skill']; let more=true; while(more){ more=false; oth.forEach(k=>{ if((c[k]||0)>0){ O.push(k); c[k]--; more=true; } }); } const res=[]; while(S.length||O.length){ const last=res[res.length-1]; if(S.length&&last!=='strength') res.push(S.shift()); else if(O.length) res.push(O.shift()); else res.push(S.shift()); } return res; }
export function buildStrengthPlain(d,goal,mins,alt){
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

export function buildCardioPlain(d,mins,hard){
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

export function buildMobility(d,goal,mins){ const s=newSession({name:'Mobility',type:'mobility',int:'easy',min:mins}); s.items.warmup.push(newItem('cars')); const y=newItem('yogaflow'); y.reps=Math.max(10,mins-8)+' min'; s.items.main.push(y); if(['Longevity and healthspan','Rehabilitation and prehab','Cognitive longevity'].includes(goal)) s.items.acc.push(newItem('slbal')); s.items.cool.push(newItem('breathe')); return s; }
export function buildSkill(d,mins){ const L=(d&&d.likes)||[]; const k=Object.keys(SKILL_NAMES).find(x=>L.includes(x)); const name=k?SKILL_NAMES[k]:'Sport or skill practice'; const m=Math.max(mins||45,45); const s=newSession({name:name,type:'skill',int:'moderate',min:m}); const it=newItem(null,name); it.sets='1'; it.reps=m+' min'; s.items.main.push(it); return s; }
export function newSession(t){ const s={id:uid(),name:t.name||'Session',type:t.type||'strength',int:t.int||'moderate',min:t.min||0,format:t.format||'Straight sets',rx:t.rx||'',notes:'',items:{}}; SECTIONS.forEach(x=>{s.items[x.k]=[];}); return s; }
export function newItem(exId,name){ const ex=exId?LIBMAP[exId]:null; return {id:uid(),ex:ex?ex.id:null,name:ex?ex.n:(name||'Exercise'),sets:ex?String(ex.sets):'3',reps:ex?ex.reps:'',eff:ex?ex.eff:'',rest:ex?ex.rest:'',act:''}; }

export function buildPracticePlan(planNos){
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

export function lighten(s){
 var s2=JSON.parse(JSON.stringify(s));
 SECTIONS.forEach(function(sec){
  if(sec.k==='skill'||sec.k==='cond') return;
  s2.items[sec.k]=s2.items[sec.k].map(function(it){ var it2=Object.assign({},it); var n=parseInt(it2.sets,10); if(!isNaN(n)&&n>2) it2.sets='2'; return it2; }).filter(function(it,i){ return sec.k!=='acc'||i===0; });
 });
 s2.min=Math.round((s2.min||30)*0.7);
 s2.name=s.name+', light';
 return s2;
}

/* ----- suggestions and guardrails (notes only, never blocks) ----- */
export function suggestSession(type,pp){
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
export function buildStrength(d,goal,mins,alt){ return applyBaselineStrength(buildStrengthPlain(d,goal,mins,alt),baselineProfile()); }
export function buildCardio(d,mins,hard){ var p=baselineProfile(); if(p.cardio&&!hard&&(!d||!(d.likes||[]).length)){ d=Object.assign({},d||{},{likes:[p.cardio==='run'?'Running':'Walking or hiking']}); } return buildCardioPlain(d,mins,hard); }
