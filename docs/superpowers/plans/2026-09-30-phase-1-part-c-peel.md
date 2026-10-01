# Phase 1, Part C: Peel the file into modules

> Part of [Phase 1: Foundation](2026-09-30-phase-1-foundation.md). Read the index first. Parts A and B must be complete.

**Goal of this part:** `src/legacy/app.js` is gone. Its code lives in `src/engine`, `src/storage`, `src/app`, `src/atlas`, `src/data`, and `src/design`, with no change in behavior, and `src/engine` reads no DOM, no storage, and no app state.

**How.** Three small tools do the moving. They work on the syntax tree, move each function's text unchanged, and compute every import from what the code actually references. Hand edits are limited to Task C5 (engine purity), which is guarded by answers captured from the original app.

**State of the code in this part.** Tasks C1 to C4 were run in a scratch copy during planning: after each tool, all 554 page-level checks and the unit tests pass, and `vite build` succeeds. The result is 29 modules plus 11 action tables, with `src/app/start.js` at 170 lines. Task C5 was designed but not run.

**Cost note.** This part was the "big rewrite" the spec flags. With the tools it is four commands and one hand refactor of three files.

---

### Task C1: Capture the original app's answers

**Goal:** A fixture holding what the original app's logic returns for a set of plans, taken before anything moves.

**Files:**
- Create: `tests/legacy/capture-golden.js`
- Create (by running it): `tests/fixtures/golden.json`

**Acceptance Criteria:**
- [ ] `golden.json` holds 7 review cases, 7 intake texts, 49 starter weeks, 4 lifts, and 5 test histories
- [ ] The review scores captured are 81, 82, 91, 83, 0, 79, 69

**Verify:** `node tests/legacy/capture-golden.js legacy/training-atlas-redesign.html` → `golden.json: 7 review cases (scores 81, 82, 91, 83, 0, 79, 69), 7 intake texts, 49 starter weeks, 4 lifts, 5 test histories`

**Important.** This must run against the original single file with the Part A harness, because it reaches functions that only exist as page globals there. Check out the Part A version of the harness into a temporary file for this one run (Step 2).

**Steps:**

- [ ] **Step 1: Create `tests/legacy/capture-golden.js`**

~~~~js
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
~~~~

- [ ] **Step 2: Run it against the original file with the original harness**

```bash
git show "$(git log --format=%H -1 --grep='Add shared jsdom harness')":tests/legacy/harness.js > tests/legacy/harness-original.js
sed "s#require('./harness.js')#require('./harness-original.js')#" tests/legacy/capture-golden.js > tests/legacy/capture-once.js
node tests/legacy/capture-once.js legacy/training-atlas-redesign.html
rm tests/legacy/harness-original.js tests/legacy/capture-once.js
```

The original harness defaults to `../../training-atlas-redesign.html`. The path is passed as an argument here, so the default does not matter.

Expected: `golden.json: 7 review cases (scores 81, 82, 91, 83, 0, 79, 69), 7 intake texts, 49 starter weeks, 4 lifts, 5 test histories`

- [ ] **Step 3: Commit**

```bash
git add tests/legacy/capture-golden.js tests/fixtures/golden.json
git commit -m "Capture the original app's review, intake, starter-week and progress answers"
```

---

### Task C2: Move shared state out of the closure

**Goal:** Functions and constants are at module level again. Variables that get reassigned live on one shared object. Startup happens in `startApp()`.

**Files:**
- Create: `scripts/peel-state.mjs`
- Create (by the script): `src/app/context.js`
- Modify (by the script): `src/legacy/app.js`

**Acceptance Criteria:**
- [ ] `src/app/context.js` exports `ctx` and `S`
- [ ] The twenty reassigned variables are `S.` fields: `PLAN`, `current`, `gateOpen`, `gateMode`, `stampQueue`, `lastIntakeSkipped`, `sessionBackCached`, `sheetAnim`, `undoStack`, `testFull`, `tRun`, `tSafetyOpen`, `tSafetyThen`, `actx`, `startMode`, `qState`, `dataOpen`, `restoreArmed`, `loggedSets`, `wakeSentinel`
- [ ] Text inside strings is untouched (for example `aria-current`)
- [ ] `npm test` passes unchanged

**Verify:** `npm test` → all unit tests pass and `554 checks passed across 11 suites. ALL PASS` (556 if Task B7 added its two checks)

**Why.** One ES module cannot assign to another module's variable. `tRun = {...}` in one file and `tRun.phase` in another only works if both go through a shared object.

**Steps:**

- [ ] **Step 1: Install the parsing tools**

```bash
npm install --save-dev acorn periscopic estree-walker
```

- [ ] **Step 2: Create `scripts/peel-state.mjs`**

~~~~js
/* Peel, step 1 (run once): take the app out of its one big startApp() closure.
   After this, src/legacy/app.js has its functions and constants at module level again, and:
     - every variable that is reassigned anywhere lives on S (src/app/context.js), because an ES module cannot
       assign to another module's variable;
     - LS, store, deps and reload live on ctx;
     - everything that has a side effect at load (reading storage, adding listeners, the first render) is inside
       startApp(), in its original order, so nothing runs before storage is ready.
   It works on the syntax tree, so the word "current" inside a string such as 'aria-current' is left alone. */
import fs from 'node:fs';
import { parse } from 'acorn';
import { analyze } from 'periscopic';
import { walk } from 'estree-walker';

const FILE = 'src/legacy/app.js';
const STATE = ['PLAN', 'current', 'gateOpen', 'gateMode', 'stampQueue', 'lastIntakeSkipped', 'sessionBackCached', 'sheetAnim', 'undoStack',
  'testFull', 'tRun', 'tSafetyOpen', 'tSafetyThen', 'actx', 'startMode', 'qState', 'dataOpen', 'restoreArmed', 'loggedSets', 'wakeSentinel'];
const CTX = ['LS', 'store', 'deps', 'reload'];

