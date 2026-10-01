# Phase 1, Part A: Safety net

> Part of [Phase 1: Foundation](2026-09-30-phase-1-foundation.md). Read the index first.

**Goal of this part:** the current app, unchanged in behavior, sitting inside a build, with ten test suites guarding it and a way to prove each suite can fail.

**State of the code in this part:** every file below was written and run in a scratch copy during planning. Against the current `training-atlas-redesign.html` the ten suites pass 541 checks, and the 21 deliberate breakages in `prove.js` are all caught. Executing this part is mostly placing files and confirming the same numbers.

---

### Task A1: Project scaffolding

**Goal:** A Node project with consistent line endings, so tests and fixtures behave the same on every machine.

**Files:**
- Modify: `package.json`
- Modify: `.gitignore`
- Create: `.gitattributes`

**Acceptance Criteria:**
- [ ] `npm test` runs `tests/legacy/t11.js` and prints `ALL PASS`
- [ ] `git status` shows no line-ending warnings after `git add -A`

**Verify:** `npm test` → last line `ALL PASS`

**Steps:**

- [ ] **Step 1: Write `.gitattributes`**

```
* text=auto eol=lf
*.png binary
*.jpg binary
*.woff2 binary
```

- [ ] **Step 2: Write `.gitignore`**

```
node_modules/
dist/
dist-test/
.wrangler/
*.log
```

- [ ] **Step 3: Replace `package.json`**

`type` is deliberately not set to `module`: the legacy-style suites are CommonJS `.js` files. Build scripts use `.mjs`.

```json
{
  "name": "training-atlas",
  "private": true,
  "version": "0.1.0",
  "scripts": {
    "test": "node tests/legacy/t11.js training-atlas-redesign.html"
  },
  "devDependencies": {
    "jsdom": "^30.1.1"
  }
}
```

- [ ] **Step 4: Install, renormalise line endings, run**

```bash
npm install
git add --renormalize .
npm test
```

