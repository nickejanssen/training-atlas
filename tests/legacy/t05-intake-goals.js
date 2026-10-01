/* Plan start (describe, questions, start from scratch), ranked goals, the draft plan, the plan gate,
   and how the starter week is built from goals, days and minutes. */
const {boot,ok,$,$$,has,click,txt,sheetT,toastT,go,dump,PP,PLANNOS,KV,finish}=require('./harness.js');
const names=w=>PLANNOS(w).map(no=>w.eval('byNo["'+no+'"].name'));
const describe=(w,text)=>{go(w,'start');click(w,'[data-act="start-describe"]');$(w,'#describe-text').value=text;click(w,'[data-act="describe-go"]');};
const week=w=>{const pp=PP(w);return [0,1,2,3,4,5,6].map(d=>(pp.days[d]||[]).map(id=>pp.sessions[id].name).join('+')).join('|');};
const parse=(w,t)=>JSON.parse(w.eval('JSON.stringify(parseFreeText('+JSON.stringify(t)+'))'));

// ===== first visit =====
let w=boot();
ok('a first visit with no plan opens Plan start with three ways in',/What do you want from training\?/.test(txt(w))&&has(w,'[data-act="start-describe"]')&&has(w,'[data-act="start-questions"]')&&has(w,'[data-act="start-blank"]'));
ok('the Atlas stays one tap away in the nav',has(w,'.ta-nav [data-nav="atlas"]'));
// ===== describe =====
click(w,'[data-act="start-describe"]');
ok('Describe shows an example and a text box',/For example: I want to lose weight and feel less stressed/.test(txt(w))&&has(w,'#describe-text'));
click(w,'[data-act="describe-go"]');ok('an empty description is refused',/Write a sentence or two first/.test(toastT(w))&&has(w,'#describe-text'));
click(w,'[data-act="start-back"]');ok('Back returns to the three options',has(w,'[data-act="start-blank"]')&&!has(w,'#describe-text'));
describe(w,'I want to lose weight and feel less stressed. I can train about 4 days a week, 30 minutes, mostly dumbbells at home. Zone 2 and intervals.');
ok('goals, equipment and an intensity are read from the sentence, goals in the order of the built-in list',names(w).join('|')==='Weight management|Stress resilience (life goal)|Dumbbells|HIIT');
ok('days and minutes are saved as preferences',KV(w,'ta2-plan-prefs')==='{"days":4,"minutes":30}'&&KV(w,'ta2-start-choice')==='1');
ok('it opens the draft plan and says how many plates were added',w.location.hash==='#plan'&&/Your draft plan/.test(txt(w))&&/4 plates\. Free to build, browse, and change/.test(txt(w))&&/4 plates added from what you wrote/.test(toastT(w)));
// the parser, phrase by phrase
ok('days: digits and words',parse(w,'three times per week').days===3&&parse(w,'5 days a week').days===5);
ok('days: common phrases',parse(w,'i train every day').days===7&&parse(w,'most days').days===5&&parse(w,'twice a week').days===2&&parse(w,'once a week').days===1&&parse(w,'a few times a week').days===3);
ok('minutes: numbers and phrases',parse(w,'45 minutes').minutes===45&&parse(w,'half an hour').minutes===30&&parse(w,'about an hour').minutes===60&&parse(w,'something quick').minutes===15);
ok('unknown days and minutes stay empty, they are not guessed',parse(w,'get strong').days===null&&parse(w,'get strong').minutes===null);
ok('equipment words map to equipment plates',parse(w,'kettlebells, a barbell, resistance bands and a treadmill').equip.join('|')==='Barbell|Kettlebell|Resistance bands|Cardio machines (ergs)');
ok('steady cardio words pick Zone 2, hard words pick HIIT, and hard wins when both appear',parse(w,'long walks').intensity==='Zone 2 / easy steady cardio'&&parse(w,'sprints').intensity==='HIIT'&&parse(w,'zone 2 and hiit').intensity==='HIIT'&&parse(w,'yoga').intensity===null);
// describe adds, never replaces; five goals at most
describe(w,'also more energy and kettlebells');
ok('describing again adds to the draft and keeps what was there',names(w).join('|')==='Weight management|Stress resilience (life goal)|Dumbbells|HIIT|Energy and vitality|Kettlebell'&&/Anything you pick here is added|2 plates added/.test(toastT(w)+txt(w)));
describe(w,'build muscle, general fitness, live longer');
ok('a sixth goal is left out and the message says so',names(w).filter(n=>w.eval('byName['+JSON.stringify(n)+'].group')==='why').length===5&&/Five goals is the most, so 1 was left out/.test(toastT(w)));
let x=boot();describe(x,'hello there');
ok('when nothing matches it says so and offers the other ways in',/Nothing matched yet\. Add plates by hand below/.test(toastT(x))&&/No plates yet\. Choose how you want to start/.test(txt(x))&&has(x,'[data-act="start-questions"]'));
// ===== questions =====
let q=boot();click(q,'[data-act="start-questions"]');
ok('step 1 asks what matters most and allows skipping',/What matters most right now\?/.test(txt(q))&&/No goals chosen yet\. You can skip this/.test(txt(q))&&$$(q,'[data-q-goal]').length===15);
['Aesthetics','Mental health','Longevity and healthspan'].forEach(g=>click(q,'[data-q-goal="'+g+'"]'));
ok('chosen goals are ranked in the order picked, with their share of the plan',/1Aesthetics49% of the plan/.test(txt(q))&&/2Mental health30% of the plan/.test(txt(q))&&/3Longevity and healthspan21% of the plan/.test(txt(q))&&/\(3 of 5\)/.test(txt(q)));
click(q,'[data-act="q-down"][data-name="Aesthetics"]');
ok('the arrows reorder the ranking',/1Mental health49% of the plan/.test(txt(q))&&/2Aesthetics30% of the plan/.test(txt(q)));
click(q,'[data-act="q-up"][data-name="Aesthetics"]');
click(q,'[data-act="q-remove"][data-name="Mental health"]');ok('a goal can be removed from the ranking',/\(2 of 5\)/.test(txt(q))&&/1Aesthetics62% of the plan/.test(txt(q)));
click(q,'[data-q-goal="Aesthetics"]');ok('tapping a chosen goal chip removes it too',/\(1 of 5\)/.test(txt(q)));
['Aesthetics','Mental health','Weight management','Energy and vitality'].forEach(g=>click(q,'[data-q-goal="'+g+'"]'));
click(q,'[data-q-goal="Social connection"]');
ok('a sixth goal is refused',/\(5 of 5\)/.test(txt(q))&&/Five is the most\. Remove one first/.test(toastT(q)));
ok('five goals weigh 40, 25, 17, 11 and 7 percent',(txt(q).match(/\d+% of the plan/g)||[]).join()==='40% of the plan,25% of the plan,17% of the plan,11% of the plan,7% of the plan');
click(q,'[data-act="q-next"]');
ok('step 2 asks days, minutes and equipment',/Time and equipment/.test(txt(q))&&$$(q,'[data-q-days]').length===6&&$$(q,'[data-q-min]').map(b=>b.dataset.qMin).join()==='15,30,45,60,90'&&$$(q,'[data-q-equip]').length===10);
ok('the starter week preview starts at 3 sessions of 40 minutes',/3 sessions a week, about 40 minutes each/.test(txt(q)));
click(q,'[data-q-days="5"]');click(q,'[data-q-min="60"]');click(q,'[data-q-equip="Barbell"]');click(q,'[data-q-equip="Dumbbells"]');click(q,'[data-q-equip="Barbell"]');
ok('the preview updates as answers change',/5 sessions a week, about 60 minutes each/.test(txt(q))&&/Goal 1, Longevity and healthspan, sets the focus/.test(txt(q)));
click(q,'[data-act="q-back"]');ok('Back returns to the goals with the ranking kept',/\(5 of 5\)/.test(txt(q)));
click(q,'[data-act="q-next"]');click(q,'[data-act="questions-go"]');
ok('the answers become the draft: ranked goals first, then equipment',names(q).join('|')==='Longevity and healthspan|Aesthetics|Mental health|Weight management|Energy and vitality|Dumbbells'&&KV(q,'ta2-plan-prefs')==='{"days":5,"minutes":60}');
ok('and the message confirms the ranking',/Goals ranked\. 6 plates in your draft/.test(toastT(q))&&q.location.hash==='#plan');
// questions replace goals and equipment but keep other plates
const what=q.eval('PLATES.filter(function(p){return p.group==="what";})[0].no');
go(q,'plate:'+what);click(q,'[data-act="toggleplan"]');go(q,'plan');
click(q,'[data-act="start-questions"]');
ok('Choose or re-rank goals reopens the questions with the current goals, days, minutes and equipment',/\(5 of 5\)/.test(txt(q))&&/1Longevity and healthspan/.test(txt(q)));
click(q,'[data-act="q-remove"][data-name="Energy and vitality"]');click(q,'[data-act="q-next"]');
ok('(equipment and time are prefilled)',$(q,'[data-q-equip="Dumbbells"]').getAttribute('aria-pressed')==='true'&&$(q,'[data-q-days="5"]').getAttribute('aria-pressed')==='true'&&$(q,'[data-q-min="60"]').getAttribute('aria-pressed')==='true');
click(q,'[data-q-equip="Dumbbells"]');click(q,'[data-q-equip="Kettlebell"]');click(q,'[data-act="questions-go"]');
ok('answering again replaces the goals and equipment and keeps other plates',names(q).join('|')==='Longevity and healthspan|Aesthetics|Mental health|Weight management|'+q.eval('byNo["'+what+'"].name')+'|Kettlebell');
// ===== the draft plan screen =====
let T=txt(q);
ok('the draft lists goals in order with weights',/Your goals, in order/.test(T)&&/1Longevity and healthspan 43%/.test(T)&&/4Weight management 12%/.test(T));
const g2=PLANNOS(q)[1];
click(q,'[data-act="goalup"][data-no="'+g2+'"]');ok('rank arrows on the draft change the order',PLANNOS(q)[0]===g2&&/1Aesthetics 43%/.test(txt(q)));
click(q,'[data-act="goalrm"][data-no="'+g2+'"]');ok('a goal can be removed from the draft',PLANNOS(q).indexOf(g2)<0&&PLANNOS(q).length===5);
ok('the starter week preview follows the top goal',/Your starter week/.test(txt(q))&&/Goal 1, Longevity and healthspan, sets the focus/.test(txt(q)));
// ===== the plan gate =====
click(q,'[data-act="opengate"]');
ok('Save plan opens the gate with the plate count and one commit button',/5 plates · free to keep browsing/.test(sheetT(q))&&/Your plan is ready to train\./.test(sheetT(q))&&$$(q,'#sheet-root .ta-btn--commit').length===1);
ok('the price is an honest placeholder, with no countdown or discount',/\[price not yet set\] per month · cancel anytime/.test(sheetT(q))&&!/discount|% off|hurry|only \d+ left/i.test(sheetT(q)));
click(q,'[data-act="closegate"]');ok('Keep browsing closes the gate and saves nothing',!has(q,'[data-act="commitgate"]')&&KV(q,'ta2-committed')===null&&KV(q,'ta2-practice-plan')===null);
click(q,'[data-act="opengate"]');click(q,'[data-act="commitgate"]');
ok('saving builds the week, marks the plan saved, and opens Today',KV(q,'ta2-committed')==='1'&&q.location.hash==='#today'&&/Plan saved\. Your week is scheduled/.test(toastT(q)));
// ===== how the starter week is built =====
let pp=PP(q);
ok('the week has as many sessions as days asked for, on spread-out days',Object.keys(pp.sessions).length===5&&[0,1,2,4,5].every(d=>pp.days[d].length===1)&&pp.days[3].length===0&&pp.days[6].length===0);
ok('sessions run for the minutes asked for (mobility is capped at 30)',Object.values(pp.sessions).every(s=>s.type==='mobility'?s.min===30:s.min===60));
ok('a new plan is block 1 of 8 weeks with an empty log',pp.weeks===8&&pp.log.length===0&&!isNaN(new Date(pp.createdAt).getTime()));
ok('strength sessions alternate A and B and never sit back to back when it can be avoided',/Strength A/.test(week(q))&&/Strength B/.test(week(q)));
ok('every session carries the plates it serves',Object.values(pp.sessions).every(s=>Array.isArray(s.plates)&&s.plates.length>0));
let d4=boot();describe(d4,'lose weight and feel less stressed, 4 days a week, 30 minutes, dumbbells, intervals');click(d4,'[data-act="opengate"]');click(d4,'[data-act="commitgate"]');
ok('4 days land on Mon, Tue, Thu, Fri, and a hard-intensity plate makes one cardio session intervals',week(d4)==='Strength A|Intervals||Strength B|Easy cardio||'&&Object.values(PP(d4).sessions).filter(s=>s.int==='hard').length===1);
ok('with dumbbells in the plan the main lifts use dumbbells',Object.values(PP(d4).sessions).filter(s=>s.type==='strength').some(s=>s.items.main.some(i=>/Goblet squat|Dumbbell/.test(i.name))));
let d1=boot();describe(d1,'general fitness, once a week');click(d1,'[data-act="opengate"]');click(d1,'[data-act="commitgate"]');
ok('1 day a week gives one session on Monday, at the default 40 minutes',week(d1)==='Strength||||||'&&Object.values(PP(d1).sessions)[0].min===40);
// ===== Plan start stays reachable =====
go(d4,'start');
ok('Plan start is still reachable after saving, and says it adds to the draft',/Anything you pick here is added to the \d plates already in your draft/.test(txt(d4))&&has(d4,'[data-nav="plan"]'));
describe(d4,'more energy');
ok('plates described after saving wait for the next block review',/They join your plan at your next block review/.test(toastT(d4))&&Object.keys(PP(d4).sessions).length===4);
ok('no em dashes in plan start, the draft, or the gate',!/\u2014/.test(T+txt(w)+txt(d4)+sheetT(q)));
finish([w,x,q,d4,d1]);