const src = fs.readFileSync(FILE, 'utf8');
const open = /export function startApp\(([^)]*)\)\{\n/.exec(src);
if (!open) throw new Error('startApp wrapper not found: run scripts/wire-storage.mjs first');
const params = open[1].split(',').map(s => s.trim()).filter(Boolean);
const head = src.slice(0, open.index);
const bodyStart = open.index + open[0].length, bodyEnd = src.lastIndexOf('}');
const body = src.slice(bodyStart, bodyEnd);

const ast = parse(body, { ecmaVersion: 2022, sourceType: 'script', allowReturnOutsideFunction: true });
const { map, scope: root } = analyze(ast);
const declared = new Set(root.declarations.keys());
for (const n of STATE) if (!declared.has(n)) throw new Error('state name is not declared at the top level: ' + n);

/* 1. rewrite references: PLAN -> S.PLAN, LS -> ctx.LS (only where the name means the top-level one) */
const edits = [];   // {start, end, text}
const prefix = name => (STATE.includes(name) ? 'S.' + name : (CTX.includes(name) ? 'ctx.' + name : null));
let scope = root;
walk(ast, {
  enter(node, parent, key) {
    if (map.has(node)) scope = map.get(node);
    if (node.type !== 'Identifier') return;
    const p = prefix(node.name); if (!p) return;
    if (parent.type === 'MemberExpression' && parent.property === node && !parent.computed) return;         // x.current
    if (parent.type === 'Property' && parent.key === node && !parent.computed && !parent.shorthand) return;   // { current: 1 }
    if (parent.type === 'VariableDeclarator' && parent.id === node) return;                                   // handled below
    if ((parent.type === 'FunctionDeclaration' || parent.type === 'FunctionExpression') && parent.id === node) return;
    const owner = scope.find_owner(node.name);
    if (owner && owner !== root) return;                                                                      // a local with the same name
    if (CTX.includes(node.name) && owner === root) return;                                                    // (not declared in the body: they are parameters)
    if (parent.type === 'Property' && parent.shorthand) {                                                      // { store } -> { store: ctx.store }
      if (!edits.some(e => e.start === parent.start)) edits.push({ start: parent.start, end: parent.end, text: node.name + ': ' + p });
      return;
    }
    edits.push({ start: node.start, end: node.end, text: p });
  },
  leave(node) { if (map.has(node)) scope = scope.parent || root; }
});

/* 2. split the top level: declarations stay at module level, everything with a side effect goes into startApp */
const text = (start, end) => {      // source of [start, end) with the reference edits applied
  const inside = edits.filter(e => e.start >= start && e.end <= end).sort((a, b) => a.start - b.start);
  let out = '', at = start;
  for (const e of inside) { if (e.start < at) continue; out += body.slice(at, e.start) + e.text; at = e.end; }
  return out + body.slice(at, end);
};
const top = [], startup = [];
let cursor = 0;
for (const node of ast.body) {
  const lead = body.slice(cursor, node.start);          // comments and blank lines before the statement stay with it
  cursor = node.end;
  if (node.type === 'FunctionDeclaration') { top.push(lead + text(node.start, node.end)); continue; }
  if (node.type === 'VariableDeclaration') {
    const keep = [], init = [];
    for (const d of node.declarations) {
      if (d.id.type === 'Identifier' && STATE.includes(d.id.name)) init.push('S.' + d.id.name + '=' + (d.init ? text(d.init.start, d.init.end) : 'undefined') + ';');
      else keep.push(text(d.start, d.end));
    }
    if (keep.length) top.push(lead + node.kind + ' ' + keep.join(', ') + ';');
    else if (lead.trim()) top.push(lead.replace(/\s+$/, ''));
    if (init.length) startup.push(' ' + init.join(' '));
    continue;
  }
  startup.push(lead.replace(/^\n+/, '\n') + ' ' + text(node.start, node.end).replace(/\n/g, '\n '));
}

const out = head + "import { ctx, S } from '../app/context.js';\n" + top.join('') + '\n\n' +
  '/* Everything that happens once, at start, in the order the original file ran it. */\n' +
  'export function startApp(' + params.join(', ') + '){\n' +
  params.map(p => ' ctx.' + p + '=' + p + ';').join('') + '\n' + startup.join('\n') + '\n}\n';
fs.mkdirSync('src/app', { recursive: true });
fs.writeFileSync('src/app/context.js', `/* Shared by every app module.
   ctx: what the app was started with. S: every variable that some function reassigns. */
export const ctx = { ${CTX.map(n => n + ': null').join(', ')} };
export const S = {};
`);
fs.writeFileSync(FILE, out);
console.log('peeled state: ' + edits.length + ' references rewritten, ' + top.length + ' declarations at module level, ' + startup.length + ' startup statements');
~~~~

If Task B7 added a fourth parameter to `startApp`, the script picks it up: it reads the parameter list from the file.

- [ ] **Step 3: Run it and test**

```bash
node scripts/peel-state.mjs
npm test
```

Expected: `peeled state: 402 references rewritten, 293 declarations at module level, 34 startup statements` (the counts shift by a few if B7 is in), then all tests pass.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Peel 1: shared state on S, startup inside startApp"
```

---

### Task C3: Split into modules

**Goal:** Every function and constant sits in the module the map assigns it, with imports generated.

**Files:**
- Create: `scripts/peel-wrappers.mjs`
- Create: `scripts/peel-map.json`
- Create: `scripts/peel-split.mjs`
- Delete (by the script): `src/legacy/app.js`
- Create (by the script): 29 modules under `src/`, including `src/app/start.js`

**Acceptance Criteria:**
- [ ] `src/legacy/` no longer exists
- [ ] Every top-level name is in exactly one module (the script errors on a name missing from the map or mapped twice)
- [ ] `npm test` passes unchanged and `npm run build` succeeds

**Verify:** `npm test` → all pass; `ls src/legacy` → no such directory

**The layout the map produces.**

| Folder | Modules |
| --- | --- |
| `src/engine/` | `constants`, `plan-builder`, `schedule`, `review`, `intake`, `progress`, `baseline` (plus `prescription-text`, `resolve-exercise` from Part B) |
| `src/data/` | `atlas` (plates and goal maps), `library` (the 70 exercises) |
| `src/design/` | `motifs` (ensō, coverage ring, seal) |
| `src/atlas/` | `labels`, `atlas-home`, `entry` |
| `src/app/` | `context`, `data-access`, `html`, `chrome`, `router`, `plan-start`, `draft-plan`, `today`, `week-board`, `session-sheet`, `review-page`, `progress-page`, `baseline-tests`, `gym`, `data-sheet`, `block-review`, `start` |
| `src/storage/` | from Part B |

**Steps:**

- [ ] **Step 1: Create `scripts/peel-wrappers.mjs`**

Two functions were wrapped by reassigning them at startup. That cannot cross a module boundary, so it becomes two ordinary functions with the same behavior.

~~~~js
/* Peel, between steps 1 and 2 (run once): two functions were wrapped by reassigning them at startup, so that
   plans built after a baseline test use its results. A module cannot reassign another module's function, so the
   wrapping becomes two ordinary functions with the same names and the same behavior. */
import fs from 'node:fs';
const FILE = 'src/legacy/app.js';
const once = (s, find, put, label) => { if (s.split(find).length !== 2) throw new Error('expected exactly one match for: ' + label); return s.replace(find, () => put); };
let s = fs.readFileSync(FILE, 'utf8');
s = once(s, 'function buildStrength(d,goal,mins,alt){', 'function buildStrengthPlain(d,goal,mins,alt){', 'buildStrength declaration');
s = once(s, 'function buildCardio(d,mins,hard){', 'function buildCardioPlain(d,mins,hard){', 'buildCardio declaration');
s = once(s, 'var _buildStrength0=buildStrength;\n', `function buildStrength(d,goal,mins,alt){ return applyBaselineStrength(buildStrengthPlain(d,goal,mins,alt),baselineProfile()); }\n`, 'strength wrapper holder');
s = once(s, 'var _buildCardio0=buildCardio;\n', `function buildCardio(d,mins,hard){ var p=baselineProfile(); if(p.cardio&&!hard&&(!d||!(d.likes||[]).length)){ d=Object.assign({},d||{},{likes:[p.cardio==='run'?'Running':'Walking or hiking']}); } return buildCardioPlain(d,mins,hard); }\n`, 'cardio wrapper holder');
s = once(s, " buildStrength=function(d,goal,mins,alt){ return applyBaselineStrength(_buildStrength0(d,goal,mins,alt),baselineProfile()); };\n", '', 'strength reassignment');
const c0 = s.indexOf(' buildCardio=function(d,mins,hard){'), c1 = s.indexOf('\n', c0);
if (c0 < 0) throw new Error('cardio reassignment not found');
s = s.slice(0, c0) + s.slice(c1 + 1);
fs.writeFileSync(FILE, s);
console.log('wrappers made explicit: buildStrength, buildCardio');
~~~~

- [ ] **Step 2: Create `scripts/peel-map.json`**

~~~~json
{
  "src/design/motifs.js": ["WORDS", "enso", "coverage", "seal"],
  "src/data/atlas.js": ["PLATES", "GOAL_FOCUS", "GOAL_HOW", "byNo", "byName"],
  "src/data/library.js": ["LIB_RAW", "LIB", "LIBMAP"],
  "src/engine/constants.js": ["SECTIONS", "SECMAP", "TYPES", "INT", "SKILL_NAMES", "GOAL_W", "RANK_W", "DAYS", "DAYS_L", "MIN_MAP", "DAY_POS", "BLOCK_WEEKS", "TYPE_ORDER", "HARD_MSG"],
  "src/engine/plan-builder.js": ["uid", "blendGoalW", "blendFocus", "avail", "pickEx", "counts", "sequence", "buildStrengthPlain", "buildCardioPlain", "buildStrength", "buildCardio", "buildMobility", "buildSkill", "newSession", "newItem", "buildPracticePlan", "lighten", "rankWeights", "starterPreview", "suggestSession"],
  "src/engine/schedule.js": ["weekNumber", "todayIndex", "itemCount", "flatItems", "restSeconds", "setsOf", "nextSessionForToday", "isDoneThisWeek", "isRot", "rotIds", "perWeek", "rotAdd", "rotRemove", "weekStartMs", "doneThisCalWeek", "isPlaced", "whereIs", "detach", "placeSession", "findItem"],
  "src/engine/review.js": ["DOSE", "SET_GROUP", "SKILLQ", "PART_W", "isHardSet", "reviewMetrics", "qualCover", "gaugeScore", "gaugeStatus", "reviewGoals", "reviewCompute", "bestDayFor", "exForGroup", "strengthTarget", "buildSuggestions", "OUTCOMES", "OUT_GROUPS", "reviewOutcomes", "reviewConfidence", "sessionNotes"],
  "src/engine/intake.js": ["GOAL_HINTS", "EQUIP_HINTS", "HARD_HINT", "STEADY_HINT", "WORDNUM", "daysFromText", "minutesFromText", "parseFreeText"],
  "src/engine/progress.js": ["entryVariant", "fmtNum", "signedNum", "testDelta", "weeksSince", "topSet", "groupSets", "exerciseHistory", "fmtTop", "fmtSet", "exDelta"],
  "src/engine/baseline.js": ["PARQ_URL", "BASE_TESTS", "BASE_ORDER", "howText", "variantLabel", "TEST_Q", "T_RANGE", "PUSH_NAMES", "keyTests", "baselineProfile", "applyBaselineStrength", "baselineInsights", "healthLine", "durFor", "nextBaselineTest"],
  "src/app/data-access.js": ["storageOK", "PLAN_KEY", "loadPlan", "savePlan", "isPlanned", "toggleFocused", "goalPlates", "isCommitted", "hasChosenLens", "markLensChosen", "PRACTICE_KEY", "VISIT_KEY", "COMMIT_KEY", "loadPractice", "savePractice", "isReturning", "markVisit", "ppLoad", "mutate", "undoLast", "planEquipSet", "hasPrefs", "loadDismissed", "TESTS_KEY", "loadTests", "saveTests", "allTests", "testById", "testUnit", "testEntries", "latestEntry", "prevEntry", "unitPref", "PREFS_KEY", "STARTCHOICE_KEY", "loadPrefs", "savePrefs", "hasStartChoice", "markStartChoice"],
  "src/app/html.js": ["esc", "toast", "chipRow", "fieldHTML", "pctTxt", "todayStr", "pgDate", "sparkHTML", "setTxt", "fmtClock"],
  "src/app/chrome.js": ["storageBannerHTML", "storageBannerGymHTML", "setTheme", "currentTheme", "headerHTML", "navHTML"],
  "src/app/router.js": ["route", "render"],
  "src/atlas/labels.js": ["Q_META", "CAT_LABEL", "TRAD_GROUP", "catLabel", "TIER_TO_WORD", "CHANGE_IT"],
  "src/atlas/atlas-home.js": ["categoriesFor", "suggestedNamesForLens", "tileHTML", "matches", "atlasState", "colHTML", "atlasTableHTML", "lensListHTML", "atlasHomeHTML"],
  "src/atlas/entry.js": ["relatedGoalsFor", "relatedTraditionsFor", "evidencePanelHTML", "entryHTML"],
  "src/app/plan-start.js": ["setGoalRanking", "moveGoal", "addPlatesByName", "applyIntake", "startOptionsHTML", "startChoiceHTML", "describeHTML", "rankRowsHTML", "questionsHTML"],
  "src/app/draft-plan.js": ["starterPreviewHTML", "goalOrderHTML", "draftPlanHTML", "planGateHTML"],
  "src/app/today.js": ["coverageParts", "rotWeekHTML", "weekStripHTML", "todayHTML"],
  "src/app/week-board.js": ["sessionCardHTML", "fixedBodyHTML", "rotBodyHTML", "weekBoardHTML", "wireWeekDrag"],
  "src/app/session-sheet.js": ["sheet", "itemRowHTML", "newSessionHTML", "pickListHTML", "pickerHTML", "sessionSheetHTML", "openSheet"],
  "src/app/review-page.js": ["gaugeHTML", "reviewHTML"],
  "src/app/progress-page.js": ["liftRowHTML", "testRowHTML", "progressHTML", "mSheet", "measureSheetHTML", "blockEvidenceHTML", "fmtResult"],
  "src/app/baseline-tests.js": ["soundOn", "beep", "buzz", "clearT", "isLiveTestPhase", "initTest", "tBegin", "tStart", "tFinish", "tTick", "tFinishOls", "testLinksHTML", "tBackNav", "testBriefHTML", "testLiveHTML", "testEnterHTML", "testDoneHTML", "testViewHTML", "baselinePageHTML", "safetySheetHTML"],
  "src/app/gym.js": ["summaryHTML", "gym", "gymSession", "setKind", "repsTarget", "itemKey", "numOrNull", "lastPerf", "prefill", "resetPrefill", "setEntryHTML", "gymHTML", "GYM_KEY", "requestWake", "releaseWake", "saveGym", "gymSync", "gymTick", "startGymTimers", "stopGymTimers", "endGym", "finishGym", "restoreGym"],
  "src/app/data-sheet.js": ["BACKUP_KEYS", "LASTBACKUP_KEY", "exportPayload", "parseBackup", "applyBackup", "fmtBackup", "dataLinkHTML", "dataSheetHTML", "backupStatus"],
  "src/app/block-review.js": ["reviewIsDue", "replanPromptHTML", "planRouteHTML"]
}
~~~~

If Task B7 added `savedLineText`, add it to the `src/app/data-sheet.js` list.

- [ ] **Step 3: Create `scripts/peel-split.mjs`**

~~~~js
/* Peel, step 2 (run once): split src/legacy/app.js into modules, following scripts/peel-map.json.
   The map says which top-level names go to which file. This script moves each declaration's text unchanged,
   adds `export`, and works out every import from what each piece actually references.
   Anything not named in the map is an error, so nothing is left behind by accident.
   startApp() goes to src/app/start.js. Run: node scripts/peel-split.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';
import { analyze } from 'periscopic';

const FILE = 'src/legacy/app.js';
const MAP = JSON.parse(fs.readFileSync('scripts/peel-map.json', 'utf8'));
const START = 'src/app/start.js';
const src = fs.readFileSync(FILE, 'utf8');
const ast = parse(src, { ecmaVersion: 2022, sourceType: 'module' });

/* 0. two functions were wrapped by reassignment (baseline personalisation). A module cannot reassign another
      module's function, so make the wrapping explicit before anything moves. */
// (done by scripts/peel-wrappers.mjs, which must run first)
if (src.includes('_buildStrength0')) throw new Error('run scripts/peel-wrappers.mjs first');

const owner = {};                                    // top-level name -> file
for (const file of Object.keys(MAP)) for (const name of MAP[file]) { if (owner[name]) throw new Error(name + ' is mapped twice'); owner[name] = file; }

const imports = {};                                  // imported name -> { source (absolute from repo root), text }
const pieces = {};                                   // file -> [{ text, names, free }]
const push = (file, piece) => { (pieces[file] = pieces[file] || []).push(piece); };
const freeNames = code => {                          // names a piece uses but does not declare
  const a = parse(code, { ecmaVersion: 2022, sourceType: 'module', allowReturnOutsideFunction: true });
  return Array.from(analyze(a).globals.keys());
};
const fromHere = p => path.posix.normalize(path.posix.join(path.posix.dirname(FILE), p));

let cursor = 0;
for (const node of ast.body) {
  const lead = src.slice(cursor, node.start); cursor = node.end;
  if (node.type === 'ImportDeclaration') {
    for (const s of node.specifiers) imports[s.local.name] = { source: fromHere(node.source.value), spec: s, side: false };
    continue;
  }
  if (node.type === 'ExportNamedDeclaration' && node.declaration && node.declaration.id && node.declaration.id.name === 'startApp') {
    const code = src.slice(node.start, node.end);
    push(START, { text: lead + code, names: ['startApp'], free: freeNames(code.replace(/^export /, '')), exported: true });
    continue;
  }
  if (node.type === 'FunctionDeclaration') {
    const name = node.id.name, file = owner[name];
    if (!file) throw new Error('not in the map: function ' + name);
    const code = src.slice(node.start, node.end);
    push(file, { text: lead + 'export ' + code, names: [name], free: freeNames(code) });
    continue;
  }
  if (node.type === 'VariableDeclaration') {
    const groups = {};                               // one declaration can hold names bound for different files
    for (const d of node.declarations) {
      const name = d.id.name, file = owner[name];
      if (!file) throw new Error('not in the map: ' + node.kind + ' ' + name);
      (groups[file] = groups[file] || []).push(d);
    }
    let first = true;
    for (const file of Object.keys(groups)) {
      const code = node.kind + ' ' + groups[file].map(d => src.slice(d.start, d.end)).join(', ') + ';';
      push(file, { text: (first ? lead : '\n') + 'export ' + code, names: groups[file].map(d => d.id.name), free: freeNames(code) });
      first = false;
    }
    continue;
  }
  throw new Error('unexpected top-level statement (' + node.type + ') at ' + node.start + ': run scripts/peel-state.mjs first');
}

const rel = (from, to) => { let r = path.posix.relative(path.posix.dirname(from), to); if (!r.startsWith('.')) r = './' + r; return r; };
let written = 0;
for (const file of Object.keys(pieces)) {
  const mine = new Set(pieces[file].flatMap(p => p.names));
  const needModule = {}, needImport = {};
  for (const p of pieces[file]) for (const name of p.free) {
    if (mine.has(name)) continue;
    if (owner[name] && owner[name] !== file) (needModule[owner[name]] = needModule[owner[name]] || new Set()).add(name);
    else if (name === 'startApp') continue;
    else if (imports[name]) needImport[name] = imports[name];
  }
  const lines = [];
  const bySource = {};
  for (const name of Object.keys(needImport)) { const i = needImport[name]; (bySource[i.source] = bySource[i.source] || []).push(i.spec); }
  for (const source of Object.keys(bySource).sort()) {
    const def = bySource[source].find(s => s.type === 'ImportDefaultSpecifier');
    const named = bySource[source].filter(s => s.type === 'ImportSpecifier').map(s => (s.imported.name === s.local.name ? s.local.name : s.imported.name + ' as ' + s.local.name));
    lines.push('import ' + [def ? def.local.name : null, named.length ? '{ ' + named.join(', ') + ' }' : null].filter(Boolean).join(', ') + " from '" + rel(file, source) + "';");
  }
  for (const other of Object.keys(needModule).sort()) lines.push('import { ' + Array.from(needModule[other]).sort().join(', ') + " } from '" + rel(file, other) + "';");
  const body = pieces[file].map(p => p.text).join('').replace(/^\n+/, '');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, (lines.length ? lines.join('\n') + '\n\n' : '') + body + '\n');
  written++;
}
fs.rmSync(FILE);
fs.writeFileSync('src/main.js', fs.readFileSync('src/main.js', 'utf8').replace("from './legacy/app.js'", "from './app/start.js'"));
console.log('split into ' + written + ' modules; src/legacy/app.js removed; src/main.js now imports ./app/start.js');
~~~~

- [ ] **Step 4: Run, build, test**

```bash
node scripts/peel-wrappers.mjs
node scripts/peel-split.mjs
npm test
npm run build
```

Expected: `wrappers made explicit: buildStrength, buildCardio`, then `split into 29 modules; src/legacy/app.js removed; src/main.js now imports ./app/start.js`, then all tests pass and the build succeeds.

If the splitter stops with `not in the map: …`, add that name to the module it belongs with and rerun. Nothing has been written at that point.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Peel 2: split the app into engine, data, design, atlas and app modules"
```

---

### Task C4: One action table per screen

**Goal:** The single click handler becomes a lookup into per-screen tables.

**Files:**
- Create: `scripts/peel-actions.mjs`
- Create (by the script): `src/app/actions/{atlas,baseline,block-review,board,data,draft,gym,plan-start,progress,review,session}.js`
- Modify (by the script): `src/app/start.js`

**Acceptance Criteria:**
- [ ] `src/app/start.js` dispatches with `var fn=ACTIONS[a]; if(fn){ fn(act,a,e); return; }`
- [ ] 92 action blocks are in 11 tables, each block's text unchanged
- [ ] `npm test` passes unchanged

**Verify:** `npm test` → all pass; `wc -l src/app/start.js` → about 170 lines

**Steps:**

- [ ] **Step 1: Create `scripts/peel-actions.mjs`**

~~~~js
/* Peel, step 3 (run once): break the one large click handler into one action table per screen.
   In src/app/start.js the handler is a chain of `if(a==='name'){ ... }` blocks. Each block becomes a function
   (act, a, e) in the table of the screen it belongs to, with its text unchanged, and the handler becomes a lookup.
   Which table a name goes to is decided by GROUPS below. A name that matches no group is an error. */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';
import { analyze } from 'periscopic';
import { walk } from 'estree-walker';

const START = 'src/app/start.js';
const GROUPS = [
  ['src/app/actions/gym.js', /^gym|^startsession$/],
  ['src/app/actions/baseline.js', /^t-|^bl-apply$|^baseline-dismiss$/],
  ['src/app/actions/progress.js', /^mt-/],
  ['src/app/actions/review.js', /^rv-|^print$/],
  ['src/app/actions/session.js', /^s-|^item|^pick|^opensession$|^closesession$|^addsession$|^newsess$/],
  ['src/app/actions/board.js', /^set-mode$|^rot-|^pw-|^restore-prev$|^drop-prev$|^undo$/],
  ['src/app/actions/plan-start.js', /^start-|^describe-go$|^questions-go$|^q-/],
  ['src/app/actions/draft.js', /^goal|^opengate$|^closegate$|^commitgate$|^commitblank$/],
  ['src/app/actions/block-review.js', /^replan-|^blockreview$/],
  ['src/app/actions/data.js', /^opendata$|^closedata$|^export-|^restore-text$/],
  ['src/app/actions/atlas.js', /^theme$|^share$|^toggleplan$/]
];
const BROWSER = new Set(['window', 'document', 'navigator', 'location', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'JSON', 'Math', 'Date',
  'Object', 'Array', 'String', 'Number', 'Boolean', 'parseFloat', 'parseInt', 'isNaN', 'URL', 'Blob', 'FileReader', 'Promise', 'console', 'Set', 'Map', 'RegExp', 'Error', 'undefined']);

const src = fs.readFileSync(START, 'utf8');
const ast = parse(src, { ecmaVersion: 2022, sourceType: 'module' });

/* every exported name in src/, so imports can be worked out */
const exportsOf = {};
(function scan(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.posix.join(dir, f.name);
    if (f.isDirectory()) scan(p);
    else if (p.endsWith('.js') && !p.startsWith('src/app/actions/')) {
      for (const n of parse(fs.readFileSync(p, 'utf8'), { ecmaVersion: 2022, sourceType: 'module' }).body) {
        if (n.type !== 'ExportNamedDeclaration' || !n.declaration) continue;
        if (n.declaration.id) exportsOf[n.declaration.id.name] = p;
        else for (const d of n.declaration.declarations || []) exportsOf[d.id.name] = p;
      }
    }
  }
})('src');