Expected: 95 lines starting `pass:` and a last line `ALL PASS`.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Scaffold: package scripts, gitignore, LF line endings"
```

---

### Task A2: Shared test harness and runner

**Goal:** One harness every new suite uses, and one command that runs all suites and totals the checks.

**Files:**
- Create: `tests/legacy/harness.js`
- Create: `tests/legacy/run-all.js`
- Modify: `package.json` (the `test` script)

**Acceptance Criteria:**
- [ ] `node tests/legacy/run-all.js` runs `t11.js` and reports `95 checks passed across 1 suites. ALL PASS`
- [ ] The harness pins the app clock to Monday 10:00 of the current week, shared across every window in a run

**Verify:** `npm test` → `95 checks passed across 1 suites. ALL PASS`

**Steps:**

- [ ] **Step 1: Create `tests/legacy/harness.js`**

How it works: each scenario boots a fresh jsdom window from the app's HTML. Before the app's script runs, the harness stubs what jsdom lacks (print, matchMedia, wake lock, vibrate, clipboard, downloads), replaces `Date` with a version whose clock starts on Monday 10:00 and can be moved forward by adding to `w.__shift`, and seeds `localStorage`. `PP`, `TS`, `PLANNOS`, `KV`, and `dump` are the only helpers that read saved data. When storage moves in Part B, only those change.

~~~~js
/* Shared harness for the legacy-style jsdom suites.
   Each suite boots a fresh window per scenario, drives the UI through data-act / data-nav hooks,
   and asserts on rendered text and on stored data. Usage: node tests/legacy/<suite>.js [path-to-app.html] */
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const APP=process.argv[2]||path.join(__dirname,'..','..','training-atlas-redesign.html');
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
   if(opts.noStorage){Object.defineProperty(w,'localStorage',{configurable:true,get(){throw new Error('storage blocked');}});}
   else if(store){for(const k in store)w.localStorage.setItem(k,store[k]);}
   w.__errs=[];w.addEventListener('error',e=>w.__errs.push(e.message));
  }});
 return dom.window;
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
const dump=w=>{const o={};for(let i=0;i<w.localStorage.length;i++){const k=w.localStorage.key(i);o[k]=w.localStorage.getItem(k);}return o;};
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
module.exports={boot,ok,$,$$,has,click,change,input,key,txt,sheetT,toastT,go,dump,PP,TS,PLANNOS,KV,DAY,makePlan,strengthIds,finish,html};
~~~~

- [ ] **Step 2: Create `tests/legacy/run-all.js`**

~~~~js
/* Runs every legacy-style suite against one app file and prints a total.
   Usage: node tests/legacy/run-all.js [path-to-app.html]   (default: training-atlas-redesign.html at the repo root) */
const {spawnSync}=require('child_process');const fs=require('fs');const path=require('path');
const app=process.argv[2]||path.join(__dirname,'..','..','training-atlas-redesign.html');
const suites=fs.readdirSync(__dirname).filter(f=>/^t\d+.*\.js$/.test(f)).sort();
let pass=0,failed=[];
for(const s of suites){
 const r=spawnSync(process.execPath,[path.join(__dirname,s),app],{encoding:'utf8',timeout:300000});
 const out=(r.stdout||'')+(r.stderr||'');
 const p=(out.match(/^pass: /gm)||[]).length, f=out.split('\n').filter(l=>/^FAIL: /.test(l));
 pass+=p;
 const okRun=r.status===0&&/ALL PASS/.test(out);
 console.log((okRun?'ok   ':'FAIL ')+s+'  '+p+' passed'+(f.length?', '+f.length+' failed':'')+(okRun||f.length?'':'  (did not finish: exit '+r.status+')'));
 f.forEach(l=>console.log('     '+l));
 if(!okRun) failed.push(s);
}
console.log(pass+' checks passed across '+suites.length+' suites'+(failed.length?'. FAILED: '+failed.join(', '):'. ALL PASS'));
process.exit(failed.length?1:0);
~~~~

- [ ] **Step 3: Point `npm test` at the runner**

In `package.json`, set:

```json
"scripts": {
  "test": "node tests/legacy/run-all.js"
}
```

- [ ] **Step 4: Run**

Run: `npm test`
Expected:

```
ok   t11.js  95 passed
95 checks passed across 1 suites. ALL PASS
```

- [ ] **Step 5: Commit**

```bash
git add tests/legacy/harness.js tests/legacy/run-all.js package.json
git commit -m "Add shared jsdom harness and suite runner"
```

---

### Task A3: Rebuild the nine lost suites

**Goal:** Characterization tests for every area the lost suites covered, written against the current single file.

**Files:**
- Create: `tests/legacy/t01-backup.js` (39 checks)
- Create: `tests/legacy/t02-gym.js` (68 checks)
- Create: `tests/legacy/t03-week-board.js` (68 checks)
- Create: `tests/legacy/t04-review.js` (45 checks)
- Create: `tests/legacy/t05-intake-goals.js` (53 checks)
- Create: `tests/legacy/t06-atlas-front-door.js` (44 checks)
- Create: `tests/legacy/t07-rotation.js` (37 checks)
- Create: `tests/legacy/t08-block-review.js` (35 checks)
- Create: `tests/legacy/t09-progress.js` (57 checks)

**Acceptance Criteria:**
- [ ] `npm test` reports `541 checks passed across 10 suites. ALL PASS`
- [ ] No suite depends on the real weekday or time of day

**Verify:** `npm test` → `541 checks passed across 10 suites. ALL PASS`

**Things these suites reach into.** Through `w.eval`: `render`, `tTick`, `gymTick`, `gymSession`, `keyTests`, `savePlan`, `reviewCompute`, `ppLoad`, `parseFreeText`, `tRun`, `mSheet`, `gym`, `LIB`, `LIBMAP`, `PLATES`, `byNo`, `byName`, and the assignable `PLAN` and `dataOpen`. This list is the test-hook list in Task A5. Keep it short: prefer driving the UI and reading saved data.

**Known behavior these suites record, not endorse.** Two things in the current app are wrong and are fixed later, so the suites avoid asserting them: gym mode's Edit button does not save its changes (fixed in Part E), and renaming an exercise row keeps its old identity (fixed by migration in Part B and removed in Part E). One odd behavior is asserted because it is current behavior: some suggestions show a negative effect on the score and are still listed.

**Steps:**

For each file: create it with the content below, run it alone, confirm `ALL PASS` and the stated count, then commit. If a check fails, read the app code before touching the test. A failure here means the app differs from the file these were written against.

- [ ] **Step 1: `tests/legacy/t01-backup.js`**

~~~~js
/* Backup and restore, and what happens when the browser will not store anything. */
const {boot,ok,$,$$,has,click,input,txt,sheetT,toastT,go,dump,PP,TS,PLANNOS,KV,makePlan,finish}=require('./harness.js');
const status=w=>$(w,'#backup-status').textContent;

// ===== the data link and sheet =====
let w=boot();makePlan(w);
ok('main screens carry the quiet saved line',/Saved on this device\./.test(txt(w))&&has(w,'[data-act="opendata"]'));
click(w,'[data-act="opendata"]');
ok('the sheet explains where data lives and that no backup exists yet',/saved on this device, in this browser/.test(sheetT(w))&&/You have not backed up yet/.test(sheetT(w)));
ok('it offers download, copy, restore from text, restore from file',has(w,'[data-act="export-file"]')&&has(w,'[data-act="export-copy"]')&&has(w,'[data-act="restore-text"]')&&has(w,'#backup-file'));
// ===== export =====
click(w,'[data-act="export-copy"]');
const pay=$(w,'#backup-text').value;const P=JSON.parse(pay);
ok('the backup is labelled as a version 1 Training Atlas backup with a timestamp',P.app==='training-atlas'&&P.version===1&&!isNaN(new Date(P.exportedAt).getTime()));
ok('it carries the plan, the plates, the prefs and the commit flag as stored strings',['ta2-practice-plan','ta2-draft-plan','ta2-plan-prefs','ta2-committed'].every(k=>typeof P.data[k]==='string'));
ok('the practice plan inside matches what is stored',P.data['ta2-practice-plan']===KV(w,'ta2-practice-plan'));
ok('working keys are left out of the backup',!('ta2-gym-state' in P.data)&&!('ta2-last-backup' in P.data)&&!('ta2-storage-check' in P.data));
ok('copy goes to the clipboard',w.__clip.length===1&&w.__clip[0]===pay);
click(w,'[data-act="export-file"]');
ok('download saves a dated file, records the backup time and says so',/^training-atlas-backup-\d{4}-\d{2}-\d{2}\.json$/.test(w.__downloads[0]||'')&&!!KV(w,'ta2-last-backup')&&/Download started/.test(status(w)));
click(w,'[data-act="closedata"]');click(w,'[data-act="opendata"]');
ok('the sheet then shows the last backup date',/Last backup: /.test(sheetT(w)));
click(w,'[data-act="closedata"]');ok('close hides the sheet',!has(w,'#backup-text'));

// ===== restore: validation, nothing changes on a bad file =====
let y=boot();click(y,'[data-act="opendata"]');
click(y,'[data-act="restore-text"]');ok('an empty box is refused',/Paste a backup into the box first/.test(status(y)));
const tryRestore=(z,text)=>{input(z,'#backup-text',text);click(z,'[data-act="restore-text"]');return status(z);};
ok('text that is not JSON is refused plainly',/not a readable backup/.test(tryRestore(y,'hello')));
ok('JSON from another app is refused',/not a Training Atlas backup/.test(tryRestore(y,JSON.stringify({app:'other',version:1,data:{}}))));
ok('a wrong version is refused',/not a Training Atlas backup/.test(tryRestore(y,JSON.stringify({app:'training-atlas',version:2,data:{'ta2-committed':'1'}}))));
ok('a backup with no known keys is refused as empty',/That backup is empty/.test(tryRestore(y,JSON.stringify({app:'training-atlas',version:1,data:{'something-else':'1'}}))));
const withKey=(k,v)=>{const b=JSON.parse(pay);b.data[k]=JSON.stringify(v);return JSON.stringify(b);};
ok('a plan with the wrong shape is refused and named',/looks damaged \(ta2-practice-plan\)/.test(tryRestore(y,withKey('ta2-practice-plan',{sessions:{},days:{}}))));
ok('a plate list with the wrong shape is refused',/looks damaged \(ta2-draft-plan\)/.test(tryRestore(y,withKey('ta2-draft-plan',[1,2]))));
ok('test results with the wrong shape are refused',/looks damaged \(ta2-tests\)/.test(tryRestore(y,withKey('ta2-tests',{entries:[{test:'x'}]}))));
ok('an unknown schedule mode is refused',/looks damaged \(ta2-practice-plan\)/.test(tryRestore(y,withKey('ta2-practice-plan',Object.assign(PP(w),{mode:'sideways'})))));
ok('after every refusal nothing was written',Object.keys(dump(y)).length===0);

// ===== restore: two taps, then everything comes back =====
input(y,'#backup-text',pay);click(y,'[data-act="restore-text"]');
ok('the first tap only warns that it replaces what is here',/replaces the plan on this device/.test(status(y))&&!KV(y,'ta2-practice-plan'));
input(y,'#backup-text',pay);click(y,'[data-act="restore-text"]');
ok('editing the text disarms the confirmation',/replaces the plan on this device/.test(status(y))&&!KV(y,'ta2-practice-plan'));
click(y,'[data-act="restore-text"]');
ok('the second tap restores the plan, plates and prefs',JSON.stringify(PP(y))===JSON.stringify(PP(w))&&JSON.stringify(PLANNOS(y))===JSON.stringify(PLANNOS(w))&&KV(y,'ta2-plan-prefs')===KV(w,'ta2-plan-prefs'));
ok('a restored saved plan opens on Today and says so',y.location.hash==='#today'&&/Backup restored/.test(toastT(y))&&!has(y,'#backup-text'));
// restore replaces, it does not merge
let z=boot({'ta2-tests':JSON.stringify({custom:[],entries:[{id:'a',test:'plank',date:'2026-08-01',value:60,unit:'seconds',note:''}]}),'ta2-units':'kg'});
click(z,'[data-act="opendata"]');input(z,'#backup-text',pay);click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('restore replaces what was there: keys missing from the backup are removed',KV(z,'ta2-tests')===null&&KV(z,'ta2-units')===null);
// unknown keys ignored
const extra=JSON.parse(pay);extra.data['evil-key']='x';
z=boot();click(z,'[data-act="opendata"]');input(z,'#backup-text',JSON.stringify(extra));click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('keys the app does not know are never written',KV(z,'evil-key')===null&&!!KV(z,'ta2-practice-plan'));
// a draft-only backup lands on the plan screen
z=boot();click(z,'[data-act="opendata"]');input(z,'#backup-text',JSON.stringify({app:'training-atlas',version:1,data:{'ta2-draft-plan':'["204"]'}}));click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('a backup with only a draft opens the plan screen',z.location.hash==='#plan'&&/Your draft plan/.test(txt(z)));
// restore ends a session in progress
z=boot(dump(w),'today');click(z,'[data-act="startsession"]');
ok('(a session is in progress before the restore)',!!KV(z,'ta2-gym-state')&&has(z,'.ta-gym'));
z=boot(dump(z));
ok('(and it resumes on reload)',has(z,'.ta-gym'));
z.eval('dataOpen=true;render()');input(z,'#backup-text',pay);click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('restoring ends a session in progress',KV(z,'ta2-gym-state')===null&&z.eval('gym.sid')===null&&!has(z,'.ta-gym'));
// file restore path
const f=boot();click(f,'[data-act="opendata"]');
const fi=$(f,'#backup-file');Object.defineProperty(fi,'files',{value:[new f.File([pay],'b.json',{type:'application/json'})]});
fi.dispatchEvent(new f.Event('change',{bubbles:true}));
setTimeout(()=>{
 ok('choosing a file loads it into the box and waits for the restore tap',$(f,'#backup-text').value===pay&&/Backup loaded/.test(status(f))&&!KV(f,'ta2-practice-plan'));

 // ===== a browser that will not store anything =====
 const n=boot(null,'',{noStorage:true});
 ok('with storage blocked the app still starts and says nothing will be saved',/will not save your plan/.test(txt(n))&&/Not saved on this device/.test(txt(n))&&n.__errs.length===0);
 makePlan(n);
 ok('a plan can still be built and run from memory for this visit',n.location.hash==='#today'&&has(n,'[data-act="startsession"]'));
 click(n,'[data-act="opendata"]');
 ok('the sheet says to copy a backup before closing',/not saving anything right now/.test(sheetT(n)));
 click(n,'[data-act="export-copy"]');
 const np=JSON.parse($(n,'#backup-text').value);
 ok('and the backup still contains the in-memory plan',!!np.data['ta2-practice-plan']&&np.data['ta2-committed']==='1');
 click(n,'[data-act="closedata"]');click(n,'[data-act="startsession"]');
 ok('gym mode warns that sets will not be remembered',/Not saving on this device/.test(txt(n)));
 ok('no em dashes in the data sheet or banners',!/\u2014/.test(sheetT(y)+txt(n)));
 finish([w,y,z,f,n]);
},500);
~~~~

Run: `node tests/legacy/t01-backup.js` → `ALL PASS`, 39 passes.

- [ ] **Step 2: `tests/legacy/t02-gym.js`**

~~~~js
/* Gym mode: per-set logging, rest timer, undo, finish, leave, resume after reload, and the session summary.
   The default plan (bodyweight, 45 minutes, 3 days) puts Strength A on Monday with 8 exercises:
   walk warm-up (timed), hip and shoulder circles, bodyweight squat, push-up, hip thrust, pull-up, plank (timed), breathing (timed). */
const {boot,ok,$,$$,has,click,input,txt,toastT,go,dump,PP,KV,DAY,makePlan,finish}=require('./harness.js');
const G=w=>JSON.parse(KV(w,'ta2-gym-state'));
const tick=(w,ms)=>{w.__shift+=ms;w.eval('gymTick()');};
const done=w=>click(w,'[data-act="gymdone"]');
const head=w=>$(w,'.ta-gym h1').textContent;

let w=boot();makePlan(w);
const sid=PP(w).days[0][0];
ok('Today offers the session with one commit button',/Strength A/.test(txt(w))&&$$(w,'[data-act="startsession"]').length===1&&/8 exercises/.test(txt(w)));
click(w,'[data-act="startsession"]');
ok('starting opens gym mode at its own address, full screen',w.location.hash==='#gym:'+sid&&has(w,'.ta-gym')&&!has(w,'.ta-nav')&&!has(w,'.ta-header'));
ok('the screen is kept awake and the session is saved as in progress',w.__wake>=1&&G(w).sid===sid&&G(w).i===0&&G(w).setNo===1);
// ===== a timed exercise =====
ok('one exercise at a time: name, position, set count, prescription',head(w)==='Brisk walk warm-up'&&/1 of 8/.test(txt(w))&&/Set 1 of 1/.test(txt(w))&&/5 min/.test(txt(w)));
ok('timed exercises have no load or reps boxes',!has(w,'#gym-load')&&!has(w,'#gym-reps'));
ok('the next exercise is shown as a peek',/Next: Hip and shoulder circles/.test(txt(w)));
done(w);
ok('Set done on a one-set exercise moves straight to the next exercise',head(w)==='Hip and shoulder circles'&&/2 of 8/.test(txt(w))&&G(w).done.length===1);
ok('a timed set is recorded as done, with its target and no numbers',G(w).done[0].kind==='time'&&G(w).done[0].target==='5 min'&&G(w).done[0].load===undefined);
ok('nothing is written to the log until Finish',PP(w).log.length===0);
// ===== load and reps =====
ok('reps are prefilled from the prescription and load starts blank',$(w,'#gym-reps').value==='5'&&$(w,'#gym-load').value==='');
done(w);
ok('a set with a blank load is stored with no load',G(w).done[1].kind==='reps'&&G(w).done[1].load===null&&G(w).done[1].reps===5&&G(w).done[1].unit==='lb');
ok('then the squat, 2 sets, reps prefilled from the low end of the range',head(w)==='Bodyweight squat'&&/Set 1 of 2/.test(txt(w))&&$(w,'#gym-reps').value==='15');
click(w,'[data-act="gym-load-inc"]');click(w,'[data-act="gym-load-inc"]');
ok('load steps by 5 pounds',$(w,'#gym-load').value==='10');
click(w,'[data-act="gym-load-dec"]');click(w,'[data-act="gym-load-dec"]');click(w,'[data-act="gym-load-dec"]');
ok('and never goes below zero',$(w,'#gym-load').value==='0');
click(w,'[data-act="gym-reps-inc"]');ok('reps step by 1',$(w,'#gym-reps').value==='16');
click(w,'[data-act="gym-unit"]');
ok('the unit switches to kilograms and is remembered',KV(w,'ta2-units')==='kg'&&/kg/.test($(w,'[data-act="gym-unit"]').textContent));
click(w,'[data-act="gym-load-inc"]');ok('kilograms step by 2.5',$(w,'#gym-load').value==='2.5');
click(w,'[data-act="gym-unit"]');
input(w,'#gym-load','45');input(w,'#gym-reps','12');
ok('typed numbers are kept as the session state',G(w).load==='45'&&G(w).reps==='12');
done(w);
ok('Set done records load, reps, unit, exercise and set number',(d=>d.load===45&&d.reps===12&&d.unit==='lb'&&d.ex==='bwsquat'&&d.key==='ex:bwsquat'&&d.set===1&&d.i===2)(G(w).done[2]));
// ===== rest =====
ok('rest starts by itself from the prescription (60 s)',G(w).resting===true&&/Rest/.test(txt(w))&&$(w,'#gym-rest-txt').textContent==='1:00');
ok('during rest the boxes give way to the last set, and the button skips rest',!has(w,'#gym-load')&&/Last set: 45 lb × 12/.test(txt(w))&&$(w,'[data-act="gymdone"]').textContent==='Skip rest');
tick(w,30000);ok('the rest clock runs from timestamps',$(w,'#gym-rest-txt').textContent==='0:30');
tick(w,31000);
ok('when rest ends the next set is ready, starting from the numbers just logged',G(w).resting===false&&/Set 2 of 2/.test(txt(w))&&$(w,'#gym-load').value==='45'&&$(w,'#gym-reps').value==='12');
done(w);
ok('after the last set of an exercise the next exercise opens with no rest',head(w)==='Push-up'&&G(w).resting===false&&/Set 1 of 2/.test(txt(w)));
ok('a new exercise is prefilled from its own prescription again',$(w,'#gym-reps').value==='8'&&$(w,'#gym-load').value==='');
done(w);ok('(resting after push-up set 1)',G(w).resting===true);
done(w);ok('Skip rest ends the rest at once',G(w).resting===false&&/Set 2 of 2/.test(txt(w)));
// ===== undo =====
click(w,'[data-act="gymundo"]');
ok('Undo last set removes it and returns to that set with its numbers',G(w).done.length===4&&/Set 1 of 2/.test(txt(w))&&head(w)==='Push-up'&&$(w,'#gym-reps').value==='8'&&/Last set removed/.test(toastT(w)));
click(w,'[data-act="gymundo"]');
ok('undo steps back across exercises',head(w)==='Bodyweight squat'&&/Set 2 of 2/.test(txt(w))&&$(w,'#gym-load').value==='45'&&G(w).done.length===3);
done(w);
// ===== the session clock =====
tick(w,5*60000);
ok('the session clock also runs from timestamps',w.eval('gym.elapsed')>=360);
// ===== clamping =====
input(w,'#gym-reps','5000');input(w,'#gym-load','99999');done(w);
ok('absurd numbers are clamped (reps 999, load 2000)',(d=>d.reps===999&&d.load===2000)(G(w).done[4]));
click(w,'[data-act="gymundo"]');input(w,'#gym-reps','10');input(w,'#gym-load','');done(w);done(w);
// ===== edit =====
click(w,'[data-act="gymedit"]');
ok('Edit shows the sets and reps fields',has(w,'#gym-sets')&&has(w,'#gym-reps')&&$(w,'[data-act="gymedit"]').textContent==='Save');
click(w,'[data-act="gymedit"]');
ok('Save returns to the set screen',!has(w,'#gym-sets')&&$(w,'[data-act="gymedit"]').textContent==='Edit');
// ===== reload mid-session =====
let r=boot(dump(w));
ok('a reload goes straight back to the same exercise and set',r.location.hash==='#gym:'+sid&&head(r)===head(w)&&r.eval('gym.i')===w.eval('gym.i')&&r.eval('gym.setNo')===w.eval('gym.setNo'));
ok('logged sets and the numbers in the boxes survive the reload',r.eval('gym.done.length')===G(w).done.length&&$(r,'#gym-reps').value===$(w,'#gym-reps').value);
ok('the wake lock is requested again',r.__wake>=1);
r.document.dispatchEvent(new r.Event('visibilitychange'));
ok('and again whenever the app becomes visible',r.__wake>=2);
let r2=boot(dump(w),'plate:001');
ok('a shared entry link still wins over a session in progress',/Maximal strength/.test(txt(r2))&&r2.eval('gym.sid')===sid);
const stale=dump(w);const sg=JSON.parse(stale['ta2-gym-state']);sg.savedAt=Date.now()-9*3600*1000;stale['ta2-gym-state']=JSON.stringify(sg);
r2=boot(stale,'',{realClock:true});
ok('a session left for more than 8 hours is dropped',KV(r2,'ta2-gym-state')===null&&!has(r2,'.ta-gym'));
const gone=dump(w);const gg=JSON.parse(gone['ta2-gym-state']);gg.sid='nope';gone['ta2-gym-state']=JSON.stringify(gg);
r2=boot(gone);
ok('a saved session whose plan session no longer exists is dropped',KV(r2,'ta2-gym-state')===null&&!has(r2,'.ta-gym'));
// ===== leave =====
click(w,'[data-act="gymleave"]');
ok('Leave session offers three choices and says how far you got',/Leave this session\?/.test(txt(w))&&has(w,'[data-act="gymfinish"]')&&has(w,'[data-act="gymdiscard"]')&&has(w,'[data-act="gymkeep"]')&&/You have finished \d of 8 exercises/.test(txt(w)));
click(w,'[data-act="gymkeep"]');ok('Keep going returns to the session',!/Leave this session/.test(txt(w))&&has(w,'[data-act="gymdone"]'));
// ===== finish =====
let guard=0;while(!w.eval('gym.allDone')&&guard++<40) done(w);
ok('after the final set the screen says so and shows the last set',/That is the session\./.test(txt(w))&&/Last set: /.test(txt(w))&&has(w,'[data-act="gymundo"]')&&has(w,'[data-act="gymfinish"]'));
ok('still nothing in the log before Finish',PP(w).log.length===0);
r=boot(dump(w));ok('the final review screen survives a reload',/That is the session\./.test(txt(r)));
click(w,'[data-act="gymundo"]');ok('a slip on the last set can be undone before it is written',!/That is the session/.test(txt(w))&&head(w)==='Extended-exhale breathing');
done(w);
const nSets=G(w).done.length;
click(w,'[data-act="gymfinish"]');
let L=PP(w).log;
ok('Finish writes one log entry with every set',L.length===1&&L[0].sets.length===nSets&&nSets===13);
ok('the entry carries session, day, week, block, name, date and duration',L[0].sessionId===sid&&L[0].dayIdx===0&&L[0].week===1&&L[0].block===1&&L[0].name==='Strength A'&&!isNaN(new Date(L[0].date).getTime())&&L[0].dur>=360);
ok('the in-progress state is cleared and timers stopped',KV(w,'ta2-gym-state')===null&&w.eval('gym.sid')===null&&w.eval('gym.elTimer')===null);
// ===== summary =====
ok('Finish opens the summary',w.location.hash==='#summary'&&/Session logged\./.test(txt(w))&&/Session logged\. 13 sets\./.test(toastT(w)));
ok('the summary lists the session, minutes, and set and exercise counts',/Strength A · about \d+ min · 13 sets across 8 exercises/.test(txt(w)));
ok('each exercise shows its sets, timed ones as done',/Bodyweight squat45 lb × 12, 45 lb × 12/.test(txt(w))&&/Brisk walk warm-updone/.test(txt(w)));
ok('with no earlier session there is no Last time line',!/Last time:/.test(txt(w)));
ok('the summary wording is neutral',!/great|record|personal best|streak|crush|better|worse/i.test(txt(w)));
go(w,'plan');ok('the week board marks the day done',/Done/.test(txt(w)));
// ===== the second time: last time's numbers =====
go(w,'today');click(w,'[data-act="startsession"]');done(w);
ok('an exercise done before shows Last time',/Last time: 5/.test(txt(w)));
done(w);
ok('and prefills load and reps from last time’s matching set',head(w)==='Bodyweight squat'&&$(w,'#gym-load').value==='45'&&$(w,'#gym-reps').value==='12');
done(w);click(w,'[data-act="gymleave"]');click(w,'[data-act="gymfinish"]');
L=PP(w).log;
ok('Log it and finish writes a partial session, newest first',L.length===2&&L[0].sets.length===3&&L[1].sets.length===13);
ok('the summary now shows Last time under exercises done before',/Last time: 45 lb × 12, 45 lb × 12/.test(txt(w)));
// ===== discard, and leaving with nothing logged =====
go(w,'today');click(w,'[data-act="startsession"]');done(w);done(w);click(w,'[data-act="gym-unit"]');click(w,'[data-act="gymundo"]');done(w);
ok('a load logged in another unit is not carried into the box',KV(w,'ta2-units')==='kg'&&head(w)==='Bodyweight squat'&&$(w,'#gym-load').value===''&&$(w,'#gym-reps').value==='12');
click(w,'[data-act="gym-unit"]');
click(w,'[data-act="gymleave"]');click(w,'[data-act="gymdiscard"]');
ok('Discard writes nothing and goes back to Today',PP(w).log.length===2&&w.location.hash==='#today'&&/Session discarded/.test(toastT(w))&&KV(w,'ta2-gym-state')===null);
click(w,'[data-act="startsession"]');click(w,'[data-act="gymleave"]');click(w,'[data-act="gymfinish"]');
ok('leaving early with no sets goes straight to Today, with no empty summary',w.location.hash==='#today'&&PP(w).log[0].sets.length===0);
// ===== returning after two weeks =====
const back=dump(w);back['ta2-last-visit']=String(w.Date.now()-15*DAY);
let b=boot(back,'today');
ok('after two or more weeks away Today welcomes you back with a lighter session',/Welcome back\./.test(txt(b))&&/Strength A, light/.test(txt(b))&&$(b,'[data-act="startsession"]').dataset.light==='1');
ok('with no count of what was missed',!/missed|behind|streak/i.test(txt(b)));
click(b,'[data-act="startsession"]');
ok('the lighter session is shorter and trims accessories to one',b.eval('gymSession().min')===31&&b.eval('gymSession().items.acc.length')<=1&&/Strength A, light/.test(txt(b)));
// ===== an empty session cannot be started =====
let e=boot();go(e,'start');click(e,'[data-act="start-blank"]');click(e,'[data-act="commitblank"]');click(e,'[data-act="addsession"]');click(e,'[data-act="newsess"][data-type="strength"][data-how="empty"]');click(e,'[data-act="s-day"][data-v="0"]');click(e,'[data-act="closesession"]');go(e,'today');
ok('a session with no exercises offers Add exercises first, not Start',!has(e,'[data-act="startsession"]')&&/Add exercises first/.test(txt(e)));
ok('no em dashes in gym mode or the summary',!/\u2014/.test(txt(b)+txt(w)));
finish([w,r,r2,b,e]);
~~~~

Run: `node tests/legacy/t02-gym.js` → `ALL PASS`, 68 passes.

- [ ] **Step 3: `tests/legacy/t03-week-board.js`**

~~~~js
/* The planner workspace: week board, Not scheduled tray, session sheet, exercise picker, guardrail notes, and undo.
   The default plan puts Strength A on Monday, Easy cardio on Wednesday, Strength B on Friday. Equipment in the plan: bodyweight only. */
const {boot,ok,$,$$,has,click,change,input,key,txt,sheetT,toastT,go,dump,PP,KV,makePlan,finish}=require('./harness.js');
const S=(w,id)=>PP(w).sessions[id];
const open=(w,id)=>click(w,'[data-act="opensession"][data-id="'+id+'"]');
const close=w=>click(w,'#sheet-root [data-act="closesession"]');
const picks=w=>$$(w,'#pick-list [data-act="pick-add"]').map(b=>b.dataset.ex);

let w=boot();makePlan(w);go(w,'plan');
const [A,C,B]=[PP(w).days[0][0],PP(w).days[2][0],PP(w).days[4][0]];
// ===== the board =====
ok('the board shows the block and week, seven day rows, and the tray',/Block 1 · week 1 of 8/.test(txt(w))&&$$(w,'.ta-day-row').length===7&&/Not scheduled/.test(txt(w))&&/Nothing waiting/.test(txt(w)));
ok('sessions sit on Monday, Wednesday and Friday, and other days invite a session',$$(w,'.ta-day-row').map(r=>r.querySelectorAll('[data-act="opensession"]').length).join('')==='1010100'&&$$(w,'.ta-day-slot').length>=4);
ok('each card shows type, difficulty, exercise count and minutes',/Strength · Moderate · 8 exercises · about 45 min/.test(txt(w)));
ok('Undo starts disabled, and the plan score links to the review',$(w,'[data-act="undo"]').disabled&&/Plan score \d+ of 100\. See the review/.test(txt(w))&&has(w,'[data-nav="review"]'));
// ===== the sheet: session fields save as they are made =====
open(w,A);
ok('a card opens the session sheet as a dialog',has(w,'#sheet-root [role="dialog"]')&&$(w,'[data-f="name"]').value==='Strength A');
ok('the sheet has no Save button and never uses the commit color',!has(w,'#sheet-root .ta-btn--commit')&&!/\bSave\b/.test(sheetT(w)));
ok('six sections, each with Add exercise',$$(w,'[data-act="pickex"]').map(b=>b.dataset.sec).join(',')==='warmup,skill,main,acc,cond,cool');
change(w,'[data-f="name"]','Legs and push');
ok('renaming saves at once',S(w,A).name==='Legs and push');
change(w,'[data-f="name"]','   ');
ok('a blank name is refused and the old one comes back',S(w,A).name==='Legs and push'&&$(w,'[data-f="name"]').value==='Legs and push'&&/A session needs a name/.test(toastT(w)));
change(w,'[data-f="min"]','3');
ok('minutes below 5 are refused',S(w,A).min===45&&$(w,'[data-f="min"]').value==='45'&&/between 5 and 240/.test(toastT(w)));
change(w,'[data-f="min"]','300');ok('minutes above 240 are refused',S(w,A).min===45);
change(w,'[data-f="min"]','60');ok('valid minutes are saved as a number',S(w,A).min===60);
change(w,'[data-f="notes"]','Bring a band');ok('notes are saved',S(w,A).notes==='Bring a band');
click(w,'[data-act="s-type"][data-v="mobility"]');ok('type chips change the type',S(w,A).type==='mobility'&&$(w,'[data-act="s-type"][data-v="mobility"]').getAttribute('aria-pressed')==='true');
click(w,'[data-act="s-type"][data-v="strength"]');
click(w,'[data-act="s-int"][data-v="hard"]');ok('difficulty chips change how hard it is',S(w,A).int==='hard');
// ===== moving a session with day chips =====
click(w,'[data-act="s-day"][data-v="1"]');
ok('a day chip moves the session',PP(w).days[1].join()===A&&PP(w).days[0].length===0);
click(w,'[data-act="s-day"][data-v="-1"]');
ok('Not scheduled moves it to the tray',PP(w).tray.join()===A&&PP(w).days[1].length===0);
click(w,'[data-act="s-day"][data-v="0"]');
ok('and back onto a day',PP(w).days[0].join()===A&&PP(w).tray.length===0);
// ===== exercise rows =====
const mainIds=()=>S(w,A).items.main.map(i=>i.id);
const m0=mainIds()[0], m1=mainIds()[1];
change(w,'[data-itf="sets"][data-item="'+m0+'"]','0');
ok('sets of 0 are refused with a plain sentence',S(w,A).items.main[0].sets==='2'&&/whole number from 1 to 20/.test(toastT(w))&&$(w,'[data-itf="sets"][data-item="'+m0+'"]').value==='2');
change(w,'[data-itf="sets"][data-item="'+m0+'"]','25');ok('sets above 20 are refused',S(w,A).items.main[0].sets==='2');
change(w,'[data-itf="sets"][data-item="'+m0+'"]','4.7');ok('a decimal is cut to a whole number',S(w,A).items.main[0].sets==='4'&&$(w,'[data-itf="sets"][data-item="'+m0+'"]').value==='4');
change(w,'[data-itf="reps"][data-item="'+m0+'"]','12-15');change(w,'[data-itf="eff"][data-item="'+m0+'"]','1 rep left');change(w,'[data-itf="rest"][data-item="'+m0+'"]','2 min');
ok('reps, effort and rest save as typed',(i=>i.reps==='12-15'&&i.eff==='1 rep left'&&i.rest==='2 min')(S(w,A).items.main[0]));
change(w,'[data-itf="name"][data-item="'+m0+'"]','  ');
ok('a blank exercise name is refused',S(w,A).items.main[0].name==='Bodyweight squat'&&/An exercise needs a name/.test(toastT(w)));
ok('the first row cannot move up and the last cannot move down',$(w,'[data-act="itemup"][data-item="'+m0+'"]').disabled&&$(w,'[data-act="itemdown"][data-item="'+mainIds()[3]+'"]').disabled);
click(w,'[data-act="itemdown"][data-item="'+m0+'"]');
ok('move down swaps with the next row',mainIds()[0]===m1&&mainIds()[1]===m0);
click(w,'[data-act="itemup"][data-item="'+m0+'"]');ok('move up swaps back',mainIds()[0]===m0);
click(w,'[data-act="itemrm"][data-item="'+m1+'"]');ok('remove deletes the row',mainIds().length===3&&mainIds().indexOf(m1)<0);
// ===== the picker =====
click(w,'[data-act="pickex"][data-sec="main"]');
ok('Add exercise opens the picker inside the same sheet',/Add to main work/.test(sheetT(w))&&has(w,'#pick-q')&&has(w,'#pick-free'));
const libMain=w.eval('LIB.filter(x=>x.sec==="main").map(x=>x.id)'), libMainBW=w.eval('LIB.filter(x=>x.sec==="main"&&x.eq.indexOf("Bodyweight")>-1).map(x=>x.id)');
ok('it starts filtered to the section and to equipment in the plan',picks(w).join()===libMainBW.join()&&libMainBW.length>0&&libMainBW.length<libMain.length);
click(w,'[data-act="pick-mine"]');ok('turning off My equipment shows the whole section',picks(w).join()===libMain.join());
click(w,'[data-act="pick-all"]');ok('turning off the section chip shows every exercise',picks(w).length===w.eval('LIB.length'));
click(w,'[data-act="pick-mine"]');click(w,'[data-act="pick-all"]');
input(w,'#pick-q','row');
ok('search matches names across sections, still within my equipment',picks(w).join()==='invrow');
input(w,'#pick-q','zzzz');ok('no match says what to do next',/Nothing matches\. Turn off a filter, or add your own below/.test($(w,'#pick-list').textContent));
input(w,'#pick-q','row');click(w,'[data-act="pick-add"][data-ex="invrow"]');
ok('picking adds the exercise with its library defaults and returns to the session',(i=>i.ex==='invrow'&&i.name==='Inverted row'&&i.sets==='3'&&i.reps==='8-12'&&i.eff==='2 reps left'&&i.rest==='90 s')(S(w,A).items.main.slice(-1)[0])&&/Inverted row added/.test(toastT(w))&&has(w,'[data-f="name"]'));
click(w,'[data-act="pickex"][data-sec="acc"]');click(w,'[data-act="pick-free"]');
ok('adding your own with no name is refused',/Type a name first/.test(toastT(w))&&S(w,A).items.acc.length===1);
$(w,'#pick-free').value='Copenhagen plank';click(w,'[data-act="pick-free"]');
ok('naming your own adds it with no library link',(i=>i.ex===null&&i.name==='Copenhagen plank'&&i.sets==='3')(S(w,A).items.acc.slice(-1)[0]));
click(w,'[data-act="pickex"][data-sec="main"]');click(w,'[data-act="pickback"]');ok('Back leaves the picker without adding',has(w,'[data-f="name"]')&&!has(w,'#pick-q'));
click(w,'[data-act="pickex"][data-sec="main"]');key(w,'Escape');
ok('Escape closes the picker first',has(w,'[data-f="name"]')&&!has(w,'#pick-q'));
key(w,'Escape');ok('then the sheet',!has(w,'#sheet-root [role="dialog"]'));
// ===== guardrail notes: they say what is true and never block =====
open(w,A);
ok('a hard session with no hard neighbors has no hard-day note',!/Another hard session/.test(sheetT(w)));
click(w,'[data-act="pickex"][data-sec="main"]');click(w,'[data-act="pick-mine"]');click(w,'[data-act="pick-add"][data-ex="bench"]');
ok('equipment outside the plan is noted, not blocked',/Uses equipment that is not in your plan: Barbell\. That is fine if you have it/.test(sheetT(w))&&S(w,A).items.main.some(i=>i.ex==='bench'));
S(w,A).items.warmup.map(i=>i.id).forEach(id=>click(w,'[data-act="itemrm"][data-item="'+id+'"]'));
ok('a strength session with no warm-up gets a note',/No warm-up yet\. Optional/.test(sheetT(w)));
close(w);open(w,C);click(w,'[data-act="s-int"][data-v="hard"]');click(w,'[data-act="s-day"][data-v="1"]');
ok('two hard sessions on neighboring days get a note',/Another hard session is on a neighboring day/.test(sheetT(w)));
ok('notes sit in one quiet status panel and disable nothing',has(w,'#sheet-root [role="status"]')&&$$(w,'#sheet-root button[disabled]').every(b=>/item(up|down)/.test(b.dataset.act)));
click(w,'[data-act="s-day"][data-v="2"]');click(w,'[data-act="s-int"][data-v="easy"]');close(w);
// ===== add, duplicate, delete =====
click(w,'[data-act="addsession"]');
ok('Add a session offers five types, empty or suggested (recovery is empty only)',$$(w,'[data-act="newsess"][data-how="empty"]').length===5&&$$(w,'[data-act="newsess"][data-how="suggest"]').length===4&&!has(w,'[data-act="newsess"][data-type="recovery"][data-how="suggest"]'));
let before=Object.keys(PP(w).sessions);
click(w,'[data-act="newsess"][data-type="recovery"][data-how="empty"]');
let nid=Object.keys(PP(w).sessions).filter(k=>before.indexOf(k)<0)[0];
ok('an empty session lands in Not scheduled, 40 minutes, and opens for editing',PP(w).tray.join()===nid&&S(w,nid).min===40&&S(w,nid).name==='Recovery'&&S(w,nid).int==='easy'&&$(w,'[data-f="name"]').value==='Recovery');
ok('an empty session says so',/This session is empty\. Add an exercise before you start it/.test(sheetT(w)));
close(w);click(w,'[data-act="addsession"]');before=Object.keys(PP(w).sessions);
click(w,'[data-act="newsess"][data-type="strength"][data-how="suggest"]');
const sug=Object.keys(PP(w).sessions).filter(k=>before.indexOf(k)<0)[0];
ok('a suggested session arrives with exercises',S(w,sug).items.main.length>=3&&S(w,sug).type==='strength'&&PP(w).tray.indexOf(sug)>-1);
click(w,'[data-act="s-dup"]');
const dupId=Object.keys(PP(w).sessions).filter(k=>before.indexOf(k)<0&&k!==sug)[0];
ok('Duplicate makes a copy in Not scheduled with its own ids and opens it',S(w,dupId).name===S(w,sug).name+' copy'&&PP(w).tray.indexOf(dupId)>-1&&S(w,dupId).items.main[0].id!==S(w,sug).items.main[0].id&&$(w,'[data-f="name"]').value===S(w,dupId).name);
// deleting keeps history
const withLog=PP(w);withLog.log=[{sessionId:dupId,dayIdx:-1,date:new Date().toISOString(),week:1,block:1,name:'x',dur:60,sets:[]}];w.localStorage.setItem('ta2-practice-plan',JSON.stringify(withLog));
click(w,'[data-act="s-del"]');
ok('Delete asks once',!!S(w,dupId)&&/Tap again to delete/.test(sheetT(w)));
click(w,'[data-act="s-del"]');
ok('the second tap deletes the session and closes the sheet',!S(w,dupId)&&PP(w).tray.indexOf(dupId)<0&&!has(w,'#sheet-root [role="dialog"]')&&/Session deleted\. Undo is on the week board/.test(toastT(w)));
ok('past logs are kept when a session is deleted',PP(w).log.length===1);
// ===== undo =====
ok('Undo is enabled once something changed',!$(w,'[data-act="undo"]').disabled);
click(w,'[data-act="undo"]');ok('Undo brings a deleted session back',!!S(w,dupId)&&/Undone/.test(toastT(w)));
let u=boot(dump(w),'plan');
ok('undo history does not survive a reload',$(u,'[data-act="undo"]').disabled);
open(u,B);for(let i=1;i<=32;i++) change(u,'[data-f="name"]','Name '+i);close(u);
for(let i=0;i<30;i++) click(u,'[data-act="undo"]');
ok('undo goes back 30 steps and no further',S(u,B).name==='Name 2'&&$(u,'[data-act="undo"]').disabled);
// ===== drag and drop (a bonus on computers) =====
const drag=(z,id,day)=>{const card=$(z,'[data-drag-session="'+id+'"]');const ev=new z.Event('dragstart',{bubbles:true});ev.dataTransfer={setData(){},effectAllowed:''};card.dispatchEvent(ev);
 const zone=day<0?$$(z,'[data-drop-day="-1"]')[0]:$$(z,'.ta-day-row')[day];const dv=new z.Event('drop',{bubbles:true,cancelable:true});zone.dispatchEvent(dv);};
drag(u,B,5);ok('dragging a card to another day moves it',PP(u).days[5].join()===B&&PP(u).days[4].length===0);
drag(u,B,-1);ok('dragging to Not scheduled moves it to the tray',PP(u).tray.indexOf(B)>-1&&PP(u).days[5].length===0);
click(u,'[data-act="undo"]');ok('a drag can be undone',PP(u).days[5].join()===B);
// ===== keyboard =====
const card=$(u,'[data-act="opensession"][data-id="'+B+'"]');
ok('session cards are focusable buttons',card.getAttribute('role')==='button'&&card.getAttribute('tabindex')==='0');
key(u,'Enter',card);ok('Enter on a card opens it',has(u,'#sheet-root [role="dialog"]'));
key(u,'Escape');key(u,' ',$(u,'[data-act="opensession"][data-id="'+B+'"]'));ok('Space on a card opens it',has(u,'#sheet-root [role="dialog"]'));
// ===== a blank plan =====
let e=boot();go(e,'start');click(e,'[data-act="start-blank"]');
ok('Start from scratch goes through the gate with blank-plan copy',/Start a blank plan\./.test(sheetT(e))&&/Nothing is scheduled for you/.test(sheetT(e))&&has(e,'[data-act="commitblank"]'));
click(e,'[data-act="closegate"]');ok('Not now closes the gate and creates nothing',KV(e,'ta2-practice-plan')===null&&!has(e,'[data-act="commitblank"]'));
click(e,'[data-act="start-blank"]');click(e,'[data-act="commitblank"]');
ok('a blank plan has no sessions and opens the week board',Object.keys(PP(e).sessions).length===0&&PP(e).block===1&&PP(e).mode==='week'&&e.location.hash==='#plan'&&/This plan is blank\./.test(txt(e))&&KV(e,'ta2-committed')==='1');
ok('with no plates and nothing scheduled there is no score yet',!/Plan score/.test(txt(e))&&KV(e,'ta2-draft-plan')===null);
ok('no em dashes on the board or in the sheet',!/\u2014/.test(txt(w)+txt(e)+sheetT(u)));
finish([w,u,e]);
~~~~

Run: `node tests/legacy/t03-week-board.js` → `ALL PASS`, 68 passes.

- [ ] **Step 4: `tests/legacy/t04-review.js`**

~~~~js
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
~~~~

Run: `node tests/legacy/t04-review.js` → `ALL PASS`, 45 passes.

- [ ] **Step 5: `tests/legacy/t05-intake-goals.js`**

~~~~js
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
~~~~

Run: `node tests/legacy/t05-intake-goals.js` → `ALL PASS`, 53 passes.

- [ ] **Step 6: `tests/legacy/t06-atlas-front-door.js`**

~~~~js
/* The Atlas (table, search, lenses, entry pages, adding plates) and the adaptive front door (which screen opens). */
const {boot,ok,$,$$,has,click,input,txt,toastT,go,dump,PLANNOS,KV,makePlan,finish}=require('./harness.js');
const tiles=w=>$$(w,'#atlas-table .ta-tile');
const dim=w=>tiles(w).filter(t=>t.classList.contains('is-dim')).length;

// ===== the table =====
let w=boot(null,'atlas');
const N=w.eval('PLATES.length'), byGroup=g=>w.eval('PLATES.filter(function(p){return p.group==="'+g+'";}).length');
ok('the Atlas has 100 entries in four questions',N===100&&byGroup('what')===33&&byGroup('how')===31&&byGroup('why')===15&&byGroup('where')===21);
ok('the hero states the count and the four questions',new RegExp(N+' entries, sorted by four questions').test(txt(w))&&/Every way to train, on one map/.test(txt(w)));
ok('four columns, one per question, each with its heading',$$(w,'.ta-col').map(c=>c.dataset.group).join()==='what,how,why,where'&&/What you train/.test(txt(w))&&/How you train/.test(txt(w))&&/Why you train/.test(txt(w))&&/Where it comes from/.test(txt(w)));
ok('every plate number is a unique three-digit address',new Set(w.eval('PLATES.map(function(p){return p.no;})')).size===N&&w.eval('PLATES.every(function(p){return /^\\d{3}$/.test(p.no);})'));
ok('each category shows at most six plates until Show all',$$(w,'.ta-cat').every(c=>c.querySelectorAll('.ta-tile').length<=6)&&has(w,'[data-showall]'));
const sa=$(w,'[data-showall]'), key=sa.dataset.showall, cat=sa.closest('.ta-cat');
const total=+/Show all (\d+)/.exec(sa.textContent)[1];
click(w,sa);
const cat2=$$(w,'.ta-cat').filter(c=>c.querySelector('[data-showall="'+key+'"]'))[0];
ok('Show all reveals the whole category and offers Show fewer',cat2.querySelectorAll('.ta-tile').length===total&&/Show fewer/.test(cat2.textContent));
click(w,'[data-showall="'+key+'"]');
ok('each plate is a button named by its number and title',tiles(w).every(t=>t.tagName==='BUTTON'&&/^\d{3}, /.test(t.getAttribute('aria-label'))));
// ===== phone tabs =====
ok('on a phone the four questions are tabs, What first',$$(w,'.ta-qtab').length===4&&$(w,'.ta-qtab[aria-selected="true"]').dataset.tab==='what'&&$(w,'.ta-col.is-active').dataset.group==='what');
click(w,'[data-tab="why"]');ok('a tab switches the active column',$(w,'.ta-col.is-active').dataset.group==='why');
click(w,'[data-tab="what"]');
// ===== search: dim, never remove =====
const before=tiles(w).length;
input(w,'#q-desktop','strength');
ok('search dims what does not match and removes nothing',tiles(w).length===before&&dim(w)>0&&tiles(w).filter(t=>!t.classList.contains('is-dim')).every(t=>/strength/i.test(t.textContent)));
input(w,'#q-desktop','001');ok('search also matches plate numbers',tiles(w).filter(t=>!t.classList.contains('is-dim')).length===1);
input(w,'#q-desktop','');ok('clearing search restores every plate',dim(w)===0);
// ===== lenses =====
ok('lenses are All plus the fifteen goals',$$(w,'#lens-desktop [data-lens]').length===16&&$(w,'#lens-desktop [data-lens=""]').getAttribute('aria-pressed')==='true');
click(w,'#lens-desktop [data-lens="Aesthetics"]');
ok('a lens rings the plates that fit the goal and dims the rest of What and How',$$(w,'#atlas-table .ta-tile.is-suggested').length>0&&$$(w,'#atlas-table .ta-tile.is-suggested').some(t=>/Hypertrophy/.test(t.textContent))&&dim(w)>0&&KV(w,'ta2-lens-chosen')==='1');
ok('goals and traditions are never dimmed by a lens',$$(w,'.ta-col[data-group="why"] .ta-tile.is-dim').length===0&&$$(w,'.ta-col[data-group="where"] .ta-tile.is-dim').length===0);
ok('the lens explains its two marks in words',/Ringed plates fit this goal\. Sealed plates are in your plan/.test(txt(w)));
click(w,'#lens-desktop [data-lens=""]');ok('All clears the lens',dim(w)===0&&$$(w,'#atlas-table .ta-tile.is-suggested').length===0);
// ===== entry page =====
click(w,'#atlas-table .ta-tile[data-open="001"]');
ok('a plate opens its entry at its own address',w.location.hash==='#plate:001'&&$(w,'.ta-entry h1').textContent==='Maximal strength'&&/001 · What you train · Physical/.test(txt(w)));
ok('the entry gives a definition, how to start, how to know it works, and what to watch for',/The most force a muscle/.test(txt(w))&&/How to start/.test(txt(w))&&/How to know it’s working/.test(txt(w))&&/Watch out for/.test(txt(w))&&/Pairs well with/.test(txt(w)));
ok('evidence is an ensō with its word, why, and what would change it',has(w,'.ta-evidence svg[aria-label^="Evidence 4 of 5, Strong"]')&&/Why this rating/.test(txt(w))&&/What would change it/.test(txt(w)));
ok('sources are honestly marked as not yet catalogued',/Sources: not yet catalogued · not yet reviewed/.test(txt(w)));
ok('related goals link to their own entries',/Fits these goals/.test(txt(w))&&$$(w,'.ta-chip[data-group="why"][data-open]').length>0);
// add to plan
click(w,'[data-act="toggleplan"]');
ok('Add to plan seals the plate and says so',PLANNOS(w).join()==='001'&&/Added to your draft plan/.test(toastT(w))&&$(w,'#entry-add').textContent==='Remove from plan');
click(w,'[data-act="share"]');
ok('Share copies a link to this entry',w.__clip.slice(-1)[0]==='https://x.test/#plate:001');
go(w,'atlas');
ok('a planned plate is marked by shape and label, not only color',$(w,'.ta-tile[data-open="001"]').classList.contains('is-planned')&&/in your plan/.test($(w,'.ta-tile[data-open="001"]').getAttribute('aria-label')));
go(w,'plate:001');click(w,'[data-act="toggleplan"]');
ok('Remove from plan takes it out',PLANNOS(w).length===0&&/Removed from your draft plan/.test(toastT(w)));
go(w,'plate:999');ok('an address with no plate says so and links back',/That plate does not exist/.test(txt(w))&&has(w,'[data-nav="atlas"]'));
// ===== theme =====
const t0=w.document.documentElement.getAttribute('data-theme');
go(w,'atlas');click(w,'[data-act="theme"]');
ok('the theme toggle switches and remembers the theme',w.document.documentElement.getAttribute('data-theme')!==t0&&KV(w,'ta2-theme')===w.document.documentElement.getAttribute('data-theme'));
let d=boot({'ta2-theme':'dark'});ok('a saved theme is applied before the page draws',d.document.documentElement.getAttribute('data-theme')==='dark');
// ===== the front door =====
let a=boot(null,'plate:204');
ok('arriving by a link opens that entry, even on a first visit',$(a,'.ta-entry h1').textContent===a.eval('byNo["204"].name')&&!/What do you want from training/.test(txt(a)));
a=boot();ok('a first visit with no plan opens Plan start',/What do you want from training\?/.test(txt(a)));
a=boot({'ta2-start-choice':'1'});
ok('after a start choice with no plates, the Atlas opens with the goal question',has(a,'#atlas-table')&&/What do you want from training\?/.test(txt(a))&&has(a,'#lens-phone'));
a=boot({'ta2-draft-plan':'["204"]'});ok('with a draft but no saved plan, the Atlas opens',has(a,'#atlas-table'));
a=boot({'ta2-start-choice':'1','ta2-lens-chosen':'1'});ok('once a lens was chosen the goal question is not asked again',!has(a,'#lens-phone'));
let p=boot();makePlan(p);
a=boot(dump(p));ok('with a saved plan the app opens on Today',/Start session/.test(txt(a))&&$(a,'.ta-nav [data-nav="today"]').getAttribute('aria-current')==='page');
a=boot(dump(p),'plan');ok('the Plan tab shows the week board once a plan is saved',/This week/.test(txt(a))&&$(a,'.ta-nav [data-nav="plan"]').getAttribute('aria-current')==='page');
a=boot({'ta2-draft-plan':'["204"]'},'plan');ok('and the draft plan before that',/Your draft plan/.test(txt(a)));
a=boot(null,'today');ok('Today with no plan says what to do next',/No plan yet\. Build one, then save it to schedule your week/.test(txt(a))&&has(a,'[data-nav="start"]'));
a=boot(null,'plan');ok('an empty Plan tab offers the three ways to start',/No plates yet\. Choose how you want to start/.test(txt(a))&&has(a,'[data-act="start-blank"]'));
click(a,'.ta-nav [data-nav="atlas"]');ok('the nav moves between the three tabs',a.location.hash==='#atlas'&&has(a,'#atlas-table'));
ok('the nav has exactly three tabs: Atlas, Plan, Today',$$(a,'.ta-nav a').map(x=>x.textContent).join()==='Atlas,Plan,Today');
ok('no em dashes in the Atlas chrome or the entry page',!/\u2014/.test(txt(w)+txt(a)));
ok('no emoji and no all-caps labels in the nav',$$(a,'.ta-nav a').every(x=>x.textContent!==x.textContent.toUpperCase()));
finish([w,d,a,p]);
~~~~

Run: `node tests/legacy/t06-atlas-front-door.js` → `ALL PASS`, 44 passes.

- [ ] **Step 7: `tests/legacy/t07-rotation.js`**

~~~~js
/* Rotation mode: sessions as an ordered cycle, workouts per week, Next up, skip, and how the review scales the cycle. */
const {boot,ok,$,$$,has,click,txt,sheetT,toastT,go,dump,PP,KV,makePlan,finish}=require('./harness.js');
const edit=(w,fn)=>{const pp=PP(w);fn(pp);w.localStorage.setItem('ta2-practice-plan',JSON.stringify(pp));w.eval('render()');};
const RV=w=>JSON.parse(w.eval('JSON.stringify((function(){var r=reviewCompute(ppLoad());return {score:r.score,bal:r.parts[2].value,g:r.gauges.map(function(g){return g.v;})};})())'));
const order=w=>$$(w,'[data-act="rot-remove"]').map(b=>b.dataset.id);

let w=boot();makePlan(w);go(w,'plan');
const [A,C,B]=[PP(w).days[0][0],PP(w).days[2][0],PP(w).days[4][0]];
ok('the board offers two modes, Fixed days first',$$(w,'[data-act="set-mode"]').map(b=>b.dataset.v).join()==='week,rotation'&&$(w,'[data-act="set-mode"][data-v="week"]').getAttribute('aria-pressed')==='true');
const daysBefore=JSON.stringify(PP(w).days);
click(w,'[data-act="set-mode"][data-v="rotation"]');
let pp=PP(w);
ok('switching to Rotation builds the cycle from the week, in day order',pp.mode==='rotation'&&pp.cycle.join()===[A,C,B].join()&&pp.cursor===0);
ok('workouts per week starts at the number of training days',pp.perWeek===3&&/Workouts per week/.test(txt(w)));
ok('switching deletes nothing: the fixed days stay underneath',JSON.stringify(pp.days)===daysBefore);
ok('the board becomes Your rotation, numbered, with the first marked Next up',/Your rotation/.test(txt(w))&&order(w).join()===[A,C,B].join()&&/1Strength ANext up/.test(txt(w))&&(txt(w).match(/Next up/g)||[]).length===1&&/Nothing spare/.test(txt(w)));
ok('rotation cards are not draggable and have no weekday',!has(w,'[data-drag-session]')&&!has(w,'.ta-day-row'));
// ===== workouts per week =====
click(w,'[data-act="pw-inc"]');ok('the stepper raises workouts per week',PP(w).perWeek===4);
for(let i=0;i<5;i++) click(w,'[data-act="pw-inc"]');
ok('it stops at 7',PP(w).perWeek===7&&$(w,'[data-act="pw-inc"]').disabled);
for(let i=0;i<9;i++) click(w,'[data-act="pw-dec"]');
ok('and at 1',PP(w).perWeek===1&&$(w,'[data-act="pw-dec"]').disabled);
click(w,'[data-act="pw-inc"]');click(w,'[data-act="pw-inc"]');
// ===== ordering =====
ok('the first card cannot move earlier and the last cannot move later',$(w,'[data-act="rot-up"][data-id="'+A+'"]').disabled&&$(w,'[data-act="rot-down"][data-id="'+B+'"]').disabled);
click(w,'[data-act="rot-down"][data-id="'+A+'"]');
ok('moving a session later reorders the cycle',PP(w).cycle.join()===[C,A,B].join());
ok('and Next up stays on the same session',PP(w).cursor===1&&/2Strength ANext up/.test(txt(w)));
click(w,'[data-act="rot-up"][data-id="'+A+'"]');ok('moving it earlier puts it back',PP(w).cycle.join()===[A,C,B].join()&&PP(w).cursor===0);
click(w,'[data-act="rot-remove"][data-id="'+C+'"]');
ok('Take out of the rotation moves a session to the spares, and keeps it',PP(w).cycle.join()===[A,B].join()&&!!PP(w).sessions[C]&&/Not in the rotation/.test(txt(w))&&has(w,'[data-act="rot-add"][data-id="'+C+'"]'));
go(w,'review');
ok('spare sessions are not counted in the review, and the review says one is not scheduled',/1 session is not scheduled/.test(txt(w))&&RV(w).g[0]===0);
go(w,'plan');click(w,'[data-act="rot-add"][data-id="'+C+'"]');
ok('Add to the rotation puts it at the end',PP(w).cycle.join()===[A,B,C].join());
// ===== the sheet in rotation mode =====
click(w,'[data-act="opensession"][data-id="'+C+'"]');
ok('the sheet offers In the rotation or Not, in place of day chips',$$(w,'[data-act="s-rot"]').length===2&&!has(w,'[data-act="s-day"]')&&$(w,'[data-act="s-rot"][data-v="1"]').getAttribute('aria-pressed')==='true');
click(w,'[data-act="s-rot"][data-v="0"]');ok('the chip takes it out',PP(w).cycle.join()===[A,B].join());
click(w,'[data-act="s-rot"][data-v="1"]');ok('and puts it back',PP(w).cycle.join()===[A,B,C].join());
click(w,'#sheet-root [data-act="closesession"]');
click(w,'[data-act="addsession"]');click(w,'[data-act="newsess"][data-type="mobility"][data-how="empty"]');
const M=Object.keys(PP(w).sessions).filter(k=>[A,B,C].indexOf(k)<0)[0];
ok('a session added in rotation mode joins the rotation',PP(w).cycle.join()===[A,B,C,M].join());
click(w,'[data-act="s-del"]');click(w,'[data-act="s-del"]');
ok('deleting a session takes it out of the rotation',PP(w).cycle.join()===[A,B,C].join()&&!PP(w).sessions[M]);
// ===== Today in rotation =====
go(w,'today');
ok('Today says Rotation, not a weekday, and offers the next session',/Rotation, week 1 of 8/.test(txt(w))&&$(w,'[data-act="startsession"]').dataset.id===A&&$(w,'[data-act="startsession"]').dataset.day==='-1');
ok('the week strip becomes one block per workout this week',/0 of 3 workouts this week/.test(txt(w))&&!/MTWTFSS/.test(txt(w)));
click(w,'[data-act="rot-skip"]');
ok('Skip to the next session moves the marker on',PP(w).cursor===1&&$(w,'[data-act="startsession"]').dataset.id===B);
click(w,'[data-act="rot-skip"]');click(w,'[data-act="rot-skip"]');ok('skipping wraps around the cycle',PP(w).cursor===0);
click(w,'[data-act="startsession"]');click(w,'[data-act="gymdone"]');click(w,'[data-act="gymleave"]');click(w,'[data-act="gymfinish"]');
ok('finishing a session moves Next up to the one after it',PP(w).cursor===1&&PP(w).log[0].sessionId===A&&PP(w).log[0].dayIdx===-1);
go(w,'today');
ok('Today then offers the next session and counts this week’s workouts',$(w,'[data-act="startsession"]').dataset.id===B&&/1 of 3 workouts this week/.test(txt(w)));
// ===== the review scales the cycle by workouts per week =====
go(w,'review');
ok('the review lists the cycle and says how often you train',/Session 1Strength A/.test(txt(w))&&/Rotation, 3 workouts a week\. Sessions run in order on whatever days you train/.test(txt(w)));
const at3=RV(w);
edit(w,p=>{p.perWeek=6;});
const at6=RV(w);
ok('doubling workouts per week doubles the weekly totals',at6.g[1]===at3.g[1]*2&&at6.g[2]===at3.g[2]*2&&at6.g[0]===at3.g[0]*2);
edit(w,p=>{p.perWeek=3;p.sessions[A].int='hard';p.sessions[B].int='hard';});
ok('two hard sessions in a row are not flagged at three workouts a week',RV(w).bal===1&&!/Two hard sessions sit/.test(txt(w)));
edit(w,p=>{p.perWeek=4;});
ok('at four or more a week they are',RV(w).bal===0.75&&/Two hard sessions sit on neighboring days/.test(txt(w)));
go(w,'plan');click(w,'[data-act="opensession"][data-id="'+A+'"]');
ok('and the session sheet notes it in rotation terms',/Another hard session is next to this one in the rotation\. With 4 workouts a week/.test(sheetT(w)));
click(w,'#sheet-root [data-act="closesession"]');
// ===== switching back =====
click(w,'[data-act="set-mode"][data-v="week"]');
ok('switching back to Fixed days restores the weekday board untouched',PP(w).mode==='week'&&JSON.stringify(PP(w).days)===daysBefore&&$$(w,'.ta-day-row').length===7);
edit(w,p=>{p.cycle=[B,A,C];});
click(w,'[data-act="set-mode"][data-v="rotation"]');
ok('switching to Rotation again keeps the order you set, it is not rebuilt',PP(w).cycle.join()===[B,A,C].join());
let r=boot(dump(w),'today');ok('the mode survives a reload',/Rotation, week 1 of 8/.test(txt(r)));
ok('no em dashes in rotation screens',!/\u2014/.test(txt(w)+txt(r)));
finish([w,r]);
~~~~

Run: `node tests/legacy/t07-rotation.js` → `ALL PASS`, 37 passes.

- [ ] **Step 8: `tests/legacy/t08-block-review.js`**

~~~~js
/* Block review: what the block's own numbers show, Keep my sessions, Rebuild from my plates, and restore.
   Time is moved by adding to w.__shift (the app clock), never by waiting. */
const {boot,ok,$,$$,has,click,txt,toastT,go,dump,PP,PLANNOS,KV,DAY,makePlan,finish}=require('./harness.js');
const edit=(w,fn)=>{const pp=PP(w);fn(pp);w.localStorage.setItem('ta2-practice-plan',JSON.stringify(pp));w.eval('render()');};
const set=(load,reps,n,key,name)=>({key:key||'ex:bwsquat',name:name||'Bodyweight squat',ex:(key||'ex:bwsquat').slice(3),i:2,set:n||1,kind:'reps',load:load,reps:reps,unit:'lb',t:0});
const entry=(w,sid,daysAgo,sets,block)=>{const e={sessionId:sid,dayIdx:0,date:new Date(w.Date.now()-daysAgo*DAY).toISOString(),week:1,name:'Strength A',dur:1800,sets:sets};if(block!==undefined)e.block=block;return e;};

let w=boot();makePlan(w);
const A=PP(w).days[0][0];
// ===== before the block ends =====
ok('in week 1 Today counts down to the block review in days',/Block review in 49 days/.test(txt(w))&&!has(w,'[data-act="blockreview"]'));
go(w,'plan');ok('and the Plan tab shows the week board',/This week/.test(txt(w))&&!/Time to plan your next block/.test(txt(w)));
// logs: two this block (newest first), one with no block number (counts as block 1), one from another block
edit(w,pp=>{pp.log=[entry(w,A,1,[set(50,12,1),set(50,10,2)],1),entry(w,A,8,[set(45,12,1)]),entry(w,A,70,[set(20,12,1)],7)];});
w.__shift+=49*DAY;go(w,'today');
// ===== the last week =====
ok('in the last week Today says the block review is ready',/week 8 of 8/.test(txt(w))&&/Block review is ready/.test(txt(w))&&has(w,'[data-act="blockreview"]'));
click(w,'[data-act="blockreview"]');
ok('Preview opens the Atlas with the plan sealed',w.location.hash==='#atlas'&&has(w,'#atlas-table .ta-tile.is-planned')&&/Your plan is sealed in the Atlas/.test(toastT(w)));
go(w,'plan');let T=txt(w);
ok('the Plan tab becomes the block review',/Time to plan your next block\./.test(T)&&!has(w,'.ta-day-row'));
ok('it says which block ended, sessions logged, weeks, and what the plan had room for',/Block 1 is done\. You logged 2 sessions over 8 weeks, and the plan had room for about 24\./.test(T));
ok('it always says the history stays',/Your history stays either way/.test(T));
ok('no percentages, streaks, missed counts or guilt',!/%|streak|missed|behind|should have/i.test(T.replace(/\d+%? of the plan/g,'')));
// ===== what your numbers show =====
ok('the block’s own evidence comes first, before any choice',T.indexOf('What your numbers show')>-1&&T.indexOf('What your numbers show')<T.indexOf('Keep my sessions'));
ok('it counts this block’s sessions and sets only, and a log with no block number counts as block 1',/2 sessions with sets logged, 3 sets in all/.test(T));
ok('a lift logged twice this block shows first to latest top set and the plain change',/Bodyweight squat45 lb × 12 → 50 lb × 12 \(\+5 lb\)/.test(T));
ok('with no baseline it says so once and offers one',/You have not set a baseline yet/.test(T)&&has(w,'[data-act="mt-add"]')&&/Set a baseline/.test(T));
ok('a link goes to the full progress page',has(w,'[data-nav="progress"]')&&/See all of your progress/.test(T));
// ===== the choices =====
const opts=$$(w,'[data-act^="replan-"]').map(b=>b.dataset.act);
ok('two choices, Keep my sessions first',opts.join()==='replan-keep,replan-rebuild'&&/Keep my sessions/.test(T)&&/Rebuild from my plates/.test(T));
ok('the rebuild card says what it replaces before anyone taps',/Sessions you edited by hand are replaced, and your old week is saved so you can restore it/.test(T));
ok('quiet buttons lead to the Atlas, Plan start, and the review',has(w,'.ta-entry [data-nav="atlas"]')&&has(w,'.ta-entry [data-nav="start"]')&&has(w,'.ta-entry [data-nav="review"]'));
ok('the plates the rebuild would use are shown',$$(w,'.ta-entry .ta-tile').length===PLANNOS(w).length);
const snap=dump(w), shift=w.__shift;
// ===== keep =====
const sessBefore=JSON.stringify(PP(w).sessions), daysBefore=JSON.stringify(PP(w).days);
click(w,'[data-act="replan-keep"]');
let pp=PP(w);
ok('Keep my sessions starts the next block with the sessions exactly as they were',pp.block===2&&JSON.stringify(pp.sessions)===sessBefore&&JSON.stringify(pp.days)===daysBefore);
ok('the week clock restarts and the history is kept',pp.log.length===3&&pp.cursor===0&&w.location.hash==='#today'&&/week 1 of 8/.test(txt(w))&&/Block 2 started\. Your sessions are unchanged/.test(toastT(w)));
go(w,'plan');
ok('the board shows the new block',/Block 2 · week 1 of 8/.test(txt(w)));
ok('a log entry from the old block never marks a day done in the new one',!/Done/.test(txt(w)));
ok('Keep can be undone from the board',!$(w,'[data-act="undo"]').disabled);
// ===== rebuild =====
let r=boot(snap,'plan');r.__shift=shift;r.eval('render()');
go(r,'plate:115');click(r,'[data-act="toggleplan"]');go(r,'plan');
ok('(a plate added during the block shows among the plates to rebuild from)',/Time to plan your next block/.test(txt(r))&&/Dumbbells/.test(txt(r)));
const oldSessions=JSON.stringify(PP(r).sessions);
click(r,'[data-act="replan-rebuild"]');
pp=PP(r);
ok('Rebuild builds a fresh week from the plates, as the next block',pp.block===2&&JSON.stringify(pp.sessions)!==oldSessions&&Object.keys(pp.sessions).length===3&&/New block built from your plates\. Your old week is saved/.test(toastT(r)));
ok('the rebuilt week uses the plate added during the block',Object.values(pp.sessions).some(s=>s.items.main.some(i=>/Dumbbell|Goblet/.test(i.name))));
ok('the history is carried into the new block',pp.log.length===3);
const prev=JSON.parse(KV(r,'ta2-previous-week'));
ok('the old week is saved whole: days, sessions, tray, mode and rotation',JSON.stringify(prev.sessions)===oldSessions&&!!prev.days&&Array.isArray(prev.tray)&&prev.mode==='week'&&Array.isArray(prev.cycle));
go(r,'plan');
ok('the board offers Restore it or Keep the new week',/Your previous week is saved/.test(txt(r))&&has(r,'[data-act="restore-prev"]')&&has(r,'[data-act="drop-prev"]'));
click(r,'[data-act="restore-prev"]');
ok('Restore it brings the old sessions back and stays in the new block',JSON.stringify(PP(r).sessions)===oldSessions&&PP(r).block===2&&KV(r,'ta2-previous-week')===null&&/Previous week restored/.test(toastT(r)));
let k=boot(snap,'plan');k.__shift=shift;k.eval('render()');click(k,'[data-act="replan-rebuild"]');go(k,'plan');click(k,'[data-act="drop-prev"]');
ok('Keep the new week discards the saved copy and the offer',KV(k,'ta2-previous-week')===null&&!has(k,'[data-act="restore-prev"]')&&PP(k).block===2);
// ===== rotation carries through Keep =====
let o=boot(snap,'plan');o.__shift=shift;edit(o,p=>{p.mode='rotation';p.cycle=Object.keys(p.sessions);p.perWeek=3;p.cursor=2;});
ok('in a rotation, room in the plan is workouts per week times weeks',/the plan had room for about 24/.test(txt(o)));
click(o,'[data-act="replan-keep"]');
ok('Keep stays in rotation mode and starts the cycle from the top',PP(o).mode==='rotation'&&PP(o).cursor===0&&PP(o).block===2);
// ===== a block with nothing logged =====
let z=boot();makePlan(z);z.__shift+=49*DAY;go(z,'plan');
ok('with nothing logged it says so plainly and still offers both choices',/You logged 0 sessions over 8 weeks/.test(txt(z))&&/0 sessions with sets logged, 0 sets in all/.test(txt(z))&&/Log the same exercise in two sessions to see change here/.test(txt(z))&&$$(z,'[data-act^="replan-"]').length===2);
ok('no em dashes in the block review',!/\u2014/.test(T+txt(z)));
finish([w,r,k,o,z]);
~~~~

Run: `node tests/legacy/t08-block-review.js` → `ALL PASS`, 35 passes.

- [ ] **Step 9: `tests/legacy/t09-progress.js`**

~~~~js
/* The Progress page: lift trends from logged sets, manual test entries, custom tests, and the Today baseline card.
   (The guided baseline tests themselves are covered by t11.) */
const {boot,ok,$,$$,has,click,key,txt,sheetT,toastT,go,dump,PP,TS,KV,DAY,makePlan,finish}=require('./harness.js');
const edit=(w,fn)=>{const pp=PP(w);fn(pp);w.localStorage.setItem('ta2-practice-plan',JSON.stringify(pp));w.eval('render()');};
const ymd=(w,daysAgo)=>{const d=new w.Date(w.Date.now()-daysAgo*DAY);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const S=(key,name,load,reps,n,unit)=>({key:key,name:name,ex:key.slice(0,3)==='ex:'?key.slice(3):null,i:0,set:n,kind:'reps',load:load,reps:reps,unit:unit||'lb',t:0});
const timed=(key,name)=>({key:key,name:name,ex:key.slice(3),i:0,set:1,kind:'time',target:'5 min',t:0});
const L=(w,daysAgo,sets)=>({sessionId:'x',dayIdx:0,date:new Date(w.Date.now()-daysAgo*DAY).toISOString(),week:1,block:1,name:'Strength A',dur:1500,sets:sets});
const err=w=>$(w,'#mt-err').textContent;
/* open the manual-entry sheet for a test, choosing a version or the 10-second answer when the sheet asks */
function addM(w,test,value,date,note){
 click(w,'[data-act="mt-add"][data-test="'+test+'"]');
 if(has(w,'[data-act="mt-variant"]')&&!has(w,'[data-act="mt-variant"][aria-pressed="true"]')) click(w,$$(w,'[data-act="mt-variant"]')[0]);
 if(has(w,'[data-act="mt-pass"]')) click(w,'[data-act="mt-pass"][data-v="1"]');
 $(w,'#mt-value').value=String(value);if(date)$(w,'#mt-date').value=date;if(note)$(w,'#mt-note').value=note;
 click(w,'[data-act="mt-save"]');
}

// ===== an empty progress page =====
let w=boot(null,'progress');let T=txt(w);
ok('the page promises your own numbers, not scores',/Your progress/.test(T)&&/Your own numbers, side by side\. Nothing here is scored or graded, and it only shows what you have logged/.test(T));
ok('sections: since you started, lifts, baseline, your own test',/Since you started/.test(T)&&/Your lifts and exercises/.test(T)&&/Your baseline/.test(T)&&has(w,'[data-act="mt-new"]')&&/Add your own test/.test(T));
ok('empty sections say what to do next',/Nothing logged yet\. Finish a session and it appears here/.test(T)&&/Log a session with load and reps and your lifts show up here/.test(T));
ok('the baseline lists six tests, at least two optional',['One-leg stance','30-second chair stand','Paced push-ups','12-minute walk or run','Resting heart rate','Waist-to-height ratio'].every(n=>T.indexOf(n)>-1)&&(T.match(/optional/g)||[]).length>=2);
ok('each can be started guided, and five can be entered by hand',$$(w,'[data-act="t-open"]').length>=6&&$$(w,'.ta-rv-sec [data-act="mt-add"]').length>=5&&/Use the same method each time/.test(T));
ok('more tests and body measurements are tucked away and optional',/More tests/.test(T)&&/Plank hold/.test(T)&&/Body measurements \(optional\)/.test(T)&&/There are no targets here and nothing is compared to a norm/.test(T));
// ===== lifts from logged sets =====
let p=boot();makePlan(p);
edit(p,pp=>{pp.log=[
 L(p,1,[S('ex:bwsquat','Bodyweight squat',55,8,1),S('ex:bwsquat','Bodyweight squat',55,10,2),S('ex:pushup','Push-up',null,15,1),timed('ex:plank','Plank')]),
 L(p,8,[S('ex:bwsquat','Bodyweight squat',50,8,1),S('ex:bwsquat','Bodyweight squat',45,15,2),S('ex:pushup','Push-up',null,12,1),S('ex:pullup','Pull-up',10,5,1,'kg')]),
 L(p,15,[S('ex:bwsquat','Bodyweight squat',45,12,1),S('ex:bwsquat','Bodyweight squat',45,10,2),S('ex:pushup','Push-up',null,12,1),S('ex:pullup','Pull-up',20,5,1,'lb'),S('nm:hammer curl','Hammer curl',25,10,1)])];});
go(p,'progress');T=txt(p);
ok('since you started counts sessions and sets and gives the start date',/3 sessions logged, 13 sets, starting /.test(T));
ok('a lift shows its first and latest top set and the plain change in load',/Bodyweight squat45 lb × 12 → 55 lb × 10 \(\+10 lb\)/.test(T));
ok('the top set is the heaviest set, then the most reps at that weight',!/55 lb × 8 \(/.test(T)&&/ · 3 sessions/.test(T));
ok('bodyweight exercises use reps',/Push-up12 → 15 \(\+3 reps\)/.test(T));
ok('loads in different units are shown side by side with no subtraction',/Pull-up20 lb × 5 → 10 kg × 5/.test(T)&&!/Pull-up20 lb × 5 → 10 kg × 5 \(/.test(T));
ok('an exercise logged once says so and asks for a second time',/Hammer curl25 lb × 10Logged once, on .*\. Do it again to see change/.test(T));
ok('timed sets are not treated as lifts',!/Plank\d/.test(T.split('Your baseline')[0]));
const sparks=()=>[...p.document.querySelectorAll('.ta-rv-sec svg[role="img"]')].map(x=>x.getAttribute('aria-label'));
ok('a trend line is drawn only with two or more sessions, and described in words',sparks().length===3&&sparks().indexOf('Bodyweight squat top set over 3 sessions: 45 lb × 12 to 55 lb × 10')>-1);
ok('the most recently trained lift comes first',T.indexOf('Bodyweight squat45')<T.indexOf('Hammer curl25'));
edit(p,pp=>{pp.log[0].sets[0].load=45;pp.log[0].sets[0].reps=12;pp.log[0].sets[1].load=45;pp.log[0].sets[1].reps=12;});
ok('no change is stated as no change',/Bodyweight squat45 lb × 12 → 45 lb × 12 \(no change in load\)/.test(txt(p)));
ok('nothing is graded: no verdict words, arrows of praise, or streaks',!/streak|great|record|personal best|congrat|crush|improv|declin|worse|keep it up|on track/i.test(txt(p)));
// ===== manual entries =====
go(w,'progress');
click(w,'[data-act="mt-add"][data-test="plank"]');
ok('Measure opens a sheet for that test with value, date and note',/Plank hold/.test(sheetT(w))&&has(w,'#mt-value')&&$(w,'#mt-date').value===ymd(w,0)&&has(w,'#mt-note'));
click(w,'[data-act="mt-save"]');ok('an empty value is refused',/Enter the number you measured/.test(err(w))&&TS(w).entries.length===0);
$(w,'#mt-value').value='abc';click(w,'[data-act="mt-save"]');ok('a non-number is refused',/Enter the number you measured/.test(err(w)));
$(w,'#mt-value').value='-5';click(w,'[data-act="mt-save"]');ok('a negative number is refused',/outside what makes sense/.test(err(w)));
$(w,'#mt-value').value='60';$(w,'#mt-date').value=ymd(w,-2);click(w,'[data-act="mt-save"]');ok('a future date is refused',/The date cannot be in the future/.test(err(w)));
$(w,'#mt-date').value='1999-01-01';click(w,'[data-act="mt-save"]');ok('a date before 2000 is refused',/That date is too far back/.test(err(w)));
$(w,'#mt-date').value='';click(w,'[data-act="mt-save"]');ok('a missing date is refused',/Pick a date/.test(err(w))&&TS(w).entries.length===0);
click(w,'[data-act="mt-close"]');ok('Cancel closes the sheet and saves nothing',!has(w,'#mt-value')&&TS(w).entries.length===0);
addM(w,'plank',60,ymd(w,35),'x'.repeat(100));
let E=TS(w).entries;
ok('a valid entry is saved with test, value, unit, date, and a note cut to 80 characters',E.length===1&&E[0].test==='plank'&&E[0].value===60&&E[0].unit==='seconds'&&E[0].date===ymd(w,35)&&E[0].note.length===80&&/Saved\./.test(toastT(w)));
ok('one measurement shows the value and asks for another',/60 secondsMeasured .*\. Measure again to see change/.test(txt(w)));
ok('after four weeks it says how long ago, with no pressure',/Last measured 5 weeks ago\. Retest when you are ready/.test(txt(w)));
addM(w,'plank',75.456,ymd(w,0));
ok('two measurements show first to latest and the plain change, rounded to 2 places',/60 → 75\.46 seconds \(\+15\.46\)/.test(txt(w))&&TS(w).entries[1].value===75.46);
ok('history lists every entry with a Remove button',/History \(2\)/.test(txt(w))&&$$(w,'[data-act="mt-del"]').length===2);
const delId=TS(w).entries[0].id;
click(w,'[data-act="mt-del"][data-id="'+delId+'"]');ok('Remove asks once',TS(w).entries.length===2&&/Tap again to remove/.test(txt(w)));
click(w,'[data-act="mt-del"][data-id="'+delId+'"]');ok('the second tap removes the entry',TS(w).entries.length===1&&/Removed\./.test(toastT(w)));
// units
addM(w,'sit-reach',3,ymd(w,10));ok('pounds users measure in inches',TS(w).entries.slice(-1)[0].unit==='in');
w.localStorage.setItem('ta2-units','kg');w.eval('render()');addM(w,'sit-reach',9,ymd(w,0));
ok('kilogram users measure in cm, and entries in different units are never subtracted',TS(w).entries.slice(-1)[0].unit==='cm'&&/Some entries use a different unit or version of the test, so they are left out of the change/.test(txt(w))&&!/3 → 9/.test(txt(w)));
w.localStorage.setItem('ta2-units','lb');w.eval('render()');
// versions and ranges still apply by hand
click(w,'[data-act="mt-add"][data-test="pushups"]');
ok('a push-up result entered by hand asks which version',$$(w,'[data-act="mt-variant"]').length===3&&/Paced push-ups/.test(sheetT(w)));
$(w,'#mt-value').value='20';click(w,'[data-act="mt-save"]');ok('and is refused without one',/Choose which version you did/.test(err(w)));
click(w,'[data-act="mt-variant"][data-v="knee"]');$(w,'#mt-value').value='95';click(w,'[data-act="mt-save"]');ok('the test range still applies',/0 to 80/.test(err(w)));
$(w,'#mt-value').value='20';click(w,'[data-act="mt-save"]');ok('then it saves with the version',(e=>e.test==='pushups'&&e.variant==='knee'&&e.value===20)(TS(w).entries.slice(-1)[0]));
// ===== your own tests =====
click(w,'[data-act="mt-new"]');
ok('Add your own test asks for a name and a unit',has(w,'#mt-cname')&&has(w,'#mt-cunit'));
click(w,'[data-act="mt-create"]');ok('a test needs a name',/Give the test a name/.test(err(w)));
$(w,'#mt-cname').value='Box jump height';click(w,'[data-act="mt-create"]');ok('and a unit',/Say what it is measured in/.test(err(w)));
$(w,'#mt-cname').value='paced PUSH-UPS';$(w,'#mt-cunit').value='reps';click(w,'[data-act="mt-create"]');
ok('a name already in use is refused, whatever the capitals',/You already have a test with that name/.test(err(w))&&TS(w).custom.length===0);
$(w,'#mt-cname').value='Box jump height';$(w,'#mt-cunit').value='in';click(w,'[data-act="mt-create"]');
const cid=TS(w).custom[0].id;
ok('a new test is saved and the sheet moves on to its first measurement',TS(w).custom.length===1&&/^c-/.test(cid)&&TS(w).custom[0].unit==='in'&&/Box jump height/.test(sheetT(w))&&has(w,'#mt-value'));
$(w,'#mt-value').value='24';click(w,'[data-act="mt-save"]');
ok('its measurements are stored like any other',TS(w).entries.some(e=>e.test===cid&&e.value===24&&e.unit==='in')&&/Box jump height/.test(txt(w)));
click(w,'[data-act="mt-rmtest"][data-test="'+cid+'"]');ok('deleting a test asks once',TS(w).custom.length===1&&/Tap again to delete this test/.test(txt(w)));
click(w,'[data-act="mt-rmtest"][data-test="'+cid+'"]');ok('the second tap deletes the test and its entries',TS(w).custom.length===0&&!TS(w).entries.some(e=>e.test===cid)&&/Test deleted\./.test(toastT(w)));
// chooser, and Escape
w.eval("mSheet.open=true;mSheet.mode='add';mSheet.test=null;render()");
ok('with no test chosen the sheet asks which test',/Which test\?/.test(sheetT(w))&&$$(w,'[data-act="mt-pick"]').length>=10&&!has(w,'#mt-value'));
click(w,'[data-act="mt-pick"][data-test="weight"]');ok('picking one shows its form',/Body weight/.test(sheetT(w))&&has(w,'#mt-value'));
key(w,'Escape');ok('Escape closes the sheet',!has(w,'#mt-value'));
// ===== tests live apart from plans =====
let q=boot(dump(w));makePlan(q);
ok('test results are stored apart from the plan, so building a plan keeps them',TS(q).entries.length===TS(w).entries.length&&!('entries' in PP(q)));
// ===== the Today card =====
go(p,'today');
ok('Today offers the baseline once, quietly, with a way to decline',/Take your baseline, if you like\./.test(txt(p))&&has(p,'[data-act="baseline-dismiss"]')&&has(p,'.ta-panel [data-nav="baseline"]')&&!/missing|\d of \d tests/.test(txt(p)));
ok('Today carries one Your progress link',$$(p,'[data-nav="progress"]').length===1);
click(p,'[data-act="baseline-dismiss"]');
ok('Not now hides it for good',!/Take your baseline/.test(txt(p))&&KV(p,'ta2-baseline-dismissed')==='1');
let r=boot(dump(p),'today');ok('even after a reload',!/Take your baseline/.test(txt(r)));
go(q,'today');ok('it never shows once any measurement exists',!/Take your baseline/.test(txt(q)));
ok('no em dashes on the progress page',!/\u2014/.test(txt(p)+txt(w)+T));
finish([w,p,q,r]);
~~~~

Run: `node tests/legacy/t09-progress.js` → `ALL PASS`, 57 passes.

- [ ] **Step 10: Run everything and commit**

Run: `npm test`
Expected last line: `541 checks passed across 10 suites. ALL PASS`

```bash
git add tests/legacy
git commit -m "Rebuild the nine lost suites as characterization tests (446 checks)"
```

---

### Task A4: Prove each suite can fail

**Goal:** A script that breaks one thing at a time in a copy of the app and requires the matching suite to go red.

**Files:**
- Create: `tests/legacy/prove.js`
- Modify: `package.json` (add `test:prove`)

**Acceptance Criteria:**
- [ ] `npm run test:prove` prints `EVERY MUTANT CAUGHT (21)`
- [ ] Every suite has at least two breakages aimed at it

**Verify:** `npm run test:prove` → `EVERY MUTANT CAUGHT (21)`

**Steps:**

- [ ] **Step 1: Create `tests/legacy/prove.js`**

Each entry names a suite, says what is broken in plain words, and gives an exact line from the app with its replacement. The script refuses an entry whose line is not found exactly once, so a stale entry cannot pass silently. It only makes sense against the original single file, because the build reformats code.

~~~~js
/* Proves each suite can fail: breaks one thing in a copy of the app and expects the matching suite to go red.
   A suite that stays green against its broken copy is not testing what it claims.
   Usage: node tests/legacy/prove.js [path-to-app.html]
   Only meaningful against the original single file: the find strings are lines from training-atlas-redesign.html. */
const {spawnSync}=require('child_process');const fs=require('fs');const path=require('path');const os=require('os');
const app=process.argv[2]||path.join(__dirname,'..','..','training-atlas-redesign.html');
const src=fs.readFileSync(app,'utf8');
const MUTANTS=[
 {suite:'t01-backup.js',what:'restore accepts a backup from any app',find:"o.app!=='training-atlas'",put:"false"},
 {suite:'t01-backup.js',what:'restore skips the confirmation tap',find:"if(!restoreArmed){ restoreArmed=true;",put:"if(false){ restoreArmed=true;"},
 {suite:'t02-gym.js',what:'Undo last set does nothing',find:"if(a==='gymundo'){",put:"if(a==='gymundo-off'){"},
 {suite:'t02-gym.js',what:'pounds step by 10',find:"step=isLoad?(unitPref()==='kg'?2.5:5):1",put:"step=isLoad?(unitPref()==='kg'?2.5:10):1"},
 {suite:'t02-gym.js',what:'a stale session is kept for a week',find:"(Date.now()-g.savedAt)<8*3600*1000",put:"(Date.now()-g.savedAt)<168*3600*1000"},
 {suite:'t03-week-board.js',what:'undo keeps only 5 steps',find:"if(undoStack.length>30) undoStack.shift();",put:"if(undoStack.length>5) undoStack.shift();"},
 {suite:'t03-week-board.js',what:'sets up to 200 are accepted',find:"if(isNaN(m)||m<1||m>20)",put:"if(isNaN(m)||m<1||m>200)"},
 {suite:'t04-review.js',what:'score weights changed',find:"var PART_W={coverage:.35,dose:.25,balance:.20,fit:.20};",put:"var PART_W={coverage:.45,dose:.15,balance:.20,fit:.20};"},
 {suite:'t04-review.js',what:'dismissals are not remembered',find:"if(dis.indexOf(sg.key)>-1) return;",put:""},
 {suite:'t05-intake-goals.js',what:'goal rank weights changed',find:"const RANK_W=[0.40,0.25,0.17,0.11,0.07];",put:"const RANK_W=[0.30,0.25,0.20,0.15,0.10];"},
 {suite:'t05-intake-goals.js',what:'a sixth goal is allowed in the questions',find:"else if(qState.goals.length<5) qState.goals.push(n);",put:"else if(qState.goals.length<6) qState.goals.push(n);"},
 {suite:'t06-atlas-front-door.js',what:'categories show eight plates',find:"var visible=showAll?cat.plates:cat.plates.slice(0,6);",put:"var visible=showAll?cat.plates:cat.plates.slice(0,8);"},
 {suite:'t06-atlas-front-door.js',what:'a saved plan opens the Atlas',find:"if(!hash && isCommitted()) return {view:'today'};",put:""},
 {suite:'t07-rotation.js',what:'hard neighbors flagged at any frequency',find:"if(L>1&&nn>=4){",put:"if(L>1&&nn>=2){"},
 {suite:'t07-rotation.js',what:'finishing does not advance the rotation',find:"if(ix>-1) pp.cursor=(ix+1)%ri.length;",put:""},
 {suite:'t08-block-review.js',what:'rebuild drops the history',find:"np.log=old.log||[]; np.block=(old.block||1)+1;",put:"np.log=[]; np.block=(old.block||1)+1;"},
 {suite:'t08-block-review.js',what:'old-block logs mark days done',find:"return l.dayIdx===dayIdx && l.week===wk && (l.block||1)===(pp.block||1);",put:"return l.dayIdx===dayIdx && l.week===wk;"},
 {suite:'t09-progress.js',what:'top set is just the first set',find:"if(!best||v[0]>best.v[0]||(v[0]===best.v[0]&&v[1]>best.v[1])) best={x:x,v:v};",put:"if(!best) best={x:x,v:v};"},
 {suite:'t09-progress.js',what:'future dates are accepted',find:"else if(dd>todayStr()) err='The date cannot be in the future.';",put:""},
 {suite:'t11.js',what:'weak push-up result no longer starts on incline push-ups',find:"if(v==='full'&&n<5) p.push={level:'incline',reps:'8-12'};",put:""},
 {suite:'t11.js',what:'push-up pace changed',find:"var reps=Math.min(t.cap,Math.floor(el/1500));",put:"var reps=Math.min(t.cap,Math.floor(el/1000));"}
];
let bad=0;const tmp=path.join(os.tmpdir(),'ta-mutant-'+process.pid+'.html');
for(const m of MUTANTS){
 const n=src.split(m.find).length-1;
 if(n!==1){ console.log('SKIP '+m.suite+': "'+m.what+'" (find string appears '+n+' times, expected 1)'); bad++; continue; }
 fs.writeFileSync(tmp,src.replace(m.find,m.put));
 const r=spawnSync(process.execPath,[path.join(__dirname,m.suite),tmp],{encoding:'utf8',timeout:300000});
 const failed=((r.stdout||'').match(/^FAIL: /gm)||[]).length;
 const caught=r.status!==0;
 console.log((caught?'caught ':'MISSED ')+m.suite+': '+m.what+(caught?' ('+(failed||'crash')+' failing)':''));
 if(!caught) bad++;
}
try{ fs.unlinkSync(tmp); }catch(e){}
console.log(bad?bad+' MUTANTS NOT CAUGHT':'EVERY MUTANT CAUGHT ('+MUTANTS.length+')');
process.exit(bad?1:0);
~~~~

- [ ] **Step 2: Add the script**

In `package.json` scripts, add: `"test:prove": "node tests/legacy/prove.js"`

- [ ] **Step 3: Run**

Run: `npm run test:prove`
Expected: 21 lines starting `caught`, then `EVERY MUTANT CAUGHT (21)`.

- [ ] **Step 4: Commit**

```bash
git add tests/legacy/prove.js package.json
git commit -m "Prove each suite fails against a deliberately broken app"
```

---

### Task A5: Move the app into the build, unchanged

**Goal:** The same app built by Vite from separate files, with all 541 checks passing against the built output.

**Files:**
- Create: `scripts/extract-legacy.mjs`
- Create: `scripts/build-test-html.mjs`
- Create: `vite.config.mjs`
- Create (by the extract script): `index.html`, `src/main.js`, `src/legacy/app.js`, `src/styles/app.css`, `data/atlas/plates.json`, `data/atlas/goal-focus.json`, `data/atlas/goal-how.json`
- Modify: `package.json`
- Move: `training-atlas-redesign.html` → `legacy/training-atlas-redesign.html` (kept as the frozen reference for `prove.js`)
- Rename: `training-atlas-design-system/project/` → `design-system/`

**Acceptance Criteria:**
- [ ] `npm run test:legacy` builds `dist-test/index.html` and reports `541 checks passed across 10 suites. ALL PASS`
- [ ] `npm run build` produces `dist/` and the built JavaScript does not contain the text `Test hooks`
- [ ] `npm run test:prove` still reports `EVERY MUTANT CAUGHT (21)` against `legacy/training-atlas-redesign.html`

**Verify:** `npm test` → `541 checks passed across 10 suites. ALL PASS`

**Why two builds.** jsdom does not run `<script type="module">`. So the page-level suites run against `dist-test/index.html`: the whole app bundled by esbuild into one classic inline script. That file is internal and is never deployed. The real build is `vite build`.

**Why test hooks.** Inside a bundle, the app's variables are no longer page globals, so `w.eval('tRun.phase')` would fail. In the test build only, the names from Task A3 are exposed on `window` as live accessors. `__TA_TEST__` is `true` in the test build and `false` in the real build, where the block is removed.

**Steps:**

- [ ] **Step 1: Install build tools**

```bash
npm install --save-dev vite vitest esbuild fake-indexeddb
```

Versions used in planning: vite 8.3.1, vitest 5.0.3, esbuild 0.28.2, fake-indexeddb 6.2.5, jsdom 30.1.1.

- [ ] **Step 2: Move the reference file and the design system**

```bash
mkdir -p legacy
git mv training-atlas-redesign.html legacy/training-atlas-redesign.html
git mv training-atlas-design-system/project design-system
rmdir training-atlas-design-system
```

In `tests/legacy/harness.js`, `run-all.js`, and `prove.js`, change the default app path from `path.join(__dirname,'..','..','training-atlas-redesign.html')` to `path.join(__dirname,'..','..','legacy','training-atlas-redesign.html')`.

- [ ] **Step 3: Create `scripts/extract-legacy.mjs`**

It moves text and does not rewrite logic. The only changes to the app script are the three lines that read data from the page, which become imports, and the test-hook footer.

~~~~js
/* One-time extraction: splits training-atlas-redesign.html into the files the build uses.
   It moves text, it does not rewrite logic. Run once: node scripts/extract-legacy.mjs
   Output:
     index.html                  the page shell and the Vite entry
     src/styles/app.css          the <style> block, verbatim
     data/atlas/plates.json      the 100 Atlas entries
     data/atlas/goal-focus.json  goal -> qualities
     data/atlas/goal-how.json    goal -> methods
     src/legacy/app.js           the whole app script, verbatim except for the three data lines and a test-hook footer */
import fs from 'node:fs';
const SRC = 'training-atlas-redesign.html';
const html = fs.readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n');
const between = (a, b, from = 0) => { const i = html.indexOf(a, from); if (i < 0) throw new Error('marker not found: ' + a); const j = html.indexOf(b, i + a.length); if (j < 0) throw new Error('end marker not found: ' + b); return html.slice(i + a.length, j); };
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

const css = between('<style>\n', '</style>');
const plates = between('<script id="ta-data" type="application/json">', '</script>');
const focus = between('<script id="ta-goalfocus" type="application/json">', '</script>');
const how = between('<script id="ta-goalhow" type="application/json">', '</script>');
const themeBoot = between('<script>\n', '</script>');                       // the first script: sets the theme before first paint
const mainStart = html.indexOf('<script>\n/* ===== Motifs');
must(mainStart > 0, 'main script not found');
let js = html.slice(mainStart + '<script>\n'.length, html.indexOf('</script>', mainStart));

JSON.parse(plates); JSON.parse(focus); JSON.parse(how);                      // fail loudly if a block is not valid JSON
must(JSON.parse(plates).length === 100, 'expected 100 Atlas entries');

const DATA_LINES = [
  ["var PLATES=JSON.parse(document.getElementById('ta-data').textContent);", 'var PLATES=PLATES_DATA;'],
  ["var GOAL_FOCUS=JSON.parse(document.getElementById('ta-goalfocus').textContent);", 'var GOAL_FOCUS=GOAL_FOCUS_DATA;'],
  ["var GOAL_HOW=JSON.parse(document.getElementById('ta-goalhow').textContent);", 'var GOAL_HOW=GOAL_HOW_DATA;']
];
for (const [find, put] of DATA_LINES) { must(js.split(find).length === 2, 'data line not found exactly once: ' + find); js = js.replace(find, put); }

const header = `/* The whole app, moved here unchanged from training-atlas-redesign.html.
   It is peeled apart into src/engine, src/storage, src/app and src/atlas one piece at a time. */
