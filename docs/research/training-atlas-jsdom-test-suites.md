# Training Atlas: jsdom test suites (recovered and annotated)

Audience: Claude Code. Goal: let you rerun, extend, and rebuild the jsdom checks for Training Atlas.

## Read this first: what this document is and is not

These suites were written by Claude inside chat sandboxes and were never saved as files. This document was rebuilt from the chat transcripts. Nothing here was executed during the rebuild, so run it before trusting it.

What is complete and verbatim (with every later edit from the transcript applied): `t11.js`, the baseline test suite (95 checks reported passing at the time).

What is partial: `t10.js` (only its edits are recoverable, listed in section 4), `t2.js` (only its clock fix, section 5), and the older `test13.js` for the earlier app (section 7, complete but written for an older file).

What was not recovered: `t.js`, `t3.js`, `t4.js` through `t9.js`, and the older `test.js` through `test18.js` series. Section 6 lists what the chat summary says they covered, so you can regenerate them against the app. Do not assume anything about their contents beyond that.

Sources: chat "Continuing work from previous chat session" (https://claude.ai/chat/9847752b-0386-4f98-9898-ae3c287f5a1f) for the redesign suites, and chat "Movement training and Ido Portal" (https://claude.ai/chat/1d12045a-1882-4a05-8833-81b39ac5ce9d) for the older suites.

## 1. Setup

The app under test is one self-contained HTML file. In the transcripts it was built at `/home/claude/app/app.html` and delivered as `training-atlas-redesign.html`. Copy it next to the tests and pass its path as the first argument.

```
npm install jsdom
node t11.js training-atlas-redesign.html | grep -v "^pass"     # show only failures and the final line
node t11.js training-atlas-redesign.html | grep -c "^pass"     # count passes
```

Every suite prints one line per check, either `pass: <name>` or `FAIL: <name>`, then a final `ALL PASS` or `<n> FAILED`, and exits non-zero on any failure. Several suites ran with `timeout 300`.

## 2. How the harness works (shared by the redesign suites)

Each test boots a fresh `JSDOM` with `runScripts: 'dangerously'` and `pretendToBeVisual: true`, and the URL `https://x.test/` plus an optional hash. Inside `beforeParse` the harness does four things.

It stubs `scrollTo`, `print`, and `matchMedia`. It replaces `window.Date` with a subclass whose `Date.now()` and zero-argument constructor add `w.__shift` milliseconds, so a test can fast-forward the clock by adding to `w.__shift`. It stubs `navigator.wakeLock.request` (counting calls in `w.__wake`) and `navigator.vibrate` (counting calls in `w.__vib`). It seeds `localStorage` from a plain object, and records `error` events in `w.__errs`.

Helpers: `$` and `$$` (query one or all), `click` (dispatches a bubbling `MouseEvent`), `has`, `TS(w)` (parse the `ta2-tests` store), `PP(w)` (parse `ta2-practice-plan`), `txt(w)` (text of `#app`), `sheetT(w)` (text of `#sheet-root`), `adv(w, ms)` (shift the clock then call the app's `tTick()`), `go(w, hash)` (set the hash and call `render()`), `open(w, id)` (go to the baseline page and click Start or Retest for a test), `enter(w, value, note)` (fill the result form and click Save), and `makePlan(w)` (walk the describe-your-plan flow and commit a plan).

Things the tests reach into: the app globals `tRun`, `tTick`, `render`, `mSheet`, `current.view`, `LIBMAP`, `keyTests`, `PLAN`, and `savePlan`, via `w.eval(...)`. DOM hooks are `data-act`, `data-nav`, `data-id`, `data-test`, `data-v`, and ids such as `#t-val`, `#t-note`, `#t-clock`, `#t-cue`, `#t-count`, `#t-stop`, `#t-waist`, `#t-height`, `#t-route`, `#mt-value`, `#mt-err`, `#backup-text`, `#sheet-root`. Storage keys all start with `ta2-` (for example `ta2-tests`, `ta2-practice-plan`, `ta2-test-safety`, `ta2-ols-leg`, `ta2-walk-route`, `ta2-test-sound`, `ta2-height-in`, `ta2-units`). If the app renames any of these, the matching checks will fail for that reason, not because behavior broke.

Design rules the suite enforces, which you should keep when extending it: no streaks, verdicts, or cheerleading words on any baseline screen (regex in the last block of `t11.js`); no em dashes in app copy; every outbound link must be on the `VERIFIED` list; walk and run results, and full, knee, and incline push-up results, are never compared; the app uses plain subtraction for change and shows only two health lines (10-second one-leg hold, waist under half of height).

Known trap: some earlier checks depended on the real weekday. They were fixed by pinning the app clock (section 5). Prefer the shifted-clock pattern for any new time-based check.

## 3. `t11.js`: baseline test suite (complete)

Covers the guided baseline tests: baseline page order and copy, brief pages (steps, links, version choice, safety sheet), the paced push-up timer (get-ready, Down/Up cues, rep counting, 80-rep cap, stop), cancel and navigate-away behavior, chair stand, one-leg stance (3 tries, then part 2 stopwatch, 60-second cap, leg memory), 12-minute walk or run (minute call-outs, miles versus km, route memory), resting heart rate, waist-to-height (calculator, remembered height, neutral NICE line), version separation and the "Earlier format" label, plan personalization (push-up level and reps, chair sit-to-stands, balance warm-up, walking versus running cardio), "Apply to my current sessions" plus undo, key-test marking, manual entry rules, backup and restore of the new keys, the Today card, and banned-word and em dash checks.

Two edits made after the file was first written are already applied below: the height-memory check now reaches the page through `open(w,'whtr')`, and the waist-to-height manual-entry check now confirms there is no hand-entry button and opens the calculator through the test chooser instead.

~~~~js
const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||'app.html','utf8');
let fails=0;const ok=(n,c)=>{console.log((c?'pass':'FAIL')+': '+n);if(!c)fails++;};
function boot(store,hash){const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/'+(hash?'#'+hash:''),
 beforeParse(w){w.scrollTo=()=>{};w.print=()=>{};w.matchMedia=()=>({matches:false,addListener(){},addEventListener(){}});
  const RD=w.Date;w.__shift=0;class FD extends RD{constructor(...a){ if(a.length) super(...a); else super(RD.now()+w.__shift);} static now(){return RD.now()+w.__shift;}} w.Date=FD;
  w.__wake=0;Object.defineProperty(w.navigator,'wakeLock',{value:{request(){w.__wake++;return Promise.resolve({release(){}});}}});
  w.__vib=0;w.navigator.vibrate=()=>{w.__vib++;return true;};
  if(store)for(const k in store)w.localStorage.setItem(k,store[k]);w.__errs=[];w.addEventListener('error',e=>w.__errs.push(e.message));}});return dom.window;}
