export const SECTIONS=[
 {k:'warmup',label:'Warm-up',hint:'Raise your temperature and rehearse the movements'},
 {k:'skill',label:'Skill and power',hint:'Explosive or technical work, done while fresh'},
 {k:'main',label:'Main work',hint:'The core of the session'},
 {k:'acc',label:'Accessories',hint:'Smaller muscles, core, carries'},
 {k:'cond',label:'Conditioning',hint:'Cardio or intervals'},
 {k:'cool',label:'Cooldown',hint:'Downshift with breathing and easy stretching'}];
export const SECMAP={};export const TYPES={strength:{label:'Strength',color:'#3F6357'},cardio:{label:'Cardio',color:'#3E5A7A'},mobility:{label:'Mobility',color:'#8A6A22'},skill:{label:'Skill or sport',color:'#7B4B6A'},recovery:{label:'Recovery',color:'#7A776B'}};
export const INT={easy:{label:'Easy',n:1},moderate:{label:'Moderate',n:2},hard:{label:'Hard',n:3}};
export const SKILL_NAMES={'Martial arts':'Martial arts class','Team sports':'Team sport','Climbing':'Climbing session','Dancing':'Dance class','Group classes':'Group class','Yoga or mobility':'Yoga class','Swimming':'Swim'};
export const GOAL_W={'Sport-specific preparation':{strength:.4,cardio:.3,skill:.3},'General physical preparedness':{strength:.45,cardio:.4,mobility:.15},'Rehabilitation and prehab':{strength:.5,mobility:.4,cardio:.1},'Longevity and healthspan':{strength:.45,cardio:.45,mobility:.1},'Aesthetics':{strength:.7,cardio:.3},'Weight management':{strength:.45,cardio:.55},'Mental health':{cardio:.5,strength:.3,mobility:.2},'Stress resilience (life goal)':{cardio:.4,strength:.35,mobility:.25},'Social connection':{skill:.4,cardio:.3,strength:.3},'Cognitive longevity':{cardio:.45,skill:.3,strength:.25},'Sense of purpose':{skill:.5,strength:.25,mobility:.25},'Mobility and movement quality':{mobility:.55,strength:.30,cardio:.15},'Energy and vitality':{cardio:.55,strength:.30,mobility:.15},'Injury prevention and resilience':{strength:.45,mobility:.40,cardio:.15},'Skill development for its own sake':{skill:.55,strength:.25,mobility:.20}};
export const RANK_W=[0.40,0.25,0.17,0.11,0.07];
export const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const DAYS_L=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export const MIN_MAP={'10-20':15,'20-30':25,'30-45':40,'45-60':50,'60-90':70};
export const DAY_POS={1:[0],2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,4,5],6:[0,1,2,3,4,5],7:[0,1,2,3,4,5,6]};
export var BLOCK_WEEKS=8;
export var TYPE_ORDER=['strength','cardio','mobility','skill','recovery'];
export var HARD_MSG='Another hard session is on a neighboring day. Fine if you feel good, otherwise make one easier.';
SECTIONS.forEach(s=>{SECMAP[s.k]=s;});