import PLATES_DATA from '../../data/atlas/plates.json';
import GOAL_FOCUS_DATA from '../../data/atlas/goal-focus.json';
import GOAL_HOW_DATA from '../../data/atlas/goal-how.json';
`;
/* Names the legacy-style suites reach into with window.eval. In the test build they are exposed on window
   as live accessors, so reassignment inside the app (tRun = {...}) and from a test (PLAN = [...]) both work. */
const footer = `
/* ===== Test hooks (test build only; removed from the real build) ===== */
if (typeof __TA_TEST__ !== 'undefined' && __TA_TEST__) {
  const hooks = {
    render: [() => render], tTick: [() => tTick], gymTick: [() => gymTick], gymSession: [() => gymSession],
    keyTests: [() => keyTests], savePlan: [() => savePlan], reviewCompute: [() => reviewCompute], ppLoad: [() => ppLoad],
    parseFreeText: [() => parseFreeText],
    tRun: [() => tRun], mSheet: [() => mSheet], gym: [() => gym],
    LIB: [() => LIB], LIBMAP: [() => LIBMAP], PLATES: [() => PLATES], byNo: [() => byNo], byName: [() => byName],
    PLAN: [() => PLAN, v => { PLAN = v; }], dataOpen: [() => dataOpen, v => { dataOpen = v; }]
  };
  for (const name of Object.keys(hooks)) {
    const [get, set] = hooks[name];
    Object.defineProperty(window, name, { configurable: true, get, set: set || (() => { throw new Error(name + ' is read-only from tests'); }) });
  }
}
`;
const shell = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Training Atlas</title>
<script>
${themeBoot}</script>
</head>
<body>
<div id="app" class="ta-root"></div>
<div id="sheet-root"></div>
<div id="toast-root" aria-live="polite"></div>
<script type="module" src="/src/main.js"></script>
</body>
</html>
`;
fs.mkdirSync('src/legacy', { recursive: true }); fs.mkdirSync('src/styles', { recursive: true }); fs.mkdirSync('data/atlas', { recursive: true });
fs.writeFileSync('src/styles/app.css', css);
fs.writeFileSync('data/atlas/plates.json', JSON.stringify(JSON.parse(plates), null, 1) + '\n');
fs.writeFileSync('data/atlas/goal-focus.json', JSON.stringify(JSON.parse(focus), null, 1) + '\n');
fs.writeFileSync('data/atlas/goal-how.json', JSON.stringify(JSON.parse(how), null, 1) + '\n');
fs.writeFileSync('src/legacy/app.js', header + js + footer);
fs.writeFileSync('src/main.js', "import './styles/app.css';\nimport './legacy/app.js';\n");
fs.writeFileSync('index.html', shell);
console.log('extracted: css ' + css.length + ' chars, app.js ' + js.split('\n').length + ' lines, 3 data files, index.html');
~~~~