const $=(w,s)=>w.document.querySelector(s);const $$=(w,s)=>[...w.document.querySelectorAll(s)];
const click=(w,s)=>{const el=typeof s==='string'?$(w,s):s;if(!el)throw new Error('missing '+s);el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));};
const has=(w,s)=>!!$(w,s);const dump=w=>{const o={};for(let i=0;i<w.localStorage.length;i++){const k=w.localStorage.key(i);o[k]=w.localStorage.getItem(k);}return o;};
const TS=w=>JSON.parse(w.localStorage.getItem('ta2-tests')||'{"custom":[],"entries":[]}');const PP=w=>JSON.parse(w.localStorage.getItem('ta2-practice-plan'));
const txt=w=>w.document.getElementById('app').textContent;const sheetT=w=>$(w,'#sheet-root').textContent;
const adv=(w,ms)=>{w.__shift+=ms;w.eval('tTick()');};
const go=(w,h)=>{w.location.hash=h;w.eval('render()');};
function ack(w){w.localStorage.setItem('ta2-test-safety','x');}
function open(w,id){go(w,'baseline');click(w,`[data-act="t-open"][data-id="${id}"]`);}
function enter(w,v,note){$(w,'#t-val').value=String(v);if(note)$(w,'#t-note').value=note;click(w,'[data-act="t-save"]');}
function makePlan(w){go(w,'start');click(w,'[data-act="start-describe"]');$(w,'#describe-text').value='build muscle and improve mobility, 3 days a week, 45 minutes, bodyweight';click(w,'[data-act="describe-go"]');click(w,'[data-act="opengate"]');click(w,'[data-act="commitgate"]');}
const VERIFIED=['https://medlineplus.gov/ency/imagepages/19974.htm','https://www.cdc.gov/steadi/media/pdfs/STEADI-Assessment-4Stage-508.pdf','https://bjsm.bmj.com/content/56/17/975','https://stacks.cdc.gov/view/cdc/157303/cdc_157303_DS1.pdf','https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/','https://www.ifss.kit.edu/more/english/Testothek_Cooper-Test.php','https://professional.heart.org/en/-/media/PHD-Files/Education/CKMH-Obesity-Measuring-Waist-Circumference_030226.pdf?sc_lang=en','https://hfjc.library.ubc.ca/index.php/HFJC/article/view/863'];

