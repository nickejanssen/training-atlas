# Phase 2, Part E: Instrument feel, desktop layout, and finishing the phase

> Part of [Phase 2: Planner surfaces](2026-10-01-phase-2-planner-surfaces.md). Read the index first. Parts A to D must be complete.

**Goal of this part:** the planner feels like a tool you operate, planning screens make real use of a wide screen, every "done when" line in the spec is checked, and the phase is on a preview address for Nico to try on his phone.

**State of the code in this part.** None of it was run during planning. Tasks E1 and E2 are test-first where a test can see the result. What a test cannot see (how it looks and moves) is checked in a real browser, with screenshots kept for Nico.

---

### Task E1: Instrument feel

**Goal:** The dial motion the design system describes, in three places where it helps: a stepper value that changes, a day that gets done, and a session that is dropped on a day.

**Why only three.** The design system gives the dial motion to "planner and gym actions: button presses, the seal stamp, set completion, drag and drop settle". Buttons already have it. Reading surfaces keep the ink fade. Anything more would be decoration.

**Files:**
- Create: `src/app/feel.js`
- Create: `tests/unit/feel.test.js`
- Modify: `src/app/router.js`, `src/app/today.js`, `src/app/gym.js`, `src/app/week-board.js`, `src/app/start.js`, `src/styles/app.css`
- Modify: `tests/legacy/t21-week-changes.js`, `tests/legacy/t19-today-quick-log.js`

**Acceptance Criteria:**
- [ ] After a stepper tap, only the value that changed has class `is-ticking`
- [ ] The first time Today is shown after a session is finished, that day's cell in the week strip has class `is-pressing`, and not on the next render
- [ ] After a session is dropped on a day, its card has class `is-settling` once
- [ ] With `prefers-reduced-motion`, none of the three animates

**Verify:** `npx vitest run tests/unit/feel.test.js` → all pass. `npm test` → ALL PASS.

**Steps:**

- [ ] **Step 1: Write the failing unit test**

Create `tests/unit/feel.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { changedKeys } from '../../src/app/feel.js';

describe('which values changed between two renders', () => {
  it('is the keys present both times whose text differs', () => {
    expect(changedKeys({ 'r1|sets': '3', 'r1|rest': '90 s', 'r2|sets': '2' }, { 'r1|sets': '4', 'r1|rest': '90 s', 'r2|sets': '2' })).toEqual(['r1|sets']);
  });
  it('ignores values that are new or gone', () => {
    expect(changedKeys({ 'r1|sets': '3' }, { 'r9|sets': '5' })).toEqual([]);
    expect(changedKeys({}, { 'r1|sets': '3' })).toEqual([]);
  });
});
```

Run: `npx vitest run tests/unit/feel.test.js` → FAIL, the module does not exist.

- [ ] **Step 2: Write `src/app/feel.js`**

```js
/* Instrument feel: the dial motion on a value that just changed. A value is any stepper readout on the page. */
const SEL = '[data-rxv],[data-ql],[data-ns-v]';

/* Pure: the keys present in both renders whose text differs. */
export function changedKeys(before, after) {
  return Object.keys(after).filter(k => k in before && before[k] !== after[k]);
}

function keyOf(el) {
  const row = el.closest('[data-row]');
  return (row ? row.getAttribute('data-row') : '') + '|' + (el.getAttribute('data-rxv') || el.getAttribute('data-ql') || el.getAttribute('data-ns-v'));
}
export function readTicks(doc) { const m = {}; doc.querySelectorAll(SEL).forEach(el => { m[keyOf(el)] = el.textContent; }); return m; }
export function markTicks(doc, before) {
  const changed = changedKeys(before, readTicks(doc));
  if (!changed.length) return;
  doc.querySelectorAll(SEL).forEach(el => { if (changed.indexOf(keyOf(el)) > -1) el.classList.add('is-ticking'); });
}
```

Run: `npx vitest run tests/unit/feel.test.js` → all pass.

- [ ] **Step 3: Add the failing page checks**

In `tests/legacy/t21-week-changes.js`, directly after the check `'a week-only change leaves the every-week version alone'`, add:

```js
ok('the value that changed moves like a dial, and only that one',$(w,'#sheet-root [data-row="B-0"] [data-rxv="sets"]').classList.contains('is-ticking')&&$$(w,'#sheet-root .is-ticking').length===1);
```

