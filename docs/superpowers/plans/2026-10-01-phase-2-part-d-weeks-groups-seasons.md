# Phase 2, Part D: Per-week changes, groups, and seasons

> Part of [Phase 2: Planner surfaces](2026-10-01-phase-2-planner-surfaces.md). Read the index first. Parts A to C must be complete.

**Goal of this part:** one week of a block can differ from the others, a week can be marked as a deload, a set of exercises can be saved once and reused across sessions, and a new season can be started without losing the old one.

**State of the code in this part.** None of it was run during planning. Every task is test-first.

**Rules that hold across this part.**

1. A week may change **how much** of a row: sets, target, effort, rest, load, notes. It may never change **which exercise** the row is, or add, remove or reorder rows. Those always apply to every week, and the sheet says so.
2. A row that belongs to a group is **linked**. Changing its numbers in a session's every-week view changes the group, and so every session that uses it. Changing it for one week stays in that session. Removing or swapping it detaches that session's copy first, so nothing else changes.
3. Plan editing is undoable: sessions, blocks, the plan, and groups. Logs, activities, test results and seasons are not part of undo.
4. When a new block starts with the same sessions, single-week changes and deload marks carry over with them. When a block is rebuilt from plates, they do not.

---

### Task D1: Changing a row for one week, and marking a deload week

**Goal:** Tested functions that write a change to one week of a row, clear it, mark a week of a block, and take one set off a week.

**Files:**
- Modify: `src/app/plan-edit.js`
- Modify: `tests/unit/plan-edit.test.js`

**Acceptance Criteria:**
- [ ] `editRowIn(t, sessionId, rowId, null, fn)` changes the every-week row and leaves each week's own changes alone
- [ ] `editRowIn(t, sessionId, rowId, 4, fn)` stores only the fields that differ under `weeks[4]`, and removes `weeks[4]` when nothing differs
- [ ] `clearWeekIn` removes one week's changes from a row
- [ ] `setWeekKindIn` marks and unmarks a week on the block, and refuses a week outside the block
- [ ] `lightenWeekIn` takes one set off every Main work and Accessories row for that week only, never below one, and reports how many rows changed

**Verify:** `npx vitest run tests/unit/plan-edit.test.js` → all pass

**Steps:**

- [ ] **Step 1: Add the failing tests**

Append to `tests/unit/plan-edit.test.js`:

```js
import { editRowIn, clearWeekIn, setWeekKindIn, lightenWeekIn } from '../../src/app/plan-edit.js';

function db2() {
  const db = db1();
  db.blocks.b = rec('b', { number: 1, weeks: 8, days: { 0: ['s1'] }, tray: [] });
  db.sessions.s1 = rec('s1', { blockId: 'b', name: 'A', sections: { warmup: [row('w1', { sets: 2 })], skill: [], main: [row('r1'), row('r2', { sets: 1 })], acc: [row('a1', { sets: 2 })], cond: [], cool: [] } });
  return db;
}
const rowOf = (db, id) => findRow(db.sessions.s1, id).row;

describe('changing a row for every week or for one week', () => {
  it('with no week, changes the row itself', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', null, r => { r.sets = 5; });
    expect(rowOf(t.db, 'r1').sets).toBe(5); expect(rowOf(t.db, 'r1').weeks).toEqual({});
  });
  it('with a week, keeps only what differs under that week', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; r.load = { value: 60, unit: 'kg' }; });
    expect(rowOf(t.db, 'r1').sets).toBe(3);
    expect(rowOf(t.db, 'r1').weeks).toEqual({ 4: { sets: 2, load: { value: 60, unit: 'kg' } } });
    expect(t.touched).toEqual(['sessions:s1']);
  });
  it('a second change to the same week builds on the first', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; });
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = r.sets - 1; r.notes = 'easy'; });
    expect(rowOf(t.db, 'r1').weeks[4]).toEqual({ sets: 1, notes: 'easy' });
  });
  it('changing a week back to the every-week value removes the week', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; });
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 3; });
    expect(rowOf(t.db, 'r1').weeks).toEqual({});
  });
  it('an every-week change leaves a week\'s own value alone', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; });
    editRowIn(t, 's1', 'r1', null, r => { r.sets = 6; });
    expect(rowOf(t.db, 'r1').sets).toBe(6); expect(rowOf(t.db, 'r1').weeks[4]).toEqual({ sets: 2 });
  });
  it('a week cannot change which exercise the row is', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.exerciseId = 'bench'; r.name = 'Bench press'; });
    expect(rowOf(t.db, 'r1').exerciseId).toBe('bwsquat'); expect(rowOf(t.db, 'r1').weeks).toEqual({});
  });
  it('clearing a week removes its changes', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; });
    editRowIn(t, 's1', 'r1', 6, r => { r.sets = 1; });
    clearWeekIn(t, 's1', 'r1', 4);
    expect(rowOf(t.db, 'r1').weeks).toEqual({ 6: { sets: 1 } });
  });
});

describe('weeks of a block', () => {
  it('marks and unmarks a deload week', () => {
    const t = tools(db2());
    expect(setWeekKindIn(t, 'b', 4, 'deload')).toBe(true);
    expect(t.db.blocks.b.weekKinds).toEqual({ 4: 'deload' });
    setWeekKindIn(t, 'b', 4, null);
    expect(t.db.blocks.b.weekKinds).toEqual({});
  });
  it('refuses a week outside the block', () => {
    const t = tools(db2());
    expect(setWeekKindIn(t, 'b', 9, 'deload')).toBe(false);
    expect(setWeekKindIn(t, 'b', 0, 'deload')).toBe(false);
    expect(setWeekKindIn(t, 'nope', 1, 'deload')).toBe(false);
  });
  it('takes one set off Main work and Accessories for that week only, never below one', () => {
    const t = tools(db2());
    expect(lightenWeekIn(t, 'b', 4)).toBe(2);
    expect(rowOf(t.db, 'r1').weeks).toEqual({ 4: { sets: 2 } });
    expect(rowOf(t.db, 'a1').weeks).toEqual({ 4: { sets: 1 } });
    expect(rowOf(t.db, 'r2').weeks).toEqual({});     // already one set
    expect(rowOf(t.db, 'w1').weeks).toEqual({});     // warm-up is left alone
    expect(rowOf(t.db, 'r1').sets).toBe(3);
  });
  it('lightening builds on a week\'s existing changes', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; r.notes = 'easy'; });
    lightenWeekIn(t, 'b', 4);
    expect(rowOf(t.db, 'r1').weeks[4]).toEqual({ sets: 1, notes: 'easy' });
  });
});
```

Run: `npx vitest run tests/unit/plan-edit.test.js` → the new tests FAIL.

- [ ] **Step 2: Add the functions to `src/app/plan-edit.js`**

Change the records import and add the week-view import:

```js
import { SECTION_KEYS, newId, patchRecord } from '../storage/records.js';
import { overrideOf, rowForWeek } from '../engine/week-view.js';
```

Add after `setSessionPlateIn`:

```js
/* Change one row. week = null changes the every-week version. A week number changes that week only:
   fn is given the row as it is that week, and only what then differs from the every-week version is kept. */
export function editRowIn(t, sessionId, rowId, week, fn) {
  return editSessionIn(t, sessionId, s => {
    const f = findRow(s, rowId); if (!f) return;
    if (!week) { fn(f.row); return; }
    const view = JSON.parse(JSON.stringify(rowForWeek(f.row, week)));
    fn(view);
    const diff = overrideOf(f.row, view), weeks = Object.assign({}, f.row.weeks || {});
    if (Object.keys(diff).length) weeks[week] = diff; else delete weeks[week];
    f.row.weeks = weeks;
  });
}

export function clearWeekIn(t, sessionId, rowId, week) {
  return editSessionIn(t, sessionId, s => {
    const f = findRow(s, rowId); if (!f || !f.row.weeks || !(week in f.row.weeks)) return;
    const weeks = Object.assign({}, f.row.weeks); delete weeks[week]; f.row.weeks = weeks;
  });
}

/* Mark a week of the block. The only kind so far is 'deload'. kind = null removes the mark. */
export function setWeekKindIn(t, blockId, week, kind) {
  const b = t.db.blocks[blockId];
  if (!b || b.deleted || !(week >= 1 && week <= b.weeks)) return false;
  const kinds = Object.assign({}, b.weekKinds || {});
  if (kind) kinds[week] = kind; else delete kinds[week];
  patchRecord(t, 'blocks', blockId, { weekKinds: kinds });
  return true;
}

/* One set off every Main work and Accessories row, in that week only, never below one. Returns how many rows changed.
   The person asks for this with a button. It is their edit, done in one tap, not a rule the app applies. */
export function lightenWeekIn(t, blockId, week) {
  let changed = 0;
  for (const s of Object.values(t.db.sessions)) {
    if (s.deleted || s.blockId !== blockId) continue;
    editSessionIn(t, s.id, d => {
      for (const sec of ['main', 'acc']) for (const row of (d.sections[sec] || [])) {
        const now = rowForWeek(row, week);
        if (now.sets > 1) { row.weeks = Object.assign({}, row.weeks || {}, { [week]: Object.assign({}, (row.weeks || {})[week] || {}, { sets: now.sets - 1 }) }); changed++; }
      }
    });
  }
  return changed;
}
```

Change the `live` helper so the app's wrappers can create ids:

```js
const live = () => ({ db: ctx.store.db, touch: ctx.store.touch, now: () => new Date().toISOString(), newId });
```

Add the app wrappers at the end of the file:

```js
/* Each of these is one undo step. */
export function editRow(sessionId, rowId, week, fn) { pushUndo(); const ok = editRowIn(live(), sessionId, rowId, week, fn); ctx.LS.invalidate(); return ok; }
export function clearWeek(sessionId, rowId, week) { pushUndo(); clearWeekIn(live(), sessionId, rowId, week); ctx.LS.invalidate(); }
export function setWeekKind(blockId, week, kind) { pushUndo(); const ok = setWeekKindIn(live(), blockId, week, kind); ctx.LS.invalidate(); return ok; }
export function lightenWeek(blockId, week) { pushUndo(); const n = lightenWeekIn(live(), blockId, week); ctx.LS.invalidate(); return n; }
```

Run: `npx vitest run tests/unit/plan-edit.test.js` → all pass.

- [ ] **Step 3: Commit**

```bash
git add src/app/plan-edit.js tests/unit/plan-edit.test.js
git commit -m "Plan editing: change a row for one week, mark a deload week, take a set off a week"
```

---

### Task D2: The week picker, "this week only", and the current week in Today and gym mode

**Goal:** The week board can show any week of the block. The session sheet asks whether a change is for every week or one week. Today and gym mode use the current week's version.

**Files:**
- Create: `src/app/actions/weeks.js`
- Create: `tests/legacy/t21-week-changes.js`
- Modify: `src/app/week-board.js`, `src/app/session-sheet.js`, `src/app/actions/rows.js`, `src/app/actions/session.js`, `src/app/actions/gym.js`, `src/app/gym.js`, `src/app/today.js`, `src/app/data-access.js`, `src/app/overview.js`, `src/storage/legacy-keys.js`, `src/app/start.js`, `src/styles/app.css`

**Acceptance Criteria:**
- [ ] The week board has one chip per week of the block. It starts on the current week
- [ ] Opening a session from a picked week offers "Every week" (the default) or "Week N only"
- [ ] A "Week N only" change is stored under that week and the row says "Changed for week N", with "Use the every-week version" to remove it
- [ ] In "Every week", a row with single-week changes says which weeks differ
- [ ] A session card on the board is tagged when it has changes in the picked week
- [ ] A week can be marked as a deload, and one tap takes a set off Main work and Accessories for that week only
- [ ] The board's load panel follows the picked week
- [ ] Today and gym mode show the current week's version of each row, and a logged set records that version as what was prescribed
- [ ] Each change is one undo step

**Verify:** `npm test` → ALL PASS, including `t21-week-changes.js`

**Steps:**

- [ ] **Step 1: Write the failing suite**

Create `tests/legacy/t21-week-changes.js`:

```js
/* One week of a block can differ from the others. */
const {boot,ok,$,$$,has,click,change,txt,sheetT,toastT,go,PP,handPlan,finish}=require('./harness.js');
const rowOf=(w,sid,i)=>w.__ta.store.db.sessions[sid].sections.main[i];
const block=w=>Object.values(w.__ta.store.db.blocks).filter(b=>!b.deleted)[0];
const shownSets=(w,row)=>$(w,'#sheet-root [data-row="'+row+'"] [data-rxv="sets"]').textContent;

let w=boot(handPlan(),'week');
ok('the week board has one chip per week and starts on this week',$$(w,'[data-act="board-week"]').length===8&&$(w,'[data-act="board-week"][aria-pressed="true"]').getAttribute('data-v')==='1');
click(w,'[data-act="board-week"][data-v="4"]');
ok('picking a week says which week the board is showing',/Showing week 4/.test(txt(w)));
click(w,'[data-act="opensession"][data-id="B"]');
ok('the sheet asks whether changes are for every week or this one',$$(w,'[data-act="sheet-scope"]').length===2&&/Week 4 only/.test(sheetT(w))&&$(w,'[data-act="sheet-scope"][aria-pressed="true"]').getAttribute('data-v')==='all');

// ===== this week only =====
click(w,'[data-act="sheet-scope"][data-v="week"]');
ok('in week-only mode the sheet says what always applies to every week',/Adding, removing, swapping and reordering always apply to every week/.test(sheetT(w)));
click(w,'[data-act="rx-sets-dec"][data-row="B-0"]');
ok('a week-only change leaves the every-week version alone',rowOf(w,'B',0).sets===3&&rowOf(w,'B',0).weeks['4'].sets===2);
ok('the sheet shows the week\'s version and says it differs',shownSets(w,'B-0')==='2'&&/Changed for week 4/.test(sheetT(w)));
change(w,'[data-rx="load"][data-row="B-0"]','60');
ok('load can differ for a week too',rowOf(w,'B',0).load===null&&rowOf(w,'B',0).weeks['4'].load.value===60);
click(w,'[data-act="sheet-scope"][data-v="all"]');
ok('Every week still shows 3 and names the week that differs',shownSets(w,'B-0')==='3'&&/Week 4 differs/.test(sheetT(w)));
click(w,'[data-act="rx-sets-inc"][data-row="B-0"]');
ok('an every-week change does not touch the week\'s own value',rowOf(w,'B',0).sets===4&&rowOf(w,'B',0).weeks['4'].sets===2);
click(w,'[data-act="closesession"]');
ok('the card is tagged in the picked week',/changed this week/.test($(w,'[data-act="opensession"][data-id="B"]').textContent)&&!/changed this week/.test($(w,'[data-act="opensession"][data-id="A"]').textContent));
ok('the load panel follows the picked week',$(w,'#sec-board-load .ta-bm-row[data-v="hamstrings"] .ta-bm-sets').textContent==='3.5'&&/week 4/.test($(w,'#sec-board-load').textContent));
click(w,'[data-act="board-week"][data-v="3"]');
ok('another week has the every-week numbers and no tag',$(w,'#sec-board-load .ta-bm-row[data-v="hamstrings"] .ta-bm-sets').textContent==='5.5'&&!/changed this week/.test(txt(w)));

// ===== undo, and clearing a week =====
click(w,'[data-act="undo"]');
ok('undo takes back the last change only',rowOf(w,'B',0).sets===3&&rowOf(w,'B',0).weeks['4'].sets===2);
click(w,'[data-act="board-week"][data-v="4"]');click(w,'[data-act="opensession"][data-id="B"]');click(w,'[data-act="sheet-scope"][data-v="week"]');
click(w,'[data-act="rx-week-clear"][data-row="B-0"]');
ok('Use the every-week version removes the week\'s changes',!('4' in rowOf(w,'B',0).weeks)&&shownSets(w,'B-0')==='3'&&!/Changed for week 4/.test(sheetT(w)));
click(w,'[data-act="closesession"]');

// ===== a deload week =====
ok('a week can be marked as a deload',has(w,'[data-act="week-deload"]'));
click(w,'[data-act="week-deload"]');
ok('marking it records it on the block and offers to take a set off',block(w).weekKinds['4']==='deload'&&has(w,'[data-act="week-lighten"]')&&/one set off each exercise in Main work and Accessories/.test(txt(w)));
ok('the week chip says so in words',/Week 4, deload/.test($(w,'[data-act="board-week"][data-v="4"]').textContent));
click(w,'[data-act="week-lighten"]');
const A=w.__ta.store.db.sessions.A;
ok('one tap takes a set off Main work and Accessories for that week only',rowOf(w,'A',0).weeks['4'].sets===2&&rowOf(w,'A',0).sets===3&&A.sections.acc[1].weeks['4'].sets===1&&rowOf(w,'B',0).weeks['4'].sets===2&&/sets changed for week 4/.test(toastT(w)));
go(w,'plan');
ok('the overview timeline marks the deload week',$$(w,'#sec-blocks .ta-ov-week.is-deload').length===1&&/deload week: 4/.test($(w,'#sec-blocks').textContent));
go(w,'week');click(w,'[data-act="board-week"][data-v="4"]');click(w,'[data-act="week-deload"]');
ok('unmarking keeps the changes already made and says so',!('4' in block(w).weekKinds)&&rowOf(w,'A',0).weeks['4'].sets===2&&/kept/.test(toastT(w)));

// ===== Today and gym mode use the current week =====
click(w,'[data-act="board-week"][data-v="1"]');click(w,'[data-act="opensession"][data-id="A"]');click(w,'[data-act="sheet-scope"][data-v="week"]');
click(w,'[data-act="rx-sets-dec"][data-row="A-0"]');click(w,'[data-act="rx-sets-dec"][data-row="A-0"]');change(w,'[data-rx="load"][data-row="A-0"]','35');
click(w,'[data-act="closesession"]');
go(w,'today');click(w,'[data-act="startsession"]');
ok('gym mode shows this week\'s sets and prefills this week\'s load',/Set 1 of 1/.test(txt(w))&&$(w,'#gym-load').value==='35');
click(w,'[data-act="gymdone"]');
ok('with one set the next exercise comes straight away',/Push-up/.test($(w,'.ta-gym h1').textContent));
while(!/That is the session/.test(txt(w))) click(w,'[data-act="gymdone"]');
click(w,'[data-act="gymfinish"]');
const first=PP(w).log[0].sets[0];
ok('the logged set records this week\'s version as what was prescribed',first.prescribed.sets===1&&first.prescribed.load.value===35);

// ===== a rotation has the picker too =====
let r=boot(handPlan(),'week');click(r,'[data-act="set-mode"][data-v="rotation"]');
ok('a rotation has the week picker too',$$(r,'[data-act="board-week"]').length===8);

ok('no em dashes',!/\u2014/.test(txt(w)+txt(r)));
finish([w,r]);
```

The hamstrings numbers: week 4 is goblet helper 1.5 plus a 2-set Romanian deadlift, 3.5. Week 3 has the every-week 4 sets: 5.5.

Run: `npm run test:legacy` → `t21-week-changes.js` FAILS at its first check.

- [ ] **Step 2: Export the row-to-item function from the bridge**

In `src/storage/legacy-keys.js`, change `function prescriptionToItem(p) {` to `export function prescriptionToItem(p) {`.

- [ ] **Step 3: Give Today and gym mode the current week's version**

In `src/app/data-access.js`, add the imports:

```js
import { SECTIONS } from '../engine/constants.js';
import { weekNumber } from '../engine/schedule.js';
import { rowForWeek } from '../engine/week-view.js';
import { prescriptionToItem } from '../storage/legacy-keys.js';
```

Add at the end:

```js
/* A session in the old shape, as it is in the plan's current week: each row with this week's changes applied. */
export function sessionThisWeek(pp, id) {
  var s = pp && pp.sessions[id], rec = ctx.store.db.sessions[id];
  if (!s || !rec || rec.deleted) return s || null;
  var wk = weekNumber(pp), out = Object.assign({}, s, { items: {} });
  SECTIONS.forEach(function (sec) { out.items[sec.k] = (rec.sections[sec.k] || []).map(function (r) { return prescriptionToItem(rowForWeek(r, wk)); }); });
  return out;
}
```

In `src/app/today.js`, import `sessionThisWeek` from `./data-access.js` and change `var s=pp.sessions[next.id];` to:

```js
 var s=sessionThisWeek(pp,next.id);
```

In `src/app/gym.js`, import `sessionThisWeek` from `./data-access.js`, `rowForWeek` from `../engine/week-view.js`, and in `gymSession` change `var s=pp.sessions[gym.sid]; if(!s) return null;` to:

```js
 var s=sessionThisWeek(pp,gym.sid); if(!s) return null;
```

Change `rowRecord` to return the current week's version:

```js
export function rowRecord(it){ var s=sessionRecord(gym.sid), f=s&&findRow(s,it.id), pp=loadPractice(); return f?rowForWeek(f.row,pp?weekNumber(pp):null):null; }
```

In `src/app/actions/gym.js`, gym mode's Edit must write to the right place. Replace the `mutate(…)` line inside `act1` with:

```js
     var wkNow=weekNumber(loadPractice()), recRow=findRow(sessionRecord(gym.sid),rowId);
     editRow(gym.sid,rowId,recRow&&hasOverride(recRow.row,wkNow)?wkNow:null,function(r){
      if(se) r.sets=parseSets(se.value);
      if(re){ var txtv=re.value.trim(), tg=parseTarget(txtv); r.target=tg; r.targetRaw=tg===null&&txtv?txtv:null; }
     });
```

and add the imports it needs:

```js
import { editRow, findRow, sessionRecord } from '../plan-edit.js';
import { parseTarget } from '../../engine/prescription-text.js';
import { weekNumber } from '../../engine/schedule.js';
import { hasOverride } from '../../engine/week-view.js';
```

(`parseSets` and `effortLevel` are already imported from `prescription-text.js`; add `parseTarget` to that import. Remove `mutate` and `findItem` from the imports if nothing else in the file uses them.) Gym mode's Edit changes the every-week version, unless this week already has its own version of that row, in which case it changes this week.

- [ ] **Step 4: Write `src/app/actions/weeks.js`**

```js
/* The week picker on the week board, the every-week or one-week choice in the session sheet, and deload weeks. */
import { S } from '../context.js';
import { db } from '../db.js';
import { toast } from '../html.js';
import { clearWeek, lightenWeek, setWeekKind } from '../plan-edit.js';
import { render } from '../router.js';
import { sheet } from '../session-sheet.js';
import { currentBlock } from '../../storage/plan-queries.js';

function pick(act) { S.boardWeek = +act.getAttribute('data-v'); S.lightenAsk = null; render(); }
function scope(act) { sheet.scope = act.getAttribute('data-v') === 'week' ? 'week' : 'all'; render(); }
function clear(act) { clearWeek(sheet.id, act.getAttribute('data-row'), sheet.week); render(); toast('Back to the every-week version.'); }
function deload(act) {
  const b = currentBlock(db()), wk = +act.getAttribute('data-v'); if (!b) return;
  const on = (b.weekKinds || {})[wk] !== 'deload';
  setWeekKind(b.id, wk, on ? 'deload' : null);
  S.lightenAsk = on ? wk : null;
  render();
  if (!on) toast('Week ' + wk + ' is no longer a deload. Any changes you made to it are kept.');
}
function lighten(act) {
  const b = currentBlock(db()), wk = +act.getAttribute('data-v'); if (!b) return;
  const n = lightenWeek(b.id, wk);
  S.lightenAsk = null; render();
  toast(n ? n + ' sets changed for week ' + wk + '. Undo is above.' : 'Nothing to take off: every exercise is already at one set.');
}
function keep() { S.lightenAsk = null; render(); }

export const actions = { 'board-week': pick, 'sheet-scope': scope, 'rx-week-clear': clear, 'week-deload': deload, 'week-lighten': lighten, 'week-keep': keep };
```

In `src/app/start.js`, import it and add it to `ACTIONS`:

```js
import { actions as weekActions } from './actions/weeks.js';
```

In `startApp`, beside the other `S.` initial values, add:

```js
 S.boardWeek=null; S.lightenAsk=null;
```

- [ ] **Step 5: The week picker on the board**

In `src/app/week-board.js`, add the imports:

```js
import { db } from './db.js';
import { sessionRecord } from './plan-edit.js';
import { SECTION_KEYS } from '../storage/records.js';
import { currentBlock } from '../storage/plan-queries.js';
import { hasOverride } from '../engine/week-view.js';
```

Add above `sessionCardHTML`:

```js
/* The week the board is showing: the one picked, or the current one. */
export function boardWeek(pp){ var n=S.boardWeek; return n&&n>=1&&n<=pp.weeks?n:weekNumber(pp); }
function changedInWeek(id,week){ var s=sessionRecord(id); return !!s&&SECTION_KEYS.some(function(k){ return (s.sections[k]||[]).some(function(r){ return hasOverride(r,week); }); }); }
function weekPickerHTML(pp){
 var sel=boardWeek(pp), now=weekNumber(pp), b=currentBlock(db()), kinds=(b&&b.weekKinds)||{}, chips='';
 for(var i=1;i<=pp.weeks;i++) chips+='<button class="ta-lens" data-act="board-week" data-v="'+i+'" aria-pressed="'+(i===sel)+'"'+(i===now?' aria-current="date"':'')+'>Week '+i+(kinds[i]==='deload'?', deload':'')+(i===now?' (now)':'')+'</button>';
 var isD=kinds[sel]==='deload';
 return '<div class="ta-weekpick"><div class="ta-lenses" aria-label="Week of the block">'+chips+'</div>'+
  '<div class="ta-weekpick__line"><span class="ta-muted ta-body-sm">Showing week '+sel+(sel===now?', this week':'')+'. Sessions are the same every week unless you change one for a single week.</span>'+
  '<button class="ta-btn ta-btn--text" style="min-height:44px" data-act="week-deload" data-v="'+sel+'">'+(isD?'Not a deload week':'Mark as a deload week')+'</button></div>'+
  (S.lightenAsk===sel&&isD?'<div class="ta-panel" style="margin-top:8px;padding:12px 14px;border-radius:8px"><div class="ta-body-sm">Week '+sel+' is marked as a deload, a lighter week. Take one set off each exercise in Main work and Accessories, for this week only? You can change any of them after.</div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="ta-btn ta-btn--quiet" data-act="week-lighten" data-v="'+sel+'">Take one set off</button><button class="ta-btn ta-btn--text" data-act="week-keep">Leave the sessions as they are</button></div></div>':'')+
  '</div>';
}
```

In `sessionCardHTML`, add the tag. Change the line that builds `tag` to:

```js
 var n=itemCount(s), tag=opts.next?'Next up':(done?'Done':isToday?'Today':'');
 var wkTag=opts.week&&changedInWeek(id,opts.week)?'<span class="ta-muted ta-body-sm"> \u00b7 changed this week</span>':'';
```

and in the returned markup, change `' \u00b7 about '+(s.min||0)+' min</div>'` to `' \u00b7 about '+(s.min||0)+' min'+wkTag+'</div>'`.

Pass the week to every card. In `fixedBodyHTML` and `rotBodyHTML`, every call to `sessionCardHTML(pp,id,…)` gets `week:boardWeek(pp)` in its options: `sessionCardHTML(pp,id,i,{week:boardWeek(pp)})`, `sessionCardHTML(pp,id,-1,{week:boardWeek(pp)})`, `sessionCardHTML(pp,id,-1,{pos:i+1,next:i===cur,nodrag:true,week:boardWeek(pp)})`, and `sessionCardHTML(pp,id,-1,{nodrag:true,week:boardWeek(pp)})`.

In `weekBoardHTML`, put the picker under the mode sentence. Change:

```js
  '<p class="ta-muted ta-body-sm" style="margin:0 0 18px">'+(rot?'Sessions run in order, on whatever days you train. The next one is always waiting.':'Each session lives on a set day.')+'</p>'+
```

to:

```js
  '<p class="ta-muted ta-body-sm" style="margin:0 0 12px">'+(rot?'Sessions run in order, on whatever days you train. The next one is always waiting.':'Each session lives on a set day.')+'</p>'+
  weekPickerHTML(pp)+
```

In the same function, make the load section (added in Task B5) follow the picked week: replace `wk` with `boardWeek(pp)` in the `board-load` section's description, in `scopeChipsHTML(…)`, and in `weekPlanLoad(…)`.

- [ ] **Step 6: The every-week or one-week choice in the sheet**

In `src/app/session-sheet.js`, add to the `sheet` object: `scope:'all',week:null,gid:null`. Add the imports:

```js
import { boardWeek } from './week-board.js';
import { hasOverride, rowForWeek } from '../engine/week-view.js';
```

Add above `itemRowHTML`:

```js
/* Where the sheet's edits go: a group being edited (Task D4), one week of a session, or the session itself. */
export function sheetTarget(){ return {gid:sheet.gid||null,sessionId:sheet.id,week:sheet.scope==='week'?sheet.week:null}; }
function weekNoteHTML(base,target){
 if(target.gid) return '';
 var all=Object.keys(base.weeks||{}).filter(function(k){return hasOverride(base,+k);}).map(Number).sort(function(a,b){return a-b;});
 if(target.week) return hasOverride(base,target.week)?'<div class="ta-body-sm" style="margin-top:4px">Changed for week '+target.week+'. <button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="rx-week-clear" data-row="'+base.id+'">Use the every-week version</button></div>':'';
 if(!all.length) return '';
 return '<div class="ta-muted ta-body-sm" style="margin-top:4px">'+(all.length===1?'Week '+all[0]+' differs.':'Weeks '+all.slice(0,-1).join(', ')+' and '+all[all.length-1]+' differ.')+'</div>';
}
```

In `itemRowHTML`, replace its first two lines:

```js
 var s=sessionRecord(sheet.id), f=s&&findRow(s,it.id), p=f?f.row:null;
 if(!p) return '';
```