// ===== baseline page =====
let w=boot(null,'baseline');let T=txt(w);
ok('baseline page lists all six in the intended order',(()=>{const names=['Resting heart rate','One-leg stance','30-second chair stand','Paced push-ups','12-minute walk or run','Waist-to-height ratio'];let i=-1;return names.every(n=>{const j=T.indexOf(n,i+1);const good=j>i;i=j;return good;});})());
ok('the two optional tests are marked optional',(T.match(/optional/g)||[]).length>=2);
ok('it gives total time and retest guidance',/About 35 minutes/.test(T)&&/Retest every 4 to 6 weeks/.test(T));
ok('the start button points at the first core test not done (one-leg stance)',/Start: One-leg stance/.test(T));
ok('it says how results shape the plan before any test',/How your results shape your plan/.test(T));
// ===== brief page =====
open(w,'pushups');T=txt(w);
ok('brief shows why, steps, version choice, links and a start button',/Upper-body strength endurance/.test(T)&&$$(w,'ol li').length===5&&$$(w,'[data-act="t-variant"]').length===3&&has(w,'[data-act="t-start"]'));
ok('the pace is explained plainly with a finite time',/one push-up every 1\.5 seconds/.test(T)&&/2 minutes/.test(T));
const allLinks=[];for(const id of ['rhr','single-leg','sit-stand','pushups','walk12','whtr']){go(w,'test:'+id);$$(w,'a[href^="http"]').forEach(a=>allLinks.push(a));}
ok('every test has at least one visual or protocol link',['rhr','single-leg','sit-stand','pushups','walk12','whtr'].every(id=>{go(w,'test:'+id);return $$(w,'a[href^="http"]').length>=1;}));
ok('every link is one of the verified sources',allLinks.every(a=>VERIFIED.includes(a.getAttribute('href'))));
ok('links open in a new tab safely',allLinks.every(a=>a.target==='_blank'&&/noopener/.test(a.rel)));
go(w,'test:pushups');click(w,'[data-act="t-start"]');
ok('starting without choosing a version is refused plainly',/Choose a version first/.test(txt(w))&&w.eval('tRun.phase')==='brief');
click(w,'[data-act="t-variant"][data-v="full"]');click(w,'[data-act="t-start"]');
ok('first start shows the safety sheet',/Before you test/.test(sheetT(w))&&/PAR-Q\+/.test(sheetT(w))&&$$(w,'#sheet-root a').some(a=>a.getAttribute('href')===VERIFIED[7]));
click(w,'[data-act="t-safety-close"]');ok('Not now closes it and starts nothing',!has(w,'[data-act="t-safety-ok"]')&&w.eval('tRun.phase')==='brief');
click(w,'[data-act="t-start"]');click(w,'[data-act="t-safety-ok"]');
ok('I understand starts the test and is remembered',w.eval('tRun.phase')==='run'&&!!w.localStorage.getItem('ta2-test-safety'));
ok('the running screen is full screen with no nav',has(w,'.ta-gym')&&!has(w,'.ta-nav')&&!has(w,'#t-stop:not([hidden])'));
ok('the screen is kept awake',w.__wake>=1);
// ===== paced push-ups =====
adv(w,2000);ok('5-second get-ready countdown',$(w,'#t-cue').textContent==='Get ready'&&$(w,'#t-clock').textContent==='3');
adv(w,3000);ok('then Down on the first beat',$(w,'#t-cue').textContent==='Down'&&!$(w,'#t-stop').hidden);
adv(w,760);ok('then Up 0.75 seconds later',$(w,'#t-cue').textContent==='Up');
adv(w,760);ok('then Down again',$(w,'#t-cue').textContent==='Down');
ok('vibration cues fire on beats',w.__vib>=3);
adv(w,15000-1520);ok('after 15 seconds the app has counted 10 paced reps',$(w,'#t-count').textContent==='10');
ok('the clock counts down from 2:00',$(w,'#t-clock').textContent==='1:45');
click(w,'[data-act="t-stop"]');ok('Stop ends the test and asks to confirm the count',w.eval('tRun.phase')==='enter'&&$(w,'#t-val').value==='10'&&/The app counted 10 paced push-ups/.test(txt(w)));
enter(w,'abc');ok('a non-number is refused',/Enter the number/.test(txt(w))&&TS(w).entries.length===0);
enter(w,'90');ok('more than 80 is refused (the protocol stops at 80)',/0 to 80/.test(txt(w)));
enter(w,'9.5');ok('push-ups must be whole',/whole number/.test(txt(w)));
enter(w,'9','slept badly');let E=TS(w).entries;
ok('saved with version, value, unit, date, note, time of day',E.length===1&&E[0].test==='pushups'&&E[0].variant==='full'&&E[0].value===9&&E[0].unit==='reps'&&E[0].note==='slept badly'&&!!E[0].cond.when);
ok('the done page shows the result and what it means for the plan',/9 reps \u00b7 Full push-ups/.test(txt(w))&&/What this means for your plan/.test(txt(w))&&/full push-ups, 5 reps a set/.test(txt(w)));
ok('in the baseline flow it offers the next test',has(w,'[data-act="t-next"][data-id="walk12"]')&&/Next: 12-minute walk or run/.test(txt(w)));
// cap at 80 / 2 minutes
w=boot({'ta2-test-safety':'x'},'test:pushups');click(w,'[data-act="t-variant"][data-v="knee"]');click(w,'[data-act="t-start"]');adv(w,5000);adv(w,100);adv(w,121000);
ok('the test ends by itself at 2 minutes with 80 paced reps',w.eval('tRun.phase')==='enter'&&$(w,'#t-val').value==='80');
// cancel saves nothing
w=boot({'ta2-test-safety':'x'},'test:sit-stand');click(w,'[data-act="t-start"]');adv(w,4000);click(w,'[data-act="t-cancel"]');
ok('cancelling mid-test saves nothing and returns to the instructions',TS(w).entries.length===0&&w.eval('tRun.phase')==='brief'&&w.eval('tRun.timer')===null);
// leaving the page stops the timer
w=boot({'ta2-test-safety':'x'},'test:sit-stand');click(w,'[data-act="t-start"]');go(w,'today');ok('leaving the test view stops its timer',w.eval('tRun.timer')===null);
// ===== chair stand =====
w=boot({'ta2-test-safety':'x'},'test:sit-stand');click(w,'[data-act="t-start"]');adv(w,3000);adv(w,100);ok('3-second ready, then a 30-second countdown',$(w,'#t-clock').textContent==='0:30');
adv(w,30000);ok('the chair stand asks for the count at 30 seconds',w.eval('tRun.phase')==='enter'&&/How many times did you stand/.test(txt(w)));
enter(w,6);ok('saved without a version',TS(w).entries[0].value===6&&!TS(w).entries[0].variant);
ok('a low count explains the plan change',/chair sit-to-stands in place of squats/.test(txt(w)));
// ===== one-leg stance =====
w=boot({'ta2-test-safety':'x'},'test:single-leg');click(w,'[data-act="t-start"]');
ok('a leg must be chosen',/Choose a leg first/.test(txt(w)));
click(w,'[data-act="t-leg"][data-v="left"]');click(w,'[data-act="t-start"]');adv(w,3000);adv(w,100);
ok('part 1 is a 10-second hold',w.eval('tRun.phase')==='ols10'&&$(w,'#t-cue').textContent==='Hold'&&$(w,'#t-clock').textContent==='0:10');
adv(w,10000);ok('at 10 seconds it asks if you held it',/Did you hold it for the full 10 seconds/.test(txt(w)));
click(w,'[data-act="t-olsretry"]');adv(w,13100);click(w,'[data-act="t-olsretry"]');adv(w,13100);
ok('after the third miss it moves on to part 2',has(w,'[data-act="t-olsno"]')&&!has(w,'[data-act="t-olsretry"]'));
click(w,'[data-act="t-olsno"]');click(w,'[data-act="t-olsgo"]');adv(w,3000);adv(w,100);adv(w,22400);
ok('part 2 is a stopwatch',/^22\.\d$/.test($(w,'#t-clock').textContent));
click(w,'[data-act="t-stop"]');ok('Stop records the held time for review',w.eval('tRun.phase')==='enter'&&/^22\.\d$/.test($(w,'#t-val').value));
click(w,'[data-act="t-save"]');E=TS(w).entries;
ok('saved with the leg and a 10-second result of not yet',E[0].leg==='left'&&E[0].pass===false&&E[0].value>=22&&E[0].value<23);
ok('the health line is shown, stated neutrally',/did not hold one leg for 10 seconds on this test/.test(txt(w))&&/Balance work is added to your warm-ups/.test(txt(w)));
ok('the leg is remembered for next time',w.localStorage.getItem('ta2-ols-leg')==='left');
w=boot({'ta2-test-safety':'x','ta2-ols-leg':'left'},'test:single-leg');click(w,'[data-act="t-start"]');adv(w,3000);adv(w,100);adv(w,10000);click(w,'[data-act="t-olsyes"]');click(w,'[data-act="t-olsgo"]');adv(w,3000);adv(w,100);adv(w,61000);
ok('part 2 stops itself at 60 seconds',w.eval('tRun.phase')==='enter'&&$(w,'#t-val').value==='60');
click(w,'[data-act="t-save"]');ok('a pass says so plainly',/You held one leg for 10 seconds/.test(txt(w))&&TS(w).entries[0].pass===true);
// ===== 12-minute =====
w=boot({'ta2-test-safety':'x'},'test:walk12');click(w,'[data-act="t-variant"][data-v="walk"]');click(w,'[data-act="t-start"]');adv(w,3000);adv(w,100);
ok('12:00 countdown',$(w,'#t-clock').textContent==='12:00');
adv(w,60000);ok('it calls out each minute',$(w,'#t-cue').textContent==='11 minutes left');
adv(w,11*60000);ok('at 12 minutes it asks for distance in miles',w.eval('tRun.phase')==='enter'&&/in mi/.test(txt(w))&&has(w,'#t-route'));
enter(w,5);ok('an impossible distance is refused',/0\.1 to 3/.test(txt(w)));
$(w,'#t-route').value='School track, 4 laps';enter(w,0.9);E=TS(w).entries;
ok('saved with walk, miles, and the route',E[0].variant==='walk'&&E[0].unit==='mi'&&E[0].value===0.9&&E[0].cond.route==='School track, 4 laps');
ok('the route is prefilled next time',w.localStorage.getItem('ta2-walk-route')==='School track, 4 laps');
w=boot({'ta2-test-safety':'x','ta2-units':'kg'},'test:walk12');click(w,'[data-act="t-variant"][data-v="run"]');click(w,'[data-act="t-start"]');adv(w,3000);adv(w,100);adv(w,720000);
ok('kilograms users record kilometres',/in km/.test(txt(w)));enter(w,2.4);ok('saved in km',TS(w).entries[0].unit==='km'&&TS(w).entries[0].variant==='run');
// ===== RHR =====
w=boot({'ta2-test-safety':'x'},'test:rhr');click(w,'[data-act="t-start"]');adv(w,3000);adv(w,100);adv(w,60000);
ok('resting heart rate is a 60-second count',w.eval('tRun.phase')==='enter'&&/beats did you count in 60 seconds/.test(txt(w)));
enter(w,300);ok('implausible heart rates are refused',/25 to 220/.test(txt(w)));enter(w,58);ok('saved in bpm',TS(w).entries[0].value===58&&TS(w).entries[0].unit==='bpm');
// ===== WHtR =====
w=boot({'ta2-test-safety':'x'},'test:whtr');ok('waist-to-height needs no timer: a form with Save',has(w,'#t-waist')&&has(w,'#t-height')&&has(w,'[data-act="t-savewhtr"]')&&!has(w,'[data-act="t-start"]'));
$(w,'#t-waist').value='5';$(w,'#t-height').value='70';click(w,'[data-act="t-savewhtr"]');ok('an impossible waist is refused',/between 15 and 80/.test(txt(w)));
$(w,'#t-waist').value='34';$(w,'#t-height').value='70';click(w,'[data-act="t-savewhtr"]');E=TS(w).entries;
ok('the ratio is computed and stored with its inputs',E[0].value===0.49&&E[0].unit==='ratio'&&E[0].extra.waist===34&&E[0].extra.height===70);
ok('the NICE line is shown neutrally',/less than half your height/.test(txt(w))&&/NICE/.test(txt(w)));
open(w,'whtr');ok('height is remembered',$(w,'#t-height').value==='70');
$(w,'#t-waist').value='38';click(w,'[data-act="t-savewhtr"]');ok('at or above 0.5 says so, without a verdict',/at least half your height/.test(txt(w))&&/Change: \+0\.05/.test(txt(w)));
// ===== version separation =====
w=boot({'ta2-test-safety':'x','ta2-tests':JSON.stringify({custom:[],entries:[{id:'a',test:'pushups',date:'2026-08-01',value:20,unit:'reps',note:'',variant:'full'}]})},'test:pushups');
ok('the last version is preselected',$(w,'[data-act="t-variant"][data-v="full"]').getAttribute('aria-pressed')==='true');
click(w,'[data-act="t-variant"][data-v="knee"]');ok('switching version warns it is tracked separately',/tracked separately/.test(txt(w)));
click(w,'[data-act="t-start"]');adv(w,5000);adv(w,100);adv(w,30000);click(w,'[data-act="t-stop"]');enter(w,18);
ok('a knee result is not compared with a full result',!/Change:/.test(txt(w)));
go(w,'progress');ok('progress shows the knee result alone, not a false drop',!/20 \u2192 18/.test(txt(w))&&/different unit or version/.test(txt(w)));
// legacy push-ups
w=boot({'ta2-tests':JSON.stringify({custom:[],entries:[{id:'a',test:'pushups',date:'2026-08-01',value:25,unit:'reps',note:''},{id:'b',test:'pushups',date:'2026-09-01',value:12,unit:'reps',note:'',variant:'full'}]})},'progress');
ok('old unpaced push-up results are kept but never compared with paced ones',!/25 \u2192 12/.test(txt(w))&&/Earlier format/.test(txt(w)));
// ===== personalization =====
function planWith(entries,words){const x=boot({'ta2-test-safety':'x','ta2-tests':JSON.stringify({custom:[],entries})});makePlan(x);return x;}
const strengthItems=x=>Object.values(PP(x).sessions).filter(s=>s.type==='strength');
let x=planWith([{id:'1',test:'pushups',date:'2026-09-01',value:10,unit:'reps',note:'',variant:'full'}]);
let push=strengthItems(x).flatMap(s=>s.items.main).filter(i=>i.ex==='pushup');
ok('10 full push-ups set push-up sets at about 60 percent (6 reps)',push.length>0&&push.every(i=>i.reps==='6'&&i.name==='Push-up'));
x=planWith([{id:'1',test:'pushups',date:'2026-09-01',value:3,unit:'reps',note:'',variant:'full'}]);
push=strengthItems(x).flatMap(s=>s.items.main).filter(i=>i.ex==='pushup');
ok('fewer than 5 full push-ups start with incline push-ups',push.length>0&&push.every(i=>/Incline push-up/.test(i.name)&&i.reps==='8-12'));
x=planWith([{id:'1',test:'pushups',date:'2026-09-01',value:12,unit:'reps',note:'',variant:'knee'}]);
ok('a knee test starts with knee push-ups',strengthItems(x).flatMap(s=>s.items.main).filter(i=>i.ex==='pushup').every(i=>i.name==='Knee push-up'&&i.reps==='7'));
x=planWith([{id:'1',test:'sit-stand',date:'2026-09-01',value:5,unit:'reps',note:''}]);
ok('a low chair stand swaps the squat for chair sit-to-stands',strengthItems(x).every(s=>!s.items.main.some(i=>i.ex&&x.eval(`LIBMAP["${i.ex}"].p`)==='squat'))&&strengthItems(x).some(s=>s.items.main.some(i=>i.name==='Chair sit-to-stand')));
x=planWith([{id:'1',test:'sit-stand',date:'2026-09-01',value:15,unit:'reps',note:''}]);
ok('a typical chair stand leaves squats alone',!strengthItems(x).some(s=>s.items.main.some(i=>i.name==='Chair sit-to-stand')));
x=planWith([{id:'1',test:'single-leg',date:'2026-09-01',value:4,unit:'seconds',note:'',pass:false,leg:'left'}]);
ok('a missed 10-second hold adds balance work to every strength warm-up',strengthItems(x).length>0&&strengthItems(x).every(s=>s.items.warmup.some(i=>i.ex==='slbal')));
x=planWith([{id:'1',test:'single-leg',date:'2026-09-01',value:30,unit:'seconds',note:'',pass:true,leg:'left'}]);
ok('a pass adds nothing',!strengthItems(x).some(s=>s.items.warmup.some(i=>i.ex==='slbal')));
x=planWith([{id:'1',test:'walk12',date:'2026-09-01',value:0.9,unit:'mi',note:'',variant:'walk'}]);
const cardio=Object.values(PP(x).sessions).filter(s=>s.type==='cardio'&&s.int==='easy').flatMap(s=>s.items.cond);
ok('a walking test makes easy cardio walking',cardio.length===0||cardio.every(i=>i.ex==='walk'));
x=planWith([]);ok('with no tests, plans are unchanged (push-ups use the default)',strengthItems(x).flatMap(s=>s.items.main).filter(i=>i.ex==='pushup').every(i=>i.name==='Push-up'));
// apply to current sessions + undo
x=planWith([]);const tsx={custom:[],entries:[{id:'1',test:'pushups',date:'2026-09-01',value:2,unit:'reps',note:'',variant:'full'},{id:'2',test:'single-leg',date:'2026-09-01',value:4,unit:'seconds',note:'',pass:false,leg:'left'}]};
x.localStorage.setItem('ta2-tests',JSON.stringify(tsx));go(x,'baseline');
ok('the baseline page lists the plan effects',/incline push-ups/.test(txt(x))&&/balance hold/.test(txt(x))&&has(x,'[data-act="bl-apply"]'));
click(x,'[data-act="bl-apply"]');
ok('apply updates current strength sessions',strengthItems(x).every(s=>s.items.warmup.some(i=>i.ex==='slbal'))&&strengthItems(x).flatMap(s=>s.items.main).filter(i=>i.ex==='pushup').every(i=>/Incline/.test(i.name)));
click(x,'[data-act="bl-apply"]');ok('applying twice does not duplicate balance work',strengthItems(x).every(s=>s.items.warmup.filter(i=>i.ex==='slbal').length===1));
go(x,'plan');click(x,'[data-act="undo"]');click(x,'[data-act="undo"]');ok('undo reverses it',!strengthItems(x).some(s=>s.items.warmup.some(i=>i.ex==='slbal')));
// key tests for goals
x=boot();x.eval('PLAN=[PLATES.find(p=>p.name==="Longevity and healthspan").no];savePlan(PLAN)');ok('key tests follow your top goals',Object.keys(x.eval('keyTests()')).length>0);
// ===== manual entry keeps the rules =====
x=boot(null,'progress');click(x,'[data-act="mt-add"][data-test="single-leg"]');$(x,'#mt-value').value='12';click(x,'[data-act="mt-save"]');
ok('manual one-leg entry needs the 10-second answer',/Say whether you held one leg/.test($(x,'#mt-err').textContent));
click(x,'[data-act="mt-pass"][data-v="1"]');$(x,'#mt-value').value='99';click(x,'[data-act="mt-save"]');ok('and respects the 60-second range',/0 to 60/.test($(x,'#mt-err').textContent));
$(x,'#mt-value').value='40';click(x,'[data-act="mt-save"]');ok('then saves with pass',TS(x).entries[0].pass===true);
x=boot(null,'progress');ok('waist-to-height has no hand-entry button, it is a calculator',!has(x,'[data-act="mt-add"][data-test="whtr"]'));x.eval("mSheet.open=true;mSheet.mode='add';mSheet.test=null;render()");click(x,'[data-act="mt-pick"][data-test="whtr"]');ok('picking it in the test chooser opens the calculator form',x.location.hash==='#test:whtr'&&has(x,'#t-waist'));
// ===== backup =====
x=boot({'ta2-test-safety':'x','ta2-height-in':'70','ta2-ols-leg':'right','ta2-walk-route':'track','ta2-test-sound':'0','ta2-tests':JSON.stringify(tsx)});
click(x,'[data-act="opendata"]');click(x,'[data-act="export-copy"]');const pay=$(x,'#backup-text').value;const D=JSON.parse(pay).data;
ok('backup carries tests and the new settings',['ta2-tests','ta2-height-in','ta2-ols-leg','ta2-walk-route','ta2-test-sound','ta2-test-safety'].every(k=>k in D));
const y=boot();click(y,'[data-act="opendata"]');$(y,'#backup-text').value=pay;click(y,'[data-act="restore-text"]');click(y,'[data-act="restore-text"]');
ok('restore brings them back, including pass results',TS(y).entries.some(e=>e.pass===false)&&y.localStorage.getItem('ta2-height-in')==='70');
// ===== wording, Today card =====
x=planWith([]);go(x,'today');ok('Today offers the baseline and links to it',/Take your baseline, if you like/.test(txt(x))&&has(x,'[data-nav="baseline"]'));
const bad=/streak|missed|behind|on track|great job|keep it up|failed|goal weight|better|worse|improv|declin|regress|record|personal best|congrat|crush|smash|PR\b/i;
const pages=[];x.localStorage.setItem('ta2-tests',JSON.stringify(tsx));for(const h of ['baseline','test:pushups','test:single-leg','test:sit-stand','test:walk12','test:rhr','test:whtr','progress']){go(x,h);pages.push(txt(x));}
ok('no streaks, verdicts, or cheerleading on any baseline screen',pages.every(t=>!bad.test(t)));
ok('no em dashes on any baseline screen',pages.every(t=>!/\u2014/.test(t)));
ok('no runtime errors',[w,x,y].every(z=>z.__errs.length===0));
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
~~~~