In `tests/legacy/t19-today-quick-log.js`, directly after the check `'minutes move in fives'`, add:

```js
ok('the minutes readout moves like a dial',$(w,'[data-ql="minutes"]').classList.contains('is-ticking'));
```

At the end of `t19-today-quick-log.js`, before the "no em dashes" check, add:

```js
// ===== a day that gets done is pressed in, once =====
let s=boot(handPlan(),'today');click(s,'[data-act="startsession"]');
while(!/That is the session/.test(txt(s))) click(s,'[data-act="gymdone"]');
click(s,'[data-act="gymfinish"]');go(s,'today');
ok('the day just finished is pressed in on the week strip',$$(s,'.ta-daycell.is-pressing').length===1&&$$(s,'.ta-daycell.is-done').length===1);
s.eval('render()');
ok('and only the first time it is shown',$$(s,'.ta-daycell.is-pressing').length===0&&$$(s,'.ta-daycell.is-done').length===1);
ok('the stylesheet turns the motion off for people who ask for less',/prefers-reduced-motion:\s*reduce\)\{[^}]*\.is-ticking/.test(s.document.querySelector('style').textContent.replace(/\s+/g,' ').replace(/\) \{/g,'){')));
```

and add `s` to the list passed to `finish`.

Run: `npm run test:legacy` → the new checks FAIL.

- [ ] **Step 4: Wire the dial into render**

In `src/app/router.js`:

```js
import { markTicks, readTicks } from './feel.js';
```

In `render()`, add as the first line:

```js
 var ticks=readTicks(document);
```

and as the last lines:

```js
 markTicks(document,ticks);
 if(S.current.view==='today') S.stampDay=null;
 S.settleId=null;
```

In `src/app/start.js`, add `S.stampDay=null; S.settleId=null;` beside the other initial values.

- [ ] **Step 5: Press in the day that was just done**

In `src/app/today.js`, in `weekStripHTML`, replace the returned cell:

```js
  return '<div style="text-align:center"><div class="ta-muted" style="font-size:12px">'+d[0]+'</div><div style="height:30px;margin-top:4px;border-radius:6px;'+style+'"></div></div>';
```

with:

```js
  return '<div style="text-align:center"><div class="ta-muted" style="font-size:12px">'+d[0]+'</div><div class="ta-daycell'+(done?' is-done':'')+(done&&S.stampDay===i?' is-pressing':'')+'" style="height:30px;margin-top:4px;border-radius:6px;'+style+'"></div></div>';
```

In `src/app/gym.js`, in `finishGym`, directly before `endGym();`, add:

```js
 S.stampDay=gym.dayIdx;
```

The overview also draws the week strip. Because the mark is cleared only when Today itself is shown, opening the overview first does not use it up.

- [ ] **Step 6: Settle a dropped session**

In `src/app/week-board.js`, in `wireWeekDrag`, change the drop handler's last line to:

```js
  mutate(function(pp){ placeSession(pp,id,to); }); S.settleId=id; render();
```

In `sessionCardHTML`, add the class. Change `'<div class="ta-panel" role="button"` to `'<div class="ta-panel'+(S.settleId===id?' is-settling':'')+'" role="button"`.

Jsdom cannot drag, so this one is checked in the browser in Task E4.

- [ ] **Step 7: Add the motion styles**

Append to `src/styles/app.css`:

```css
/* ============ INSTRUMENT FEEL: the dial motion, in three places ============ */
@keyframes ta-tick{0%{transform:translateY(-35%);opacity:.2}100%{transform:none;opacity:1}}
.is-ticking{display:inline-block;animation:ta-tick var(--dur-dial) var(--ease-dial)}
@keyframes ta-press{0%{transform:scale(1.35)}100%{transform:scale(1)}}
.is-pressing{animation:ta-press 260ms var(--ease-dial)}
.is-settling{animation:ta-press var(--dur-dial) var(--ease-dial)}
@media (prefers-reduced-motion:reduce){.is-ticking,.is-pressing,.is-settling{animation:none}}
```

Run: `npm test` → ALL PASS.

- [ ] **Step 8: Commit**

```bash
git add src/app/feel.js tests/unit/feel.test.js src/app/router.js src/app/today.js src/app/gym.js src/app/week-board.js src/app/start.js src/styles/app.css tests/legacy/t19-today-quick-log.js tests/legacy/t21-week-changes.js
git commit -m "Instrument feel: the dial motion on a changed value, a finished day, and a dropped session"
```