/* Two modules may export the same name (the app's parseBackup and storage's). What start.js itself imports is
   the truth for the code being moved out of it, so those win. */
for (const n of ast.body) {
  if (n.type !== 'ImportDeclaration') continue;
  const from = path.posix.normalize(path.posix.join(path.posix.dirname(START), n.source.value));
  for (const s of n.specifiers) if (s.type === 'ImportSpecifier' && s.imported.name === s.local.name) exportsOf[s.local.name] = from;
}

/* find: if(act){ var a=act.dataset.act; if(a==='x'){...} ... } inside the click listener */
let chain = null;
walk(ast, { enter(node) {
  if (chain || node.type !== 'IfStatement' || node.test.type !== 'Identifier' || node.test.name !== 'act') return;
  const body = node.consequent.body, first = body[0];
  if (first && first.type === 'VariableDeclaration' && first.declarations[0].id.name === 'a') chain = node;
} });
if (!chain) throw new Error('action chain not found in ' + START);

const namesIn = test => {                     // a==='x'  or  a==='x'||a==='y'||...
  if (test.type === 'LogicalExpression' && test.operator === '||') { const l = namesIn(test.left), r = namesIn(test.right); return l && r ? l.concat(r) : null; }
  if (test.type === 'BinaryExpression' && test.operator === '===' && test.left.type === 'Identifier' && test.left.name === 'a' && test.right.type === 'Literal') return [test.right.value];
  return null;
};
const tables = {};                            // file -> [{ names, code }]
const blocks = chain.consequent.body.slice(1);
for (const node of blocks) {
  const names = node.type === 'IfStatement' && !node.alternate ? namesIn(node.test) : null;
  if (!names) throw new Error('not a plain action block at ' + node.start + ': ' + src.slice(node.start, node.start + 60));
  const group = GROUPS.find(g => g[1].test(names[0]));
  if (!group) throw new Error('no group for action: ' + names[0]);
  if (names.some(n => !group[1].test(n))) throw new Error('one block spans two groups: ' + names.join(', '));
  const c = node.consequent;
  const code = c.type === 'BlockStatement' ? src.slice(c.start + 1, c.end - 1) : ' ' + src.slice(c.start, c.end) + ' ';
  (tables[group[0]] = tables[group[0]] || []).push({ names, code });
}