## 4. `t10.js`: progress page and baseline section (edits only, file not recovered)

The full file was not in the transcript pages I could read, only the edits made to it when the baseline was rebuilt. If you regenerate it, these are the behaviors it was changed to expect (all pass against the baseline build).

The `addM(w, test, value, date, note)` helper opens the manual-entry sheet with `mt-add`, then, if a version picker (`mt-variant`) is present and none is selected, clicks the first version, and if the one-leg pass picker (`mt-pass`) is present, clicks Yes (`data-v="1"`), before it fills `#mt-value`. The progress page section titles are now: Your progress, Since you started, Your lifts and exercises, Your baseline, Add your own test. The core baseline list holds six tests (One-leg stance, 30-second chair stand, Paced push-ups, 12-minute walk or run, Resting heart rate, Waist-to-height ratio) with at least two marked optional, at least six guided starts (`t-open`), at least five hand-entry buttons (`mt-add`) inside the section, and the line "Use the same method each time". The 12-minute section text is split at "Waist-to-height ratio" instead of "More tests". Manual push-up entry asks which version (three `mt-variant` buttons) and refuses to save without one. The sheet name check uses "Paced push-ups", and the custom-test duplicate-name check types "paced PUSH-UPS". The Today card text is "Take your baseline, if you like", with a `baseline-dismiss` button and a `data-nav="baseline"` button. Seeded push-up entries in the test data now carry `variant:'full'`.

