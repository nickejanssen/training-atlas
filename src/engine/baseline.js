import { goalPlates, latestEntry, testById } from '../app/data-access.js';
import { GOAL_FOCUS } from '../data/atlas.js';
import { LIBMAP } from '../data/library.js';
import { newItem } from './plan-builder.js';

export var PARQ_URL='https://hfjc.library.ubc.ca/index.php/HFJC/article/view/863';
export var BASE_TESTS=[
 {id:'rhr',name:'Resting heart rate',unit:'bpm',opt:true,order:1,mins:2,guided:'count60',
  why:'A simple window on heart health and recovery. Across 46 studies of over a million people, higher resting heart rates went with higher long-term risk.',
  steps:['Best first thing in the morning, before coffee, after sitting quietly for 5 minutes.','Place two fingers on the inside of your wrist, just below your thumb. Press lightly until you feel the beat.','Tap Start and count every beat until the timer ends at 60 seconds.','Type in the number you counted.','If the beats feel uneven or irregular, mention it to your doctor.'],
  see:[['How to take your pulse (MedlinePlus)','https://medlineplus.gov/ency/imagepages/19974.htm']]},
 {id:'single-leg',name:'One-leg stance',unit:'seconds',base:true,order:2,mins:3,guided:'ols',
  why:'Balance. In a study of 1,702 adults aged 51 to 75, people who could not hold a one-leg stance for 10 seconds had a higher risk of dying over the next 7 years.',
  steps:['Stand barefoot next to a kitchen counter or wall you can grab if needed.','Stand on your chosen leg. Rest the front of your other foot on the back of your standing calf.','Keep your arms by your sides and look straight ahead.','Part 1: hold for 10 seconds. You get up to 3 tries.','Part 2: hold as long as you can, up to 60 seconds. Tap Stop the moment your foot touches down or you grab support.','Use the same leg every time you test.'],
  see:[['See the positions (CDC STEADI balance test)','https://www.cdc.gov/steadi/media/pdfs/STEADI-Assessment-4Stage-508.pdf'],['Read the study (British Journal of Sports Medicine)','https://bjsm.bmj.com/content/56/17/975']]},
 {id:'sit-stand',name:'30-second chair stand',unit:'reps',base:true,order:3,mins:2,guided:'timer',dur:30,
  why:'Leg strength and endurance: what you use for stairs, getting up off the floor, and staying independent as you age.',
  steps:['Use a sturdy chair with no arms, seat about 17 inches (43 cm) high, pushed against a wall. Use the same chair every time.','Sit in the middle of the seat, feet flat, arms crossed at the wrists against your chest.','Tap Start. On "Go", stand all the way up, then sit all the way back down.','Repeat as many times as you can in 30 seconds. Count out loud.','If you are more than halfway up when time ends, it counts. If you need your arms to stand, stop: enter 0 for now.'],
  see:[['See the test (CDC STEADI chair stand)','https://stacks.cdc.gov/view/cdc/157303/cdc_157303_DS1.pdf']]},
 {id:'pushups',name:'Paced push-ups',unit:'reps',base:true,order:4,mins:3,guided:'paced',dur:120,cap:80,
  variants:[['full','Full push-ups'],['knee','From the knees'],['incline','Hands on a counter or bench']],
  why:'Upper-body strength endurance. In a 10-year study of 1,104 men, those who could do more push-ups at this pace had far fewer heart events.',
  steps:['Pick your version: full push-ups, from the knees, or hands on a sturdy counter or bench. Use the same version every time.','Hands a little wider than your shoulders. Keep one straight line from your head to your heels (or knees).','Tap Start and put your phone where you can see or hear it. After a 5-second countdown, follow the cue: lower on "Down", press up on "Up".','That is one push-up every 1.5 seconds. Lower until your chest is close to the floor, then straighten your arms fully.','Keep going until you cannot keep up, your form breaks, or 2 minutes end. Then tap Stop and check the count.'],
  see:[['See a push-up done well (ACE exercise library)','https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/']]},
 {id:'walk12',name:'12-minute walk or run',unit:{lb:'mi',kg:'km'},base:true,order:5,mins:25,guided:'timer',dur:720,
  variants:[['walk','Walk'],['run','Run or walk-run']],
  why:'Aerobic fitness, the strongest fitness marker for long-term health. Across 123 studies, the 12-minute test was the best time-based field test.',
  steps:['Choose walk or run. Choose walk if you are new to exercise, coming back after a break, or unsure.','Warm up with 5 to 10 minutes of easy walking.','Use a track, a measured loop, a GPS watch or phone app, or a treadmill at 1% incline. Use the same route every time.','Tap Start and cover as much distance as you can at a steady pace you can hold for the full 12 minutes. The app calls out each minute.','When time ends, note your distance. Cool down with 5 minutes of easy walking.'],
  see:[['About the 12-minute test (Karlsruhe Institute of Technology)','https://www.ifss.kit.edu/more/english/Testothek_Cooper-Test.php']]},
 {id:'whtr',name:'Waist-to-height ratio',unit:'ratio',opt:true,order:6,mins:2,guided:'whtr',
  why:'A simple marker of fat around the middle, which carries more health risk than weight alone.',
  steps:['Stand up straight and relaxed, with your shirt lifted.','Find the top of your hip bone on each side.','Wrap the tape around your bare waist just above those points, level with the floor, snug but not pressing in.','Breathe out normally, then read the tape.','Enter your waist and your height. The app divides one by the other.'],
  see:[['See where the tape goes (American Heart Association)','https://professional.heart.org/en/-/media/PHD-Files/Education/CKMH-Obesity-Measuring-Waist-Circumference_030226.pdf?sc_lang=en']]},
 {id:'plank',name:'Plank hold',unit:'seconds',more:true,how:'Hold a plank with good form for as long as you can, and stop when your form breaks.'},
 {id:'sit-reach',name:'Sit-and-reach',unit:{lb:'in',kg:'cm'},more:true,how:'Sit with your legs straight and reach forward. Measure how far past your toes you get, and use the same method each time.'},
 {id:'weight',name:'Body weight',unit:{lb:'lb',kg:'kg'},body:true,how:'Weigh yourself at the same time of day, under the same conditions.'},
 {id:'waist',name:'Waist circumference',unit:{lb:'in',kg:'cm'},body:true,how:'Measure at the same spot, the same way, each time.'}];
