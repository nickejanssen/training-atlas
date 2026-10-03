/* Shared harness for the legacy-style jsdom suites.
   Each suite boots a fresh window per scenario, drives the UI through data-act / data-nav hooks,
   and asserts on rendered text and on stored data. Usage: node tests/legacy/<suite>.js [path-to-app.html] */
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const APP=process.argv[2]||path.join(__dirname,'..','..','legacy','training-atlas-redesign.html');
const html=fs.readFileSync(APP,'utf8');
let fails=0,passes=0;
/* One shared app clock for every window in a run: it starts on Monday 10:00 of the current week
   and then runs at real speed, so a plan made in one window is never in the future for the next. */
const PIN_OFF=(()=>{const now=new Date();const mon=new Date(now);mon.setDate(now.getDate()-((now.getDay()+6)%7));mon.setHours(10,0,0,0);return mon.getTime()-Date.now();})();
function ok(name,cond){ console.log((cond?'pass':'FAIL')+': '+name); if(cond) passes++; else fails++; }
/* boot(store, hash, opts)
   store: plain object seeded into localStorage before the app runs.
   opts.noStorage: localStorage throws, so the app falls back to memory.
   opts.realClock: do not pin the clock. By default the app clock starts on Monday 10:00 of the
   current week so weekday-dependent screens are stable; add to w.__shift to move time forward. */
/* Once storage lives in records, tests keep using w.localStorage for ta2- keys: route those calls to the app. */
function route(w){
 if(!w.__ta||!w.__ta.legacy||w.__routed) return;
 w.__routed=true;
 const L=w.__ta.legacy,managed=new Set(L.keys().filter(k=>k!=='ta2-theme')),P=w.Storage.prototype,g=P.getItem,s=P.setItem,r=P.removeItem;
 P.getItem=function(k){return managed.has(k)?L.getItem(k):g.call(this,k);};
 P.setItem=function(k,v){if(managed.has(k)){L.setItem(k,v);return;}s.call(this,k,v);};
 P.removeItem=function(k){if(managed.has(k)){L.removeItem(k);return;}r.call(this,k);};
 w.__raw={getItem:k=>g.call(w.localStorage,k)};
}
/* With IndexedDB the app starts a moment after the page loads. Resolves once it has. */
function ready(w){return new Promise((resolve,reject)=>{const t0=Date.now();(function poll(){if(w.__ta){route(w);resolve(w);}else if(Date.now()-t0>5000)reject(new Error('app did not start'));else setTimeout(poll,5);})();});}
function boot(store,hash,opts){
 opts=opts||{};
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'+(hash?'#'+hash:''),
  beforeParse(w){
   w.scrollTo=()=>{};w.__printed=0;w.print=()=>{w.__printed++;};
   w.matchMedia=()=>({matches:false,addListener(){},addEventListener(){}});
   const RD=w.Date;const OFF=opts.realClock?0:PIN_OFF;
   w.__shift=0;
   class FD extends RD{constructor(...a){ if(a.length) super(...a); else super(RD.now()+OFF+w.__shift);} static now(){return RD.now()+OFF+w.__shift;}}
   w.Date=FD;
   w.__wake=0;Object.defineProperty(w.navigator,'wakeLock',{value:{request(){w.__wake++;return Promise.resolve({release(){}});}}});
   w.__vib=0;w.navigator.vibrate=()=>{w.__vib++;return true;};
   w.__clip=[];Object.defineProperty(w.navigator,'clipboard',{value:{writeText(t){w.__clip.push(t);return Promise.resolve();}}});
   w.URL.createObjectURL=()=>'blob:x';w.URL.revokeObjectURL=()=>{};w.__downloads=[];w.HTMLAnchorElement.prototype.click=function(){w.__downloads.push(this.download||this.href);};
   if(opts.idb) w.indexedDB=opts.idb;
   if(opts.noStorage){Object.defineProperty(w,'localStorage',{configurable:true,get(){throw new Error('storage blocked');}});}
   else if(store){for(const k in store)w.localStorage.setItem(k,store[k]);}
   w.__errs=[];w.addEventListener('error',e=>w.__errs.push(e.message));
  }});
 const w=dom.window;route(w);
 return w;
}
const $=(w,s)=>w.document.querySelector(s);
const $$=(w,s)=>[...w.document.querySelectorAll(s)];
const has=(w,s)=>!!$(w,s);
function click(w,s){const el=typeof s==='string'?$(w,s):s;if(!el)throw new Error('missing '+s);el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));}
function change(w,s,v){const el=typeof s==='string'?$(w,s):s;if(!el)throw new Error('missing '+s);el.value=String(v);el.dispatchEvent(new w.Event('change',{bubbles:true}));}
function input(w,s,v){const el=typeof s==='string'?$(w,s):s;if(!el)throw new Error('missing '+s);el.value=String(v);el.dispatchEvent(new w.Event('input',{bubbles:true}));}
function key(w,k,target){(target||w.document).dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true}));}
const txt=w=>w.document.getElementById('app').textContent;
const sheetT=w=>$(w,'#sheet-root').textContent;
const toastT=w=>$(w,'#toast-root').textContent;
const go=(w,h)=>{w.location.hash=h;w.eval('render()');};
const dump=w=>{const o={};const keys=w.__ta&&w.__ta.legacy?w.__ta.legacy.keys():Array.from({length:w.localStorage.length},(_,i)=>w.localStorage.key(i));for(const k of keys){const v=w.localStorage.getItem(k);if(v!==null)o[k]=v;}return o;};
/* Read-back helpers. When storage moves off localStorage only these two change. */
const PP=w=>JSON.parse(w.localStorage.getItem('ta2-practice-plan'));
const TS=w=>JSON.parse(w.localStorage.getItem('ta2-tests')||'{"custom":[],"entries":[]}');
const PLANNOS=w=>JSON.parse(w.localStorage.getItem('ta2-draft-plan')||'[]');
const KV=(w,k)=>w.localStorage.getItem(k);
const DAY=86400000;
/* Walk the describe flow and save the plan. Default text gives 3 days, 45 minutes, bodyweight. */
function makePlan(w,text){
 go(w,'start');click(w,'[data-act="start-describe"]');
 $(w,'#describe-text').value=text||'build muscle and improve mobility, 3 days a week, 45 minutes, bodyweight';
 click(w,'[data-act="describe-go"]');click(w,'[data-act="opengate"]');click(w,'[data-act="commitgate"]');
}
const strengthIds=w=>Object.values(PP(w).sessions).filter(s=>s.type==='strength').map(s=>s.id);
function finish(wins){
 ok('no runtime errors',(wins||[]).every(z=>z.__errs.length===0));
 console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
}
/* A saved plan with exactly the sessions given, for suites that need known contents.
   rows are [exerciseId, name, sets, reps, effort, rest]. days maps a weekday index (0 = Monday) to session ids. */