---

### Task E2: Planning screens on a wide screen

**Goal:** On a desktop, the week board uses the width and the session sheet docks at the right, so the board stays visible and usable while a session is edited.

**Files:**
- Modify: `src/styles/app.css`, `src/app/week-board.js`
- Create: `docs/phase-2-screens/` (screenshots)

**Acceptance Criteria:**
- [ ] From 1200px, the week board is up to 1200px wide and shows seven day columns
- [ ] From 1200px, the session sheet is a panel on the right. The board beside it can still be read and clicked, and clicking another session switches the sheet to it
- [ ] Below 1200px, the session sheet is the bottom sheet it was
- [ ] Every planning action works with a keyboard alone: Tab reaches it, Enter or Space runs it, Escape closes the sheet
- [ ] Drag and drop is never the only way: a session's day is also set with the Day chips in its sheet
- [ ] At 390px, 820px and 1280px, no screen scrolls sideways

**Verify:** `npm test` → ALL PASS. Then the browser check in Step 3.

**Steps:**

- [ ] **Step 1: Give the board its width**

In `src/app/week-board.js`, in `weekBoardHTML`, change the outer element's opening from `'<div class="ta-entry" style="max-width:760px">'` to `'<div class="ta-entry ta-board-page">'`.

- [ ] **Step 2: Add the wide-screen styles**

In `src/styles/app.css`, delete this Phase 1 line:

```css
@media (min-width:1200px){#sheet-root .ta-sheetwrap:has([aria-label="Session"]){max-width:880px!important}}
```

and append:

```css
/* ============ WIDE SCREENS: planning uses the width ============ */
.ta-entry.ta-board-page{max-width:760px}
@media (min-width:760px){.ta-entry.ta-board-page{max-width:1200px}}
@media (min-width:1200px){
 /* The session sheet docks at the right. The board stays readable and clickable beside it. */
 #sheet-root .ta-sheetwrap:has([aria-label="Session"]){left:auto;right:0;top:0;bottom:0;width:520px;max-width:none!important;margin:0}
 #sheet-root .ta-sheetwrap:has([aria-label="Session"]) .ta-sheet{height:100vh;max-height:none!important;border-radius:0;border-left:1px solid var(--rule);box-shadow:none;padding-top:var(--space-8)}
 #sheet-root:has([aria-label="Session"]) .ta-scrim{display:none}
 body:has(#sheet-root [aria-label="Session"]) .ta-app{padding-right:560px}
 body:has(#sheet-root [aria-label="Session"]) .ta-weekboard{grid-template-columns:repeat(4,1fr)}
}
```

With the sheet docked, the board has less room, so it wraps to four day columns instead of squeezing seven.

The session sheet's wrapper carries `aria-label="Session"` in every mode (edit, picker, group editor), so all of them dock.

Run: `npm test` → ALL PASS. These are style changes; the suites read text and data.

- [ ] **Step 3: Check it in a real browser**

Run `npm run build && npm run preview`. Restore `tests/fixtures/nico-backup-2026-09-30.json`. At 390px, 820px and 1280px wide, in both themes, go through: Today, the plan overview, the week board, a session sheet (edit, picker, "What this works"), Goals, Groups and a group editor, Start a new season, Past seasons, Review, Progress, Baseline, Settings, an Atlas entry.

For each, check and note:

1. Nothing scrolls sideways. In the browser console, `document.documentElement.scrollWidth <= window.innerWidth` is `true`.
2. At 1280px the overview has three columns, the board seven, and the sheet is docked with the board usable beside it. Click a second session while the sheet is open: the sheet switches.
3. At 820px the overview has two columns and the sheet is a bottom sheet.
4. Keyboard only, at 1280px: Tab from the top of the week board reaches the week chips, each session card, Add a session and Undo. Enter on a card opens the sheet. Inside the sheet, Tab reaches every stepper, chip and number box. Escape closes it.
5. Drag a session to another day. It settles with the dial motion. Then move one with the Day chips instead.
6. Tap targets: in the console, list any control under 44px:

```js
[...document.querySelectorAll('button,a,input,select,[role="button"]')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.width<44||r.height<44);}).map(e=>(e.getAttribute('data-act')||e.getAttribute('data-nav')||e.id||e.tagName)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height))
```