const rel = (from, to) => { let r = path.posix.relative(path.posix.dirname(from), to); if (!r.startsWith('.')) r = './' + r; return r; };
const files = Object.keys(tables).sort();
for (const file of files) {
  const fns = [], reg = [];
  tables[file].forEach((b, i) => {
    const fn = 'act' + i;
    fns.push('function ' + fn + '(act, a, e){' + b.code + '}');
    b.names.forEach(n => reg.push(' ' + JSON.stringify(n) + ': ' + fn));
  });
  const body = fns.join('\n') + '\n\nexport const actions = {\n' + reg.join(',\n') + '\n};\n';
  const free = Array.from(analyze(parse(body, { ecmaVersion: 2022, sourceType: 'module' })).globals.keys());
  const need = {};
  for (const name of free) {
    if (BROWSER.has(name)) continue;
    if (!exportsOf[name]) throw new Error(file + ' uses "' + name + '", which no module exports');
    (need[exportsOf[name]] = need[exportsOf[name]] || []).push(name);
  }
  const imports = Object.keys(need).sort().map(m => 'import { ' + need[m].sort().join(', ') + " } from '" + rel(file, m) + "';");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '/* Click actions for one screen. Each function is called as fn(act, a, e): the element with data-act, the action name, the event. */\n' + imports.join('\n') + '\n\n' + body);
}