with:

```js
 var tg=sheetTarget(), s=sessionRecord(sheet.id), f=s&&findRow(s,it.id), base=f?f.row:null;
 if(!base) return '';
 var p=tg.week?rowForWeek(base,tg.week):base;
```

and change `'</span></div>'+cxNote+` (the end of the row head) to `'</span></div>'+cxNote+weekNoteHTML(base,tg)+`.

In `sessionSheetHTML`, the sheet learns which week the board is showing. Directly after `var s=pp.sessions[sheet.id]; if(!s){ sheet.open=false; return ''; }` add:

```js
 sheet.week=boardWeek(pp);
```

and directly after the "How hard" chips line, add the scope choice:

```js
  '<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Changes apply to</div><div class="ta-lenses">'+chipRow([['all','Every week'],['week','Week '+sheet.week+' only']],'sheet-scope',sheet.scope)+'</div>'+
  (sheet.scope==='week'?'<p class="ta-muted ta-body-sm" style="margin:6px 0 0">Sets, target, load, effort, rest and notes can differ for this week. Adding, removing, swapping and reordering always apply to every week.</p>':'')+
```

In `openSheet`, add `sheet.scope='all';` so every session opens on "Every week".

The load button added in Task B5 uses `weekNumber(pp)`. Change it to `sheet.week`, so "What this works" follows the picked week.

- [ ] **Step 7: Route row edits to the right place**

In `src/app/actions/rows.js`, replace the imports of `editSession, findRow` and the `edit` helper:

```js
import { editRow, findRow } from '../plan-edit.js';
import { sheet, openSheet, sheetTarget } from '../session-sheet.js';
import { rowForWeek } from '../../engine/week-view.js';
```

```js
const edit = (rowId, fn) => { editRow(sheet.id, rowId, sheetTarget().week, fn); render(); };
```

In `onRowChange`, the validation must look at the row as shown. Replace:

```js
  const s = ctx.store.db.sessions[sheet.id], f = s && findRow(s, id); if (!f) return;
```

with:

```js
  const s = ctx.store.db.sessions[sheet.id], f0 = s && findRow(s, id); if (!f0) return;
  const wk = sheetTarget().week, f = { row: wk ? rowForWeek(f0.row, wk) : f0.row };
```

`loadunit` writes the units setting when a row has no load. That is not a row change, so it stays as it is.

Run: `npm test` → ALL PASS.

Append to `src/styles/app.css`:

```css
/* ============ WEEK PICKER ============ */
.ta-weekpick{margin:0 0 18px}
.ta-weekpick .ta-lens{min-height:44px}
.ta-weekpick__line{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px}
```

- [ ] **Step 8: Say "deload" on the overview**

In `src/app/overview.js`, in `blocksSection`, change `' · lighter week: '` to `' · deload week: '`. The board uses the lifter's word and explains it once ("a deload, a lighter week"); the overview uses the same word.

Run: `npm test` → ALL PASS.

- [ ] **Step 9: Commit**

```bash
git add src/app/actions/weeks.js src/app/week-board.js src/app/session-sheet.js src/app/actions/rows.js src/app/actions/gym.js src/app/gym.js src/app/today.js src/app/data-access.js src/app/overview.js src/storage/legacy-keys.js src/app/start.js src/styles/app.css tests/legacy/t21-week-changes.js
git commit -m "Per-week changes: a week picker, this-week-only edits, deload weeks, and the current week in Today and gym mode"
```

---

### Task D3: Group records

**Goal:** Tested functions for reusable groups: create, create from rows, add to a session, change everywhere, detach, remove, delete.

**Files:**
- Create: `src/storage/groups.js`
- Create: `tests/unit/groups.test.js`
- Modify: `src/storage/legacy-keys.js`, `tests/unit/legacy-keys.test.js`
- Modify: `src/app/plan-edit.js`, `tests/unit/plan-edit.test.js`

**Acceptance Criteria:**
- [ ] A group can be made empty, or from chosen rows of a session, which links those rows to it
- [ ] Adding a group to a session appends linked copies of its rows, with new ids, to the group's section or a given one
- [ ] Changing a group changes every linked row in every session, keeps each row's id and its single-week changes, adds rows the group gained, and removes rows it lost
- [ ] A detached copy is no longer changed by the group
- [ ] Deleting a group leaves its rows in every session, unlinked
- [ ] The bridge keeps a row's link through a write and a read
- [ ] Undo covers groups

**Verify:** `npx vitest run tests/unit/groups.test.js tests/unit/legacy-keys.test.js tests/unit/plan-edit.test.js` → all pass

**Steps:**

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/groups.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { emptyDb, live } from '../../src/storage/records.js';
import { createGroupIn, groupFromRowsIn, addGroupToSessionIn, removeGroupFromSessionIn, editGroupIn, detachIn, deleteGroupIn, groupUses, rowFromDefaults } from '../../src/storage/groups.js';

const rec = (id, extra) => Object.assign({ id, createdAt: 'a', updatedAt: 'a', deleted: false }, extra);
const row = (id, name, sets, extra) => Object.assign({ id, exerciseId: null, customExerciseId: null, name, sets, target: null, targetRaw: null, effort: null, rest: null, restRaw: null, load: null, tempo: null, progression: null, notes: '', weeks: {} }, extra || {});
const empty = () => ({ warmup: [], skill: [], main: [], acc: [], cond: [], cool: [] });
const tools = db => { const touched = []; let n = 0; return { db, touched, touch: (c, id) => touched.push(c + ':' + id), now: () => 'later', newId: p => p + '-' + (++n) }; };
function db1() {
  const db = emptyDb();
  for (let i = 1; i <= 7; i++) db.sessions['s' + i] = rec('s' + i, { blockId: 'b', order: i, name: 'Session ' + i, sections: Object.assign(empty(), { main: [row('m' + i, 'Squat', 3)] }) });
  db.sessions.s1.sections.warmup = [row('w1', 'Jump rope', 2), row('w2', 'Leg swings', 1), row('w3', 'Cat-cow', 1)];
  return db;
}
const names = (db, sid, sec) => db.sessions[sid].sections[sec].map(r => r.name);
const linked = (db, sid, sec) => db.sessions[sid].sections[sec].filter(r => r.group);

describe('making a group', () => {
  it('from scratch: a name and the section it goes into', () => {
    const t = tools(db1());
    const r = createGroupIn(t, { name: '  Warm-up A ', section: 'warmup' });
    expect(r.ok).toBe(true);
    expect(r.group).toMatchObject({ name: 'Warm-up A', section: 'warmup', rows: [], deleted: false });
    expect(createGroupIn(t, { name: '  ' })).toEqual({ ok: false, error: 'A group needs a name.' });
    expect(createGroupIn(t, { name: 'X', section: 'nowhere' }).group.section).toBe('warmup');
  });
  it('from chosen rows: copies them and links the originals', () => {
    const t = tools(db1());
    const r = groupFromRowsIn(t, 's1', ['w1', 'w3'], 'Warm-up A');
    expect(r.ok).toBe(true);
    expect(r.group.rows.map(x => x.name)).toEqual(['Jump rope', 'Cat-cow']);
    expect(r.group.section).toBe('warmup');
    const w = t.db.sessions.s1.sections.warmup;
    expect(w.map(x => x.id)).toEqual(['w1', 'w2', 'w3']);
    expect(w[0].group.id).toBe(r.group.id); expect(w[0].group.rowId).toBe(r.group.rows[0].id);
    expect(w[1].group).toBeUndefined();
    expect(w[2].group.inst).toBe(w[0].group.inst);
  });
  it('refuses when nothing is chosen or there is no name', () => {
    const t = tools(db1());
    expect(groupFromRowsIn(t, 's1', [], 'X')).toEqual({ ok: false, error: 'Choose at least one exercise.' });
    expect(groupFromRowsIn(t, 's1', ['w1'], '').error).toBe('A group needs a name.');
    expect(live(t.db.groups)).toEqual([]);
  });
});

describe('using a group', () => {
  function setup() {
    const t = tools(db1());
    const g = groupFromRowsIn(t, 's1', ['w1', 'w2'], 'Warm-up A').group;
    for (let i = 2; i <= 7; i++) addGroupToSessionIn(t, g.id, 's' + i);
    return { t, g };
  }
  it('adding it to a session appends linked copies with new ids', () => {
    const { t, g } = setup();
    expect(names(t.db, 's4', 'warmup')).toEqual(['Jump rope', 'Leg swings']);
    const w = t.db.sessions.s4.sections.warmup;
    expect(w[0].id).not.toBe('w1'); expect(w[0].group.id).toBe(g.id); expect(w[0].weeks).toEqual({}); expect(w[0].sets).toBe(2);
    expect(new Set(live(t.db.sessions).flatMap(s => s.sections.warmup.map(r => r.id))).size).toBe(15);
  });
  it('it can go into another section', () => {
    const { t, g } = setup();
    addGroupToSessionIn(t, g.id, 's2', 'cool');
    expect(names(t.db, 's2', 'cool')).toEqual(['Jump rope', 'Leg swings']);
  });
  it('one group made once is in seven sessions', () => {
    const { t, g } = setup();
    expect(groupUses(t.db, g.id).map(u => u.sessionId)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6', 's7']);
  });
  it('changing the group changes every session, and keeps ids and single-week changes', () => {
    const { t, g } = setup();
    const before = t.db.sessions.s3.sections.warmup[0];
    t.db.sessions.s3.sections.warmup[0] = Object.assign({}, before, { weeks: { 4: { sets: 1 } } });
    expect(editGroupIn(t, g.id, d => { d.rows[0].sets = 3; d.rows[0].name = 'Skipping'; }).ok).toBe(true);
    for (let i = 1; i <= 7; i++) { expect(t.db.sessions['s' + i].sections.warmup[0].sets).toBe(3); expect(t.db.sessions['s' + i].sections.warmup[0].name).toBe('Skipping'); }
    const after = t.db.sessions.s3.sections.warmup[0];
    expect(after.id).toBe(before.id); expect(after.weeks).toEqual({ 4: { sets: 1 } });
    expect(t.db.sessions.s1.sections.warmup[2].name).toBe('Cat-cow');
  });
  it('a row added to the group appears in every session, and a removed one disappears', () => {
    const { t, g } = setup();
    editGroupIn(t, g.id, d => { d.rows.push(Object.assign({ id: 'gr-new' }, row('x', 'Arm circles', 1))); delete d.rows[2].weeks; d.rows.shift(); });
    expect(names(t.db, 's5', 'warmup')).toEqual(['Leg swings', 'Arm circles']);
    expect(names(t.db, 's1', 'warmup')).toEqual(['Leg swings', 'Arm circles', 'Cat-cow']);
    expect(linked(t.db, 's5', 'warmup').length).toBe(2);
  });
  it('reordering the group reorders every session', () => {
    const { t, g } = setup();
    editGroupIn(t, g.id, d => { d.rows.reverse(); });
    expect(names(t.db, 's6', 'warmup')).toEqual(['Leg swings', 'Jump rope']);
    expect(names(t.db, 's1', 'warmup')).toEqual(['Leg swings', 'Jump rope', 'Cat-cow']);
  });
  it('a detached copy stops following the group', () => {
    const { t, g } = setup();
    const inst = t.db.sessions.s2.sections.warmup[0].group.inst;
    detachIn(t, 's2', inst);
    expect(linked(t.db, 's2', 'warmup')).toEqual([]);
    editGroupIn(t, g.id, d => { d.rows[0].sets = 5; });
    expect(t.db.sessions.s2.sections.warmup[0].sets).toBe(2);
    expect(t.db.sessions.s3.sections.warmup[0].sets).toBe(5);
    expect(groupUses(t.db, g.id).length).toBe(6);
  });
  it('taking a group out of a session removes its rows there only', () => {
    const { t, g } = setup();
    removeGroupFromSessionIn(t, g.id, 's7');
    expect(names(t.db, 's7', 'warmup')).toEqual([]); expect(names(t.db, 's7', 'main')).toEqual(['Squat']);
    expect(names(t.db, 's6', 'warmup').length).toBe(2);
  });
  it('deleting the group leaves the exercises in every session, unlinked', () => {
    const { t, g } = setup();
    deleteGroupIn(t, g.id);
    expect(t.db.groups[g.id].deleted).toBe(true);
    for (let i = 1; i <= 7; i++) { expect(names(t.db, 's' + i, 'warmup').slice(0, 2)).toEqual(['Jump rope', 'Leg swings']); expect(linked(t.db, 's' + i, 'warmup')).toEqual([]); }
  });
  it('a group keeps its name within 40 characters and refuses an empty one', () => {
    const { t, g } = setup();
    expect(editGroupIn(t, g.id, d => { d.name = '   '; })).toEqual({ ok: false, error: 'A group needs a name.' });
    editGroupIn(t, g.id, d => { d.name = 'n'.repeat(60); });
    expect(t.db.groups[g.id].name.length).toBe(40);
  });
});

describe('a new row from an exercise\'s defaults', () => {
  it('reads the library\'s default prescription into numbers', () => {
    const ex = { id: 'jrope', name: 'Jump rope', defaults: { sets: 2, reps: '45 s', effort: 'Easy', rest: '30 s' } };
    expect(rowFromDefaults('gr-1', ex, null, null)).toEqual({ id: 'gr-1', exerciseId: 'jrope', customExerciseId: null, name: 'Jump rope', sets: 2,
      target: { measure: 'time', lo: 45, hi: 45, unit: 's', side: null }, targetRaw: null, effort: { kind: 'level', level: 'easy' }, rest: { sec: 30, unit: 's', note: '' }, restRaw: null,
      load: null, tempo: null, progression: null, notes: '' });
  });
  it('makes a plain row for your own exercise', () => {
    expect(rowFromDefaults('gr-2', null, 'Band dislocates', 'cx-1')).toMatchObject({ exerciseId: null, customExerciseId: 'cx-1', name: 'Band dislocates', sets: 3, target: null, effort: null, rest: null });
  });
});
```

Append to `tests/unit/legacy-keys.test.js`:

```js
describe('the bridge keeps a row\'s group link', () => {
  it('through a read and a write, and lets a record drop it', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '3', '8-12', 'Hard', '90 s')])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    db.sessions.s1.sections.main[0].group = { id: 'g1', rowId: 'gr1', inst: 'i1' };
    const read = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect(read.sessions.s1.items.main[0].g).toEqual({ id: 'g1', rowId: 'gr1', inst: 'i1' });
    read.sessions.s1.name = 'Renamed';
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(read), ctx);
    expect(db.sessions.s1.sections.main[0].group).toEqual({ id: 'g1', rowId: 'gr1', inst: 'i1' });
    db.sessions.s1.sections.main[0].group = null;
    const again = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect('g' in again.sessions.s1.items.main[0]).toBe(false);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(again), ctx);
    expect(db.sessions.s1.sections.main[0].group).toBeNull();
  });
});
```

In `tests/unit/plan-edit.test.js`, the existing check `'cover plan, block and sessions, and never logs'` asserts the snapshot's keys. Change its expectation to:

```js
    expect(Object.keys(snap).sort()).toEqual(['blocks', 'groups', 'plans', 'sessions']);
