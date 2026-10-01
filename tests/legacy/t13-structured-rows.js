/* The session sheet's exercise rows: every number and choice is a structured input. */
const {boot,ok,$,$$,has,click,change,txt,sheetT,toastT,go,PP,makePlan,finish}=require('./harness.js');
const fs=require('fs');const path=require('path');
const NICO=JSON.parse(fs.readFileSync(path.join(__dirname,'..','fixtures','nico-backup-2026-09-30.json'),'utf8')).data;
const rec=(w,sid,rid)=>{const s=w.__ta.store.db.sessions[sid];for(const k of Object.keys(s.sections))for(const r of s.sections[k])if(r.id===rid)return r;return null;};
const at=(rid,sel)=>'[data-row="'+rid+'"] '+sel;

let w=boot();makePlan(w);go(w,'plan');
const A=PP(w).days[0][0];
click(w,'[data-act="opensession"][data-id="'+A+'"]');
const r0=PP(w).sessions[A].items.main[0].id;                       // bodyweight squat: 2 sets, 15-20, rest 60 s
// ===== no free text for numbers or choices =====
ok('the sheet has no text boxes for sets, reps, effort or rest',!has(w,'[data-itf="sets"]')&&!has(w,'[data-itf="reps"]')&&!has(w,'[data-itf="eff"]')&&!has(w,'[data-itf="rest"]'));
ok('the exercise name is shown, not typed, with a Swap button',!has(w,'[data-itf="name"]')&&has(w,at(r0,'[data-act="rx-swap"]'))&&/Bodyweight squat/.test($(w,'[data-row="'+r0+'"]').textContent));
// ===== sets =====
ok('sets show as a number with minus and plus',$(w,at(r0,'[data-rxv="sets"]')).textContent==='2');
click(w,at(r0,'[data-act="rx-sets-inc"]'));ok('plus adds a set',rec(w,A,r0).sets===3&&PP(w).sessions[A].items.main[0].sets==='3');
click(w,at(r0,'[data-act="rx-sets-dec"]'));click(w,at(r0,'[data-act="rx-sets-dec"]'));
ok('minus stops at 1',rec(w,A,r0).sets===1&&$(w,at(r0,'[data-act="rx-sets-dec"]')).disabled);
for(let i=0;i<25;i++){const b=$(w,at(r0,'[data-act="rx-sets-inc"]'));if(b.disabled)break;click(w,b);}
ok('plus stops at 20',rec(w,A,r0).sets===20);
// ===== target =====
ok('the target shows its measure and its low and high numbers',$(w,at(r0,'[data-act="rx-measure"][aria-pressed="true"]')).dataset.v==='reps'&&$(w,at(r0,'[data-rx="lo"]')).value==='15'&&$(w,at(r0,'[data-rx="hi"]')).value==='20');
change(w,at(r0,'[data-rx="lo"]'),'8');change(w,at(r0,'[data-rx="hi"]'),'12');
ok('changing the numbers saves a range',JSON.stringify(rec(w,A,r0).target)===JSON.stringify({measure:'reps',lo:8,hi:12,unit:null,side:null})&&PP(w).sessions[A].items.main[0].reps==='8-12');
change(w,at(r0,'[data-rx="hi"]'),'5');
ok('a high end below the low end is refused',rec(w,A,r0).target.hi===12&&/The high number must be at least the low one/.test(toastT(w))&&$(w,at(r0,'[data-rx="hi"]')).value==='12');
change(w,at(r0,'[data-rx="lo"]'),'abc');
ok('a non-number is refused and the old value comes back',rec(w,A,r0).target.lo===8&&/Enter a number/.test(toastT(w))&&$(w,at(r0,'[data-rx="lo"]')).value==='8');
change(w,at(r0,'[data-rx="hi"]'),'');
ok('an empty high end means a single number',rec(w,A,r0).target.hi===8&&PP(w).sessions[A].items.main[0].reps==='8');
click(w,at(r0,'[data-act="rx-side"]'));
ok('the per-side toggle adds each',rec(w,A,r0).target.side==='each'&&PP(w).sessions[A].items.main[0].reps==='8 each');
click(w,at(r0,'[data-act="rx-side"]'));
click(w,at(r0,'[data-act="rx-measure"][data-v="time"]'));
ok('switching to time keeps the number and uses seconds',rec(w,A,r0).target.measure==='time'&&rec(w,A,r0).target.lo===8&&rec(w,A,r0).target.unit==='s');
click(w,at(r0,'[data-act="rx-timeunit"]'));
ok('the unit button switches seconds and minutes without changing what is shown',rec(w,A,r0).target.unit==='min'&&rec(w,A,r0).target.lo===480&&$(w,at(r0,'[data-rx="lo"]')).value==='8');
click(w,at(r0,'[data-act="rx-measure"][data-v="distance"]'));
ok('distance uses metres',rec(w,A,r0).target.measure==='distance'&&rec(w,A,r0).target.unit==='m');
click(w,at(r0,'[data-act="rx-measure"][data-v="reps"]'));
change(w,at(r0,'[data-rx="lo"]'),'');
ok('clearing the low number clears the target',rec(w,A,r0).target===null&&PP(w).sessions[A].items.main[0].reps==='');
change(w,at(r0,'[data-rx="lo"]'),'10');
// ===== load =====
ok('load starts empty, in the unit you use',$(w,at(r0,'[data-rx="load"]')).value===''&&$(w,at(r0,'[data-act="rx-loadunit"]')).textContent==='lb');
change(w,at(r0,'[data-rx="load"]'),'45');
ok('a load is saved with its unit',JSON.stringify(rec(w,A,r0).load)==='{"value":45,"unit":"lb"}');
click(w,at(r0,'[data-act="rx-loadunit"]'));
ok('the unit button changes the unit, not the number',JSON.stringify(rec(w,A,r0).load)==='{"value":45,"unit":"kg"}');
change(w,at(r0,'[data-rx="load"]'),'5000');
ok('an absurd load is refused',rec(w,A,r0).load.value===45&&/between 0 and 2000/.test(toastT(w)));
change(w,at(r0,'[data-rx="load"]'),'');ok('clearing the box clears the load',rec(w,A,r0).load===null);
// ===== effort =====
ok('effort is three chips, and the migrated effort preselects one',$$(w,at(r0,'[data-act="rx-effort"]')).map(b=>b.textContent).join()==='Easy,Hard,Max'&&$(w,at(r0,'[data-act="rx-effort"][aria-pressed="true"]')).dataset.v==='easy');
click(w,at(r0,'[data-act="rx-effort"][data-v="max"]'));
ok('a chip sets the level',JSON.stringify(rec(w,A,r0).effort)==='{"kind":"level","level":"max"}'&&PP(w).sessions[A].items.main[0].eff==='Max');
click(w,at(r0,'[data-act="rx-effort"][data-v="max"]'));
ok('tapping the chosen chip clears it',rec(w,A,r0).effort===null);
// ===== rest =====
ok('rest shows in words and steps by 15 seconds',/60 s/.test($(w,at(r0,'[data-rxv="rest"]')).textContent));
click(w,at(r0,'[data-act="rx-rest-inc"]'));ok('plus adds 15 seconds',rec(w,A,r0).rest.sec===75);
for(let i=0;i<6;i++)click(w,at(r0,'[data-act="rx-rest-dec"]'));
ok('minus stops at no rest',rec(w,A,r0).rest===null&&/No rest/.test($(w,at(r0,'[data-rxv="rest"]')).textContent)&&$(w,at(r0,'[data-act="rx-rest-dec"]')).disabled);
// ===== notes, undo =====
change(w,at(r0,'[data-rx="notes"]'),'pause at the bottom');ok('notes stay free text',rec(w,A,r0).notes==='pause at the bottom');
click(w,'#sheet-root [data-act="closesession"]');
click(w,'[data-act="undo"]');ok('each change is one undo step',rec(w,A,r0).notes==='');
// ===== text the migration could not read =====
let n=boot(NICO,'plan');
click(n,'[data-act="opensession"][data-id="guoiwxsy"]');
ok('text that could not be read is shown as written, with a way forward',/Written as "1O"\. Set a number to replace it/.test(sheetT(n))&&$(n,at('j8bgip3n','[data-rx="lo"]')).value==='');
change(n,at('j8bgip3n','[data-rx="lo"]'),'10');
ok('setting a number replaces it',rec(n,'guoiwxsy','j8bgip3n').targetRaw===null&&rec(n,'guoiwxsy','j8bgip3n').target.lo===10&&!/Written as "1O"/.test(sheetT(n)));
ok('a rest with no unit is shown as written too',/Rest written as "5"/.test(sheetT(n)));
ok('a reps-left effort from the old plan preselects the matching chip',$(n,at('6cejkus4','[data-act="rx-effort"][aria-pressed="true"]')).dataset.v==='hard');
// ===== touch targets =====
ok('every control in a row is a real button or input with a label',$$(w,'#sheet-root [data-row] button').every(b=>b.textContent.trim()||b.getAttribute('aria-label'))&&true);
ok('no em dashes in the rows',!/\u2014/.test(sheetT(n)));
// ===== swap =====
click(w,'[data-act="opensession"][data-id="'+A+'"]');
change(w,at(r0,'[data-rx="load"]'),'40');
click(w,at(r0,'[data-act="rx-swap"]'));
ok('Swap opens the picker',has(w,'#pick-q'));
click(w,'[data-act="pick-add"][data-ex="split"]');
ok('picking replaces the exercise and keeps the numbers',rec(w,A,r0).exerciseId==='split'&&rec(w,A,r0).name==='Split squat'&&rec(w,A,r0).load.value===40&&rec(w,A,r0).target.lo===10&&PP(w).sessions[A].items.main.filter(i=>i.id===r0).length===1);
// ===== custom exercise details =====
click(w,'[data-act="pickex"][data-sec="acc"]');$(w,'#pick-free').value='Copenhagen plank';click(w,'[data-act="pick-free"]');
const cxRow=PP(w).sessions[A].items.acc.slice(-1)[0].id, cxId=rec(w,A,cxRow).customExerciseId;
ok('a custom exercise says it is not counted yet and offers Add details',/Not counted yet/.test($(w,'[data-row="'+cxRow+'"]').textContent)&&has(w,at(cxRow,'[data-act="cx-open"]')));
click(w,at(cxRow,'[data-act="cx-open"]'));
ok('the details sheet offers 17 muscles and the movement patterns',$$(w,'[data-act="cx-muscle"]').length===17&&$$(w,'[data-act="cx-pattern"]').length>=8);
click(w,'[data-act="cx-muscle"][data-v="adductors"]');click(w,'[data-act="cx-muscle"][data-v="abs"]');click(w,'[data-act="cx-muscle"][data-v="abs"]');
click(w,'[data-act="cx-pattern"][data-v="core"]');click(w,'[data-act="cx-save"]');
const cx=w.__ta.store.db.customExercises[cxId];
ok('details are saved on the custom exercise: main muscles, secondary muscles, pattern',JSON.stringify(cx.primaryMuscles)==='["adductors"]'&&JSON.stringify(cx.secondaryMuscles)==='["abs"]'&&cx.pattern==='core');
ok('the row no longer says not counted',!/Not counted yet/.test($(w,'[data-row="'+cxRow+'"]').textContent));
finish([w,n]);