Fix every control it lists by giving it `min-height:44px` and, for icon-only buttons, `min-width:44px`. Inline text links inside a sentence are the one exception; give those `min-height:44px` too where the line allows.

Save one screenshot per screen at each width in `docs/phase-2-screens/`, named `<screen>-<width>.png`.

Anything that looks like it could belong to any fitness app gets reworked before the phase is called done (spec rule 7). The usual culprits are listed in `design-system/README.md` under "Things that make it look generic".

- [ ] **Step 4: Commit**

```bash
git add src/styles/app.css src/app/week-board.js docs/phase-2-screens
git commit -m "Wide screens: the week board uses the width and the session sheet docks beside it"
```

---

### Task E3: Every "done when" line, checked

**Goal:** One suite that walks the spec's "done when" for Phase 2, and the voice and control rules across every new screen.

**Files:**
- Create: `tests/legacy/t24-phase-2-done.js`
- Modify: `tests/legacy/t15-copy-and-controls.js`

**Acceptance Criteria:**
- [ ] Each clause of the spec's Phase 2 "done when" has a check that passes
- [ ] `t15-copy-and-controls.js` covers the new routes and sheets: no em dash, no hype or guilt words, no emoji, every button named

**Verify:** `npm test` → ALL PASS

**Steps:**

- [ ] **Step 1: Extend the voice suite**

In `tests/legacy/t15-copy-and-controls.js`, change the `ROUTES` line to:

```js
const ROUTES=['atlas','plate:001','start','plan','week','goals','groups','season-new','seasons','today','review','progress','baseline','test:pushups','settings','summary'];
```

and after the line that captures `pages['session sheet']`, add:

```js
click(w,'#sheet-root [data-act="sheet-load"]');pages['session load']=sheetT(w);
click(w,'#sheet-root [data-act="s-select"]');pages['save as group']=sheetT(w);click(w,'[data-act="pickback"]');
click(w,'#sheet-root [data-act="pickgroup"]');pages['add a group']=sheetT(w);click(w,'[data-act="closesession"]');
go(w,'today');click(w,'[data-act="ql-open"]');pages['quick log']=sheetT(w);click(w,'[data-act="ql-close"]');
go(w,'groups');click(w,'[data-act="group-new"]');pages['group editor']=sheetT(w);click(w,'[data-act="closesession"]');
```

The emoji check strips the two theme-toggle symbols. The arrows and the minus and multiplication signs on buttons are not in the ranges it tests.

- [ ] **Step 2: Write the done-when suite**

Create `tests/legacy/t24-phase-2-done.js`:

```js
/* The spec's "done when" for Phase 2, one check per clause. */
const {boot,ok,$,$$,has,click,change,input,txt,sheetT,go,PP,DAY,handPlan,seedPlan,seedSession,finish}=require('./harness.js');
const D=w=>w.__ta.store.db;
const liveOf=(w,c)=>Object.values(D(w)[c]).filter(r=>!r.deleted);

// "from any screen you can reach the whole plan in one tap"
let w=boot(handPlan(),'today');
for(const r of ['atlas','plate:115','today','week','goals','groups','season-new','seasons','review','progress','baseline','settings','summary']){
 go(w,r);
 ok(r+': the whole plan is one tap away',has(w,'[data-nav="plan"]'));
}
ok('the Plan tab is on every one of them, phone or desktop',has(w,'.ta-nav [data-nav="plan"]')&&has(w,'.ta-header [data-nav="plan"]'));

// "goals and baseline are editable from the overview"
go(w,'plan');
ok('goals are editable from the overview',has(w,'#sec-season [data-nav="goals"]'));
ok('baseline is reachable from the overview',has(w,'#sec-baseline [data-nav="baseline"]'));
click(w,'#sec-baseline [data-nav="baseline"]');
ok('and a test can be started from there',has(w,'[data-act="t-open"]'));

// "Today opens straight into the day's session"
let t=boot(handPlan());
ok('with a saved plan the app opens on Today, on the day\'s session',$(t,'#app h1').textContent==='Strength A'&&has(t,'[data-act="startsession"][data-id="A"]'));

// "a warm-up group can be made once and added to seven sessions quickly"
const SIDS=['S1','S2','S3','S4','S5','S6','S7'];
let g=boot(seedPlan(SIDS.map((id,i)=>seedSession(id,'Session '+(i+1),'strength',{warmup:[['jrope','Jump rope',2,'45 s','Easy','30 s'],['legswing','Leg swings',1,'10 each way','Easy','']],main:[['goblet','Goblet squat',3,'8-12','Hard','90 s']]})),{0:['S1'],1:['S2'],2:['S3'],3:['S4'],4:['S5'],5:['S6'],6:['S7']}),'week');
let taps=0;const tap=(sel)=>{click(g,sel);taps++;};
tap('[data-act="opensession"][data-id="S1"]');tap('#sheet-root [data-act="s-select"]');
const wu=D(g).sessions.S1.sections.warmup.map(r=>r.id);
tap('[data-act="sel-toggle"][data-row="'+wu[0]+'"]');tap('[data-act="sel-toggle"][data-row="'+wu[1]+'"]');
input(g,'#g-new-name','Warm-up');tap('[data-act="sel-save"]');
tap('#sheet-root [data-act="g-edit"]');
SIDS.slice(1).forEach(id=>tap('[data-act="g-use"][data-id="'+id+'"]'));
const gid=liveOf(g,'groups')[0].id;
ok('a warm-up group made once is in seven sessions',SIDS.every(id=>D(g).sessions[id].sections.warmup.filter(r=>r.group&&r.group.id===gid).length===2));
ok('it took one name and twelve taps',taps===12);

// "an Atlas entry can be logged or added to the plan in one tap"
go(w,'plate:115');
click(w,'[data-act="entry-did"]');
ok('an Atlas entry is logged in one tap',liveOf(w,'activities').length===1);
go(w,'plate:116');const before=PP(w)&&JSON.parse(w.localStorage.getItem('ta2-draft-plan')).length;
click(w,'#entry-add');
ok('and added to the plan in one tap',JSON.parse(w.localStorage.getItem('ta2-draft-plan')).length===before+1);

// "every non-Atlas surface uses the section component"
for(const r of ['today','plan','week','goals','groups','season-new','seasons','review','progress','baseline','settings']){
 go(w,r);ok(r+': uses the section component',$$(w,'#app .ta-section').length>=1&&!has(w,'.ta-rv-sec'));
}

// "the body map matches a hand count on a test plan"
let h=boot(handPlan(),'plan');
const HAND={quads:'3',calves:'6',glutes:'3',hamstrings:'4.5',shoulders:'7.5',chest:'4.5',triceps:'3','upper-back':'4.5',biceps:'5',lats:'4.5',abs:'3',forearms:'1','lower-back':'1.5'};
ok('the body map matches the hand count',Object.keys(HAND).every(m=>$(h,'#sec-load .ta-bm-row[data-v="'+m+'"] .ta-bm-sets').textContent===HAND[m])&&$$(h,'#sec-load .ta-bm-m.is-worked').length>0);

// "a deload week can be set in a block"
go(h,'week');click(h,'[data-act="board-week"][data-v="4"]');click(h,'[data-act="week-deload"]');
ok('a deload week can be set in a block',liveOf(h,'blocks')[0].weekKinds['4']==='deload');

// "a new season can be started without losing the old one"
go(h,'season-new');click(h,'[data-act="season-start"]');
ok('a new season can be started without losing the old one',liveOf(h,'seasons').length===2&&liveOf(h,'blocks').length===2&&Object.keys(PP(h).sessions).length===2);

// "there's a reason to open the app on days you don't plan"
let rd=boot(handPlan(),'today');rd.__shift+=DAY;rd.eval('render()');
ok('a rest day has something to do: log what you did, or look at the week',$(rd,'#app h1').textContent==='Rest day'&&has(rd,'[data-act="ql-open"]')&&has(rd,'#sec-today-week'));

// "the plan shows what it works from day one"
let d1=boot();require('./harness.js').makePlan(d1);go(d1,'plan');
ok('a brand new plan shows what it works before anything is logged',$$(d1,'#sec-load .ta-bm-row').length>0&&PP(d1).log.length===0);

finish([w,t,g,h,rd,d1]);
```

The twelve taps: open the session, Save exercises as a group, two exercises, Save group, Open the group, then six sessions. The first session already has it.

Plate `116` must exist and must not be in `handPlan`'s plan. If it does not exist in `data/atlas/plates.json`, use the next plate number after `115` that does.