```

Run the three files → the new tests FAIL.

- [ ] **Step 2: Write `src/storage/groups.js`**

```js
/* Reusable groups: a set of exercises saved once and used in many sessions. A row in a session that came from a group
   is linked to it by row.group = { id, rowId, inst }: the group, the group's row, and which copy this is in the session.
   Each function takes t = { db, touch, now, newId }. Error text is shown to the person as written. */
import { addRecord, live, patchRecord, SECTION_KEYS } from './records.js';
import { currentAthlete } from './plan-queries.js';
import { parseEffort, parseRest, parseSets, parseTarget } from '../engine/prescription-text.js';

/* What a linked row takes from its group. Its id and its single-week changes stay its own. */
export const GROUP_ROW_FIELDS = ['exerciseId', 'customExerciseId', 'name', 'sets', 'target', 'targetRaw', 'effort', 'rest', 'restRaw', 'load', 'tempo', 'progression', 'notes'];

const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const fieldsOf = r => { const o = {}; for (const f of GROUP_ROW_FIELDS) o[f] = clone(r[f]); if (o.notes === null) o.notes = ''; return o; };
const sessionRow = (t, gr, groupId, inst) => Object.assign({ id: t.newId('row') }, fieldsOf(gr), { weeks: {}, group: { id: groupId, rowId: gr.id, inst } });
const cleanName = n => String(n || '').trim().slice(0, 40);
const isOf = (r, groupId) => !!r.group && r.group.id === groupId;
const alive = (coll, id) => { const r = coll[id]; return r && !r.deleted ? r : null; };

function editSession(t, s, fn) {
  const d = clone(s); fn(d);
  if (JSON.stringify(d) === JSON.stringify(s)) return;
  d.updatedAt = t.now(); t.db.sessions[s.id] = d; t.touch('sessions', s.id);
}

/* A row for a group, from a library exercise's default prescription, or a plain one for your own exercise. */
export function rowFromDefaults(id, ex, name, customExerciseId) {
  const d = ex ? ex.defaults : { sets: 3, reps: '', effort: '', rest: '' };
  const target = parseTarget(d.reps), rest = parseRest(d.rest);
  return { id, exerciseId: ex ? ex.id : null, customExerciseId: ex ? null : (customExerciseId || null), name: ex ? ex.name : String(name || 'Exercise'), sets: parseSets(d.sets),
    target, targetRaw: target === null && d.reps ? String(d.reps) : null, effort: parseEffort(d.effort), rest, restRaw: rest === null && d.rest ? String(d.rest) : null,
    load: null, tempo: null, progression: null, notes: '' };
}

export function createGroupIn(t, o) {
  const name = cleanName(o && o.name);
  if (!name) return { ok: false, error: 'A group needs a name.' };
  const a = currentAthlete(t.db);
  const group = addRecord(t, 'groups', { id: t.newId('group'), athleteId: a ? a.id : null, name, section: SECTION_KEYS.indexOf(o.section) > -1 ? o.section : 'warmup', rows: [] });
  return { ok: true, group };
}

/* Make a group from rows already in a session, and link those rows to it. */
export function groupFromRowsIn(t, sessionId, rowIds, name) {
  const s = alive(t.db.sessions, sessionId);
  if (!s) return { ok: false, error: 'That session is not here any more.' };
  const picked = [];
  SECTION_KEYS.forEach(k => (s.sections[k] || []).forEach(r => { if (rowIds.indexOf(r.id) > -1) picked.push({ row: r, section: k }); }));
  if (!picked.length) return { ok: false, error: 'Choose at least one exercise.' };
  const made = createGroupIn(t, { name, section: picked[0].section });
  if (!made.ok) return made;
  const inst = t.newId('gi'), map = {};
  const rows = picked.map(p => { const gr = Object.assign({ id: t.newId('gr') }, fieldsOf(p.row)); map[p.row.id] = gr.id; return gr; });
  const group = patchRecord(t, 'groups', made.group.id, { rows });
  editSession(t, s, d => SECTION_KEYS.forEach(k => (d.sections[k] || []).forEach(r => { if (map[r.id]) r.group = { id: group.id, rowId: map[r.id], inst }; })));
  return { ok: true, group };
}

/* Append a linked copy of the group to a session. Returns the id of this copy, or null. */
export function addGroupToSessionIn(t, groupId, sessionId, section) {
  const g = alive(t.db.groups, groupId), s = alive(t.db.sessions, sessionId);
  if (!g || !s) return null;
  const sec = SECTION_KEYS.indexOf(section) > -1 ? section : g.section, inst = t.newId('gi');
  editSession(t, s, d => { d.sections[sec] = (d.sections[sec] || []).concat(g.rows.map(gr => sessionRow(t, gr, g.id, inst))); });
  return inst;
}

export function removeGroupFromSessionIn(t, groupId, sessionId) {
  const s = alive(t.db.sessions, sessionId); if (!s) return false;
  editSession(t, s, d => SECTION_KEYS.forEach(k => { d.sections[k] = (d.sections[k] || []).filter(r => !isOf(r, groupId)); }));
  return true;
}

/* Unlink one copy of a group in a session. Its rows stay, as that session's own. */
export function detachIn(t, sessionId, inst) {
  const s = alive(t.db.sessions, sessionId); if (!s) return false;
  editSession(t, s, d => SECTION_KEYS.forEach(k => (d.sections[k] || []).forEach(r => { if (r.group && r.group.inst === inst) r.group = null; })));
  return true;
}

export function groupUses(db, groupId) {
  return live(db.sessions).filter(s => SECTION_KEYS.some(k => (s.sections[k] || []).some(r => isOf(r, groupId)))).sort((a, b) => a.order - b.order).map(s => ({ sessionId: s.id, name: s.name }));
}

/* Bring every linked copy in every session in line with the group. */
function syncIn(t, g) {
  for (const s of live(t.db.sessions)) editSession(t, s, d => {
    const insts = {};
    SECTION_KEYS.forEach(k => (d.sections[k] || []).forEach(r => { if (isOf(r, g.id)) (insts[r.group.inst] = insts[r.group.inst] || []).push({ k, row: r }); }));
    for (const inst of Object.keys(insts)) {
      const have = {}; insts[inst].forEach(x => { have[x.row.group.rowId] = x.row; });
      const built = g.rows.map(gr => (have[gr.id] ? Object.assign(have[gr.id], fieldsOf(gr)) : sessionRow(t, gr, g.id, inst)));
      const mine = r => !!r.group && r.group.inst === inst;
      const secs = Array.from(new Set(insts[inst].map(x => x.k)));
      if (secs.length === 1) {              // all in one section: rebuild in the group's order, where the copy starts
        const list = d.sections[secs[0]], before = list.slice(0, list.findIndex(mine)).length, rest = list.filter(r => !mine(r));
        d.sections[secs[0]] = rest.slice(0, before).concat(built, rest.slice(before));
      } else {                              // spread over sections: update in place, drop what the group lost, add what it gained after the last
        const keep = {}; g.rows.forEach(gr => { keep[gr.id] = 1; });
        const lastSec = insts[inst][insts[inst].length - 1].k;
        SECTION_KEYS.forEach(k => { d.sections[k] = (d.sections[k] || []).filter(r => !(mine(r) && !keep[r.group.rowId])); });
        const fresh = built.filter(r => !have[r.group.rowId]);
        if (fresh.length) { const list = d.sections[lastSec]; let at = -1; list.forEach((r, i) => { if (mine(r)) at = i; }); list.splice(at + 1, 0, ...fresh); }
      }
    }
  });
}

/* Change the group (name, section, rows), then every session that uses it. Rows new to the group must have an id. */
export function editGroupIn(t, groupId, fn) {
  const g = alive(t.db.groups, groupId);
  if (!g) return { ok: false, error: 'That group is not here any more.' };
  const d = clone(g); fn(d);
  const name = cleanName(d.name);
  if (!name) return { ok: false, error: 'A group needs a name.' };
  const rows = (d.rows || []).map(r => Object.assign({ id: r.id }, fieldsOf(r)));
  const next = patchRecord(t, 'groups', groupId, { name, section: SECTION_KEYS.indexOf(d.section) > -1 ? d.section : g.section, rows });
  syncIn(t, next);
  return { ok: true, group: next };
}

/* The group goes. Its exercises stay in every session, as that session's own. */
export function deleteGroupIn(t, groupId) {
  const g = alive(t.db.groups, groupId); if (!g) return false;
  patchRecord(t, 'groups', groupId, { deleted: true });
  for (const s of live(t.db.sessions)) editSession(t, s, d => SECTION_KEYS.forEach(k => (d.sections[k] || []).forEach(r => { if (isOf(r, groupId)) r.group = null; })));
  return true;
}
```

In the one-section branch of `syncIn`, `before` is the number of rows in front of the copy's first row. Rows of the same copy cannot be in front of its first row, so `list.slice(0, firstIndex).length` is that number.

- [ ] **Step 3: Keep the link in the bridge**

In `src/storage/legacy-keys.js`:

In `itemToPrescription`, add `group` to the row it builds. Change the last lines of the object to:

```js
    load: keep.load || null, tempo: keep.tempo || null, progression: keep.progression || null, notes: keep.notes || '', weeks: keep.weeks || {},
    group: item.g !== undefined ? (item.g || null) : (keep.group || null) };
```

In `prescriptionToItem`, add before `return item;`:

```js
  if (p.group) item.g = p.group;
```

The old screens copy whole item objects when they move or duplicate a row, so `g` travels with it. When a record's link is cleared, the item is rebuilt from the record without `g`, and the next write through the old interface finds no link on the record either.

- [ ] **Step 4: Make groups part of undo**

In `src/app/plan-edit.js`, change:

```js
const UNDO_COLLECTIONS = ['plans', 'blocks', 'sessions'];     // plan editing only: never logs or test results
```

to:

```js
const UNDO_COLLECTIONS = ['plans', 'blocks', 'sessions', 'groups'];     // plan editing only: never logs, activities or test results
```

Run: `npx vitest run tests/unit/groups.test.js tests/unit/legacy-keys.test.js tests/unit/plan-edit.test.js` → all pass. Run: `npm test` → ALL PASS.

- [ ] **Step 5: Commit**

```bash
git add src/storage/groups.js tests/unit/groups.test.js src/storage/legacy-keys.js tests/unit/legacy-keys.test.js src/app/plan-edit.js tests/unit/plan-edit.test.js
git commit -m "Group records: make once, use in many sessions, linked with detach, covered by undo"
```

---

### Task D4: Groups on screen

**Goal:** A Groups library under the overview, a group editor, and groups inside the session sheet.

**Files:**
- Create: `src/app/groups-page.js`
- Create: `src/app/actions/groups.js`
- Create: `tests/legacy/t22-groups.js`
- Modify: `src/app/session-sheet.js`, `src/app/actions/session.js`, `src/app/actions/rows.js`, `src/app/plan-edit.js`, `src/app/overview.js`, `src/app/router.js`, `src/app/start.js`, `src/styles/app.css`
- Modify: `tests/legacy/t16-overview.js`, `tests/legacy/t17-sections.js`

**Acceptance Criteria:**
- [ ] `#groups` lists groups with how many exercises each has and how many sessions use it, with "New group" and Undo
- [ ] The group editor sets the name, the section it goes into, its exercises (with the same structured row controls as a session), and which sessions use it
- [ ] A group made once can be added to seven sessions with seven taps
- [ ] In a session, a linked row says which group it is part of. Changing its numbers in "Every week" changes the group everywhere. Changing it for one week stays in that session
- [ ] Removing or swapping a linked row detaches that session's copy first, and says so
- [ ] A session's section has "Add a group". The sheet has "Save exercises as a group"
- [ ] Deleting a group takes two taps and leaves its exercises in the sessions
- [ ] The overview has a Groups section that leads here

**Verify:** `npm test` → ALL PASS, including `t22-groups.js`

**Steps:**

- [ ] **Step 1: Write the failing suite**

Create `tests/legacy/t22-groups.js`:

```js
/* Reusable groups: made once, used in many sessions, linked with detach. */
const {boot,ok,$,$$,has,click,change,input,key,txt,sheetT,toastT,go,seedPlan,seedSession,finish}=require('./harness.js');
const SIDS=['S1','S2','S3','S4','S5','S6','S7'];
const seven=()=>seedPlan(SIDS.map((id,i)=>seedSession(id,'Session '+(i+1),'strength',{main:[['goblet','Goblet squat',3,'8-12','Hard','90 s'],['pushup','Push-up',3,'8-15','Hard','90 s']]})),{0:['S1'],1:['S2'],2:['S3'],3:['S4'],4:['S5'],5:['S6'],6:['S7']});
const groups=w=>Object.values(w.__ta.store.db.groups).filter(g=>!g.deleted);
const sec=(w,sid,k)=>w.__ta.store.db.sessions[sid].sections[k];
const sheetSets=(w,rowId)=>$(w,'#sheet-root [data-row="'+rowId+'"] [data-rxv="sets"]').textContent;

let w=boot(seven(),'plan');
ok('the overview has a Groups section that leads to the library',has(w,'#sec-groups [data-nav="groups"]')&&/Save a set of exercises you reuse/.test($(w,'#sec-groups').textContent));
click(w,'#sec-groups [data-nav="groups"]');
ok('the library starts empty and says how to begin',w.location.hash==='#groups'&&/No groups yet/.test(txt(w))&&has(w,'[data-act="group-new"]')&&has(w,'#app .ta-back[data-nav="plan"]'));

// ===== make a group from scratch =====
click(w,'[data-act="group-new"]');
ok('New group opens the group editor',groups(w).length===1&&/Goes into/.test(sheetT(w))&&$(w,'#sheet-root [data-g="name"]').value==='New group');
change(w,'#sheet-root [data-g="name"]','Warm-up A');
ok('it can be named',groups(w)[0].name==='Warm-up A');
ok('it goes into the warm-up unless you say otherwise',$(w,'[data-act="g-section"][aria-pressed="true"]').getAttribute('data-v')==='warmup');
const anyEquipment=()=>{const b=$(w,'[data-act="pick-mine"]');if(b.getAttribute('aria-pressed')==='true') click(w,b);};
click(w,'#sheet-root [data-act="pickex"]');anyEquipment();input(w,'#pick-q','jump rope');click(w,'[data-act="pick-add"][data-ex="jrope"]');
click(w,'#sheet-root [data-act="pickex"]');anyEquipment();input(w,'#pick-q','leg swings');click(w,'[data-act="pick-add"][data-ex="legswing"]');
const G=()=>groups(w)[0];
ok('exercises are added from the same picker, with their usual numbers',G().rows.map(r=>r.name).join()==='Jump rope,Leg swings'&&G().rows[0].sets===2&&G().rows[0].target.measure==='time');
ok('each has the structured controls',$$(w,'#sheet-root .ta-rx').length===2&&has(w,'#sheet-root [data-act="rx-sets-inc"]'));

// ===== add it to seven sessions =====
ok('the editor lists every session to add the group to',$$(w,'[data-act="g-use"]').length===7&&$$(w,'[data-act="g-use"][aria-pressed="true"]').length===0);
SIDS.forEach(id=>click(w,'[data-act="g-use"][data-id="'+id+'"]'));
ok('seven taps put it in seven sessions',SIDS.every(id=>sec(w,id,'warmup').map(r=>r.name).join()==='Jump rope,Leg swings')&&$$(w,'[data-act="g-use"][aria-pressed="true"]').length===7);
ok('every copy is linked and has its own row ids',new Set(SIDS.flatMap(id=>sec(w,id,'warmup').map(r=>r.id))).size===14&&SIDS.every(id=>sec(w,id,'warmup').every(r=>r.group&&r.group.id===G().id)));

// ===== change it once, it changes everywhere =====
click(w,'#sheet-root [data-act="rx-sets-inc"][data-row="'+G().rows[0].id+'"]');
ok('a change in the group changes all seven sessions',G().rows[0].sets===3&&SIDS.every(id=>sec(w,id,'warmup')[0].sets===3));
click(w,'[data-act="g-rowdown"][data-item="'+G().rows[0].id+'"]');
ok('reordering the group reorders every session',SIDS.every(id=>sec(w,id,'warmup').map(r=>r.name).join()==='Leg swings,Jump rope'));
click(w,'[data-act="closesession"]');
ok('the library shows the group, its size and its uses',/Warm-up A/.test(txt(w))&&/2 exercises/.test(txt(w))&&/used in 7 sessions/.test(txt(w)));

// ===== inside a session =====
go(w,'week');click(w,'[data-act="opensession"][data-id="S1"]');
const jr=()=>sec(w,'S1','warmup').find(r=>r.name==='Jump rope');
ok('a linked row says which group it is part of',/Part of Warm-up A/.test(sheetT(w))&&has(w,'#sheet-root [data-act="g-detach"]')&&has(w,'#sheet-root [data-act="g-edit"]'));
click(w,'#sheet-root [data-act="rx-sets-dec"][data-row="'+jr().id+'"]');
ok('changing it in Every week changes the group and the other sessions',G().rows.find(r=>r.name==='Jump rope').sets===2&&sec(w,'S5','warmup').find(r=>r.name==='Jump rope').sets===2);
click(w,'[data-act="sheet-scope"][data-v="week"]');
click(w,'#sheet-root [data-act="rx-sets-dec"][data-row="'+jr().id+'"]');
ok('changing it for one week stays in this session',jr().sets===2&&jr().weeks['1'].sets===1&&G().rows.find(r=>r.name==='Jump rope').sets===2&&!('1' in sec(w,'S5','warmup').find(r=>r.name==='Jump rope').weeks));
click(w,'[data-act="sheet-scope"][data-v="all"]');

// detach
click(w,'#sheet-root [data-act="g-detach"]');
ok('Detach makes this session\'s copy its own, and says so',sec(w,'S1','warmup').every(r=>!r.group)&&/Detached/.test(toastT(w))&&!/Part of Warm-up A/.test(sheetT(w)));
click(w,'#sheet-root [data-act="rx-sets-inc"][data-row="'+jr().id+'"]');
ok('after that, a change here changes only here',jr().sets===3&&sec(w,'S5','warmup').find(r=>r.name==='Jump rope').sets===2);
click(w,'[data-act="closesession"]');

// removing a linked row detaches first
click(w,'[data-act="opensession"][data-id="S2"]');
click(w,'#sheet-root [data-act="itemrm"][data-item="'+sec(w,'S2','warmup')[0].id+'"]');
ok('removing a linked row detaches that session\'s copy first',sec(w,'S2','warmup').length===1&&!sec(w,'S2','warmup')[0].group&&sec(w,'S3','warmup').length===2&&/Detached from Warm-up A/.test(toastT(w)));
click(w,'[data-act="closesession"]');click(w,'[data-act="undo"]');
ok('and it is one undo step',sec(w,'S2','warmup').length===2&&sec(w,'S2','warmup').every(r=>r.group));

// add a group to a section
click(w,'[data-act="opensession"][data-id="S3"]');
click(w,'#sheet-root [data-act="pickgroup"][data-sec="cool"]');
ok('a section offers the saved groups',/Warm-up A/.test(sheetT(w))&&has(w,'[data-act="g-add-here"]'));
click(w,'[data-act="g-add-here"]');
ok('one tap adds the group to that section',sec(w,'S3','cool').length===2&&sec(w,'S3','cool').every(r=>r.group)&&/Warm-up A added/.test(toastT(w)));

// save exercises as a group
click(w,'#sheet-root [data-act="s-select"]');
ok('Save exercises as a group lists the session\'s exercises to choose from',$$(w,'[data-act="sel-toggle"]').length===6&&has(w,'#g-new-name'));
click(w,'[data-act="sel-save"]');
ok('it needs a name and at least one exercise, in plain words',/A group needs a name|Choose at least one exercise/.test(toastT(w))&&groups(w).length===1);
const mainIds=sec(w,'S3','main').map(r=>r.id);
click(w,'[data-act="sel-toggle"][data-row="'+mainIds[0]+'"]');click(w,'[data-act="sel-toggle"][data-row="'+mainIds[1]+'"]');
input(w,'#g-new-name','Main pair');click(w,'[data-act="sel-save"]');
ok('the chosen exercises become a group and stay linked here',groups(w).length===2&&groups(w).find(g=>g.name==='Main pair').rows.length===2&&sec(w,'S3','main').every(r=>r.group)&&/Part of Main pair/.test(sheetT(w)));
click(w,'[data-act="closesession"]');

// ===== delete =====
go(w,'groups');click(w,$$(w,'[data-act="group-open"]').find(b=>/Warm-up A/.test(b.textContent)));
click(w,'[data-act="g-delete"]');
ok('deleting asks for a second tap',groups(w).length===2&&/Tap again to delete/.test(sheetT(w)));
click(w,'[data-act="g-delete"]');
ok('the group goes and its exercises stay in the sessions, unlinked',groups(w).length===1&&sec(w,'S5','warmup').length===2&&sec(w,'S5','warmup').every(r=>!r.group)&&/Its exercises stay in your sessions/.test(toastT(w)));
click(w,'[data-act="undo"]');
ok('undo brings the group and its links back',groups(w).length===2&&sec(w,'S5','warmup').every(r=>r.group));

// ===== the week board and the load count are unchanged by linking =====
go(w,'plan');
ok('linked rows count like any other',$(w,'#sec-load .ta-bm-row[data-v="quads"] .ta-bm-sets').textContent==='21');
key(w,'Escape');
ok('no em dashes',!/\u2014/.test(txt(w)));
finish([w]);
```

Quads on the overview: seven sessions, each with a 3-set goblet squat, is 21. Jump rope is in the warm-up, so it is not counted.

In `tests/legacy/t16-overview.js`, add `['groups',/Groups/]` to the list in the "one tap to every part" loop. In `tests/legacy/t17-sections.js`, add `'groups'` to `PAGES` and to the "links back to the plan" list.

Run: `npm run test:legacy` → `t22-groups.js` FAILS at its first check.

- [ ] **Step 2: One function that sends a row edit to the right place**

In `src/app/plan-edit.js`, add the import:

```js
import { detachIn, editGroupIn } from '../storage/groups.js';
```

Add at the end:

```js
/* The row the sheet is showing. target = { gid, sessionId, week } from sheetTarget().
   Returns { row: as shown, base: as stored, section, group: the group it is linked to or null }. */
export function sheetRow(target, rowId) {
  const d = ctx.store.db;
  if (target.gid) {
    const g = d.groups[target.gid], row = g && !g.deleted ? g.rows.find(r => r.id === rowId) : null;
    return row ? { row, base: row, section: g.section, group: null } : null;
  }
  const s = sessionRecord(target.sessionId), f = s && findRow(s, rowId);
  if (!f) return null;
  const g = f.row.group ? d.groups[f.row.group.id] : null;
  return { row: target.week ? rowForWeek(f.row, target.week) : f.row, base: f.row, section: f.section, group: g && !g.deleted ? g : null };
}

/* Change a row wherever the sheet is pointing. One undo step. Returns { detached: group name } when a copy was detached.
   structural = true for a change to which exercise the row is: a linked copy is detached first, so only this session changes. */
export function editSheetRow(target, rowId, fn, structural) {
  const t = live(), at = sheetRow(target, rowId), out = {};
  if (!at) return out;
  pushUndo();
  if (target.gid) editGroupIn(t, target.gid, g => { const r = g.rows.find(x => x.id === rowId); if (r) fn(r); });
  else if (target.week && !structural) editRowIn(t, target.sessionId, rowId, target.week, fn);
  else if (at.group && !structural) editGroupIn(t, at.group.id, g => { const r = g.rows.find(x => x.id === at.base.group.rowId); if (r) fn(r); });
  else {
    if (at.group) { detachIn(t, target.sessionId, at.base.group.inst); out.detached = at.group.name; }
    editRowIn(t, target.sessionId, rowId, null, fn);
  }
  ctx.LS.invalidate();
  return out;
}

/* Take a row out of a session. A linked copy is detached first. One undo step. */
export function removeSheetRow(sessionId, rowId) {
  const t = live(), at = sheetRow({ gid: null, sessionId, week: null }, rowId), out = {};
  if (!at) return out;
  pushUndo();
  if (at.group) { detachIn(t, sessionId, at.base.group.inst); out.detached = at.group.name; }
  editSessionIn(t, sessionId, s => { const f = findRow(s, rowId); if (f) f.list.splice(f.index, 1); });
  ctx.LS.invalidate();
  return out;
}
```

- [ ] **Step 3: Write `src/app/groups-page.js`**

```js
/* Groups: the library under the plan overview, the group editor, and the two group steps inside the session sheet. */
import { S } from './context.js';
import { db } from './db.js';
import { isCommitted, ppLoad } from './data-access.js';
import { needsPlanHTML } from './goals-page.js';
import { chipRow, esc } from './html.js';
import { pageHeadHTML, sectionHTML } from './section.js';
import { itemRowHTML, sheet } from './session-sheet.js';
import { SECMAP, SECTIONS } from '../engine/constants.js';
import { groupUses } from '../storage/groups.js';
import { SECTION_KEYS, live } from '../storage/records.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const sorted = () => live(db().groups).sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));

export function groupsHTML() {
  if (!isCommitted()) return needsPlanHTML('Groups');
  const d = db(), cards = sorted().map(g => {
    const uses = groupUses(d, g.id).length;
    return '<button class="ta-panel ta-group-card" data-act="group-open" data-id="' + g.id + '"><span class="ta-display" style="display:block;font-size:19px">' + esc(g.name) + '</span>' +
      '<span class="ta-muted ta-body-sm" style="display:block;margin-top:4px">' + plural(g.rows.length, 'exercise', 'exercises') + ' · goes into ' + esc(SECMAP[g.section].label.toLowerCase()) + ' · ' + (uses ? 'used in ' + plural(uses, 'session', 'sessions') : 'not used yet') + '</span></button>';
  }).join('');
  return '<div class="ta-entry" style="max-width:720px">' +
    pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, title: 'Groups', lead: 'A group is a set of exercises you reuse, like a warm-up. Change it once and every session that uses it changes too.' }) +
    sectionHTML({ id: 'groups-list', title: 'Your groups',
      actions: '<button class="ta-btn ta-btn--quiet" data-act="undo"' + (S.undoStack.length ? '' : ' disabled') + '>Undo</button><button class="ta-btn" data-act="group-new">New group</button>',
      body: cards || '<p class="ta-muted ta-body-sm" style="margin:0">No groups yet. Make one here, or open a session and save some of its exercises as a group.</p>' }) +
    '</div>';
}

/* Inside the sheet: one group, its exercises, and the sessions that use it. */
export function groupEditorHTML() {
  const d = db(), g = d.groups[sheet.gid], pp = ppLoad();
  if (!g || g.deleted) return '<p class="ta-body-sm">That group is not here any more.</p><button class="ta-btn" data-act="closesession">Close</button>';
  const used = {}; groupUses(d, g.id).forEach(u => { used[u.sessionId] = 1; });
  const ids = pp ? Object.keys(pp.sessions) : [];
  return '<div style="display:flex;gap:10px;align-items:center"><input class="ta-in" style="height:44px;font:500 20px/1.2 var(--f-display)" maxlength="40" data-g="name" value="' + esc(g.name) + '" aria-label="Group name"><button class="ta-btn" data-act="closesession">Done</button></div>' +
    '<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Goes into</div><div class="ta-lenses" style="flex-wrap:wrap">' + chipRow(SECTIONS.map(s => [s.k, s.label]), 'g-section', g.section) + '</div>' +
    '<div style="margin:18px 0 8px"><span style="font-weight:500">Exercises</span> <span class="ta-muted ta-body-sm">A change here changes every session that uses this group.</span></div>' +
    g.rows.map((r, i) => itemRowHTML(g.section, { id: r.id }, i, g.rows.length)).join('') +
    '<button class="ta-btn ta-btn--quiet" data-act="pickex" data-sec="' + g.section + '">Add exercise</button>' +
    '<div style="margin:22px 0 6px"><span style="font-weight:500">Used in</span> <span class="ta-muted ta-body-sm">Tap a session to add this group to it, or to take it out.</span></div>' +
    (ids.length ? '<div class="ta-lenses" style="flex-wrap:wrap">' + ids.map(id => '<button class="ta-lens" data-act="g-use" data-id="' + id + '" aria-pressed="' + !!used[id] + '">' + esc(pp.sessions[id].name) + '</button>').join('') + '</div>' : '<p class="ta-muted ta-body-sm" style="margin:0">Your plan has no sessions yet.</p>') +
    '<div style="margin-top:22px;border-top:1px solid var(--rule);padding-top:14px"><button class="ta-btn ta-btn--text" style="color:var(--danger)" data-act="g-delete">' + (sheet.confirmDelete ? 'Tap again to delete. Its exercises stay in your sessions.' : 'Delete group') + '</button></div>';
}

/* Inside the sheet: choose a saved group to add to one section of the open session. */
export function pickGroupHTML() {
  const sec = SECMAP[sheet.sec], list = sorted();
  return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">Add a group to ' + esc(sec.label.toLowerCase()) + '</h2><button class="ta-btn ta-btn--text" data-act="pickback">Back</button></div>' +
    (list.length ? '<div style="margin-top:12px">' + list.map(g => '<button class="ta-panel ta-group-card" data-act="g-add-here" data-id="' + g.id + '"><span style="font-weight:500">' + esc(g.name) + '</span><span class="ta-muted ta-body-sm" style="display:block;margin-top:2px">' + esc(g.rows.map(r => r.name).join(', ') || 'No exercises yet') + '</span></button>').join('') + '</div>'
      : '<p class="ta-muted ta-body-sm" style="margin:12px 0 0">No groups yet. Close this, then use Save exercises as a group, or make one from the Plan tab under Groups.</p>');
}

/* Inside the sheet: tick exercises of the open session, name them, save them as a group. */
export function selectRowsHTML() {
  const s = db().sessions[sheet.id], sel = sheet.sel || {};
  const rows = SECTION_KEYS.map(k => (s.sections[k] || []).map(r => '<button class="ta-lens ta-sel-row" data-act="sel-toggle" data-row="' + r.id + '" aria-pressed="' + !!sel[r.id] + '">' + esc(r.name) + ' <span class="ta-muted">' + esc(SECMAP[k].label) + '</span></button>').join('')).join('');
  return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">Save exercises as a group</h2><button class="ta-btn ta-btn--text" data-act="pickback">Back</button></div>' +
    '<p class="ta-muted ta-body-sm" style="margin:6px 0 12px">Choose the exercises, name the group, and it is ready to add to other sessions. These stay here, linked to it.</p>' +
    '<div class="ta-sel-list">' + (rows || '<p class="ta-muted ta-body-sm">This session has no exercises yet.</p>') + '</div>' +
    '<label class="ta-body-sm ta-muted" style="display:block;margin-top:14px">Name<input id="g-new-name" class="ta-in" maxlength="40" value="' + esc(sheet.selName || '') + '" placeholder="For example, Warm-up A"></label>' +
    '<button class="ta-btn ta-btn--block" style="margin-top:12px" data-act="sel-save">Save group</button>';
}
```

