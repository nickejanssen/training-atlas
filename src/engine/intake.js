export var GOAL_HINTS=[
 [/lose weight|weight loss|lean out|drop (some )?(weight|pounds|fat)|cut fat|slim down|get leaner/i,'Weight management'],
 [/look (better|good|jacked|toned|ripped)|build muscle|get (jacked|toned|ripped|bigger)|gain muscle|bigger arms|six.?pack|my physique/i,'Aesthetics'],
 [/general fitness|overall fitness|get (in shape|fit)|well.?rounded|all.?around fitness/i,'General physical preparedness'],
 [/live longer|longevity|healthspan|age well|long.?term health/i,'Longevity and healthspan'],
 [/mental health|my depression|my mood|feel better mentally|clear my head/i,'Mental health'],
 [/(my |the )?stress|overwhelm|burn.?out|feel calmer|my anxiet/i,'Stress resilience (life goal)'],
 [/more energy|energy levels|feel more alive|vitality|tired all the time|less fatigue/i,'Energy and vitality'],
 [/prevent injur|stay injury.?free|injury prevention|protect my (knees|back|joints)/i,'Injury prevention and resilience'],
 [/mobility|move better|flexib|feel (less )?stiff|range of motion/i,'Mobility and movement quality'],
 [/rehab|recover(ing)? from (an? )?(injury|surgery)|physical therapy|prehab/i,'Rehabilitation and prehab'],
 [/train for a (race|marathon|triathlon|game|season)|for (my )?(sport|soccer|basketball|golf|tennis)/i,'Sport-specific preparation'],
 [/meet people|more social|with friends|group setting/i,'Social connection'],
 [/brain health|cognitive|my memory|sharp mind/i,'Cognitive longevity'],
 [/sense of purpose|more meaning in/i,'Sense of purpose'],
 [/learn a new skill|just for fun|try something new/i,'Skill development for its own sake']
];
export var EQUIP_HINTS=[
 [/barbell/i,'Barbell'],[/dumbbells?/i,'Dumbbells'],[/kettlebells?/i,'Kettlebell'],
 [/\bmachines?\b/i,'Machines'],[/\bcables?\b/i,'Cables'],
 [/bodyweight|no equipment|just my body/i,'Bodyweight'],
 [/resistance bands?|\bbands\b/i,'Resistance bands'],[/\bsled\b/i,'Sled'],
 [/treadmill|elliptical|rowing machine|stationary bike|exercise bike|spin bike/i,'Cardio machines (ergs)'],
 [/sandbag|odd object|farmer.?s? carr(y|ies)/i,'Odd objects']
];
export var HARD_HINT=/intervals|sprints|\bhiit\b|short and hard/i;
export var STEADY_HINT=/long run|steady state|long walks|zone ?2|easy cardio/i;
export var WORDNUM={one:1,two:2,three:3,four:4,five:5,six:6,seven:7};
export function daysFromText(t){
 var m=t.match(/(\d|one|two|three|four|five|six|seven)\s*(?:times|days?)\s*(?:a|per|each)\s*week/i);
 if(m) return Math.max(1,Math.min(7,+m[1]||WORDNUM[m[1].toLowerCase()]));
 if(/every day|daily|each day/i.test(t)) return 7;
 if(/most days/i.test(t)) return 5;
 if(/couple( of)? times a week|twice a week|two times a week/i.test(t)) return 2;
 if(/once a week/i.test(t)) return 1;
 if(/a few times a week/i.test(t)) return 3;
 return null;
}
export function minutesFromText(t){
 var m=t.match(/(\d+)\s*(?:minutes|mins|min)\b/i), n=null;
 if(m) n=+m[1];
 else if(/half (an )?hour/i.test(t)) n=30;
 else if(/an? hour\b|one hour/i.test(t)) n=60;
 else if(/quick|short on time|not much time/i.test(t)) n=15;
 return n;
}
export function parseFreeText(raw){
 var t=' '+raw.toLowerCase()+' ';
 var goals=[], equip=[];
 GOAL_HINTS.forEach(function(pair){ if(pair[0].test(t) && goals.indexOf(pair[1])<0) goals.push(pair[1]); });
 EQUIP_HINTS.forEach(function(pair){ if(pair[0].test(t) && equip.indexOf(pair[1])<0) equip.push(pair[1]); });
 var days=daysFromText(t), minutes=minutesFromText(t);
 var hard=HARD_HINT.test(t), steady=STEADY_HINT.test(t);
 var intensity=hard?'HIIT':(steady?'Zone 2 / easy steady cardio':null);
 return {goals:goals,equip:equip,days:days,minutes:minutes,intensity:intensity};
}
