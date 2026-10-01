/* One-time capture, run against the ORIGINAL single file before the peel:
     node tests/legacy/capture-golden.js training-atlas-redesign.html
   It records what the app's logic returns today for a set of plans, so that after the logic moves into
   src/engine the unit tests can require exactly the same answers. Output: tests/fixtures/golden.json */
const {boot,go,click,$,PP,PLANNOS,KV,makePlan}=require('./harness.js');
const fs=require('fs');const path=require('path');
const NICO=JSON.parse(fs.readFileSync(path.join(__dirname,'..','fixtures','nico-backup-2026-09-30.json'),'utf8')).data;
const J=(w,expr)=>JSON.parse(w.eval('JSON.stringify('+expr+')'));
const describe=(w,text)=>{go(w,'start');click(w,'[data-act="start-describe"]');$(w,'#describe-text').value=text;click(w,'[data-act="describe-go"]');click(w,'[data-act="opengate"]');click(w,'[data-act="commitgate"]');};
const edit=(w,fn)=>{const pp=PP(w);fn(pp);w.localStorage.setItem('ta2-practice-plan',JSON.stringify(pp));w.eval('render()');};

function reviewCase(name,w){
 return {name,
  input:{pp:PP(w),planNos:PLANNOS(w),goalNames:J(w,'goalPlates().map(function(p){return p.name;})'),
   prefs:KV(w,'ta2-plan-prefs')?JSON.parse(KV(w,'ta2-plan-prefs')):null,dismissed:JSON.parse(KV(w,'ta2-dismissed')||'[]'),
   equipment:J(w,'Array.from(planEquipSet())')},
  output:{
   review:J(w,'(function(){var r=reviewCompute(ppLoad());return {score:r.score,parts:r.parts.map(function(p){return {k:p.k,weight:p.weight,value:p.value,lines:p.lines};}),gauges:r.gauges.map(function(g){return {k:g.k,v:g.v,s:g.s,status:g.status,applies:g.applies};}),goals:r.goals,goalInfo:r.goalInfo,m:r.m};})()'),
   suggestions:J(w,'buildSuggestions(ppLoad()).map(function(s){return {key:s.key,title:s.title,why:s.why,delta:s.delta,canApply:!!s.apply};})'),
   outcomes:J(w,'reviewOutcomes(reviewCompute(ppLoad())).map(function(o){return o.t+"|"+o.c;})'),
   confidence:J(w,'reviewConfidence()')}};
}
const reviews=[];
let w=boot();makePlan(w);reviews.push(reviewCase('default: aesthetics and mobility, bodyweight, 3 x 45',w));
edit(w,pp=>{pp.mode='rotation';pp.cycle=[pp.days[0][0],pp.days[2][0],pp.days[4][0]];pp.perWeek=5;pp.cursor=0;});
reviews.push(reviewCase('default as a rotation, 5 workouts a week',w));
w=boot();describe(w,'lose weight and feel less stressed, 4 days a week, 30 minutes, dumbbells, intervals');
reviews.push(reviewCase('weight and stress, dumbbells, intervals, 4 x 30',w));
w=boot();describe(w,'learn a new skill just for fun, 3 days a week, 45 minutes');
reviews.push(reviewCase('skill goal, where aerobic work is not scored',w));
w=boot();go(w,'start');click(w,'[data-act="start-blank"]');click(w,'[data-act="commitblank"]');
reviews.push(reviewCase('blank plan: nothing scheduled, no goal, no prefs',w));
w=boot(NICO,'plan');reviews.push(reviewCase('Nico backup 2026-09-30: hand-edited rotation',w));
w=boot();makePlan(w);
edit(w,pp=>{const a=pp.days[0][0],c=pp.days[2][0];pp.sessions[a].int='hard';pp.sessions[c].int='hard';pp.days[1]=[c];pp.days[2]=[];pp.sessions[a].items.warmup=[];pp.tray=[pp.days[4][0]];pp.days[4]=[];});
reviews.push(reviewCase('hard neighbors, missing warm-up, one session in the tray',w));

w=boot();
const intakeTexts=['I want to lose weight and feel less stressed. I can train about 4 days a week, 30 minutes, mostly dumbbells at home. Zone 2 and intervals.',
 'build muscle, general fitness, live longer, my mood, more energy, twice a week, half an hour, kettlebells',
 'three times per week, an hour, barbell and a treadmill, long walks',
 'every day, something quick, no equipment',
 'train for a marathon, prevent injury, mobility, most days, 45 min, resistance bands, sprints',
 'hello there',
 'rehab after surgery, once a week, machines and cables'];