- [ ] **Step 4: Teach the session sheet about groups**

In `src/app/session-sheet.js`, add the imports:

```js
import { groupEditorHTML, pickGroupHTML, selectRowsHTML } from './groups-page.js';
import { sheetRow } from './plan-edit.js';
```

Add to the `sheet` object: `sel:null,selName:''`.

In `itemRowHTML`, the row may now come from a group. Replace the three lines added in Task D2:

```js
 var tg=sheetTarget(), s=sessionRecord(sheet.id), f=s&&findRow(s,it.id), base=f?f.row:null;
 if(!base) return '';
 var p=tg.week?rowForWeek(base,tg.week):base;
```

with:

```js
 var tg=sheetTarget(), at=sheetRow(tg,it.id);
 if(!at) return '';
 var base=at.base, p=at.row, inGroup=!!tg.gid;
 var up=inGroup?'g-rowup':'itemup', down=inGroup?'g-rowdown':'itemdown', rm=inGroup?'g-rowrm':'itemrm';
 var linkNote=at.group?'<div class="ta-muted ta-body-sm" style="margin-top:4px">Part of '+esc(at.group.name)+'. '+(tg.week?'A change for this week stays in this session.':'A change here changes every session that uses it.')+' <button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="g-edit" data-id="'+at.group.id+'">Open the group</button> <button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="g-detach" data-inst="'+base.group.inst+'">Detach</button></div>':'';
```

In the row's head, replace the three action names `data-act="itemup"`, `data-act="itemdown"` and `data-act="itemrm"` with `data-act="'+up+'"`, `data-act="'+down+'"` and `data-act="'+rm+'"`. In a group, `cxNote` is not shown: change `'</span></div>'+cxNote+weekNoteHTML(base,tg)+` to `'</span></div>'+(inGroup?'':cxNote)+linkNote+weekNoteHTML(base,tg)+`.

`cxr` is read from `p.customExerciseId`, which works for both.

In `sessionSheetHTML`, directly after `if(sheet.mode==='new') return wrap0+newSessionHTML()+wrap1;`, add:

```js
 if(sheet.gid){
  if(sheet.mode==='pick') return wrap0+pickerHTML()+wrap1;
  return wrap0+groupEditorHTML()+wrap1;
 }
```

After `if(sheet.mode==='custom'&&sheet.cx) return wrap0+customHTML()+wrap1;`, add:

```js
 if(sheet.mode==='pickgroup') return wrap0+pickGroupHTML()+wrap1;
 if(sheet.mode==='select') return wrap0+selectRowsHTML()+wrap1;
```

In the section loop, give each section its second button. Change:

```js
   '<button class="ta-btn ta-btn--quiet" data-act="pickex" data-sec="'+sec.k+'">Add exercise</button></div></div>';
```

to:

```js
   '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ta-btn ta-btn--quiet" data-act="pickex" data-sec="'+sec.k+'">Add exercise</button><button class="ta-btn ta-btn--text" data-act="pickgroup" data-sec="'+sec.k+'">Add a group</button></div></div></div>';
```

In the sheet's last row, beside Duplicate, add the save button. Change `<button class="ta-btn ta-btn--quiet" data-act="s-dup">Duplicate</button>` to:

```js
<button class="ta-btn ta-btn--quiet" data-act="s-dup">Duplicate</button><button class="ta-btn ta-btn--quiet" data-act="s-select">Save exercises as a group</button>
```

and add `flex-wrap:wrap` to that row's style.

- [ ] **Step 5: Write `src/app/actions/groups.js`**

```js
/* Groups: the library, the editor, and the group steps inside the session sheet. Each change is one undo step. */
import { S, ctx } from '../context.js';
import { change, db } from '../db.js';
import { toast } from '../html.js';
import { pushUndo } from '../plan-edit.js';
import { render } from '../router.js';
import { openSheet, sheet } from '../session-sheet.js';
import { customIdFor } from './custom.js';
import { addGroupToSessionIn, createGroupIn, deleteGroupIn, detachIn, editGroupIn, groupFromRowsIn, removeGroupFromSessionIn, rowFromDefaults } from '../../storage/groups.js';

const attr = (act, name) => act.getAttribute('data-' + name);
function openGroup(id) { sheet.gid = id; sheet.id = null; openSheet('group'); sheet.week = null; render(); }
function editGroup(fn) { pushUndo(); const r = change(t => editGroupIn(t, sheet.gid, fn)); if (!r.ok) { S.undoStack.pop(); toast(r.error); } return r; }

function newGroup() { pushUndo(); const r = change(t => createGroupIn(t, { name: 'New group', section: 'warmup' })); openGroup(r.group.id); }
function open(act) { openGroup(attr(act, 'id')); }
function section(act) { editGroup(g => { g.section = attr(act, 'v'); }); render(); }
function use(act) {
  const id = attr(act, 'id'), on = act.getAttribute('aria-pressed') !== 'true';
  pushUndo(); change(t => (on ? addGroupToSessionIn(t, sheet.gid, id) : removeGroupFromSessionIn(t, sheet.gid, id)));
  render();
}
function rowMove(act, a) {
  const id = attr(act, 'item');
  editGroup(g => { const i = g.rows.findIndex(r => r.id === id), j = i + (a === 'g-rowup' ? -1 : 1); if (i < 0 || j < 0 || j >= g.rows.length) return; const x = g.rows[i]; g.rows[i] = g.rows[j]; g.rows[j] = x; });
  render();
}
function rowRemove(act) { const id = attr(act, 'item'); editGroup(g => { g.rows = g.rows.filter(r => r.id !== id); }); render(); }
function del() {
  if (!sheet.confirmDelete) { sheet.confirmDelete = true; render(); return; }
  pushUndo(); change(t => deleteGroupIn(t, sheet.gid));
  sheet.open = false; sheet.gid = null; sheet.confirmDelete = false; render();
  toast('Group deleted. Its exercises stay in your sessions.');
}
function detach(act) { pushUndo(); change(t => detachIn(t, sheet.id, attr(act, 'inst'))); render(); toast('Detached. This session’s copy is now its own.'); }
function pickGroup(act) { sheet.sec = attr(act, 'sec'); sheet.mode = 'pickgroup'; S.sheetAnim = true; render(); }
function addHere(act) {
  const g = db().groups[attr(act, 'id')]; if (!g) return;
  pushUndo(); change(t => addGroupToSessionIn(t, g.id, sheet.id, sheet.sec));
  sheet.mode = 'edit'; S.sheetAnim = true; render(); toast(g.name + ' added.');
}
function select() { sheet.mode = 'select'; sheet.sel = {}; sheet.selName = ''; S.sheetAnim = true; render(); }
function selToggle(act) { const id = attr(act, 'row'); sheet.sel[id] = !sheet.sel[id]; render(); }
function selSave() {
  const ids = Object.keys(sheet.sel || {}).filter(k => sheet.sel[k]);
  pushUndo();
  const r = change(t => groupFromRowsIn(t, sheet.id, ids, sheet.selName));
  if (!r.ok) { S.undoStack.pop(); toast(r.error); return; }
  sheet.mode = 'edit'; S.sheetAnim = true; render(); toast('Saved as a group: ' + r.group.name + '.');
}

/* Called by the exercise picker when the sheet is editing a group. */
export function addExerciseToGroup(exerciseId, name) {
  const ex = exerciseId ? ctx.deps.exerciseIndex.byId[exerciseId] : null;
  const cx = ex ? null : customIdFor(name);
  pushUndo();
  change(t => editGroupIn(t, sheet.gid, g => { g.rows.push(rowFromDefaults(t.newId('gr'), ex, name, cx)); }));
}
/* change event from the group's name box */
export function onGroupChange(el) { const r = editGroup(g => { g.name = el.value; }); if (!r.ok) el.value = (db().groups[sheet.gid] || {}).name || ''; render(); }

export const actions = { 'group-new': newGroup, 'group-open': open, 'g-edit': open, 'g-section': section, 'g-use': use, 'g-rowup': rowMove, 'g-rowdown': rowMove, 'g-rowrm': rowRemove,
  'g-delete': del, 'g-detach': detach, 'pickgroup': pickGroup, 'g-add-here': addHere, 's-select': select, 'sel-toggle': selToggle, 'sel-save': selSave };
```

- [ ] **Step 6: Route the existing sheet actions**

In `src/app/actions/rows.js`, row edits now go through `editSheetRow`. Replace the `edit` helper from Task D2 and its import:

```js
import { editSheetRow, sheetRow } from '../plan-edit.js';
```

```js
const edit = (rowId, fn) => { editSheetRow(sheetTarget(), rowId, fn, false); render(); };
```

In `onRowChange`, replace the two lines from Task D2 that find the row with:

```js
  const at = sheetRow(sheetTarget(), id); if (!at) return;
  const f = { row: at.row };
```

In `swap`, replace `const s = ctx.store.db.sessions[sheet.id], f = findRow(s, act.dataset.row); sheet.sec = f ? f.section : 'main';` with:

```js
  const at = sheetRow(sheetTarget(), act.dataset.row); sheet.sec = at ? at.section : 'main';
```

Remove imports that are no longer used in that file (`editRow`, `findRow`, `rowForWeek`).

In `src/app/actions/session.js`, add the imports:

```js
import { editSheetRow, removeSheetRow, sheetRow } from '../plan-edit.js';
import { sheetTarget } from '../session-sheet.js';
import { addExerciseToGroup } from './groups.js';
```

In `act1` (`opensession`) and `act3` (`addsession`), add `sheet.gid=null;` before `openSheet(…)`. In `act2` (`closesession`), add `sheet.gid=null;`.

In `act6`, a linked row is removed through records, so its copy is detached first. Add at the top of the function, before the `mutate` call:

```js
    if(a==='itemrm'){ var at6=sheetRow({gid:null,sessionId:sid2,week:null},iid); if(at6&&at6.group){ var out6=removeSheetRow(sid2,iid); render(); toast('Detached from '+out6.detached+', so only this session changed.'); return; } }
```