/* the handler becomes a lookup */
const from = blocks[0].start, to = blocks[blocks.length - 1].end;
let out = src.slice(0, from) + 'var fn=ACTIONS[a]; if(fn){ fn(act,a,e); return; }' + src.slice(to);
const importLines = files.map((f, i) => 'import { actions as actions' + i + " } from '" + rel(START, f) + "';").join('\n');
const table = '\n/* One table per screen, merged. A click on [data-act="name"] runs ACTIONS[name]. */\nconst ACTIONS = Object.assign({}, ' + files.map((f, i) => 'actions' + i).join(', ') + ');\n';
const marker = '/* Everything that happens once, at start';
if (out.split(marker).length !== 2) throw new Error('start marker not found');
out = out.replace(marker, importLines + '\n' + table + '\n' + marker);
fs.writeFileSync(START, out);
console.log('actions: ' + blocks.length + ' blocks moved into ' + files.length + ' tables');
~~~~

- [ ] **Step 2: Run, build, test**

```bash
node scripts/peel-actions.mjs
npm test
npm run build
```

Expected: `actions: 92 blocks moved into 11 tables`, then all tests pass.

- [ ] **Step 3: Remove imports `start.js` no longer uses**

The bundler drops them, but they mislead readers. In `src/app/start.js`, delete every imported name that no longer appears below the import block. Check with:

```bash
node -e "const s=require('fs').readFileSync('src/app/start.js','utf8');const body=s.slice(s.indexOf('/* One table per screen'));for(const m of s.matchAll(/import \{([^}]+)\}/g))for(const n of m[1].split(',').map(x=>x.trim().split(' as ').pop()))if(!new RegExp('\\\\b'+n.replace('$','\\\\$')+'\\\\b').test(body))console.log('unused:',n)"
```

Run `npm test` again after removing them.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Peel 3: one click-action table per screen"
```

---

### Task C5: Make the engine pure

**Goal:** Nothing in `src/engine` imports from `src/app` or `src/storage`. What it needs arrives as arguments.

**Files:**
- Modify: `src/engine/review.js`, `src/engine/plan-builder.js`, `src/engine/baseline.js`
- Modify: `src/app/data-access.js` (adds `reviewContext`, `latestTests`, `currentProfile`)
- Modify: every caller in `src/app/` and `src/app/actions/`
- Modify: the test-hook block in `src/app/start.js`
- Test: `tests/unit/engine-golden.test.js`
- Test: `tests/unit/engine-purity.test.js`

**Acceptance Criteria:**
- [ ] `grep -rn "from '../app\|from '../storage\|document\.\|window\.\|localStorage" src/engine` prints nothing
- [ ] The engine returns exactly the captured answers for all 7 review cases, 7 intake texts, 49 starter weeks, the lift histories, and the 5 test histories
- [ ] `npm test` passes: all page-level checks unchanged

**Verify:** `npx vitest run tests/unit/engine-golden.test.js tests/unit/engine-purity.test.js` → all pass, then `npm test` → all pass

**What each function reads today, and what it takes instead.** `rc` is one plain object built by the app:

```js
rc = {
  goalNames,   // every goal in the plan, in rank order
  plates,      // every plate in the plan, in order (objects from the Atlas data)
  prefs,       // { days, minutes } or null if the person never answered
  dismissed,   // suggestion keys the person dismissed
  equipment,   // equipment names in the plan, always including 'Bodyweight'
  profile      // what baseline tests say about starting levels, {} if none
}
```

| Function | Reads today | New signature |
| --- | --- | --- |
| `reviewGoals` | `S.PLAN`, `byNo` | `reviewGoals(rc)`, from `rc.goalNames` |
| `reviewCompute` | `hasPrefs()`, `loadPrefs()` | `reviewCompute(pp, rc)`, from `rc.prefs` |
| `buildSuggestions` | `loadDismissed()` | `buildSuggestions(pp, rc)`, from `rc.dismissed`; passes `rc` on |
| `exForGroup` | `planEquipSet()` | `exForGroup(pp, group, rc)`, from `rc.equipment` |
| `sessionNotes` | `planEquipSet()` | `sessionNotes(pp, s, rc)` |
| `reviewConfidence` | `S.PLAN`, `byNo` | `reviewConfidence(rc)`, from `rc.plates` |
| `suggestSession` | `S.PLAN`, `loadPrefs()` | `suggestSession(type, pp, rc)`; minutes are `rc.prefs ? +rc.prefs.minutes || 40 : 40` |
| `buildPracticePlan` | `loadPrefs()`, `byNo` | `buildPracticePlan(planNos, rc)`; `var prefs = rc.prefs || {}` |
| `buildStrength` | `baselineProfile()` | `buildStrength(d, goal, mins, alt, profile)` |
| `buildCardio` | `baselineProfile()` | `buildCardio(d, mins, hard, profile)` |
| `baselineProfile` | `latestEntry(id)` four times | `baselineProfile(latest)` where `latest = { pushups, 'sit-stand', 'single-leg', walk12 }` |
| `keyTests` | `goalPlates()` | `keyTests(goalNames)` |
| `nextBaselineTest` | `testById` | looks the id up in `BASE_TESTS` directly |

`byNo`, `GOAL_FOCUS`, `LIB`, and `LIBMAP` are data, imported from `src/data`. That is allowed.

**Steps:**

- [ ] **Step 1: Write the purity test**

Create `tests/unit/engine-purity.test.js`:

```js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const files = fs.readdirSync('src/engine').filter(f => f.endsWith('.js')).map(f => path.join('src/engine', f));

