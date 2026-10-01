/* The plan review: score and its four parts, six dose gauges, ranked suggestions with apply, undo and dismiss,
   goal coverage, expected results, confidence, and the printable report.
   Default plan: goals Aesthetics then Mobility and movement quality, bodyweight, 3 days, 45 minutes. It scores 81. */
const {boot,ok,$,$$,has,click,txt,toastT,go,dump,PP,PLANNOS,KV,makePlan,finish}=require('./harness.js');
const edit=(w,fn)=>{const pp=PP(w);fn(pp);w.localStorage.setItem('ta2-practice-plan',JSON.stringify(pp));w.eval('render()');};
const score=w=>+$(w,'.ta-entry .ta-display[style*="56px"]').textContent;
const sugTitles=w=>$$(w,'[data-act="rv-dismiss"]').map(b=>b.closest('.ta-panel').querySelector('span').textContent);
const RV=w=>JSON.parse(w.eval('JSON.stringify((function(){var r=reviewCompute(ppLoad());return {score:r.score,parts:r.parts.map(function(p){return {k:p.k,w:p.weight,v:p.value};}),gauges:r.gauges.map(function(g){return {k:g.k,v:g.v,applies:g.applies,status:g.status};})};})())'));

// ===== before a plan is saved =====
let n=boot(null,'review');
ok('with no saved plan the review says to save one first',/Save a plan first, then the review scores your week/.test(txt(n))&&has(n,'[data-nav="plan"]'));