(`var iid=act.dataset.item, sid2=sheet.id;` is the function's existing first line; put the new line directly after it.)

In `act8` (`pickback`), change `sheet.mode='edit';` to `sheet.mode=sheet.gid?'group':'edit';`.

In `act11`, replace the swap branch's `editSession(sheet.id,function(s){ var f=findRow(s,rowId); if(!f) return; … });` call with:

```js
     var outSwap=editSheetRow(sheetTarget(),rowId,function(r){
      if(exid){ r.exerciseId=exid; r.customExerciseId=null; r.name=nm; }
      else { r.exerciseId=null; r.customExerciseId=customIdFor(nm); r.name=nm; } },true);
     sheet.mode=sheet.gid?'group':'edit'; S.sheetAnim=true; render(); toast('Swapped to '+nm+'.'+(outSwap.detached?' Detached from '+outSwap.detached+', so only this session changed.':'')); return;
```

and directly after the swap branch, before `var sid3=sheet.id, sec3=sheet.sec;`, add the group branch:

```js
    if(sheet.gid){ addExerciseToGroup(exid,nm); sheet.mode='group'; S.sheetAnim=true; render(); toast((nm||'Exercise')+' added.'); return; }
```

Inside a group, swapping an exercise is a change to the group, so it reaches every session. `editSheetRow` handles that: when `target.gid` is set it always edits the group.

- [ ] **Step 7: Wire the page, the actions and the events**

In `src/app/router.js`:

```js
import { groupsHTML } from './groups-page.js';
```

In `route()`: `if(hash==='groups') return {view:'groups'};`. In `render()`, after the `goals` branch:

```js
 } else if(S.current.view==='groups'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+groupsHTML()+'</div>';
```

In `src/app/start.js`:

```js
import { actions as groupActions, onGroupChange } from './actions/groups.js';
```

Add `groupActions` to `ACTIONS`. In the `change` listener, after the goals line added in Task A4:

```js
  if(t.dataset.g){ onGroupChange(t); return; }
```

In the `input` listener:

```js
  if(e.target.id==='g-new-name'){ sheet.selName=e.target.value; return; }
```

In the `keydown` listener's Escape branch, replace the `sheet.open` line with:

```js
   if(sheet.open){ if(sheet.mode==='pick'||sheet.mode==='custom'||sheet.mode==='pickgroup'||sheet.mode==='select'){ sheet.mode=sheet.gid?'group':'edit'; sheet.swap=null; sheet.cx=null; } else { sheet.open=false; sheet.gid=null; } render(); return; }
```

In `src/app/overview.js`, add the Groups section to the third column:

```js
import { live } from '../storage/records.js';
```

```js
function groupsSection(d) {
  const n = live(d.groups).length;
  return sectionHTML({ id: 'groups', title: 'Groups',
    desc: n ? plural(n, 'saved group', 'saved groups') + '. Add one to any session in a tap.' : 'Save a set of exercises you reuse, like a warm-up, and add it to any session in a tap.',
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="groups">Open groups</button>' });
}
```

and change the third column to `baselineSection() + progressSection(pp) + groupsSection(d)`.

Append to `src/styles/app.css`:

```css
/* ============ GROUPS ============ */
.ta-group-card{appearance:none;display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin-bottom:10px;padding:12px 14px;border-radius:8px;min-height:44px}
.ta-sel-list{display:flex;flex-direction:column;gap:8px}
.ta-sel-row{height:auto;min-height:44px;border-radius:var(--radius-md);justify-content:space-between;display:flex;align-items:center;gap:10px;white-space:normal;text-align:left}
```

Run: `npm test` → ALL PASS.

- [ ] **Step 8: Commit**

```bash
git add src/app/groups-page.js src/app/actions/groups.js src/app/session-sheet.js src/app/actions/session.js src/app/actions/rows.js src/app/plan-edit.js src/app/overview.js src/app/router.js src/app/start.js src/styles/app.css tests/legacy
git commit -m "Groups on screen: a library, an editor, and linked rows in the session sheet"
```

---

### Task D5: Starting a season, in records

**Goal:** A tested function that starts a new season and a fresh block, and keeps the old season, its goals, its blocks and every log.

**Files:**
- Modify: `src/storage/seasons.js`, `tests/unit/seasons.test.js`
- Modify: `src/storage/legacy-keys.js`, `tests/unit/legacy-keys.test.js`
- Modify: `src/app/actions/block-review.js`, `src/app/block-review.js`

**Acceptance Criteria:**
- [ ] `startSeasonIn` ends the current season and block, creates a season and a block numbered one higher, moves the sessions to the new block, creates ranked goals for the new season, and puts the new goals first in the plan's plates
- [ ] The old season's goals and blocks, and every log, are untouched
- [ ] It refuses an empty name, a date that is not a real day, and a block length outside 1 to 26 weeks
- [ ] The new block carries the old block's layout and deload marks
- [ ] When the old screens start a new block, the old block gets an end time and the new one carries the deload marks. A rebuild from plates clears them

**Verify:** `npx vitest run tests/unit/seasons.test.js tests/unit/legacy-keys.test.js` → all pass. `npm test` → ALL PASS.

**Steps:**

- [ ] **Step 1: Add the failing tests**

Append to `tests/unit/seasons.test.js`:

```js
import { startSeasonIn } from '../../src/storage/seasons.js';
import { live } from '../../src/storage/records.js';
import { currentBlock, currentPlan, currentSeason, seasonGoals, pastSeasons, seasonBlocks } from '../../src/storage/plan-queries.js';

function planDb() {
  const db = db1();
  db.athletes.a = rec('a', {});
  db.plans.p = rec('p', { athleteId: 'a', plates: ['204', '115', '203'], committed: true, mode: 'week', perWeek: null, seasonId: 's', blockId: 'b' });
  db.goals.g.plate = '204';
  db.goals.g2 = rec('g2', { seasonId: 's', plate: '203', rank: 2, target: 'Touch my toes', date: null });
  db.blocks.b = rec('b', { seasonId: 's', number: 1, weeks: 8, startedAt: '2026-09-28T10:00:00.000Z', days: { 0: ['s1'], 3: ['s2'] }, tray: ['s3'], cycle: [], cursor: 0, weekKinds: { 4: 'deload' } });
  for (const id of ['s1', 's2', 's3']) db.sessions[id] = rec(id, { blockId: 'b', order: 0, name: id, sections: {} });
  db.logs.l1 = rec('l1', { blockNumber: 1, sets: [] });
  return db;
}
const WHY = no => ['203', '204', '209', '212'].indexOf(no) > -1;
const opts = extra => Object.assign({ name: 'Spring', goals: ['209', '204'], targetDate: '2027-03-01', weeks: 6, isGoalPlate: WHY }, extra || {});

describe('starting a new season', () => {
  it('ends the old season and block, and starts a new season with a fresh block', () => {
    const t = tools(planDb());
    const r = startSeasonIn(t, opts());
    expect(r.ok).toBe(true);
    expect(t.db.seasons.s.endedAt).toBe('later'); expect(t.db.blocks.b.endedAt).toBe('later');
    const season = currentSeason(t.db), block = currentBlock(t.db);
    expect(season).toMatchObject({ name: 'Spring', targetDate: '2027-03-01', startedAt: 'later', endedAt: null, planId: 'p' });
    expect(block).toMatchObject({ seasonId: season.id, number: 2, weeks: 6, startedAt: 'later', days: { 0: ['s1'], 3: ['s2'] }, tray: ['s3'], cursor: 0, weekKinds: { 4: 'deload' } });
  });
  it('moves the sessions to the new block and keeps every log', () => {
    const t = tools(planDb()); startSeasonIn(t, opts());
    const block = currentBlock(t.db);
    expect(live(t.db.sessions).every(s => s.blockId === block.id)).toBe(true);
    expect(live(t.db.logs).map(l => l.id)).toEqual(['l1']); expect(t.db.logs.l1.updatedAt).toBe('a');
  });
  it('gives the new season its ranked goals and leaves the old season\'s goals as they were', () => {
    const t = tools(planDb()); startSeasonIn(t, opts());
    const season = currentSeason(t.db);
    expect(seasonGoals(t.db, season.id).map(g => g.plate + ':' + g.rank)).toEqual(['209:1', '204:2']);
    expect(seasonGoals(t.db, 's').map(g => g.plate)).toEqual(['204', '203']);
    expect(t.db.goals.g2.target).toBe('Touch my toes');
  });
  it('puts the new goals first in the plan, in order, and keeps the plates that are not goals', () => {
    const t = tools(planDb()); startSeasonIn(t, opts());
    expect(currentPlan(t.db).plates).toEqual(['209', '204', '115']);
  });
  it('the old season and its block are still there to look back on', () => {
    const t = tools(planDb()); startSeasonIn(t, opts());
    expect(pastSeasons(t.db).map(s => s.id)).toEqual(['s']);
    expect(seasonBlocks(t.db, 's').map(b => b.number)).toEqual([1]);
  });
  it('drops goals that are not goal plates or are listed twice, and allows none', () => {
    const t = tools(planDb());
    startSeasonIn(t, opts({ goals: ['209', '115', '209'] }));
    expect(seasonGoals(t.db, currentSeason(t.db).id).map(g => g.plate)).toEqual(['209']);
    const t2 = tools(planDb());
    expect(startSeasonIn(t2, opts({ goals: [] })).ok).toBe(true);
    expect(currentPlan(t2.db).plates).toEqual(['115']);
  });
  it('refuses an empty name, a date that is not a real day, and a block outside 1 to 26 weeks', () => {
    const t = tools(planDb());
    expect(startSeasonIn(t, opts({ name: ' ' }))).toEqual({ ok: false, error: 'A season needs a name.' });
    expect(startSeasonIn(t, opts({ targetDate: 'spring' })).error).toBe('That date is not a real day.');
    expect(startSeasonIn(t, opts({ weeks: 0 })).error).toBe('A block is between 1 and 26 weeks.');
    expect(startSeasonIn(t, opts({ weeks: 27 })).ok).toBe(false);
    expect(t.touched).toEqual([]); expect(live(t.db.seasons).length).toBe(1);
  });
  it('needs a saved plan', () => {
    expect(startSeasonIn(tools(db1()), opts())).toEqual({ ok: false, error: 'Save a plan first.' });
  });
});
```

Append to `tests/unit/legacy-keys.test.js`:

```js
describe('a new block started through the old interface', () => {
  it('ends the old block and carries its deload marks', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const first = live(db.blocks)[0];
    db.blocks[first.id] = Object.assign({}, first, { weekKinds: { 4: 'deload' } });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(Object.assign({}, pp, { block: 2, createdAt: '2026-11-23T13:00:00.000Z' })), ctx);
    const blocks = live(db.blocks).sort((a, b) => a.number - b.number);
    expect(blocks.map(b => b.number)).toEqual([1, 2]);
    expect(blocks[0].endedAt).toBe('2026-10-01T10:00:00.000Z');
    expect(blocks[1].weekKinds).toEqual({ 4: 'deload' });
    expect(blocks[1].endedAt === undefined || blocks[1].endedAt === null).toBe(true);
  });
});
```

Run both files → the new tests FAIL.

- [ ] **Step 2: Add `startSeasonIn` to `src/storage/seasons.js`**

Change the imports and append the function:

```js
import { addRecord, patchRecord } from './records.js';
import { blockSessions, currentBlock, currentPlan, currentSeason } from './plan-queries.js';
```

```js
/* Start a new season: new ranked goals, a date to aim for, and a fresh block with the same sessions.
   The old season, its goals, its blocks and every log stay as history.
   o = { name, goals: plate numbers in rank order, targetDate, weeks, isGoalPlate(no) } */
export function startSeasonIn(t, o) {
  const plan = currentPlan(t.db), old = currentSeason(t.db), block = currentBlock(t.db);
  if (!plan || !old || !block) return { ok: false, error: 'Save a plan first.' };
  const name = String(o.name || '').trim().slice(0, 60);
  if (!name) return { ok: false, error: 'A season needs a name.' };
  const targetDate = dayOrNull(o.targetDate);
  if (targetDate !== null && !isDay(targetDate)) return { ok: false, error: BAD_DAY };
  const weeks = Math.round(+o.weeks);
  if (!(weeks >= 1 && weeks <= 26)) return { ok: false, error: 'A block is between 1 and 26 weeks.' };
  const goals = [];
  (o.goals || []).forEach(no => { no = String(no); if (o.isGoalPlate(no) && goals.indexOf(no) < 0) goals.push(no); });

  const now = t.now();
  patchRecord(t, 'seasons', old.id, { endedAt: now });
  patchRecord(t, 'blocks', block.id, { endedAt: now });
  const season = addRecord(t, 'seasons', { id: t.newId('season'), planId: plan.id, name, startedAt: now, endedAt: null, targetDate });
  goals.forEach((no, i) => addRecord(t, 'goals', { id: t.newId('goal'), seasonId: season.id, plate: no, rank: i + 1, target: null, date: null }));
  const next = addRecord(t, 'blocks', { id: t.newId('block'), seasonId: season.id, number: block.number + 1, startedAt: now, weeks,
    days: block.days, tray: block.tray || [], cycle: block.cycle || [], cursor: 0, weekKinds: block.weekKinds || {} });
  blockSessions(t.db, block.id).forEach(s => patchRecord(t, 'sessions', s.id, { blockId: next.id }));
  patchRecord(t, 'plans', plan.id, { seasonId: season.id, blockId: next.id, plates: goals.concat(plan.plates.filter(no => !o.isGoalPlate(no))) });
  return { ok: true, season, block: next };
}
```

- [ ] **Step 3: End the old block when the old screens start a new one**

In `src/storage/legacy-keys.js`, in `writeLegacy`'s `ta2-practice-plan` branch, replace:

```js
    else {
      b = makeRecord(Object.assign({ id: ctx.newId('block'), seasonId: p.seasonId, number }, layout), now);
      db.blocks[b.id] = b; ctx.touch('blocks', b.id);
    }
```

with:

```js
    else {
      const prev = b && !b.deleted ? b : null;
      if (prev) change(db, ctx, 'blocks', prev, { endedAt: now });
      b = makeRecord(Object.assign({ id: ctx.newId('block'), seasonId: p.seasonId, number, weekKinds: prev && prev.weekKinds ? prev.weekKinds : {} }, layout), now);
      db.blocks[b.id] = b; ctx.touch('blocks', b.id);
    }
```

- [ ] **Step 4: A rebuild starts clean, and the keep option says what carries over**

In `src/app/actions/block-review.js`, add the imports:

```js
import { change } from '../db.js';
import { currentBlock } from '../../storage/plan-queries.js';
import { patchRecord } from '../../storage/records.js';
```

In `act1` (`replan-rebuild`), directly after `savePractice(np);`, add:

```js
    change(function(t){ var nb=currentBlock(t.db); if(nb) patchRecord(t,'blocks',nb.id,{weekKinds:{}}); });
```

A rebuild replaces the sessions, so the old single-week changes are gone with them, and the deload marks go too.

In `src/app/block-review.js`, in `replanPromptHTML`, change the "Keep my sessions" body text to:

```js
'Start block '+(blk+1)+' with your sessions exactly as you edited them, including single-week changes and deload weeks.'
```

Run: `npx vitest run tests/unit/seasons.test.js tests/unit/legacy-keys.test.js` → all pass. Run: `npm test` → ALL PASS. If `t08-block-review.js` checks the exact "Keep my sessions" sentence, update that check to the new sentence.

- [ ] **Step 5: Commit**

```bash
git add src/storage/seasons.js tests/unit/seasons.test.js src/storage/legacy-keys.js tests/unit/legacy-keys.test.js src/app/actions/block-review.js src/app/block-review.js tests/legacy/t08-block-review.js
git commit -m "Seasons in records: start a new season and block, keep the old one as history"
```

---

### Task D6: Starting a season, and looking back, on screen

**Goal:** "Start a new season" and "Past seasons" under the overview.

**Files:**
- Create: `src/app/seasons-page.js`
- Create: `src/app/actions/seasons.js`
- Create: `tests/legacy/t23-seasons.js`
- Modify: `src/app/overview.js`, `src/app/router.js`, `src/app/start.js`, `src/styles/app.css`
- Modify: `tests/legacy/t16-overview.js`, `tests/legacy/t17-sections.js`

**Acceptance Criteria:**
- [ ] The overview's season section links to "Start a new season", and to "Past seasons" once there is one
- [ ] The new-season view starts from the current goals and lets you rank, remove and add goals, name the season, set a date to aim for, and set the first block's length with a stepper
- [ ] Starting it lands on the overview, which shows the new season, block one higher at week 1, and the new goals
- [ ] Sessions, logs, baseline results and groups are all still there
- [ ] Past seasons lists each old season with its dates, goals and blocks, read-only
- [ ] Leaving the new-season view without starting changes nothing

**Verify:** `npm test` → ALL PASS, including `t23-seasons.js`

**Steps:**

- [ ] **Step 1: Write the failing suite**

Create `tests/legacy/t23-seasons.js`:

```js
/* A new season starts fresh goals and a fresh block, and the old one stays as history. */
const {boot,ok,$,$$,has,click,change,txt,toastT,go,PP,PLANNOS,handPlan,finish}=require('./harness.js');
const D=w=>w.__ta.store.db;
const liveOf=(w,c)=>Object.values(D(w)[c]).filter(r=>!r.deleted);
const sec=(w,id)=>{const el=$(w,'#sec-'+id);return el?el.textContent:'';};

let w=boot(handPlan(),'today');
click(w,'[data-act="startsession"]');while(!/That is the session/.test(txt(w))) click(w,'[data-act="gymdone"]');click(w,'[data-act="gymfinish"]');
go(w,'plan');
ok('the season section offers a new season, and no past seasons yet',has(w,'#sec-season [data-nav="season-new"]')&&!has(w,'#sec-season [data-nav="seasons"]'));
click(w,'#sec-season [data-nav="season-new"]');
ok('one tap reaches it, under the Plan tab, with a way back',w.location.hash==='#season-new'&&/Start a new season/.test(txt(w))&&has(w,'#app .ta-back[data-nav="plan"]'));
ok('it says what stays',/Everything you have logged stays/.test(txt(w)));
ok('it starts from a suggested name and the current goals',$(w,'[data-ns="name"]').value==='Season 2'&&$$(w,'.ta-ns-goal').length===1);
ok('the first block starts at the current length',$(w,'[data-ns-v="weeks"]').textContent==='8');

// leaving changes nothing
click(w,'#app .ta-back[data-nav="plan"]');
ok('leaving without starting changes nothing',liveOf(w,'seasons').length===1&&PP(w).block===1);
go(w,'season-new');

// fill it in
change(w,'[data-ns="name"]','');click(w,'[data-act="season-start"]');
ok('it will not start without a name',/A season needs a name/.test(toastT(w))&&liveOf(w,'seasons').length===1);
change(w,'[data-ns="name"]','Spring');change(w,'[data-ns="targetDate"]','2027-03-01');
const firstGoal=$(w,'.ta-ns-goal .ta-goal-name').textContent;
click(w,'[data-act="ns-add"]');
ok('a goal can be added',$$(w,'.ta-ns-goal').length===2);
click(w,$$(w,'[data-act="ns-up"]')[1]);
ok('and ranked',$$(w,'.ta-ns-goal .ta-goal-name')[1].textContent===firstGoal);
click(w,'[data-act="ns-weeks-dec"]');click(w,'[data-act="ns-weeks-dec"]');
ok('the block length moves with a stepper',$(w,'[data-ns-v="weeks"]').textContent==='6');
const oldSeason=liveOf(w,'seasons')[0].id, sessionsBefore=Object.keys(PP(w).sessions).join();
click(w,'[data-act="season-start"]');

// what changed
const seasons=liveOf(w,'seasons'), cur=seasons.find(s=>s.id!==oldSeason), plan=liveOf(w,'plans')[0], blk=D(w).blocks[plan.blockId];
ok('starting lands on the overview and says so',w.location.hash==='#plan'&&/Spring has started/.test(toastT(w)));
ok('there are two seasons, and the old one has an end',seasons.length===2&&!!D(w).seasons[oldSeason].endedAt&&cur.name==='Spring'&&cur.targetDate==='2027-03-01');
ok('the plan is on the new season and a new block',plan.seasonId===cur.id&&blk.number===2&&blk.weeks===6&&blk.seasonId===cur.id);
ok('the overview shows it',/Spring/.test(sec(w,'season'))&&/Block 2 · week 1 of 6/.test(txt(w))&&$$(w,'.ta-ov-goals li').length===2&&$$(w,'#sec-blocks .ta-ov-week').length===6);
ok('the new goals come first in the plan, in the new order',PLANNOS(w).length===2&&$$(w,'.ta-ov-goals .ta-ov-goal')[1].textContent===firstGoal);
ok('the sessions carried over',Object.keys(PP(w).sessions).join()===sessionsBefore&&PP(w).block===2);
ok('the log is kept',PP(w).log.length===1&&/1 session logged since/.test(sec(w,'progress')));
ok('this block has nothing logged yet',/0 sessions logged/.test(sec(w,'blocks')));
go(w,'today');
ok('Today carries on with the same sessions, in week 1',/week 1 of 6/.test(txt(w))&&has(w,'[data-act="startsession"]'));

// past seasons
go(w,'plan');
ok('the overview now links to past seasons',/Past seasons \(1\)/.test(sec(w,'season')));
click(w,'#sec-season [data-nav="seasons"]');
const P=txt(w);
ok('past seasons lists the old season with its goals and its block',w.location.hash==='#seasons'&&/Season 1/.test(P)&&new RegExp(firstGoal.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(P)&&/Block 1/.test(P)&&/1 session logged/.test(P));
ok('it is read-only and has a way back',$$(w,'#app .ta-entry input').length===0&&has(w,'#app .ta-back[data-nav="plan"]'));

// a backup carries the history
click(w,'#app .ta-back[data-nav="plan"]');click(w,'[data-act="opendata"]');click(w,'[data-act="export-copy"]');
const B=JSON.parse($(w,'#backup-text').value);
ok('a backup carries both seasons and both blocks',Object.keys(B.db.seasons).length===2&&Object.keys(B.db.blocks).length===2);

let n=boot(null,'season-new');
ok('with no saved plan it says to save one first',/Save a plan first/.test(txt(n)));
ok('no em dashes',!/\u2014/.test(txt(w)+P));
finish([w,n]);
```

In `tests/legacy/t16-overview.js`, add `['season-new',/Start a new season/]` to the "one tap to every part" list. In `tests/legacy/t17-sections.js`, add `'season-new'` and `'seasons'` to `PAGES` and to the "links back to the plan" list.

`handPlan` has one goal plate (`204`), so the view starts with one goal.

Run: `npm run test:legacy` → `t23-seasons.js` FAILS at its first check.

- [ ] **Step 2: Write `src/app/seasons-page.js`**

```js
/* Seasons, one level under the plan overview: starting a new one, and looking back at old ones. */
import { S } from './context.js';
import { db } from './db.js';
import { isCommitted } from './data-access.js';
import { needsPlanHTML } from './goals-page.js';
import { esc, pgDate } from './html.js';
import { pageHeadHTML, sectionHTML } from './section.js';
import { PLATES, byNo } from '../data/atlas.js';
import { rankWeights } from '../engine/plan-builder.js';
import { blockLogs, currentBlock, currentSeason, pastSeasons, seasonBlocks, seasonGoals } from '../storage/plan-queries.js';
import { live } from '../storage/records.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/* What is being filled in. Made when the view opens, thrown away when a season starts. */
export function newSeasonDraft() {
  const d = db(), season = currentSeason(d), block = currentBlock(d);
  if (!S.newSeason) S.newSeason = { name: 'Season ' + (live(d.seasons).length + 1), targetDate: '', weeks: block ? block.weeks : 8,
    goals: season ? seasonGoals(d, season.id).map(g => g.plate) : [] };
  return S.newSeason;
}

export function seasonNewHTML() {
  const d = db();
  if (!isCommitted() || !currentSeason(d)) return needsPlanHTML('Start a new season');
  const ns = newSeasonDraft(), n = ns.goals.length, ws = rankWeights(Math.min(5, n));
  const rows = ns.goals.map((no, i) => {
    const p = byNo[no], name = p ? p.name : 'Goal';
    return '<div class="ta-panel ta-goal-row ta-ns-goal"><div class="ta-goal-row__head"><span class="ta-display ta-goal-rank">' + (i + 1) + '</span>' +
      '<span class="ta-goal-title"><span class="ta-goal-name" style="font-weight:500">' + esc(name) + '</span><span class="ta-muted ta-body-sm" style="display:block">' + (i < 5 ? Math.round(ws[i] * 100) + '% of the plan' : 'Not counted. The first five count.') + '</span></span>' +
      '<span class="ta-goal-btns">' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ns-up" data-no="' + no + '" aria-label="Rank ' + esc(name) + ' higher"' + (i === 0 ? ' disabled' : '') + '>\u2191</button>' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ns-down" data-no="' + no + '" aria-label="Rank ' + esc(name) + ' lower"' + (i === n - 1 ? ' disabled' : '') + '>\u2193</button>' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ns-rm" data-no="' + no + '" aria-label="Remove ' + esc(name) + '">\u00d7</button></span></div></div>';
  }).join('');
  const spare = PLATES.filter(p => p.group === 'why' && ns.goals.indexOf(p.no) < 0);
  return '<div class="ta-entry" style="max-width:720px">' +
    pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, title: 'Start a new season', lead: 'A new season has its own goals and begins a fresh block. Everything you have logged stays, and this season moves to Past seasons.' }) +
    sectionHTML({ id: 'ns-season', title: 'The season',
      body: '<div class="ta-goal-fields"><label class="ta-body-sm ta-muted">Name<input class="ta-in" maxlength="60" data-ns="name" value="' + esc(ns.name) + '"></label>' +
        '<label class="ta-body-sm ta-muted">Aiming for (optional)<input class="ta-in" type="date" data-ns="targetDate" value="' + esc(ns.targetDate) + '"></label></div>' }) +
    sectionHTML({ id: 'ns-goals', title: 'Goals, in order', desc: n ? 'These start from your current goals. Change them to fit the new season. The first five count.' : 'No goals chosen. The review uses general fitness until you pick one.',
      body: rows + (spare.length ? '<div class="ta-body-sm ta-muted" style="margin:12px 0 6px">Add a goal</div><div class="ta-lenses" style="flex-wrap:wrap">' + spare.map(p => '<button class="ta-lens" style="min-height:44px" data-act="ns-add" data-no="' + p.no + '">' + esc(p.name) + '</button>').join('') + '</div>' : '') }) +
    sectionHTML({ id: 'ns-block', title: 'The first block', desc: 'Your sessions carry over as they are, including single-week changes and deload weeks. You can change them after.',
      body: '<div class="ta-body-sm ta-muted" style="margin-bottom:6px">Weeks</div><div class="ta-rx-step"><button class="ta-btn ta-btn--quiet ta-mini-btn" style="min-width:44px;min-height:44px" data-act="ns-weeks-dec" aria-label="One week fewer"' + (ns.weeks <= 1 ? ' disabled' : '') + '>\u2212</button>' +
        '<span class="ta-data" data-ns-v="weeks" aria-live="polite" style="min-width:40px;text-align:center">' + ns.weeks + '</span>' +
        '<button class="ta-btn ta-btn--quiet ta-mini-btn" style="min-width:44px;min-height:44px" data-act="ns-weeks-inc" aria-label="One week more"' + (ns.weeks >= 26 ? ' disabled' : '') + '>+</button></div>' }) +
    '<div style="margin-top:28px"><button class="ta-btn ta-btn--commit ta-btn--block" style="min-height:52px" data-act="season-start">Start the season</button></div>' +
    '</div>';
}

export function seasonsHTML() {
  const d = db();
  if (!isCommitted() || !currentSeason(d)) return needsPlanHTML('Past seasons');
  const list = pastSeasons(d);
  const body = list.map(s => {
    const goals = seasonGoals(d, s.id).map((g, i) => (i + 1) + '. ' + (byNo[g.plate] ? byNo[g.plate].name : 'Goal')), blocks = seasonBlocks(d, s.id);
    return sectionHTML({ id: 'season-' + s.id, title: s.name, desc: pgDate(s.startedAt) + ' to ' + (s.endedAt ? pgDate(s.endedAt) : 'now') + '.',
      body: '<div class="ta-body-sm">' + (goals.length ? esc(goals.join(' · ')) : 'No goals were chosen.') + '</div>' +
        blocks.map(b => { const n = blockLogs(d, b.number).length; return '<div class="ta-ov-row"><span>Block ' + b.number + '</span><span class="ta-data ta-body-sm">' + plural(b.weeks, 'week', 'weeks') + '</span><span class="ta-muted ta-body-sm">' + plural(n, 'session', 'sessions') + ' logged</span></div>'; }).join('') });
  }).join('');
  return '<div class="ta-entry" style="max-width:720px">' +
    pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, title: 'Past seasons', lead: 'What each season aimed at and what was logged in it. Your full history of lifts and tests is in Your progress.' }) +
    (body || sectionHTML({ id: 'seasons-none', title: 'None yet', desc: 'When you start a new season, the one before it shows up here.' })) +
    '</div>';
}
```

- [ ] **Step 3: Write `src/app/actions/seasons.js`**

```js
/* Starting a new season. Nothing is saved until Start the season. */
import { S, ctx } from '../context.js';
import { change } from '../db.js';
import { loadPlan } from '../data-access.js';
import { toast } from '../html.js';
import { render } from '../router.js';
import { newSeasonDraft } from '../seasons-page.js';
import { startSeasonIn } from '../../storage/seasons.js';

const no = act => act.getAttribute('data-no');
function add(act) { const ns = newSeasonDraft(); if (ns.goals.indexOf(no(act)) < 0) ns.goals.push(no(act)); render(); }
function remove(act) { const ns = newSeasonDraft(); ns.goals = ns.goals.filter(x => x !== no(act)); render(); }
function move(act, a) {
  const ns = newSeasonDraft(), i = ns.goals.indexOf(no(act)), j = i + (a === 'ns-up' ? -1 : 1);
  if (i < 0 || j < 0 || j >= ns.goals.length) return;
  const x = ns.goals[i]; ns.goals[i] = ns.goals[j]; ns.goals[j] = x; render();
}
function weeks(act, a) { const ns = newSeasonDraft(); ns.weeks = Math.max(1, Math.min(26, ns.weeks + (a === 'ns-weeks-inc' ? 1 : -1))); render(); }
function start() {
  const ns = newSeasonDraft();
  const r = change(t => startSeasonIn(t, { name: ns.name, goals: ns.goals, targetDate: ns.targetDate, weeks: ns.weeks, isGoalPlate: ctx.deps.isGoalPlate }));
  if (!r.ok) { toast(r.error); return; }
  S.newSeason = null; S.undoStack = []; S.PLAN = loadPlan(); S.sessionBackCached = null; S.boardWeek = null;
  location.hash = 'plan'; render(); toast(r.season.name + ' has started. Block ' + r.block.number + ' begins today.');
}

export const actions = { 'ns-add': add, 'ns-rm': remove, 'ns-up': move, 'ns-down': move, 'ns-weeks-inc': weeks, 'ns-weeks-dec': weeks, 'season-start': start };

/* change events from the name and date boxes */
export function onSeasonDraftChange(el) { newSeasonDraft()[el.dataset.ns] = el.value; }
```

Starting a season clears the undo steps, because undo covers the plan, blocks and sessions but not seasons or goals, and half an undo would leave them out of step.

- [ ] **Step 4: Wire it in**

In `src/app/router.js`:

```js
import { seasonNewHTML, seasonsHTML } from './seasons-page.js';
```

In `route()`:

```js
 if(hash==='season-new') return {view:'season-new'};
 if(hash==='seasons') return {view:'seasons'};
```

In `render()`, after the `groups` branch:

```js
 } else if(S.current.view==='season-new'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+seasonNewHTML()+'</div>';
 } else if(S.current.view==='seasons'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+seasonsHTML()+'</div>';
```

In `src/app/start.js`:

```js
import { actions as seasonActions, onSeasonDraftChange } from './actions/seasons.js';
```

Add `seasonActions` to `ACTIONS`. Add `S.newSeason=null;` beside the other initial values. In the `change` listener, after the groups line:

```js
  if(t.dataset.ns){ onSeasonDraftChange(t); return; }
```

In the click listener's `data-nav` branch, a draft that was left behind is thrown away. Change `S.startMode=null;` to `S.startMode=null; if(nav.dataset.nav!=='season-new') S.newSeason=null;`.

In `src/app/overview.js`, add `pastSeasons` to the import from `../storage/plan-queries.js`, and in `seasonSection` change `body: list });` to:

```js
    body: list + '<p class="ta-ov-links"><button class="ta-btn ta-btn--text" data-nav="season-new">Start a new season</button>' +
      (pastSeasons(d).length ? '<button class="ta-btn ta-btn--text" data-nav="seasons">Past seasons (' + pastSeasons(d).length + ')</button>' : '') + '</p>' });
```

Append to `src/styles/app.css`:

```css
.ta-ov-links{display:flex;gap:16px;flex-wrap:wrap;margin:10px 0 0}
.ta-ov-links .ta-btn{min-height:44px;padding:0}
```

Run: `npm test` → ALL PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/seasons-page.js src/app/actions/seasons.js src/app/overview.js src/app/router.js src/app/start.js src/styles/app.css tests/legacy
git commit -m "Seasons on screen: start a new season from the overview, and look back at past ones"
```