In that file, change `const SRC = 'training-atlas-redesign.html';` to `const SRC = 'legacy/training-atlas-redesign.html';`.

- [ ] **Step 4: Create `scripts/build-test-html.mjs`**

~~~~js
/* Builds dist-test/index.html: the whole app as ONE html file with a classic inline script.
   This file exists for the legacy-style jsdom suites, which load one page and reach into it.
   jsdom does not run <script type="module">, so the bundle is an IIFE in a plain <script>.
   It is never deployed. The real build is `vite build`. */
import { build } from 'esbuild';
import fs from 'node:fs';

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2019',
  write: false,
  outdir: 'dist-test',
  minify: false,
  legalComments: 'none',
  loader: { '.json': 'json', '.css': 'css', '.woff2': 'dataurl' },
  define: { __TA_TEST__: 'true' },
  logLevel: 'warning'
});
const js = result.outputFiles.find(f => f.path.endsWith('.js')).text;
const cssFile = result.outputFiles.find(f => f.path.endsWith('.css'));
const css = cssFile ? cssFile.text : '';

let shell = fs.readFileSync('index.html', 'utf8');
const entryTag = '<script type="module" src="/src/main.js"></script>';
if (shell.split(entryTag).length !== 2) throw new Error('index.html must contain the entry tag exactly once: ' + entryTag);
const safe = s => s.replace(/<\/(script|style)/gi, '<\\/$1');
shell = shell.replace('</head>', () => '<style>\n' + css.replace(/<\/style/gi, '<\\/style') + '</style>\n</head>');
shell = shell.replace(entryTag, () => '<script>\n' + safe(js) + '</script>');
fs.mkdirSync('dist-test', { recursive: true });
fs.writeFileSync('dist-test/index.html', shell);
console.log('dist-test/index.html ' + Math.round(shell.length / 1024) + ' KB');
~~~~