const intake=intakeTexts.map(t=>({text:t,output:J(w,'parseFreeText('+JSON.stringify(t)+')')}));

const goalSets=[[],['Aesthetics'],['Weight management','Stress resilience (life goal)'],
 ['Longevity and healthspan','Aesthetics','Mental health','Weight management','Energy and vitality'],
 ['Skill development for its own sake'],['Mobility and movement quality','Injury prevention and resilience'],
 ['Sport-specific preparation','General physical preparedness']];
const starter=[];
goalSets.forEach(g=>{[1,2,3,4,5,6,7].forEach(d=>{starter.push({goals:g,days:d,output:J(w,'(function(){var p=starterPreview('+JSON.stringify(g)+','+d+');return {names:p.names,mix:p.mix};})()')});});});

/* a fixed log for the progress maths */
const S=(key,name,load,reps,n,unit)=>({key,name,ex:key.slice(0,3)==='ex:'?key.slice(3):null,i:0,set:n,kind:'reps',load,reps,unit:unit||'lb',t:0});
const log=[
 {sessionId:'x',dayIdx:0,date:'2026-09-29T10:00:00.000Z',week:2,block:2,name:'A',dur:1500,sets:[S('ex:bwsquat','Bodyweight squat',55,8,1),S('ex:bwsquat','Bodyweight squat',55,10,2),S('ex:pushup','Push-up',null,15,1),{key:'ex:plank',name:'Plank',ex:'plank',i:3,set:1,kind:'time',target:'30-45 s',t:0}]},
 {sessionId:'x',dayIdx:0,date:'2026-09-22T10:00:00.000Z',week:1,block:2,name:'A',dur:1400,sets:[S('ex:bwsquat','Bodyweight squat',50,8,1),S('ex:bwsquat','Bodyweight squat',45,15,2),S('ex:pushup','Push-up',null,12,1),S('ex:pullup','Pull-up',10,5,1,'kg')]},
 {sessionId:'x',dayIdx:0,date:'2026-09-15T10:00:00.000Z',week:8,name:'A',dur:1300,sets:[S('ex:bwsquat','Bodyweight squat',45,12,1),S('ex:pullup','Pull-up',20,5,1,'lb'),S('nm:hammer curl','Hammer curl',25,10,1)]}];
w=boot();makePlan(w);edit(w,pp=>{pp.log=log;pp.block=2;});
const hist='.map(function(h){return {key:h.key,name:h.name,points:h.points,delta:exDelta(h.points)};})';
const progress={log,all:J(w,'exerciseHistory(ppLoad(),0)'+hist),block2:J(w,'exerciseHistory(ppLoad(),2)'+hist),block1:J(w,'exerciseHistory(ppLoad(),1)'+hist)};
const testSets=[[],
 [{id:'a',test:'plank',date:'2026-08-01',value:60,unit:'seconds'}],
 [{id:'a',test:'plank',date:'2026-08-01',value:60,unit:'seconds'},{id:'b',test:'plank',date:'2026-09-01',value:75.5,unit:'seconds'}],
 [{id:'a',test:'pushups',date:'2026-08-01',value:25,unit:'reps'},{id:'b',test:'pushups',date:'2026-09-01',value:12,unit:'reps',variant:'full'},{id:'c',test:'pushups',date:'2026-09-20',value:15,unit:'reps',variant:'full'}],
 [{id:'a',test:'sit-reach',date:'2026-08-01',value:3,unit:'in'},{id:'b',test:'sit-reach',date:'2026-09-01',value:9,unit:'cm'}]];
const testDeltas=testSets.map(es=>({entries:es,output:J(w,'testDelta('+JSON.stringify(es)+')')}));

const out={capturedFrom:path.basename(process.argv[2]||'training-atlas-redesign.html'),reviews,intake,starter,progress,testDeltas};
fs.mkdirSync(path.join(__dirname,'..','fixtures'),{recursive:true});
fs.writeFileSync(path.join(__dirname,'..','fixtures','golden.json'),JSON.stringify(out,null,1)+'\n');
console.log('golden.json: '+reviews.length+' review cases (scores '+reviews.map(r=>r.output.review.score).join(', ')+'), '+intake.length+' intake texts, '+starter.length+' starter weeks, '+progress.all.length+' lifts, '+testDeltas.length+' test histories');
process.exit(0);