const seedItem=(sid,i,r)=>({id:sid+'-'+i,ex:r[0],name:r[1],sets:String(r[2]),reps:r[3]||'',eff:r[4]||'',rest:r[5]||'',act:''});
function seedSession(id,name,type,parts,extra){
 const items={warmup:[],skill:[],main:[],acc:[],cond:[],cool:[]};let i=0;
 for(const k of Object.keys(parts||{})) items[k]=parts[k].map(r=>seedItem(id,i++,r));
 return Object.assign({id,name,type,int:'moderate',min:40,format:'Straight sets',rx:'',notes:'',items,plates:[]},extra||{});
}
function seedPlan(sessions,days,extra){
 const mon=new Date();mon.setDate(mon.getDate()-((mon.getDay()+6)%7));mon.setHours(9,0,0,0);
 const map={};sessions.forEach(s=>{map[s.id]=s;});
 const d={0:[],1:[],2:[],3:[],4:[],5:[],6:[]};for(const k of Object.keys(days)) d[k]=days[k];
 return {'ta2-draft-plan':'["204"]','ta2-committed':'1','ta2-plan-prefs':'{"days":2,"minutes":40}','ta2-lens-chosen':'1','ta2-start-choice':'1',
  'ta2-practice-plan':JSON.stringify(Object.assign({createdAt:mon.toISOString(),weeks:8,days:d,sessions:map,tray:[],log:[],mode:'week',block:1},extra||{}))};
}
/* The hand-counted plan used by the load suites: see tests/unit/load.test.js for the count. */
function handPlan(){
 const A=seedSession('A','Strength A','strength',{main:[['goblet','Goblet squat',3,'8-12','Hard','90 s'],['pushup','Push-up',3,'8-15','Hard','90 s'],['dbrow','One-arm dumbbell row',3,'8-12 each','Hard','90 s']],acc:[['plank','Plank',3,'30-45 s','','45 s'],['curl','Biceps curl',2,'10-15','Hard','60 s']]});
 const B=seedSession('B','Strength B','strength',{main:[['rdl','Romanian deadlift',3,'8-10','Hard','2 min'],['ohp','Overhead press',3,'5-8','Hard','2 min'],['pullup','Pull-up',3,'3-8','Hard','2 min']],acc:[['calf','Calf raise',3,'12-20','Hard','60 s']]});
 return seedPlan([A,B],{0:['A'],3:['B']});
}
module.exports={boot,ready,ok,$,$$,has,click,change,input,key,txt,sheetT,toastT,go,dump,PP,TS,PLANNOS,KV,DAY,makePlan,strengthIds,seedSession,seedPlan,handPlan,finish,html};