let w=boot();makePlan(w);go(w,'review');let T=txt(w);
// ===== the score and its parts =====
ok('the page shows a score out of 100',score(w)===81&&/out of 100/.test(T));
ok('it calls itself a guide, and says evidence strength does not lower it',/It is a guide, not a grade\. Evidence strength does not lower it/.test(T));
ok('four parts with their weights',/Goal coverage 35% of the score/.test(T)&&/Weekly dose 25% of the score/.test(T)&&/Balance and recovery 20% of the score/.test(T)&&/Fit with your life 20% of the score/.test(T));
const rv=RV(w);
ok('the score is the weighted sum of the parts',Math.round(rv.parts.reduce((a,p)=>a+p.v*p.w,0)*100)===81&&rv.score===81);
ok('each part explains itself in plain sentences',/Aesthetics: 100% of the qualities it depends on are trained this week/.test(T)&&/Strength sessions: 2, in the sweet spot/.test(T)&&/You asked for 3 days a week and this week has 3/.test(T)&&/sessions average 45/.test(T));
ok('the week is listed day by day with rest days',/MondayStrength A \(45 min, moderate\)TuesdayRest/.test(T)&&/FridayStrength B \(45 min, moderate\)/.test(T));
// ===== gauges =====
ok('six gauges, each a labelled image with a Why this range note',$$(w,'.ta-gauge').length===6&&$$(w,'.ta-gauge').every(g=>g.getAttribute('role')==='img'&&/: /.test(g.getAttribute('aria-label')))&&$$(w,'.ta-rv-sec details').length>=6);
ok('gauge values come from the plan: 22.5 aerobic minutes, 2 strength sessions, 8 leg, 4 push, 4 pull sets, 0 hard',rv.gauges.map(g=>g.v).join()==='22.5,2,8,4,4,0');
ok('each gauge states its status in words',/Below the minimum/.test(T)&&/In the sweet spot/.test(T)&&/Above the minimum, still building/.test(T)&&/None this week/.test(T));
const srcs=$$(w,'.ta-rv-sec details').slice(0,6).map(d=>d.textContent);
ok('only the aerobic range cites a source (WHO 2020)',/Source: WHO 2020 physical activity guidelines\./.test(srcs[0])&&srcs.filter(s=>/WHO/.test(s)).length===1);
ok('the other five say they are working ranges still to be confirmed',srcs.slice(1).every(s=>/Source: Working range, to be confirmed in the evidence review\./.test(s)));
ok('the strength upper value is labelled a working number, not a research finding',/working number, not a research finding/.test(srcs[1]));
// ===== suggestions =====
ok('suggestions come with Apply and Dismiss',$$(w,'[data-act="rv-apply"]').length===4&&$$(w,'[data-act="rv-dismiss"]').length===4);
ok('they are ranked by how many points each would add',sugTitles(w)[0]==='Add legs work'&&/\+2 points/.test($(w,'[data-act="rv-apply"][data-key="sets-Legs"]').closest('.ta-panel').textContent));
ok('points are shown only when a suggestion would raise the score',($$(w,'.ta-rv-sec .ta-panel').map(p=>p.textContent).join('|').match(/\+\d+ points/g)||[]).length===1);
ok('each explains why with the plan’s own numbers',/You have 8 hard sets a week for legs/.test(T)&&/You have about 23 moderate-equivalent minutes/.test(T));
const mainBefore=Object.values(PP(w).sessions).filter(s=>s.type==='strength').reduce((a,s)=>a+s.items.main.length+s.items.acc.length,0);
click(w,'[data-act="rv-apply"][data-key="sets-Legs"]');
const mainAfter=Object.values(PP(w).sessions).filter(s=>s.type==='strength').reduce((a,s)=>a+s.items.main.length+s.items.acc.length,0);
ok('Apply edits the plan and the score moves by the stated amount',mainAfter===mainBefore+1&&score(w)===83&&/Applied\. Undo is on the week board and here/.test(toastT(w)));
click(w,'[data-act="undo"]');
ok('Undo on the review restores the plan and the score',score(w)===81&&Object.values(PP(w).sessions).filter(s=>s.type==='strength').reduce((a,s)=>a+s.items.main.length+s.items.acc.length,0)===mainBefore);
click(w,'[data-act="rv-dismiss"][data-key="add-cardio"]');
ok('Dismiss hides a suggestion and remembers it',sugTitles(w).indexOf('Add an aerobic session')<0&&KV(w,'ta2-dismissed')==='["add-cardio"]'&&/Bring back 1 dismissed/.test(txt(w)));
let r=boot(dump(w),'review');ok('a dismissal survives a reload',sugTitles(r).indexOf('Add an aerobic session')<0);
click(w,'[data-act="rv-restore"]');ok('dismissed suggestions can be brought back',sugTitles(w).indexOf('Add an aerobic session')>-1&&KV(w,'ta2-dismissed')===null);
// information-only suggestions
const A=PP(w).days[0][0];
edit(w,pp=>{pp.days[0]=[];pp.tray=[A];});
ok('an unscheduled session is noted with no Apply, and so is a day count that differs from what was asked',/1 session is not scheduled/.test(txt(w))&&!has(w,'[data-act="rv-apply"][data-key="tray-info"]')&&/The week has 2 training days, you asked for 3/.test(txt(w))&&!has(w,'[data-act="rv-apply"][data-key="days-info"]'));
ok('the score counts only the week board',RV(w).gauges[1].v===1);
edit(w,pp=>{pp.days[0]=[A];pp.tray=[];});
// hard days and warm-ups
const C=PP(w).days[2][0];
edit(w,pp=>{pp.sessions[A].int='hard';pp.sessions[C].int='hard';pp.days[1]=[C];pp.days[2]=[];});
ok('two hard sessions on neighboring days lower balance and say why',/Two hard sessions sit on neighboring days/.test(txt(w))&&RV(w).parts[2].v===0.75);
click(w,'[data-act="rv-apply"][data-key="hard-adjacent"]');
ok('applying the fix makes the second one moderate',PP(w).sessions[C].int==='moderate'&&PP(w).sessions[A].int==='hard'&&!/Two hard sessions sit/.test(txt(w)));
edit(w,pp=>{pp.sessions[A].items.warmup=[];});
ok('a missing warm-up is suggested and labelled not scored',/Add a warm-up to 1 strength session/.test(txt(w))&&/Not scored, but most people move better/.test(txt(w)));
click(w,'[data-act="rv-apply"][data-key="warmups"]');ok('applying it adds a warm-up',PP(w).sessions[A].items.warmup.length===1);
// ===== goals =====
ok('goal coverage lists goals in order with weights',/1\. Aesthetics weight 62%/.test(txt(w))&&/2\. Mobility and movement quality weight 38%/.test(txt(w)));
const g1=PLANNOS(w)[0], before=RV(w).score;
click(w,'[data-act="goaldown"][data-no="'+g1+'"]');
ok('the arrows change the order, the weights and the score',PLANNOS(w)[1]===g1&&/1\. Mobility and movement quality weight 62%/.test(txt(w))&&RV(w).score!==before);
click(w,'[data-act="goalup"][data-no="'+g1+'"]');
// ===== expected results, confidence, limits =====
T=txt(w);
ok('expected results are grouped by time, each with a confidence label',/In the first weeks/.test(T)&&/In one to three months/.test(T)&&/Over months and years/.test(T)&&/Confidence: high\./.test(T)&&/Confidence: moderate\./.test(T));
ok('outcomes appear only when the plan supports them',/2 to 4 weeks/.test(T)&&!/After single sessions/.test(T)&&!/Steadier on one leg/.test(T));
ok('confidence comes from the evidence recorded on each plate and names what lowers it',/High based on the evidence level recorded for each plate in your plan/.test(T)&&/Mobility and movement quality \(moderate evidence\)/.test(T));
ok('it ends with what the review cannot see',/What this review cannot see/.test(T)&&/nutrition, sleep, stress, injuries/.test(T)&&/guides, not promises or medical advice/.test(T));
click(w,'[data-act="print"]');ok('Print or save as PDF calls the browser print',w.__printed===1);
ok('Back to the week returns to the board',has(w,'[data-nav="plan"]')&&/Back to the week/.test(T));
ok('no em dashes in the review',!/\u2014/.test(T));
// ===== a part with no input is left out, not guessed =====
let h=boot();const whys=h.eval('PLATES.filter(function(p){return p.group==="why";}).map(function(p){return p.no;})');
go(h,'plate:'+whys[0]);click(h,'[data-act="toggleplan"]');go(h,'plan');click(h,'[data-act="opengate"]');click(h,'[data-act="commitgate"]');go(h,'review');
ok('with no answers about days or minutes, fit is left out and says so',/Fit with your life 20% of the score\s*Not scored/.test(txt(h))&&/Answer the plan questions to score this\. Until then it is left out/.test(txt(h)));
const hp=RV(h).parts;
ok('and the score is computed from the other three parts',hp[3].v===null&&RV(h).score===Math.round((hp[0].v*.35+hp[1].v*.25+hp[2].v*.20)/.80*100));
// ===== a gauge the goals barely use is shown but not scored =====
let s=boot();makePlan(s,'learn a new skill just for fun, 3 days a week, 45 minutes');go(s,'review');
ok('a gauge that is not central to the goals is shown and labelled not scored',RV(s).gauges[0].applies===false&&/Aerobic minutes is not central to your goals, so it is not scored/.test(txt(s))&&/Not central to your goals, so it is not scored/.test(txt(s)));
// ===== no goal, more than five goals, nothing scheduled =====
let e=boot();go(e,'start');click(e,'[data-act="start-blank"]');click(e,'[data-act="commitblank"]');go(e,'review');
ok('with nothing scheduled the score is 0 and the page says so',score(e)===0&&/Nothing is scheduled yet/.test(txt(e))&&/Nothing to suggest right now/.test(txt(e)));
ok('with no goal chosen the review uses general fitness and says so',/You have not chosen a goal, so the review uses general fitness/.test(txt(e)));
let six=boot();whys.slice(0,7).forEach(no=>{go(six,'plate:'+no);click(six,'[data-act="toggleplan"]');});go(six,'plan');click(six,'[data-act="opengate"]');click(six,'[data-act="commitgate"]');go(six,'review');
ok('only the first five goals count, and the page says how many are left out',/The review counts your first five goals\. 2 more are left out/.test(txt(six))&&(txt(six).match(/weight \d+%/g)||[]).length===5);
ok('five goals weigh 40, 25, 17, 11 and 7 percent',(txt(six).match(/weight \d+%/g)||[]).join()==='weight 40%,weight 25%,weight 17%,weight 11%,weight 7%');
finish([n,w,r,h,s,e,six]);