- [ ] **Step 5: Create `vite.config.mjs`**

~~~~js
import { defineConfig } from 'vite';

export default defineConfig({
  define: { __TA_TEST__: 'false' },
  build: { outDir: 'dist', target: 'es2019', sourcemap: true },
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node'
  }
});
~~~~

- [ ] **Step 6: Set the scripts in `package.json`**

```json
"scripts": {
  "dev": "vite",
  "build": "vite build",
  "preview": "vite preview",
  "build:test": "node scripts/build-test-html.mjs",
  "test:legacy": "node scripts/build-test-html.mjs && node tests/legacy/run-all.js dist-test/index.html",
  "test:unit": "vitest run --passWithNoTests",
  "test:prove": "node tests/legacy/prove.js",
  "test": "npm run test:unit && npm run test:legacy"
}
```

- [ ] **Step 7: Extract, build, test**

```bash
node scripts/extract-legacy.mjs
npm test
npm run build
npm run test:prove
```

Expected: `extracted: css 14308 chars, app.js 2294 lines, 3 data files, index.html`, then `541 checks passed across 10 suites. ALL PASS`, then a Vite summary ending `built in`, then `EVERY MUTANT CAUGHT (21)`.

Check the real build has no test hooks: `grep -c "Test hooks" dist/assets/*.js` → `0`.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "Move the app into a Vite build unchanged; all 541 checks pass against the built file"
```

---

### Task A6: Continuous integration

**Goal:** Every push runs the unit tests, builds the app, and runs the page-level suites.

**Files:**
- Create: `.github/workflows/test.yml`

**Acceptance Criteria:**
- [ ] The workflow runs `npm ci`, `npm test`, and `npm run build` on Node 22
- [ ] A push to GitHub shows a green run (needs the repo from Task A7)

**Verify:** `npx --yes yaml-lint .github/workflows/test.yml` is not required; verify by reading the Actions tab after the first push.

**Verified during planning (2026-09-30):** GitHub Free gives 2,000 Actions minutes a month for private repositories. One run of this workflow takes about two minutes.

**Steps:**

- [ ] **Step 1: Create `.github/workflows/test.yml`**

```yaml
name: test
on:
  push:
  pull_request:
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
```

- [ ] **Step 2: Commit**

```bash
git add .github/workflows/test.yml
git commit -m "CI: run unit tests, page-level suites and the build on every push"
```

---

### Task A7: Private GitHub repo and Cloudflare Pages preview (needs Nico)

**Goal:** The repo on GitHub, private, and a preview URL that rebuilds on every push.

**Files:**
- Create: `docs/decisions/0001-hosting.md`

**Acceptance Criteria:**
- [ ] `git remote -v` shows a private GitHub repo and `main` is pushed
- [ ] The Actions run for that push is green
- [ ] A Cloudflare Pages project builds with `npm run build` and serves `dist/`
- [ ] The preview URL opens the app on a phone

**Verify:** open the Pages preview URL on a phone → the Plan start screen appears

**This task needs Nico in person.** Creating a repo and connecting Cloudflare use his accounts. Claude prepares everything and stops here until he does the two sign-ins.

**Verified during planning (2026-09-30):** Cloudflare Pages Free allows 500 builds a month, one build at a time, 20,000 files per site, 25 MiB per file, unlimited preview deployments, and deploys from public or private Git repositories. GitHub Pages on the Free plan is only for public repositories, which is why Pages hosting is on Cloudflare. Cloudflare's limits page does not state a bandwidth cap for Pages. Recheck before launch.

**Steps:**

- [ ] **Step 1: Nico creates the private repo and pushes**

```bash
gh auth login
gh repo create training-atlas --private --source . --remote origin --push
```

- [ ] **Step 2: Nico connects Cloudflare Pages**

In the Cloudflare dashboard: Workers and Pages, Create, Pages, Connect to Git, choose `training-atlas`. Build command `npm run build`. Build output directory `dist`. Environment variable `NODE_VERSION` = `22`.

- [ ] **Step 3: Record the decision**

Create `docs/decisions/0001-hosting.md`:

```markdown
# 0001: Hosting