describe('src/engine stays pure', () => {
  it('has modules to check', () => { expect(files.length).toBeGreaterThan(5); });
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    it(file + ' imports only from engine and data', () => {
      const sources = Array.from(text.matchAll(/^import .* from '([^']+)';/gm)).map(m => m[1]);
      for (const s of sources) expect(/^\.\/|^\.\.\/data\/|^\.\.\/\.\.\/data\//.test(s), file + ' imports ' + s).toBe(true);
    });
    it(file + ' touches no DOM and no storage', () => {
      expect(/\bdocument\.|\bwindow\.|\blocalStorage\b|\bindexedDB\b/.test(text)).toBe(false);
    });
  }
});
```

- [ ] **Step 2: Write the golden test**

Create `tests/unit/engine-golden.test.js`:

```js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { reviewCompute, buildSuggestions, reviewOutcomes, reviewConfidence } from '../../src/engine/review.js';
import { parseFreeText } from '../../src/engine/intake.js';
import { starterPreview } from '../../src/engine/plan-builder.js';
import { exerciseHistory, exDelta, testDelta } from '../../src/engine/progress.js';
import { byNo } from '../../src/data/atlas.js';

const golden = JSON.parse(fs.readFileSync('tests/fixtures/golden.json', 'utf8'));
const plain = v => JSON.parse(JSON.stringify(v));          // the capture went through JSON, so compare the same way
const rcOf = input => ({ goalNames: input.goalNames, plates: input.planNos.map(no => byNo[no]).filter(Boolean), prefs: input.prefs,
  dismissed: input.dismissed, equipment: input.equipment, profile: {} });

describe('review: same answers as the original app', () => {
  for (const c of golden.reviews) {
    const rc = rcOf(c.input), want = c.output;
    it(c.name + ': score ' + want.review.score, () => {
      const r = reviewCompute(c.input.pp, rc);
      expect(r.score).toBe(want.review.score);
      expect(plain(r.parts.map(p => ({ k: p.k, weight: p.weight, value: p.value, lines: p.lines })))).toEqual(want.review.parts);
      expect(plain(r.gauges.map(g => ({ k: g.k, v: g.v, s: g.s, status: g.status, applies: g.applies })))).toEqual(want.review.gauges);
      expect(plain(r.goals)).toEqual(want.review.goals);
      expect(plain(r.goalInfo)).toEqual(want.review.goalInfo);
      expect(plain(r.m)).toEqual(want.review.m);
    });
    it(c.name + ': suggestions', () => {
      const s = buildSuggestions(c.input.pp, rc).map(x => ({ key: x.key, title: x.title, why: x.why, delta: x.delta, canApply: !!x.apply }));
      expect(plain(s)).toEqual(want.suggestions);
    });
    it(c.name + ': expected results and confidence', () => {
      expect(reviewOutcomes(reviewCompute(c.input.pp, rc)).map(o => o.t + '|' + o.c)).toEqual(want.outcomes);
      expect(plain(reviewConfidence(rc))).toEqual(want.confidence);
    });
  }
});

describe('intake parser: same answers as the original app', () => {
  for (const c of golden.intake) it(JSON.stringify(c.text.slice(0, 50)), () => { expect(plain(parseFreeText(c.text))).toEqual(c.output); });
});

describe('starter week: same answers as the original app', () => {
  for (const c of golden.starter) it((c.goals.join(' + ') || 'no goals') + ', ' + c.days + ' days', () => {
    const p = starterPreview(c.goals, c.days);
    expect(plain({ names: p.names, mix: p.mix })).toEqual(c.output);
  });
});