## 5. `t2.js`: clock pinning fix (edits only)

`t2.js` failed on some weekdays because the app computes the current week from the real clock. The fix was to pin the app's clock to a Monday at 10:00 inside `beforeParse`, and to make the test itself read time from the app (`w.Date.now()` instead of `Date.now()`) in four spots in its stale-session section. The first line also changed so it accepts the app path as an argument, `fs.readFileSync(process.argv[2]||"app.html","utf8")`. The shim:

~~~~js
beforeParse(w){w.scrollTo=()=>{};
 {const RD=w.Date;const now=new RD();const mon=new RD(now);mon.setDate(now.getDate()-((now.getDay()+6)%7));mon.setHours(10,0,0,0);const OFF=mon.getTime()-RD.now();
  class FD extends RD{constructor(...a){ if(a.length) super(...a); else super(RD.now()+OFF);} static now(){return RD.now()+OFF;}}
  w.Date=FD;}
~~~~

## 6. Suites not recovered: what the chat summary says they covered

The chat summary lists "a dozen files (t.js through t11) with several hundred passing checks". It does not say which file covers which feature, so I have not mapped them. The features it says were built and test-verified across phases were: backup and restore; gym-session resume across reloads; timestamp-based timers; screen wake lock; a "Leave session" control; the editable week board and session sheet with a Not Scheduled tray, drag-and-drop and day-chip alternatives, and undo up to 30 steps; the Plan Review page (0 to 100 score, six dose gauges with cited and uncited labels, ranked suggestions, result timelines, evidence confidence); ranked goal selection (up to five goals, weighted 40, 25, 17, 11, 7); A, B, C rotation scheduling; the Block Review screen (default "Keep my sessions", "Rebuild from my plates" saving the prior week for restore); gym mode per-set load and reps with prefill from the last session, the post-session confirmation screen, Undo Last Set, and the session summary page; and the Progress page with the optional baseline system.

To regenerate them, follow the `t11.js` pattern: one `boot()` per scenario, seed `localStorage`, drive the UI through `data-act` and `data-nav` hooks, assert on rendered text and on the stored JSON, and add a negative run against the previous build to prove each check can fail.

## 7. Older suite: `test13.js` for the earlier Atlas file (complete, older app)

This belongs to the earlier single-file app (`training-atlas.html`, the Atlas catalog of 100 entries), not the redesign. It checks that the sensitive Goal entries stay non-diagnostic. It reads `/mnt/user-data/outputs/training-atlas.html`, so change that path before running. Other files in that older series (`test2.js` goal ranking, cardio preference and migration; `test16.js` loading an older saved plan with no `log` or `tests` fields; `test18.js` export and import round trip) were only partly visible and are not reproduced.

~~~~js
const {JSDOM}=require('jsdom');
const html=require('fs').readFileSync('/mnt/user-data/outputs/training-atlas.html','utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/',beforeParse(w){w.scrollTo=()=>{};w.matchMedia=()=>({matches:false}); w.HTMLDialogElement.prototype.showModal=function(){ this.open=true; }; w.HTMLDialogElement.prototype.close=function(){ this.open=false; };}});
const w=dom.window,d=w.document;
const errs=[]; w.addEventListener('error',e=>errs.push(String(e.error&&e.error.stack||e.message)));
function check(name,cond){ if(!cond){ console.log('FAIL:',name); process.exitCode=1; } else console.log('pass:',name); }
const open=name=>{ const search=d.querySelector('#q'); search.value=name; search.dispatchEvent(new w.Event('input',{bubbles:true}));
 const card=[...d.querySelectorAll('.card')].find(c=>c.textContent.includes(name)); card.dispatchEvent(new w.MouseEvent('click',{bubbles:true})); return d.querySelector('#d-body').textContent; };

let t=open('Mental health');
check('Mental health does not self-score', /isn.t a substitute for a clinical screening/.test(t));
check('Mental health names real clinical tools without administering them', /PHQ-9/.test(t) && /GAD-7/.test(t));
check('Mental health tells you to talk to a professional if trending badly', /talk to a professional/.test(t));

t=open('Sense of purpose');
check('Sense of purpose refuses to invent a number', /not going to invent one/.test(t));

t=open('Weight management');
check('Weight management has real waist circumference thresholds', /102 cm/.test(t) && /88 cm/.test(t));

console.log('errors', errs);
if(errs.length) process.exitCode=1;
~~~~

## 8. Suggested first steps for Claude Code

Place the redesign app file in the same folder, run `t11.js`, and report any failures before changing anything. Failures at this stage are most likely caused by this rebuild (a transcription slip) or by the app having moved on since the transcript, so check the app code before editing a test. Then regenerate the missing suites from section 6, and run a negative check against an older build of the app to prove they can fail.