Run: `npm test` → ALL PASS. A failing check here means an earlier task is not finished. Fix the task, not the check.

- [ ] **Step 3: Commit**

```bash
git add tests/legacy/t24-phase-2-done.js tests/legacy/t15-copy-and-controls.js
git commit -m "Phase 2 done-when suite, and the voice rules across every new screen"
```

---

### Task E4: Quality pass, the checklist, and the preview

**Goal:** The phase is checked against the spec's quality rules, written up, and on a preview address for Nico.

**USER-ORDERED GATE, NON-SKIPPABLE.** This task was required by Nico's working rules: "Show Nico each phase working on his phone before starting the next" and "Don't start the next phase until I sign off." It MUST NOT be closed by walking around it, by declaring it "verified inline", or by substituting a cheaper check. Close only after every item in the acceptance criteria has been re-validated independently, with output captured.

**Files:**
- Create: `docs/phase-2-checklist.md`
- Create: `design-system/components/PlanOverview/README.md`, `design-system/components/QuickLog/README.md`, `design-system/components/Groups/README.md`, `design-system/components/WeekPicker/README.md`
- Modify: `docs/superpowers/specs/2026-10-01-phase-2-screen-map.md` (status line)
- Create: `docs/superpowers/plans/2026-10-01-phase-2-execution-notes.md`

**Acceptance Criteria:**
- [ ] `npm test` prints `ALL PASS` and the unit test count, both pasted into the checklist
- [ ] `npm run build` succeeds, and the size of the built script is noted beside its Phase 1 size (717 kB)
- [ ] Contrast: every text and control token pair used by a new screen meets 4.5:1 for text and 3:1 for controls in both themes, measured, with the numbers in the checklist
- [ ] Screen reader: every new screen has one `h1`, sections are labelled regions, every control has a name, and the body map has a text equivalent
- [ ] Speed: the overview renders in under 100 ms on a throttled mid-range phone profile, measured
- [ ] The branch is pushed, the GitHub workflow passes, and the Cloudflare preview address loads
- [ ] `docs/phase-2-checklist.md` lists each done-when line with its evidence, what was not verified, and Nico's phone steps
- [ ] Nico has tried it on his phone and said it is good, or said what to fix

**Verify:** `npm test` → `ALL PASS`; `npm run build` → succeeds; `gh run list --branch phase-2-planner --limit 1` → `completed success`; the preview address returns the app.

**Steps:**

- [ ] **Step 1: Run everything and record it**

```bash
npm test
npm run build
```

Copy the last line of each test runner and the size line for `dist/assets/index-*.js` into the checklist.

If the script has grown by more than 150 kB over Phase 1, say so in the checklist and name the largest new module. Do not split the bundle in this phase unless it has passed 1 MB: the exercise library JSON is most of it, and splitting that is a Phase 3 candidate.

- [ ] **Step 2: Measure contrast**

New screens use only existing tokens. Compute the contrast of each pair below in both themes with the WCAG formula (a short Node script in the scratch folder is fine; do not add a dependency), and put the table in the checklist.

| Pair | Needs |
| --- | --- |
| `ink` on `paper` | 4.5 |
| `ink` on `paper-raised` | 4.5 |
| `ink-muted` on `paper` | 4.5 |
| `ink-muted` on `paper-raised` | 4.5 |
| `ink-muted` on `paper-sunk` | 4.5 |
| `paper` on `ink` (pressed chips, filled week cells) | 4.5 |
| `seal-ink` on `seal` (commit button) | 4.5 |
| `rule-strong` on `paper` (control outlines, the body map outline) | 3 |
| `focus` on `paper` and on `paper-raised` | 3 |
| body map: ink at its lightest worked shade (`fill-opacity` 0.12 plus a little) against `paper-sunk` | report the number; this is a data mark, not text |

If the lightest worked shade is hard to tell from an unworked region, raise the floor in `bodyMapSVG` from `0.12` and update the two numbers in `tests/unit/body-map.test.js` to match (`0.12 + 0.78 * level`, to two decimals).

Any pair that fails is a bug in this phase's use of it. Fix the use, not the token, and say so in the checklist.

- [ ] **Step 3: Check with a screen reader's eyes**

In the browser console on each new screen (overview, goals, groups, group editor, new season, past seasons, quick log, week board with the picker), run:

```js
({h1:document.querySelectorAll('#app h1').length,
  unlabelledSections:[...document.querySelectorAll('.ta-section')].filter(s=>!s.getAttribute('aria-label')).length,
  unnamedControls:[...document.querySelectorAll('button,a,input,select,textarea')].filter(e=>!(e.textContent.trim()||e.getAttribute('aria-label')||(e.labels&&e.labels.length)||e.getAttribute('placeholder'))).map(e=>e.outerHTML.slice(0,80)),
  dialogs:[...document.querySelectorAll('[role="dialog"]')].map(d=>d.getAttribute('aria-label'))})
```

Expected on every screen: `h1` is 1, the two lists are empty, and an open sheet has a label. Fix anything else.

Then, with the keyboard only: on the overview, open the body map's muscle list, move through it with Tab, open a muscle with Enter, and confirm the detail is announced (it has `role="status"`).

- [ ] **Step 4: Measure speed**

In Chrome's performance panel, with CPU throttling at 4x and Nico's backup restored, record: opening the Plan tab, tapping a stepper in the session sheet, and switching the week on the board. Note the scripting time of each in the checklist.

The overview computes the review, its suggestions, and the load on every render. If opening the Plan tab takes more than 100 ms of scripting at 4x, cache `reviewCompute` and `buildSuggestions` for the overview by the store's last-change time: keep the result in a module variable with the `updatedAt` of the plan, block and session records it was computed from, and reuse it while those are unchanged. Add a check to `t16-overview.js` that the score changes after an edit, so the cache cannot go stale unnoticed.

- [ ] **Step 5: Write the design-system cards**

Create four short cards. Each says what the component is, its parts, and its rules, in the style of `design-system/components/Section/README.md`.

`design-system/components/PlanOverview/README.md`:

```markdown
# Plan overview

The planner's home. The Plan tab opens it once a plan is saved. It shows the whole plan and is one tap from every part of it.

## Sections, in order

1. **The season.** Its name, when it started, the date it aims for, and the ranked goals with their share. Actions: Edit goals. Links: Start a new season, Past seasons.
2. **Blocks.** One row per block in the season. A row of cells, one per week: filled for done, outlined for now, sunk for ahead. A deload week is a shorter cell and is also named in words.
3. **This week.** The week strip, what is next, and the way to the week board.
4. **Training load.** The body map for this week: planned, or done so far.
5. **Review.** The score and the top suggestion.
6. **Baseline.** How many tests are done and what is due.
7. **Progress.** How much is logged.
8. **Groups.** How many are saved.

## Layout

One column on a phone. Two from 760px. Three from 1200px: the plan (season, blocks), this week (week, load, review), your measures (baseline, progress, groups).

## Rules

- Every section is a Section component.
- Each section has at most one button, and it leads to that section's own screen. Every one of those screens has "Your plan" as its way back.
- Nothing on the overview is edited in place. It shows, and it leads.
- The only loud color on this screen is none: the overview has no commit action.
```

`design-system/components/QuickLog/README.md`:

```markdown
# Quick log

One bottom sheet for training that did not come from the plan: a walk, a class, a game. Opened from Today, or by "I did this" on an Atlas entry.

## Fields

- **What.** The only typed field. One line.
- **What kind.** Six chips: Strength, Cardio, Mobility, Skill or sport, Recovery, Something else.
- **Minutes.** A stepper in fives. May be left unset.
- **Distance.** A number box and a unit button. Shown only for Cardio and Skill or sport. Optional.
- **How hard.** Three chips: Easy, Moderate, Hard.

## Rules

- Nothing that holds a number or a choice is free text.
- Save is the sheet's one commit action.
- A saved activity is listed on Today under "Also today", with Change and Remove.
- Cardio and skill activities count toward the week's endurance. No activity counts toward muscle sets, because the app does not know which exercises were done, and it does not guess.
- No streaks, no totals to beat, no "you logged N days in a row".
```

`design-system/components/Groups/README.md`:

```markdown
# Groups

A group is a set of exercises saved once and used in many sessions, like a warm-up.

## Where it shows

- **The library** (`#groups`, under the plan overview): one card per group with its size, the section it goes into, and how many sessions use it.
- **The group editor** (in the session sheet): name, the section it goes into, its exercises with the same structured controls as a session, the sessions that use it as toggle chips, and Delete.
- **In a session:** a linked exercise says "Part of <group>", with Open the group and Detach.