describe('progress maths: same answers as the original app', () => {
  const pp = { log: golden.progress.log };
  const shape = list => plain(list.map(h => ({ key: h.key, name: h.name, points: h.points, delta: exDelta(h.points) })));
  it('all blocks', () => { expect(shape(exerciseHistory(pp, 0))).toEqual(golden.progress.all); });
  it('block 2 only', () => { expect(shape(exerciseHistory(pp, 2))).toEqual(golden.progress.block2); });
  it('block 1 only, where a log with no block number counts', () => { expect(shape(exerciseHistory(pp, 1))).toEqual(golden.progress.block1); });
  for (const c of golden.testDeltas) it('test history of ' + c.entries.length, () => { expect(plain(testDelta(c.entries))).toEqual(c.output); });
});
```

- [ ] **Step 3: Run both to see them fail**

Run: `npx vitest run tests/unit/engine-golden.test.js tests/unit/engine-purity.test.js`
Expected: purity FAILS for `review.js`, `plan-builder.js`, `baseline.js` (they import from `../app/`). The golden test fails where a function still ignores its new argument.

- [ ] **Step 4: Add the context builders to `src/app/data-access.js`**

```js
/* What the engine needs to know about the person and their plan, gathered in one place. */
export function latestTests(){
 return {pushups:latestEntry('pushups'),'sit-stand':latestEntry('sit-stand'),'single-leg':latestEntry('single-leg'),walk12:latestEntry('walk12')};
}
export function currentProfile(){ return baselineProfile(latestTests()); }
export function reviewContext(){
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 return {goalNames:plates.filter(function(p){return p.group==='why';}).map(function(p){return p.name;}),plates:plates,
  prefs:hasPrefs()?loadPrefs():null,dismissed:loadDismissed(),equipment:Array.from(planEquipSet()),profile:currentProfile()};
}
```

with `import { baselineProfile } from '../engine/baseline.js';` added to its imports.

- [ ] **Step 5: Change the engine functions as the table says**

Make exactly the changes in the table. In each function body, replace the read on the left with the argument on the right. Do not change any other line. Then remove the imports from `../app/context.js` and `../app/data-access.js` in the three engine files.

In `reviewGoals(rc)`: replace the line that builds `names` from `S.PLAN` with `var names=rc.goalNames.slice();`.
In `reviewCompute(pp, rc)`: `var m=reviewMetrics(pp), gl=reviewGoals(rc)`, and replace `if(hasPrefs()){ pf=loadPrefs();` with `if(rc.prefs){ pf=rc.prefs;`.
In `buildSuggestions(pp, rc)`: `reviewCompute(pp, rc)`, `dis=rc.dismissed`, `reviewCompute(c, rc)` inside `add`, `exForGroup(pp, g[0], rc)` and `exForGroup(p, g[0], rc)`, `suggestSession('strength', p, rc)`, `suggestSession('cardio', p, rc)`.
In `exForGroup` and `sessionNotes`: `A=new Set(rc.equipment)`.
In `reviewConfidence(rc)`: `var plates=rc.plates;`.
In `suggestSession(type, pp, rc)`: `var plates=rc.plates;`, `mins=rc.prefs?(+rc.prefs.minutes||40):40`, and pass `rc.profile` as the last argument to `buildStrength` and `buildCardio`.
In `buildPracticePlan(planNos, rc)`: `var prefs=rc.prefs||{};`, and pass `rc.profile` to `buildStrength` and `buildCardio`.
In `buildStrength(d,goal,mins,alt,profile)`: `return applyBaselineStrength(buildStrengthPlain(d,goal,mins,alt),profile||{});`.
In `buildCardio(d,mins,hard,profile)`: `var p=profile||{};`.
In `baselineProfile(latest)`: replace each `latestEntry('x')` with `latest['x']`, and start with `latest=latest||{};`.
In `keyTests(goalNames)`: `var gs=goalNames.slice(0,2)`.
In `nextBaselineTest`: replace `testById(ids[i+1])` with `BASE_TESTS.filter(function(t){return t.id===ids[i+1];})[0]`.

- [ ] **Step 6: Update the callers**

Find every call with: `grep -rn "reviewCompute(\|buildSuggestions(\|sessionNotes(\|reviewConfidence(\|suggestSession(\|buildPracticePlan(\|baselineProfile(\|keyTests(\|exForGroup(" src/app src/atlas`

At each one, add the argument: `reviewContext()` for the review and plan functions, `currentProfile()` where `baselineProfile()` was called with no argument, and `goalPlates().map(function(p){return p.name;})` for `keyTests()`. Import `reviewContext` or `currentProfile` from `./data-access.js` (or `../data-access.js` from an actions file).

- [ ] **Step 7: Keep the test hooks working with one argument**

The suites call `reviewCompute(ppLoad())` and `keyTests()` with the old shapes. In the hook block in `src/app/start.js`, change those two entries to:

```js
    reviewCompute: [() => pp => reviewCompute(pp, reviewContext())],
    keyTests: [() => () => keyTests(goalPlates().map(p => p.name))],
```

- [ ] **Step 8: Run everything**

```bash
npx vitest run
npm test
grep -rn "from '../app\|from '../storage\|document\.\|window\.\|localStorage" src/engine
```

Expected: every unit test passes, including the golden and purity tests. All page-level suites pass. The grep prints nothing.

- [ ] **Step 9: Record the decision and commit**

Create `docs/decisions/0002-architecture.md`:

```markdown
# 0002: Architecture

Date: 2026-09-30

- Plain JavaScript modules built by Vite. No UI framework.
- `src/engine` is pure: it imports only from itself and `src/data`, and touches no DOM or storage. A test enforces this.
- `src/storage` is the only code that reads or writes saved data. Everything is held in memory and written behind.
- Screens build HTML strings and re-render. Clicks go through one listener to a per-screen action table.
- Variables that are reassigned live on `S` in `src/app/context.js`, because modules cannot assign to each other's variables.
- Page-level tests run against `dist-test/index.html`, a single inlined file built only for tests. It is never deployed.
- The original single file is kept at `legacy/training-atlas-redesign.html` as a reference.
```

```bash
git add -A
git commit -m "Engine is pure: review, plan builder and baseline take what they need as arguments"
```