Date: 2026-09-30

Private GitHub repo, deployed by Cloudflare Pages from `main` (production) and from every other branch (preview).

Checked on 2026-09-30:
- GitHub Free: 2,000 Actions minutes a month for private repos. GitHub Pages needs a public repo on this plan.
- Cloudflare Pages Free: 500 builds a month, one at a time, 20,000 files, 25 MiB per file, unlimited previews, private repos supported.
- No bandwidth cap is stated on Cloudflare's Pages limits page. Recheck before launch.

Build command `npm run build`, output `dist`, Node 22.
```

- [ ] **Step 4: Commit**

```bash
git add docs/decisions/0001-hosting.md
git commit -m "Record hosting decision and the plan limits checked"
git push
```

---

### Task A8: Lifter conversation guide

**Goal:** A short guide so the five to ten conversations the spec calls for can start during Phase 1.

**Files:**
- Create: `docs/research/lifter-conversations.md`

**Acceptance Criteria:**
- [ ] The guide asks about past behavior, not opinions about this app
- [ ] It tests the spec's three assumptions: consistent logging, trust in adjustments, willingness to pay

**Verify:** read the file; every question can be answered with something the person actually did

**Steps:**

- [ ] **Step 1: Create the guide**

```markdown
# Lifter conversations

Who: five to ten people who write their own training programs. Not friends being kind.
How long: 20 to 30 minutes each. Record or take notes. Ask about what they did, not what they would do.

## What we are testing
1. Do they log sets consistently enough for an app to adjust from them?
2. Would they trust an app's adjustments to a program they wrote?
3. Would they pay a subscription for that?

## Questions
Their program
- Walk me through the program you are running now. Where does it live?
- When did you last change it? What made you change it?
- How do you decide when to add weight or reps?

Logging
- Show me your last three sessions as you recorded them. (Look at what is there, not what they say they do.)
- When did you last skip logging a session? What happened?
- What do you do with the logs afterwards?

Adjusting
- Tell me about the last time you stalled on a lift. What did you do?
- Has an app or a coach ever changed your plan for you? What did you do with the change?
- What would make you undo a change someone else made?

Paying
- What do you pay for now, for training? When did you last cancel something?
- What was the last fitness app you stopped using, and why?

With the preview open (from the end of Phase 1)
- Give them a phone with the preview. Ask them to set up their real program. Watch. Say nothing.
- Note where they stop, what they tap twice, and what they ask.

## After each conversation, write down
- One thing they did that surprised you.
- Whether each of the three assumptions looked true, false, or unclear for this person, with the evidence.
```

- [ ] **Step 2: Commit**

```bash
git add docs/research/lifter-conversations.md
git commit -m "Add lifter conversation guide"
```