## Rules

- Linked means linked: a change to the numbers of a linked exercise, in a session's every-week view, changes the group and every session that uses it. The row says so before the tap.
- A change for one week stays in that session.
- Removing or swapping a linked exercise detaches that session's copy first, and a message says so.
- Deleting a group takes two taps. Its exercises stay in every session.
- Every group change is one undo step.
```

`design-system/components/WeekPicker/README.md`:

```markdown
# Week picker

A row of chips on the week board, one per week of the block. It decides which week the board, its load panel, and any session opened from it are showing.

## Rules

- It starts on the current week, which is marked "(now)" in words.
- A deload week says "deload" in its chip. Color alone never marks it.
- The line under it says which week is showing and that sessions are the same every week unless one is changed for a single week.
- Inside a session, "Changes apply to" offers Every week (the default) or this week only.
- A week may change sets, target, load, effort, rest and notes. It may not change which exercises are in the session. The sheet says so.
- "Mark as a deload week" only marks it. Taking a set off each exercise is a second, separate tap that the person chooses.
```

- [ ] **Step 6: Write the execution notes and the checklist**

Create `docs/superpowers/plans/2026-10-01-phase-2-execution-notes.md`. List every place where what was built differs from this plan, with the reason, one line each. If nothing differed, say so in one sentence.

Create `docs/phase-2-checklist.md` with these headings and real content under each:

```markdown
# Phase 2 checklist

## Results
(the last line of each test runner, the build size beside Phase 1's)

## Done when, with evidence
(one line per clause of the spec's Phase 2 "done when": the clause, then the check in t24-phase-2-done.js or the screenshot that shows it)

## Quality checks
(contrast table from Step 2; screen-reader results from Step 3; speed numbers from Step 4; tap-target result from Task E2)

## What was not verified
(everything a browser on this machine could not show: a real phone, real screen readers, offline on the new screens)

## Known limits
- 27 of the 70 core exercises have no muscle data, so they show as "not counted yet" in the load panel.
- The body map is a schematic drawn from simple shapes.
- (anything else found)

## Your phone checklist
```

Under "Your phone checklist", write these steps for Nico:

1. Open the preview address on your phone. Restore your backup from "Saved on this device". Open the Plan tab: you should see your season, your block, this week, and a body map.
2. Tap a muscle on the body map, then tap it in the list. The exercises that feed it should appear both ways.
3. Open the week board from the overview. Pick week 4, mark it as a deload, and take one set off. Open a session and check its sets for week 4 only.
4. Open a session, tap "Save exercises as a group", pick your warm-up exercises, and name it. Open the group and add it to two other sessions.
5. Change one number in the group. Open one of the other sessions and confirm it changed there.
6. Go to Today. Tap "Log something else you did", log a walk, and find it under "Also today" and in "Done so far" on the overview.
7. Open any Atlas entry and tap "I did this", then "Add to a session".
8. From the overview, open "Start a new season". Look at it, then leave without starting. Nothing should have changed.
9. Turn on airplane mode and reload. The app should still open, and the overview should still show.
10. On a computer, open the same address in a wide window. The overview should have three columns, and a session should open in a panel on the right with the board still usable.

In `docs/superpowers/specs/2026-10-01-phase-2-screen-map.md`, change the status line to `Status: agreed by Nico on 2026-10-01 and built in Phase 2.` If anything on the map changed during the build, correct the map in the same commit.

- [ ] **Step 7: Push and deploy the preview**

```bash
git add docs design-system
git commit -m "Phase 2 quality pass, checklist, execution notes and component cards"
git push -u origin phase-2-planner
gh run list --branch phase-2-planner --limit 1
```

Expected: the workflow run is `completed success`. Cloudflare builds a preview for the branch. Its address is in the build log on the Cloudflare dashboard, shaped like `https://phase-2-planner-training-atlas.nickejanssen.workers.dev`. Open it and confirm the app loads and the Plan tab shows the overview.

If the preview has no address, read the end of the Cloudflare build log before changing anything. Phase 1's hosting record (`docs/decisions/0001-hosting.md`) says what the two wrangler settings are for.

- [ ] **Step 8: Stop for Nico**

Give Nico the preview address, the ten phone steps, and the "What was not verified" and "Known limits" lists. Do not merge to `main`. Do not start Phase 3 or write its plan until he says the phase is good.