export var BASE_ORDER=BASE_TESTS.filter(function(t){return t.order;}).sort(function(a,b){return a.order-b.order;});
export function howText(t){ return t.how||t.why||''; }
export function variantLabel(t,v){ if(!t||!t.variants) return ''; var f=t.variants.filter(function(x){return x[0]===v;})[0]; return f?f[1]:(v==='legacy'?'Earlier format':''); }

/* ===== Guided baseline tests ===== */
export var TEST_Q={pushups:['Maximal strength','Hypertrophy','Work capacity'],'sit-stand':['Maximal strength','Power','Work capacity'],'single-leg':['Balance','Proprioception','Coordination'],walk12:['Aerobic endurance','Work capacity'],rhr:['Aerobic endurance','Vagal tone / HRV'],whtr:[]};
export var T_RANGE={pushups:[0,80,1],'sit-stand':[0,60,1],rhr:[25,220,1],'single-leg':[0,60,0.1]};
export function keyTests(){
 var gs=goalPlates().slice(0,2).map(function(p){return p.name;}), qs={}, out={};
 gs.forEach(function(g){ (GOAL_FOCUS[g]||[]).forEach(function(q){ qs[q]=g; }); });
 Object.keys(TEST_Q).forEach(function(tid){ var hit=TEST_Q[tid].filter(function(q){return qs[q];})[0]; if(hit) out[tid]=qs[hit]; });
 return out;
}
export function baselineProfile(){
 var p={}, pu=latestEntry('pushups');
 if(pu&&pu.variant&&pu.variant!=='legacy'){
  var n=pu.value, v=pu.variant;
  if(v==='full'&&n<5) p.push={level:'incline',reps:'8-12'};
  else if(v==='full') p.push={level:'full',reps:String(Math.max(3,Math.min(20,Math.round(n*0.6))))};
  else if(v==='knee') p.push={level:'knee',reps:String(Math.max(5,Math.min(15,Math.round(n*0.6))))};
  else p.push={level:'incline',reps:String(Math.max(6,Math.min(15,Math.round(n*0.6))))};
 }
 var cs=latestEntry('sit-stand'); if(cs&&cs.value<8) p.legs='sts';
 var ol=latestEntry('single-leg'); if(ol&&ol.pass===false) p.balance=true;
 var wr=latestEntry('walk12'); if(wr&&(wr.variant==='walk'||wr.variant==='run')) p.cardio=wr.variant;
 return p;
}
export var PUSH_NAMES={full:'Push-up',knee:'Knee push-up',incline:'Incline push-up (hands on a counter or bench)'};
export function applyBaselineStrength(s,p){
 if(!s||!s.items) return s; p=p||{};
 if(p.push){ ['main','acc'].forEach(function(k){ (s.items[k]||[]).forEach(function(it){ if(it.ex==='pushup'){ it.name=PUSH_NAMES[p.push.level]; it.reps=p.push.reps; } }); }); }
 if(p.legs==='sts'){ var arr=s.items.main||[]; for(var i=0;i<arr.length;i++){ var ex=arr[i].ex&&LIBMAP[arr[i].ex]; if(ex&&ex.p==='squat'){ var ni=newItem(null,'Chair sit-to-stand'); ni.sets=arr[i].sets; ni.eff=arr[i].eff; ni.reps='8-10'; ni.baseline='sts'; arr[i]=ni; break; } } }
 if(p.balance&&s.type==='strength'){ var w=s.items.warmup=s.items.warmup||[]; if(!w.some(function(it){return it.ex==='slbal';})) w.push(newItem('slbal')); }
 return s;
}
export function baselineInsights(p){
 var out=[];
 if(p.push) out.push('Push-ups in your plan start as '+({full:'full push-ups',knee:'knee push-ups',incline:'incline push-ups, hands on a counter or bench'})[p.push.level]+', '+p.push.reps+' reps a set.');
 if(p.legs==='sts') out.push('Your leg work starts with chair sit-to-stands in place of squats, until your chair stand count rises.');
 if(p.balance) out.push('A short single-leg balance hold is added to the warm-up of your strength sessions.');
 if(p.cardio) out.push('Easy cardio sessions use '+(p.cardio==='run'?'running':'walking')+', matching how you did the 12-minute test.');
 return out;
}
export function healthLine(tid,e){
 if(!e) return '';
 if(tid==='single-leg'&&e.pass!=null) return e.pass?'You held one leg for 10 seconds.':'You did not hold one leg for 10 seconds on this test. In the study, this was more common with age and linked to higher risk after 50. Balance work is added to your warm-ups.';
 if(tid==='whtr') return e.value<0.5?'Your waist is less than half your height. UK health guidance (NICE) suggests keeping it under 0.5.':'Your waist is at least half your height. UK health guidance (NICE) suggests keeping it under 0.5.';
 return '';
}
export function durFor(t,phase){ if(phase==='ols10') return 10; if(phase==='olsmax') return 60; if(t.guided==='paced') return t.dur; if(t.guided==='timer') return t.dur; if(t.guided==='count60') return 60; return 0; }
export function nextBaselineTest(afterId){ var ids=BASE_ORDER.map(function(t){return t.id;}), i=ids.indexOf(afterId); return i>-1&&i<ids.length-1?testById(ids[i+1]):null; }
