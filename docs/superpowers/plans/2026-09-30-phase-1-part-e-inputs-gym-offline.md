# Phase 1, Part E: Structured inputs, gym mode, settings, offline

> Part of [Phase 1: Foundation](2026-09-30-phase-1-foundation.md). Read the index first. Parts A to D must be complete.

**Goal of this part:** no planner field that holds a number or a choice is free text, gym mode records what the loop needs in one tap, the person can see and change their settings and where their data lives, and the app works with no signal.

**State of the code in this part.** None of this part was run during planning. Every task below is test-first: write the checks, watch them fail, then make them pass. The code shown is the intended implementation. Where running it shows a mistake, fix the code, not the check, unless the check contradicts the spec.

**How screens reach data in this part.** The session sheet and gym mode start editing Session records directly, through `src/app/plan-edit.js`. Everything else keeps reading through the bridge from Part B. The bridge must therefore never drop a field it does not know about. Task E1 makes that true first.

---

### Task E1: Effort levels, and a bridge that keeps what it does not show

**Goal:** Effort can be one of three levels. Writing a session through the old interface keeps load, notes, tempo, progression, and per-week overrides.

**Files:**
- Modify: `src/engine/prescription-text.js`
- Modify: `src/storage/legacy-keys.js`
- Test: `tests/unit/prescription-text.test.js`, `tests/unit/legacy-keys.test.js`

**Acceptance Criteria:**
- [ ] `parseEffort('Hard')` is `{ kind: 'level', level: 'hard' }`; `formatEffort` writes it back as `Hard`
- [ ] `effortLevel` returns the level for all three kinds
- [ ] `rpeLabel('hard')` is `RPE 8 to 9`
- [ ] After a record has a load, a note, and a week-4 override, writing the same session through `writeLegacy` leaves all three in place
- [ ] A logged set keeps `effort`, `prescribed`, and `durationSec` through a read and write; a log keeps `status`

**Verify:** `npx vitest run tests/unit/prescription-text.test.js tests/unit/legacy-keys.test.js` → all pass

**Steps:**

- [ ] **Step 1: Add failing tests**

Append to `tests/unit/prescription-text.test.js`:

```js
import { rpeLabel } from '../../src/engine/prescription-text.js';

describe('effort levels', () => {
  it('reads the three chip words as levels', () => {
    expect(parseEffort('Easy')).toEqual({ kind: 'level', level: 'easy' });
    expect(parseEffort('hard')).toEqual({ kind: 'level', level: 'hard' });
    expect(parseEffort('Max')).toEqual({ kind: 'level', level: 'max' });
  });
  it('writes a level as its word', () => {
    expect(formatEffort({ kind: 'level', level: 'easy' })).toBe('Easy');
    expect(formatEffort({ kind: 'level', level: 'hard' })).toBe('Hard');
    expect(formatEffort({ kind: 'level', level: 'max' })).toBe('Max');
  });
  it('gives the level back', () => {
    expect(effortLevel({ kind: 'level', level: 'max' })).toBe('max');
  });
  it('offers an RPE wording for people who prefer it, from 10 minus reps left', () => {
    expect(rpeLabel('easy')).toBe('RPE 7 or lower');
    expect(rpeLabel('hard')).toBe('RPE 8 to 9');
    expect(rpeLabel('max')).toBe('RPE 10');
    expect(rpeLabel(null)).toBe('');
  });
});
```

In the same file, the existing check `'keeps any other words as a cue, unchanged'` still holds: `Talk pace` and `Medium` are not level words.

Append to `tests/unit/legacy-keys.test.js`:

```js
describe('the bridge keeps what the old interface does not show', () => {
  it('load, notes, tempo, progression and per-week overrides survive a write through the old interface', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '3', '8-12', '2 reps left', '90 s')])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const row = db.sessions.s1.sections.main[0];
    row.load = { value: 60, unit: 'kg' }; row.notes = 'pause at the bottom'; row.tempo = '3-1-1'; row.progression = { rule: 'double' }; row.weeks = { 4: { sets: 2 } };
    pp.sessions.s1.name = 'A renamed';
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const after = db.sessions.s1.sections.main[0];
    expect(db.sessions.s1.name).toBe('A renamed');
    expect(after.load).toEqual({ value: 60, unit: 'kg' });
    expect(after.notes).toBe('pause at the bottom');
    expect(after.tempo).toBe('3-1-1');
    expect(after.progression).toEqual({ rule: 'double' });
    expect(after.weeks).toEqual({ 4: { sets: 2 } });
  });
  it('a level effort is kept as a level', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '3', '8-12', 'Hard', '90 s')])])), ctx);
    expect(db.sessions.s1.sections.main[0].effort).toEqual({ kind: 'level', level: 'hard' });
    expect(JSON.parse(readLegacy(db, 'ta2-practice-plan')).sessions.s1.items.main[0].eff).toBe('Hard');
  });
  it('a logged set keeps effort, what was prescribed, and duration; a log keeps its status', () => {
    const db = emptyDb(), ctx = makeCtx();
    const set = { key: 'ex:bwsquat', name: 'Bodyweight squat', ex: 'bwsquat', i: 0, set: 1, kind: 'reps', load: 45, reps: 12, unit: 'lb', t: 1,
      effort: 'hard', prescribed: { sets: 3, target: '8-12', load: null, effort: 'hard' }, durationSec: null };
    const timed = { key: 'ex:plank', name: 'Plank', ex: 'plank', i: 1, set: 1, kind: 'time', target: '30-45 s', t: 2, effort: null, prescribed: null, durationSec: 41 };
    const pp = legacyPlan([session('s1', 'A', [])], { log: [{ sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 600, status: 'partial', sets: [set, timed] }] });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const rec = live(db.logs)[0];
    expect(rec.status).toBe('partial');
    expect(rec.sets[0].effort).toBe('hard');
    expect(rec.sets[0].prescribed).toEqual({ sets: 3, target: '8-12', load: null, effort: 'hard' });
    expect(rec.sets[1].durationSec).toBe(41);
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan')).log[0];
    expect(back.status).toBe('partial');
    expect(back.sets[0].effort).toBe('hard');
    expect(back.sets[1].durationSec).toBe(41);
  });
});
```

Run: `npx vitest run tests/unit/prescription-text.test.js tests/unit/legacy-keys.test.js` → the new tests FAIL.

- [ ] **Step 2: Add levels to `src/engine/prescription-text.js`**

Replace `parseEffort`, `formatEffort`, and `effortLevel` with:

```js
const LEVEL_WORD = { easy: 'Easy', hard: 'Hard', max: 'Max' };

/* "Hard" -> {kind:'level', level:'hard'}; "2 reps left" -> {kind:'rir', rir:2}; other words are kept as a cue. */
export function parseEffort(text) {
  const t = String(text == null ? '' : text).trim().replace(/\s+/g, ' ');
  if (!t) return null;
  if (LEVEL_WORD[t.toLowerCase()]) return { kind: 'level', level: t.toLowerCase() };
  const m = /^(\d+)\s*reps?\s*left$/i.exec(t);
  if (m) return { kind: 'rir', rir: +m[1] };
  return { kind: 'cue', text: t };
}

export function formatEffort(effort) {
  if (!effort) return '';
  if (effort.kind === 'level') return LEVEL_WORD[effort.level] || '';
  if (effort.kind === 'rir') return effort.rir === 1 ? '1 rep left' : effort.rir + ' reps left';
  return effort.text || '';
}

/* The three-step level shown as chips: 'easy' | 'hard' | 'max', or null when a cue does not say.
   For lifts: several reps left is easy, one or two is hard, none is max. A convention, not a research finding. */
const CUE_LEVEL = { 'talk pace': 'easy', 'very hard': 'hard', 'all-out': 'max' };
export function effortLevel(effort) {
  if (!effort) return null;
  if (effort.kind === 'level') return effort.level;
  if (effort.kind === 'rir') return effort.rir >= 3 ? 'easy' : (effort.rir >= 1 ? 'hard' : 'max');
  return CUE_LEVEL[String(effort.text || '').toLowerCase()] || null;
}

/* The same three levels in RPE words, for people who think in RPE. RPE here is 10 minus reps left. */
export function rpeLabel(level) {
  return { easy: 'RPE 7 or lower', hard: 'RPE 8 to 9', max: 'RPE 10' }[level] || '';
}
```

- [ ] **Step 3: Make the bridge carry fields across in `src/storage/legacy-keys.js`**

In `itemToPrescription`, add a fifth parameter `prev` (the row already stored under this id, or undefined) and replace the line that builds `p` with:

```js
  const keep = prev || {};
  const p = { id: item.id, exerciseId: link.exerciseId, customExerciseId: link.customExerciseId, name: item.name,
    sets: parseSets(item.sets), target, targetRaw, effort: parseEffort(item.eff), rest, restRaw,
    load: keep.load || null, tempo: keep.tempo || null, progression: keep.progression || null, notes: keep.notes || '', weeks: keep.weeks || {} };
```

In `writeLegacy`, inside the `Object.keys(pp.sessions).forEach` loop, build the lookup before `sections` and pass it:

```js
      const old = {}; if (db.sessions[id]) SECTION_KEYS.forEach(k => { (db.sessions[id].sections[k] || []).forEach(r => { old[r.id] = r; }); });
      SECTION_KEYS.forEach(k => { sections[k] = ((s.items || {})[k] || []).map(it => itemToPrescription(db, ctx, it, s.name, old[it.id])); });
```

In `setToRecord`, replace `prescribed: null, effort: null, durationSec: null` with:

```js
    prescribed: s.prescribed || null, effort: s.effort || null, durationSec: s.durationSec === undefined ? null : s.durationSec
```

In `recordToSet`, before `return s;` add:

```js
  if (r.effort) s.effort = r.effort;
  if (r.prescribed) s.prescribed = r.prescribed;
  if (r.durationSec !== null && r.durationSec !== undefined) s.durationSec = r.durationSec;
```

In the log part of `writeLegacy`, change `status: null` to `status: l.status || null`. In `readLegacy`, build each log entry into a variable and add `if (l.status) entry.status = l.status;` before returning it.

In `prescriptionToItem`, before `return item;` add `if (p.customExerciseId) item.cx = p.customExerciseId;`.

- [ ] **Step 4: Run and commit**

```bash
npm test
git add -A
git commit -m "Effort levels; the bridge keeps load, notes, overrides, and what gym mode records"
```

Expected: every unit test and every page-level suite passes. The library defaults `Easy` and `Hard` now parse as levels and still read back as the same words.

---

### Task E2: Edit records directly, with one undo

**Goal:** A function that edits a session record, and one undo stack shared with the old edit path.

**Files:**
- Create: `src/app/plan-edit.js`
- Modify: `src/app/data-access.js` (`mutate`, `undoLast`)
- Test: `tests/unit/plan-edit.test.js`

**Acceptance Criteria:**
- [ ] `editSession(id, fn)` gives `fn` a copy, saves it with a new `updatedAt`, touches only that record, and clears the bridge cache
- [ ] Undo restores plan, block, and sessions to the snapshot: records created since are marked deleted, deleted ones come back
- [ ] Logs and test results are never part of a snapshot
- [ ] The stack keeps 30 steps
- [ ] All existing undo checks in `t03` and `t04` pass

**Verify:** `npx vitest run tests/unit/plan-edit.test.js` → all pass, then `npm test` → all pass

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `tests/unit/plan-edit.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { snapshotPlan, restorePlan, editSessionIn, findRow } from '../../src/app/plan-edit.js';
import { emptyDb } from '../../src/storage/records.js';

const rec = (id, extra) => Object.assign({ id, createdAt: 'a', updatedAt: 'a', deleted: false }, extra);
const row = (id, extra) => Object.assign({ id, exerciseId: 'bwsquat', customExerciseId: null, name: 'Bodyweight squat', sets: 3, target: null, targetRaw: null, effort: null, rest: null, restRaw: null, load: null, notes: '', weeks: {} }, extra);
function db1() {
  const db = emptyDb();
  db.plans.p = rec('p', { blockId: 'b', mode: 'week' });
  db.blocks.b = rec('b', { number: 1, days: { 0: ['s1'] }, tray: [] });
  db.sessions.s1 = rec('s1', { blockId: 'b', name: 'A', sections: { warmup: [], skill: [], main: [row('r1'), row('r2')], acc: [], cond: [], cool: [] } });
  db.logs.l = rec('l', { sets: [] });
  return db;
}
const tools = db => { const touched = []; return { db, touched, touch: (c, id) => touched.push(c + ':' + id), now: () => 'later' }; };

describe('editing a session record', () => {
  it('finds a row and its section', () => {
    const f = findRow(db1().sessions.s1, 'r2');
    expect(f.section).toBe('main'); expect(f.index).toBe(1); expect(f.row.id).toBe('r2');
    expect(findRow(db1().sessions.s1, 'nope')).toBeNull();
  });
  it('saves the change, stamps it, and touches only that session', () => {
    const t = tools(db1());
    editSessionIn(t, 's1', s => { findRow(s, 'r1').row.sets = 5; });
    expect(t.db.sessions.s1.sections.main[0].sets).toBe(5);
    expect(t.db.sessions.s1.updatedAt).toBe('later');
    expect(t.touched).toEqual(['sessions:s1']);
  });
  it('does nothing for a session that does not exist', () => {
    const t = tools(db1());
    expect(editSessionIn(t, 'nope', () => {})).toBe(false);
    expect(t.touched).toEqual([]);
  });
});

describe('undo snapshots', () => {
  it('cover plan, block and sessions, and never logs', () => {
    const snap = JSON.parse(snapshotPlan(db1()));
    expect(Object.keys(snap).sort()).toEqual(['blocks', 'plans', 'sessions']);
  });
  it('restore puts an edited session back', () => {
    const t = tools(db1()), snap = snapshotPlan(t.db);
    editSessionIn(t, 's1', s => { s.name = 'Changed'; });
    t.touched.length = 0;
    restorePlan(t, snap);
    expect(t.db.sessions.s1.name).toBe('A');
    expect(t.touched).toContain('sessions:s1');
  });
  it('restore marks a session created since as deleted, and brings a deleted one back', () => {
    const t = tools(db1()), snap = snapshotPlan(t.db);
    t.db.sessions.s2 = rec('s2', { blockId: 'b', name: 'New', sections: {} });
    t.db.sessions.s1 = Object.assign({}, t.db.sessions.s1, { deleted: true });
    restorePlan(t, snap);
    expect(t.db.sessions.s2.deleted).toBe(true);
    expect(t.db.sessions.s1.deleted).toBe(false);
  });
  it('restore leaves logs alone', () => {
    const t = tools(db1()), snap = snapshotPlan(t.db);
    t.db.logs.l2 = rec('l2', { sets: [] });
    restorePlan(t, snap);
    expect(Object.keys(t.db.logs).sort()).toEqual(['l', 'l2']);
    expect(t.db.logs.l2.deleted).toBe(false);
  });
});
```

Run: `npx vitest run tests/unit/plan-edit.test.js` → FAIL, module not found.

- [ ] **Step 2: Create `src/app/plan-edit.js`**

```js
/* Editing saved plan records directly, and the snapshots undo uses.
   The *In functions take { db, touch, now } so they can be tested without the app. The plain ones use the running app. */
import { ctx, S } from './context.js';
import { SECTION_KEYS } from '../storage/records.js';

const UNDO_COLLECTIONS = ['plans', 'blocks', 'sessions'];     // plan editing only: never logs or test results

export function findRow(session, rowId) {
  if (!session || !session.sections) return null;
  for (const section of SECTION_KEYS) {
    const list = session.sections[section] || [];
    for (let i = 0; i < list.length; i++) if (list[i].id === rowId) return { section, index: i, row: list[i], list };
  }
  return null;
}

export function snapshotPlan(db) {
  const snap = {};
  for (const c of UNDO_COLLECTIONS) snap[c] = db[c];
  return JSON.stringify(snap);
}

export function restorePlan(t, text) {
  const snap = JSON.parse(text);
  for (const c of UNDO_COLLECTIONS) {
    const was = snap[c] || {};
    for (const id of Object.keys(t.db[c])) {
      if (was[id]) continue;
      if (!t.db[c][id].deleted) { t.db[c][id] = Object.assign({}, t.db[c][id], { deleted: true, updatedAt: t.now() }); t.touch(c, id); }
    }
    for (const id of Object.keys(was)) {
      if (JSON.stringify(t.db[c][id]) === JSON.stringify(was[id])) continue;
      t.db[c][id] = Object.assign({}, was[id], { updatedAt: t.now() }); t.touch(c, id);
    }
  }
}

export function editSessionIn(t, sessionId, fn) {
  const cur = t.db.sessions[sessionId];
  if (!cur || cur.deleted) return false;
  const draft = JSON.parse(JSON.stringify(cur));
  fn(draft);
  if (JSON.stringify(draft) === JSON.stringify(cur)) return true;
  draft.updatedAt = t.now();
  t.db.sessions[sessionId] = draft; t.touch('sessions', sessionId);
  return true;
}

const live = () => ({ db: ctx.store.db, touch: ctx.store.touch, now: () => new Date().toISOString() });

/* Take an undo step now. Call before any change to the plan. */
export function pushUndo() {
  S.undoStack.push(snapshotPlan(ctx.store.db));
  if (S.undoStack.length > 30) S.undoStack.shift();
}
export function popUndo() {
  if (!S.undoStack.length) return false;
  restorePlan(live(), S.undoStack.pop());
  ctx.LS.invalidate();
  return true;
}
/* Edit one session record, as one undo step. */
export function editSession(sessionId, fn) {
  pushUndo();
  const ok = editSessionIn(live(), sessionId, fn);
  ctx.LS.invalidate();
  return ok;
}
export function sessionRecord(sessionId) {
  const s = ctx.store.db.sessions[sessionId];
  return s && !s.deleted ? s : null;
}
```

Run: `npx vitest run tests/unit/plan-edit.test.js` → all pass.

- [ ] **Step 3: Put the old edit path on the same undo stack**

In `src/app/data-access.js`, replace `mutate` and `undoLast` with:

```js
export function mutate(fn){ var pp=ppLoad(); if(!pp) return null; pushUndo(); fn(pp); savePractice(pp); return pp; }
export function undoLast(){ if(!popUndo()) return false; var pp=ppLoad(); if(sheet.open&&sheet.mode==='edit'&&!(pp&&pp.sessions[sheet.id])) sheet.open=false; return true; }
```

and add `import { pushUndo, popUndo } from './plan-edit.js';` to its imports.

- [ ] **Step 4: Run and commit**

```bash
npm test
git add -A
git commit -m "Edit session records directly; one undo stack for both edit paths"
```

Expected: all pass, including `undo goes back 30 steps and no further` in t03.

---

### Task E3: Structured exercise rows in the session sheet

**Goal:** Sets, target, load, effort, and rest are steppers, number boxes, and chips. No free text for numbers or choices.

**Files:**
- Modify: `src/app/session-sheet.js` (`itemRowHTML`)
- Create: `src/app/actions/rows.js`
- Modify: `src/app/start.js` (register the table; route `data-rx` change events)
- Modify: `src/styles/app.css` (row layout at the three widths)
- Test: `tests/legacy/t13-structured-rows.js`
- Test: `tests/legacy/t03-week-board.js` (the "exercise rows" block is replaced)

**Acceptance Criteria:**
- [ ] A row shows: name, a Swap button, a sets stepper (1 to 20), a measure choice (Reps, Time, Distance), low and high number boxes, a per-side toggle, a load box with a unit button, three effort chips, and a rest stepper in 15 second steps
- [ ] There is no text input for sets, reps, effort, or rest anywhere in the sheet
- [ ] Bad numbers are refused with a plain sentence and the old value comes back
- [ ] Text the migration could not read is shown as written with "Set a number to replace it", and setting a number clears it
- [ ] Every change is one undo step
- [ ] On a phone the row stacks; on desktop the fields sit in one line. All targets are at least 44 px

**Verify:** `npm test` → all pass, including `t13-structured-rows.js`

**Steps:**

- [ ] **Step 1: Write the failing suite**

Create `tests/legacy/t13-structured-rows.js`:

```js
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
finish([w,n]);
```

Run: `npm run test:legacy` → `t13-structured-rows.js` FAILS at its first check.

- [ ] **Step 2: Replace `itemRowHTML` in `src/app/session-sheet.js`**

Add to the imports: `import { sessionRecord, findRow } from './plan-edit.js';`, `import { formatRest, effortLevel, rpeLabel } from '../engine/prescription-text.js';`, and `unitPref` from `./data-access.js`.

```js
var MEASURES=[['reps','Reps'],['time','Time'],['distance','Distance']];
var LEVELS=[['easy','Easy'],['hard','Hard'],['max','Max']];
function shown(target,which){ if(!target) return ''; var v=target[which]; if(target.measure==='time'&&target.unit==='min') v=v/60; return which==='hi'&&target.hi===target.lo?'':String(Math.round(v*100)/100); }
function stepHTML(rid,key,text,decAct,incAct,decOff,incOff,label){
 return '<div class="ta-rx-step"><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="'+decAct+'" data-row="'+rid+'" aria-label="Less '+label+'"'+(decOff?' disabled':'')+'>−</button><span class="ta-data" data-rxv="'+key+'" aria-live="polite">'+esc(text)+'</span><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="'+incAct+'" data-row="'+rid+'" aria-label="More '+label+'"'+(incOff?' disabled':'')+'>+</button></div>';
}
export function itemRowHTML(sec,it,idx,len){
 var s=sessionRecord(sheet.id), f=s&&findRow(s,it.id), p=f?f.row:null;
 if(!p) return '';
 var t=p.target, measure=t?t.measure:((sheet.measure||{})[p.id]||'reps'), level=effortLevel(p.effort), rpe=ctx.LS.getItem('ta2-effort-display')==='rpe';
 var unit=p.load?p.load.unit:unitPref();
 var oldEffort=p.effort&&p.effort.kind!=='level'?'<div class="ta-muted ta-body-sm">From your plan: '+esc(p.effort.kind==='rir'?(p.effort.rir===1?'1 rep left':p.effort.rir+' reps left'):p.effort.text)+'</div>':'';
 return '<div class="ta-panel ta-rx" data-row="'+p.id+'">'+
  '<div class="ta-rx-head"><span style="font-weight:500;min-width:0">'+esc(p.name)+'</span><span style="display:flex;gap:4px">'+
   '<button class="ta-btn ta-btn--text" data-act="rx-swap" data-row="'+p.id+'">Swap</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="itemup" data-item="'+p.id+'" aria-label="Move up"'+(idx===0?' disabled':'')+'>↑</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="itemdown" data-item="'+p.id+'" aria-label="Move down"'+(idx===len-1?' disabled':'')+'>↓</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="itemrm" data-item="'+p.id+'" aria-label="Remove exercise">×</button></span></div>'+
  '<div class="ta-rx-grid">'+
   '<div class="ta-rx-field"><div class="ta-body-sm ta-muted">Sets</div>'+stepHTML(p.id,'sets',String(p.sets),'rx-sets-dec','rx-sets-inc',p.sets<=1,p.sets>=20,'sets')+'</div>'+
   '<div class="ta-rx-field ta-rx-field--wide"><div class="ta-body-sm ta-muted">Target</div>'+
    '<div class="ta-lenses">'+MEASURES.map(function(m){return '<button class="ta-lens" data-act="rx-measure" data-row="'+p.id+'" data-v="'+m[0]+'" aria-pressed="'+(measure===m[0])+'">'+m[1]+'</button>';}).join('')+'</div>'+
    '<div class="ta-rx-range"><input class="ta-in" inputmode="decimal" data-rx="lo" data-row="'+p.id+'" value="'+esc(shown(t,'lo'))+'" aria-label="Low end"><span class="ta-muted">to</span><input class="ta-in" inputmode="decimal" data-rx="hi" data-row="'+p.id+'" value="'+esc(shown(t,'hi'))+'" aria-label="High end, optional">'+
     (measure==='time'?'<button class="ta-btn ta-btn--quiet" data-act="rx-timeunit" data-row="'+p.id+'" aria-label="Switch between seconds and minutes">'+(t&&t.unit==='min'?'min':'s')+'</button>':'')+
     (measure==='distance'?'<span class="ta-data ta-muted">'+esc(t?t.unit:'m')+'</span>':'')+
     '<button class="ta-lens" data-act="rx-side" data-row="'+p.id+'" aria-pressed="'+!!(t&&t.side)+'">Each side</button></div>'+
    (p.targetRaw?'<div class="ta-muted ta-body-sm">Written as "'+esc(p.targetRaw)+'". Set a number to replace it.</div>':'')+'</div>'+
   '<div class="ta-rx-field"><div class="ta-body-sm ta-muted">Load</div><div class="ta-rx-range"><input class="ta-in" inputmode="decimal" data-rx="load" data-row="'+p.id+'" value="'+esc(p.load?String(p.load.value):'')+'" aria-label="Load, optional"><button class="ta-btn ta-btn--quiet" data-act="rx-loadunit" data-row="'+p.id+'" aria-label="Switch between pounds and kilograms">'+unit+'</button></div></div>'+
   '<div class="ta-rx-field"><div class="ta-body-sm ta-muted">Effort</div><div class="ta-lenses">'+LEVELS.map(function(l){return '<button class="ta-lens" data-act="rx-effort" data-row="'+p.id+'" data-v="'+l[0]+'" aria-pressed="'+(level===l[0])+'"'+(rpe?' title="'+rpeLabel(l[0])+'"':'')+'>'+(rpe?rpeLabel(l[0]):l[1])+'</button>';}).join('')+'</div>'+oldEffort+'</div>'+
   '<div class="ta-rx-field"><div class="ta-body-sm ta-muted">Rest</div>'+stepHTML(p.id,'rest',p.rest?formatRest(p.rest):'No rest','rx-rest-dec','rx-rest-inc',!p.rest,!!(p.rest&&p.rest.sec>=600),'rest')+
    (p.restRaw?'<div class="ta-muted ta-body-sm">Rest written as "'+esc(p.restRaw)+'". Use the stepper to set it.</div>':'')+'</div>'+
  '</div>'+
  '<label class="ta-body-sm ta-muted" style="display:block;margin-top:8px">Notes<input class="ta-in" data-rx="notes" data-row="'+p.id+'" value="'+esc(p.notes||'')+'"></label></div>';
}
```

With the effort display set to RPE the chip labels are the RPE wording, so the t13 check on chip text applies to the default display.

- [ ] **Step 3: Create `src/app/actions/rows.js`**

```js
/* Structured edits to one exercise row in the session sheet. Each is one undo step. */
import { S, ctx } from '../context.js';
import { editSession, findRow } from '../plan-edit.js';
import { sheet, openSheet } from '../session-sheet.js';
import { render } from '../router.js';
import { toast } from '../html.js';
import { unitPref } from '../data-access.js';

const edit = (rowId, fn) => { editSession(sheet.id, s => { const f = findRow(s, rowId); if (f) fn(f.row); }); render(); };
const DEFAULT_UNIT = { reps: null, time: 's', distance: 'm' };

function sets(act, a) { const d = a === 'rx-sets-inc' ? 1 : -1; edit(act.dataset.row, r => { r.sets = Math.max(1, Math.min(20, r.sets + d)); }); }
function measure(act) {
  const m = act.dataset.v, id = act.dataset.row;
  sheet.measure = sheet.measure || {}; sheet.measure[id] = m;
  edit(id, r => { if (r.target && r.target.measure !== m) { const shownLo = r.target.measure === 'time' && r.target.unit === 'min' ? r.target.lo / 60 : r.target.lo, shownHi = r.target.measure === 'time' && r.target.unit === 'min' ? r.target.hi / 60 : r.target.hi; r.target = { measure: m, lo: shownLo, hi: shownHi, unit: DEFAULT_UNIT[m], side: r.target.side }; } });
}
function timeunit(act) { edit(act.dataset.row, r => { const t = r.target; if (!t || t.measure !== 'time') return; if (t.unit === 'min') { t.lo = t.lo / 60; t.hi = t.hi / 60; t.unit = 's'; } else { t.lo = t.lo * 60; t.hi = t.hi * 60; t.unit = 'min'; } }); }
function side(act) { edit(act.dataset.row, r => { if (r.target) r.target.side = r.target.side ? null : 'each'; }); }
function loadunit(act) { edit(act.dataset.row, r => { if (r.load) r.load.unit = r.load.unit === 'kg' ? 'lb' : 'kg'; else { ctx.LS.setItem('ta2-units', unitPref() === 'kg' ? 'lb' : 'kg'); } }); }
function effort(act) { const v = act.dataset.v; edit(act.dataset.row, r => { r.effort = r.effort && r.effort.kind === 'level' && r.effort.level === v ? null : { kind: 'level', level: v }; }); }
function rest(act, a) {
  const d = a === 'rx-rest-inc' ? 15 : -15;
  edit(act.dataset.row, r => { const sec = Math.max(0, Math.min(600, (r.rest ? r.rest.sec : 0) + d)); r.rest = sec ? { sec, unit: sec % 60 === 0 && sec >= 120 ? 'min' : 's', note: r.rest ? r.rest.note || '' : '' } : null; r.restRaw = null; });
}
function swap(act) { sheet.swap = act.dataset.row; const s = ctx.store.db.sessions[sheet.id], f = findRow(s, act.dataset.row); sheet.sec = f ? f.section : 'main'; sheet.q = ''; sheet.all = true; sheet.muscle = null; openSheet('pick'); render(); }

export const actions = { 'rx-sets-inc': sets, 'rx-sets-dec': sets, 'rx-measure': measure, 'rx-timeunit': timeunit, 'rx-side': side,
  'rx-loadunit': loadunit, 'rx-effort': effort, 'rx-rest-inc': rest, 'rx-rest-dec': rest, 'rx-swap': swap };

/* change events from the number boxes and the notes box */
export function onRowChange(el) {
  const key = el.dataset.rx, id = el.dataset.row, raw = el.value.trim();
  const s = ctx.store.db.sessions[sheet.id], f = s && findRow(s, id); if (!f) return;
  const back = msg => { toast(msg); render(); };
  if (key === 'notes') { edit(id, r => { r.notes = raw.slice(0, 200); }); return; }
  if (key === 'load') {
    if (raw === '') { edit(id, r => { r.load = null; }); return; }
    const n = parseFloat(raw);
    if (isNaN(n) || !/^\d*\.?\d+$/.test(raw)) return back('Enter a number.');
    if (n < 0 || n > 2000) return back('Load must be between 0 and 2000.');
    edit(id, r => { r.load = { value: Math.round(n * 100) / 100, unit: r.load ? r.load.unit : unitPref() }; }); return;
  }
  const t = f.row.target, m = t ? t.measure : ((sheet.measure || {})[id] || 'reps');
  const scale = t && t.measure === 'time' && t.unit === 'min' ? 60 : 1;
  if (key === 'lo' && raw === '') { edit(id, r => { r.target = null; }); return; }
  if (key === 'hi' && raw === '') { edit(id, r => { if (r.target) r.target.hi = r.target.lo; }); return; }
  const n = parseFloat(raw);
  if (isNaN(n) || !/^\d*\.?\d+$/.test(raw)) return back('Enter a number.');
  if (n <= 0 || n > 9999) return back('That number is outside what makes sense.');
  if (m === 'reps' && Math.round(n) !== n) return back('Reps must be a whole number.');
  const v = n * scale;
  if (key === 'lo') { edit(id, r => { if (!r.target) r.target = { measure: m, lo: v, hi: v, unit: DEFAULT_UNIT[m], side: null }; else { if (r.target.hi === r.target.lo || r.target.hi < v) r.target.hi = v; r.target.lo = v; } r.targetRaw = null; }); return; }
  if (!t) return back('Set the low number first.');
  if (v < t.lo) return back('The high number must be at least the low one.');
  edit(id, r => { r.target.hi = v; });
}
```

- [ ] **Step 4: Register the table and route the change events in `src/app/start.js`**

Add `import { actions as rowActions, onRowChange } from './actions/rows.js';`, add `rowActions` to the `Object.assign` that builds `ACTIONS`, and in the `change` listener, before the `data-itf` branch, add:

```js
  if(t.dataset.rx){ onRowChange(t); return; }
```

Delete the `data-itf` branch from the `change` listener: nothing renders those inputs any more.

- [ ] **Step 5: Add the row layout to `src/styles/app.css`**

```css
/* ============ STRUCTURED EXERCISE ROWS ============ */
.ta-rx{padding:12px 14px;margin-bottom:8px;border-radius:8px}
.ta-rx-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
.ta-rx-grid{display:grid;grid-template-columns:1fr;gap:12px;margin-top:10px}
.ta-rx-step{display:flex;align-items:center;gap:8px}
.ta-rx-step .ta-mini-btn,.ta-rx .ta-lens,.ta-rx .ta-in,.ta-rx-range .ta-btn{min-height:44px}
.ta-rx-step .ta-mini-btn{min-width:44px}
.ta-rx-step [data-rxv]{min-width:56px;text-align:center}
.ta-rx-range{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px}
.ta-rx-range .ta-in{width:72px}
@media (min-width:760px){.ta-rx-grid{grid-template-columns:auto 1fr auto}.ta-rx-field--wide{grid-column:span 2}}
@media (min-width:1200px){.ta-rx-grid{grid-template-columns:auto 2fr auto auto auto}.ta-rx-field--wide{grid-column:auto}}
```

- [ ] **Step 6: Replace the "exercise rows" block in `tests/legacy/t03-week-board.js`**

Delete the checks from `'sets of 0 are refused with a plain sentence'` through `'a blank exercise name is refused'` (they tested the free-text boxes; t13 covers the new inputs). Keep the move and remove checks that follow. In the picker check `'picking adds the exercise with its library defaults and returns to the session'`, the assertion on `i.eff==='2 reps left'` still holds: defaults come from the library.

Because `m0` no longer has its sets changed to 4 and its text changed, nothing after that block depends on it.

- [ ] **Step 7: Run and commit**

```bash
npm test
git add -A
git commit -m "Session sheet: structured rows for sets, target, load, effort and rest"
```

---

### Task E4: Swap an exercise, and give a custom exercise its details

**Goal:** A row changes exercise through the picker, keeping its numbers. A custom exercise can be given muscles and a pattern so it counts.

**Files:**
- Modify: `src/app/actions/session.js` (`pick-add`, `pick-free` in swap mode)
- Modify: `src/app/session-sheet.js` (a "custom" sheet mode)
- Create: `src/app/actions/custom.js`
- Modify: `src/engine/review.js` (`reviewMetrics` counts custom exercises that have a pattern)
- Modify: `src/app/data-access.js` (`reviewContext` adds `custom`)
- Test: `tests/legacy/t13-structured-rows.js` (checks added)
- Test: `tests/unit/review-custom.test.js`

**Acceptance Criteria:**
- [ ] Swap opens the picker; picking replaces the row's exercise and name and keeps sets, target, load, effort, rest, and notes
- [ ] A custom exercise row says "Not counted yet" with an "Add details" button until it has a pattern
- [ ] The details sheet offers the 17 muscles (tap for main, tap again for secondary, again to clear) and the movement patterns
- [ ] Once a custom exercise has a pattern, its hard sets count in the review like a library exercise with that pattern
- [ ] Details belong to the custom exercise, so every row that uses it is counted

**Verify:** `npm test` → all pass

**Steps:**

- [ ] **Step 1: Write the failing unit test**

Create `tests/unit/review-custom.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { reviewMetrics } from '../../src/engine/review.js';

const item = (extra) => Object.assign({ id: 'i', ex: null, name: 'Hammer Curl', sets: '3', reps: '8-12', eff: '2 reps left', rest: '60 s', act: '' }, extra);
const plan = (main) => ({ days: { 0: ['s'], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, tray: [], log: [],
  sessions: { s: { id: 's', name: 'A', type: 'strength', int: 'moderate', min: 40, items: { warmup: [], skill: [], main, acc: [], cond: [], cool: [] } } } });

describe('custom exercises in the review', () => {
  it('are not counted until they have a pattern', () => {
    const m = reviewMetrics(plan([item({ cx: 'cx-1' })]), { custom: { 'cx-1': { pattern: null } } });
    expect(m.sets).toEqual({ Legs: 0, Push: 0, Pull: 0 });
  });
  it('count as their pattern once they have one', () => {
    const m = reviewMetrics(plan([item({ cx: 'cx-1' })]), { custom: { 'cx-1': { pattern: 'pull' } } });
    expect(m.sets.Pull).toBe(3);
    expect(m.pats.pull).toBe(true);
  });
  it('work with no context at all, as before', () => {
    expect(reviewMetrics(plan([item({})])).sets).toEqual({ Legs: 0, Push: 0, Pull: 0 });
  });
});
```

Run → FAIL.

- [ ] **Step 2: Count custom exercises in `src/engine/review.js`**

Change `export function reviewMetrics(pp){` to `export function reviewMetrics(pp, rc){`, and inside it replace `var ex=it.ex&&LIBMAP[it.ex]; if(!ex) return;` with:

```js
   var cx=it.cx&&rc&&rc.custom&&rc.custom[it.cx];
   var ex=(it.ex&&LIBMAP[it.ex])||(cx&&cx.pattern?{p:cx.pattern,q:[]}:null); if(!ex) return;
```

In `reviewCompute`, call `reviewMetrics(pp, rc)`. In `reviewContext()` in `src/app/data-access.js`, add `custom:ctx.store.db.customExercises` to the returned object.

Run: `npx vitest run` → all pass, including the golden tests (they have no custom rows with patterns).

- [ ] **Step 3: Add failing page-level checks to `tests/legacy/t13-structured-rows.js`**

Before `finish([w,n]);`:

```js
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
```

Run → these FAIL.

- [ ] **Step 4: Swap mode in `src/app/actions/session.js`**

In the `pick-add` / `pick-free` function, before the `mutate` call that pushes a new item, add:

```js
   if(sheet.swap){
    var rowId=sheet.swap; sheet.swap=null;
    editSession(sheet.id,function(s){ var f=findRow(s,rowId); if(!f) return;
     if(exid){ f.row.exerciseId=exid; f.row.customExerciseId=null; f.row.name=nm; }
     else { f.row.exerciseId=null; f.row.customExerciseId=customIdFor(nm); f.row.name=nm; } });
    sheet.mode='edit'; S.sheetAnim=true; render(); toast('Swapped to '+nm+'.'); return;
   }
```

with imports `editSession, findRow` from `../plan-edit.js` and `customIdFor` from `./custom.js`. In `pickback` and in the Escape handler's picker branch, also set `sheet.swap=null`.

- [ ] **Step 5: Create `src/app/actions/custom.js`**

```js
/* Giving a custom exercise its muscles and movement pattern, so the engine can count it. */
import { ctx } from '../context.js';
import { sheet, openSheet } from '../session-sheet.js';
import { findRow } from '../plan-edit.js';
import { render } from '../router.js';
import { toast } from '../html.js';
import { newId } from '../../storage/records.js';
import { normName } from '../../engine/resolve-exercise.js';

export const PATTERNS = [['squat', 'Squat'], ['hinge', 'Hinge'], ['single', 'Single leg'], ['legs', 'Other leg work'], ['push', 'Push'], ['pull', 'Pull'], ['arms', 'Arms'], ['core', 'Core'], ['carry', 'Carry'], ['cardio', 'Cardio'], ['mob', 'Mobility']];

export function customIdFor(name) {
  const db = ctx.store.db, key = normName(name);
  const found = Object.values(db.customExercises).find(c => !c.deleted && normName(c.name) === key);
  if (found) return found.id;
  const now = new Date().toISOString(), id = newId('cx');
  db.customExercises[id] = { id, createdAt: now, updatedAt: now, deleted: false, name: String(name).trim(), primaryMuscles: null, secondaryMuscles: null, pattern: null, equipment: null };
  ctx.store.touch('customExercises', id);
  return id;
}

function open(act) {
  const s = ctx.store.db.sessions[sheet.id], f = findRow(s, act.dataset.row); if (!f || !f.row.customExerciseId) return;
  const c = ctx.store.db.customExercises[f.row.customExerciseId];
  sheet.cx = { id: c.id, name: c.name, primary: (c.primaryMuscles || []).slice(), secondary: (c.secondaryMuscles || []).slice(), pattern: c.pattern || null };
  openSheet('custom'); render();
}
/* tap once: main muscle. tap again: secondary. tap again: not used. */
function muscle(act) {
  const m = act.dataset.v, d = sheet.cx, i = d.primary.indexOf(m), j = d.secondary.indexOf(m);
  if (i > -1) { d.primary.splice(i, 1); d.secondary.push(m); } else if (j > -1) d.secondary.splice(j, 1); else d.primary.push(m);
  render();
}
function pattern(act) { sheet.cx.pattern = sheet.cx.pattern === act.dataset.v ? null : act.dataset.v; render(); }
function save() {
  const d = sheet.cx, db = ctx.store.db, c = db.customExercises[d.id];
  db.customExercises[d.id] = Object.assign({}, c, { primaryMuscles: d.primary.length ? d.primary : null, secondaryMuscles: d.secondary.length ? d.secondary : null, pattern: d.pattern, updatedAt: new Date().toISOString() });
  ctx.store.touch('customExercises', d.id); ctx.LS.invalidate();
  sheet.cx = null; sheet.mode = 'edit'; render(); toast('Saved. ' + c.name + (d.pattern ? ' now counts in your review.' : ' is still not counted: it needs a movement pattern.'));
}
function back() { sheet.cx = null; sheet.mode = 'edit'; render(); }

export const actions = { 'cx-open': open, 'cx-muscle': muscle, 'cx-pattern': pattern, 'cx-save': save, 'cx-back': back };
```

Register it in `src/app/start.js` like the rows table.

- [ ] **Step 6: The details sheet and the row notice in `src/app/session-sheet.js`**

Add `import { PATTERNS } from './actions/custom.js';`. In `sessionSheetHTML`, after the `if(sheet.mode==='pick')` line, add:

```js
 if(sheet.mode==='custom'&&sheet.cx) return wrap0+customHTML()+wrap1;
```

and add:

```js
function customHTML(){
 var d=sheet.cx;
 return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">'+esc(d.name)+'</h2><button class="ta-btn ta-btn--text" data-act="cx-back">Back</button></div>'+
  '<p class="ta-muted ta-body-sm" style="margin:6px 0 12px">Say what this exercise works, so it counts in your review. You can change it later.</p>'+
  '<div class="ta-body-sm ta-muted" style="margin-bottom:6px">Muscles. Tap once for a main muscle, twice for a helper.</div>'+
  '<div class="ta-lenses" style="flex-wrap:wrap;margin-bottom:14px">'+MUSCLES.map(function(m){var st=d.primary.indexOf(m.id)>-1?'main':(d.secondary.indexOf(m.id)>-1?'helper':'');return '<button class="ta-lens" data-act="cx-muscle" data-v="'+m.id+'" aria-pressed="'+(st!=='')+'">'+esc(m.name)+(st?' ('+st+')':'')+'</button>';}).join('')+'</div>'+
  '<div class="ta-body-sm ta-muted" style="margin-bottom:6px">Movement</div>'+
  '<div class="ta-lenses" style="flex-wrap:wrap;margin-bottom:16px">'+PATTERNS.map(function(p){return '<button class="ta-lens" data-act="cx-pattern" data-v="'+p[0]+'" aria-pressed="'+(d.pattern===p[0])+'">'+p[1]+'</button>';}).join('')+'</div>'+
  '<button class="ta-btn ta-btn--block" data-act="cx-save">Save details</button>';
}
```

In `itemRowHTML`, after the name span's row, add when the row is a custom exercise without a pattern:

```js
 var cxr=p.customExerciseId&&ctx.store.db.customExercises[p.customExerciseId];
 var cxNote=cxr&&!cxr.pattern?'<div class="ta-muted ta-body-sm" style="margin-top:4px">Not counted yet. <button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="cx-open" data-row="'+p.id+'">Add details</button></div>':(cxr?'<div style="margin-top:4px"><button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="cx-open" data-row="'+p.id+'">Edit details</button></div>':'');
```

and place `cxNote` directly after the closing `</div>` of `ta-rx-head`.

- [ ] **Step 7: Run and commit**

```bash
npm test
git add -A
git commit -m "Swap a row's exercise; custom exercises take muscles and a pattern and then count"
```

---

### Task E5: Gym mode records what the loop needs

**Goal:** One tap still logs a set that went to plan. Each set also records effort, what was prescribed, and for timed work how long it took. Each session records its status. The Edit button saves.

**Files:**
- Modify: `src/app/gym.js`
- Modify: `src/app/actions/gym.js`
- Test: `tests/legacy/t02-gym.js` (checks added)

**Acceptance Criteria:**
- [ ] With no earlier session for an exercise, load is prefilled from the prescription when it has one in the unit in use
- [ ] Three effort chips sit under the boxes, with the prescription's level preselected; tapping another changes it, tapping the chosen one clears it
- [ ] A set that went to plan is logged by one tap on Set done, with the preselected effort
- [ ] Every logged set carries `prescribed` (sets, target text, load, effort level)
- [ ] A timed set carries `durationSec`, measured from when that set's screen appeared
- [ ] The log entry carries `status`: `completed` when every prescribed set was logged, `partial` when some were, `skipped` when none were
- [ ] Edit, then Save, changes the session's sets and target and survives a reload

**Verify:** `npm test` → all pass

**Steps:**

- [ ] **Step 1: Add failing checks to `tests/legacy/t02-gym.js`**

Before the final `ok('no em dashes …')` line:

```js
// ===== what the loop needs =====
let q=boot();makePlan(q);
const qs=PP(q).days[0][0], qRow=PP(q).sessions[qs].items.main[0].id;
q.eval("(function(){var s=__ta.store.db.sessions['"+qs+"'];s.sections.main[0].load={value:95,unit:'lb'};s.sections.main[0].effort={kind:'level',level:'hard'};__ta.legacy.invalidate();})()");
go(q,'today');click(q,'[data-act="startsession"]');done(q);done(q);
ok('with no earlier session, load is prefilled from the prescription',head(q)==='Bodyweight squat'&&$(q,'#gym-load').value==='95');
ok('three effort chips, with the prescribed level preselected',$$(q,'[data-act="gym-effort"]').map(b=>b.textContent).join()==='Easy,Hard,Max'&&$(q,'[data-act="gym-effort"][aria-pressed="true"]').dataset.v==='hard');
done(q);
let d2=G(q).done[2];
ok('one tap logs a set that went to plan, with its effort',d2.load===95&&d2.reps===15&&d2.effort==='hard');
ok('and with what was prescribed at the time',d2.prescribed.sets===2&&d2.prescribed.target==='15-20'&&d2.prescribed.load.value===95&&d2.prescribed.effort==='hard');
done(q);click(q,'[data-act="gym-effort"][data-v="max"]');done(q);
ok('a different chip records a different effort',G(q).done[3].effort==='max');
done(q);click(q,'[data-act="gym-effort"][data-v="hard"]');
ok('tapping the chosen chip clears it',!has(q,'[data-act="gym-effort"][aria-pressed="true"]'));
done(q);ok('a set can be logged with no effort',G(q).done[4].effort===null);
// timed sets record how long they took
let tq=boot();makePlan(tq);click(tq,'[data-act="startsession"]');tick(tq,95000);done(tq);
ok('a timed set records how long it took',G(tq).done[0].kind==='time'&&G(tq).done[0].durationSec>=95&&G(tq).done[0].durationSec<100);
// status
click(tq,'[data-act="gymleave"]');click(tq,'[data-act="gymfinish"]');
ok('a session left part way is logged as partial',PP(tq).log[0].status==='partial');
go(tq,'today');click(tq,'[data-act="startsession"]');click(tq,'[data-act="gymleave"]');click(tq,'[data-act="gymfinish"]');
ok('a session with nothing logged is recorded as skipped',PP(tq).log[0].status==='skipped');
go(tq,'today');click(tq,'[data-act="startsession"]');let g2=0;while(!tq.eval('gym.allDone')&&g2++<40) done(tq);click(tq,'[data-act="gymfinish"]');
ok('a session with every set logged is completed',PP(tq).log[0].status==='completed');
// Edit saves
let eq=boot();makePlan(eq);click(eq,'[data-act="startsession"]');done(eq);
click(eq,'[data-act="gymedit"]');$(eq,'#gym-sets').value='3';$(eq,'#gym-reps').value='8 each way';click(eq,'[data-act="gymedit"]');
const es=PP(eq).days[0][0];
ok('Edit then Save changes the plan',PP(eq).sessions[es].items.warmup[1].sets==='3'&&PP(eq).sessions[es].items.warmup[1].reps==='8 each way'&&/Set 1 of 3/.test(txt(eq)));
```

and add `q,tq,eq` to the `finish([...])` list.

Run → these FAIL.

- [ ] **Step 2: Prefill, chips, and timing in `src/app/gym.js`**

Add imports: `import { sessionRecord, findRow } from './plan-edit.js';` and `import { effortLevel, rpeLabel } from '../engine/prescription-text.js';`. Add `effort:null,setStartedAt:0` to the `gym` object's initial fields.

Add:

```js
export function rowRecord(it){ var s=sessionRecord(gym.sid), f=s&&findRow(s,it.id); return f?f.row:null; }
```

In `prefill`, replace the last line `return {load:'',reps:String(repsTarget(it))};` with:

```js
 var r=rowRecord(it), rl=r&&r.load&&r.load.unit===unit?String(r.load.value):'';
 return {load:rl,reps:String(repsTarget(it))};
```

In `resetPrefill`, after setting `gym.load` and `gym.reps`, add:

```js
 var rr=rowRecord(cur.item); gym.effort=rr?effortLevel(rr.effort):null; gym.setStartedAt=Date.now();
```

In `setEntryHTML`, after the load and reps boxes, append the chips:

```js
 var rpe=ctx.LS.getItem('ta2-effort-display')==='rpe';
 var chips='<div class="ta-lenses" style="margin-top:14px" aria-label="How hard was it">'+[['easy','Easy'],['hard','Hard'],['max','Max']].map(function(l){return '<button class="ta-lens" style="min-height:64px;flex:1;justify-content:center" data-act="gym-effort" data-v="'+l[0]+'" aria-pressed="'+(gym.effort===l[0])+'">'+(rpe?rpeLabel(l[0]):l[1])+'</button>';}).join('')+'</div>';
```

and return `line+boxes+chips`. Add `effort` and `setStartedAt` to what `saveGym` writes and `restoreGym` reads.

In `finishGym`, compute the status before `pp.log.unshift`, and add it to the entry:

```js
  var planned=flatItems(gymSession()||{items:{}}).reduce(function(a,x){return a+setsOf(x.item);},0);
  var status=gym.done.length===0?'skipped':(gym.done.length>=planned?'completed':'partial');
```

`pp.log.unshift({… , status:status, sets:gym.done.slice()});`

- [ ] **Step 3: Record the extras and fix Edit in `src/app/actions/gym.js`**

In the `gymdone` action, after `en` is built and before `gym.done.push(en)`:

```js
   var rr=rowRecord(cur.item);
   en.effort=kind==='reps'?(gym.effort||null):null;
   en.prescribed={sets:total,target:cur.item.reps||'',load:rr&&rr.load?rr.load:null,effort:rr?effortLevel(rr.effort):null};
   if(kind==='time') en.durationSec=Math.max(0,Math.round((Date.now()-(gym.setStartedAt||Date.now()))/1000));
```

After each place the action moves to a new set screen (the `gym.setNo++` branch when rest is skipped or ends, and the next-exercise branch), set `gym.setStartedAt=Date.now();`. In the branch that ends a rest (`if(gym.resting){ gym.resting=false; …`), also set it.

Add the chip action:

```js
function gymEffort(act, a, e){ gym.effort=gym.effort===act.dataset.v?null:act.dataset.v; saveGym(); render(); }
```

and register `"gym-effort": gymEffort`.

Replace the body of the `gymedit` action's save branch (the part inside `if(gym.editing){ … }`) with:

```js
    var s=gymSession(), flat=flatItems(s), cur=flat[gym.i];
    var se=document.getElementById('gym-sets'), re=document.getElementById('gym-reps'), rowId=cur.item.id;
    mutate(function(pp){ var f=findItem(pp.sessions[gym.sid],rowId); if(!f) return; if(se) f.item.sets=String(parseSets(se.value)); if(re) f.item.reps=re.value.trim(); });
```

with `mutate` from `../data-access.js`, `findItem` from `../../engine/schedule.js`, and `parseSets` from `../../engine/prescription-text.js`.

- [ ] **Step 4: Run and commit**

```bash
npm test
git add -A
git commit -m "Gym mode: prescribed load, effort chips, timed duration, session status; Edit now saves"
```

---

### Task E6: Settings

**Goal:** One screen for units, theme, effort wording, and your data, including what changed when the data moved.

**Files:**
- Create: `src/app/settings-page.js`
- Create: `src/app/actions/settings.js`
- Modify: `src/app/router.js` (route and render), `src/app/chrome.js` (header link), `src/app/data-sheet.js` (link from the saved line)
- Modify: `src/storage/legacy-keys.js` (`ta2-effort-display` on the athlete)
- Test: `tests/legacy/t14-settings.js`

**Acceptance Criteria:**
- [ ] `#settings` shows four sections: Units, Theme, Effort, Your data
- [ ] Units switch between pounds and kilograms and gym mode follows
- [ ] Theme offers Light, Dark, and Match my device
- [ ] Effort offers Easy, Hard, Max or RPE wording, and the session sheet and gym chips follow
- [ ] Your data says where the data is kept, in which kind of storage, when it was last saved and last backed up, and opens the backup sheet
- [ ] If the migration re-linked, created, or could not read anything, a "What changed when your data moved" section lists it in plain words, and can be dismissed
- [ ] Settings is reachable from the header on desktop and from the saved line on every main screen

**Verify:** `npm test` → all pass, including `t14-settings.js`

**Steps:**

- [ ] **Step 1: Write the failing suite**

Create `tests/legacy/t14-settings.js`:

```js
/* Settings: units, theme, effort wording, and your data. */
const {boot,ok,$,$$,has,click,txt,sheetT,go,KV,PP,makePlan,finish}=require('./harness.js');
const fs=require('fs');const path=require('path');
const NICO=JSON.parse(fs.readFileSync(path.join(__dirname,'..','fixtures','nico-backup-2026-09-30.json'),'utf8')).data;

let w=boot();makePlan(w);
ok('the saved line on a main screen links to Settings',has(w,'[data-nav="settings"]'));
go(w,'settings');let T=txt(w);
ok('Settings has four sections',/Settings/.test(T)&&/Units/.test(T)&&/Theme/.test(T)&&/Effort/.test(T)&&/Your data/.test(T));
ok('pounds is the starting unit',$(w,'[data-act="set-units"][aria-pressed="true"]').dataset.v==='lb');
click(w,'[data-act="set-units"][data-v="kg"]');
ok('choosing kilograms is remembered',KV(w,'ta2-units')==='kg'&&$(w,'[data-act="set-units"][aria-pressed="true"]').dataset.v==='kg');
ok('theme offers light, dark, and match my device',$$(w,'[data-act="set-theme"]').map(b=>b.dataset.v).join()==='light,dark,auto');
click(w,'[data-act="set-theme"][data-v="dark"]');
ok('dark applies at once and is remembered',w.document.documentElement.getAttribute('data-theme')==='dark'&&KV(w,'ta2-theme')==='dark');
click(w,'[data-act="set-theme"][data-v="auto"]');
ok('match my device forgets the choice',KV(w,'ta2-theme')===null);
ok('effort starts as the three words',$(w,'[data-act="set-effort"][aria-pressed="true"]').dataset.v==='chips');
click(w,'[data-act="set-effort"][data-v="rpe"]');
ok('RPE wording is remembered',KV(w,'ta2-effort-display')==='rpe');
go(w,'today');click(w,'[data-act="startsession"]');click(w,'[data-act="gymdone"]');
ok('gym mode then shows the chips in RPE words',/RPE 8 to 9/.test(txt(w)));
click(w,'[data-act="gymleave"]');click(w,'[data-act="gymdiscard"]');go(w,'settings');T=txt(w);
ok('Your data says where it is kept and what protects it',/kept in this browser, on this device/.test(T)&&/Nothing is sent anywhere/.test(T)&&/home screen/.test(T));
ok('it names the kind of storage in plain words',/simple storage/.test(T)||/browser’s database/.test(T));
click(w,'[data-act="opendata"]');ok('and opens the backup sheet',/Download backup/.test(sheetT(w)));
click(w,'[data-act="closedata"]');
ok('with nothing converted there is no moved-data section',!/What changed when your data moved/.test(T));
// a person whose data was converted
let n=boot(NICO,'settings');T=txt(n);
ok('after a conversion Settings says what changed',/What changed when your data moved/.test(T));
ok('it lists rows re-linked by name',/Goblet Squat/.test(T)&&/Romanian Deadlift/.test(T)&&/2 exercises were linked to the exercise their name says/.test(T));
ok('it lists exercises that need details before they count',/8 exercises are your own/.test(T)&&/Hammer Curl/.test(T));
ok('it lists text it kept as written',/4 entries were kept as you wrote them/.test(T)&&/1O/.test(T));
ok('it says nothing was deleted',/Nothing was deleted\. Your old data is kept untouched/.test(T));
click(n,'[data-act="moved-dismiss"]');
ok('the section can be dismissed',!/What changed when your data moved/.test(txt(n)));
ok('no em dashes in Settings',!/\u2014/.test(T+txt(w)));
finish([w,n]);
```

Because the harness re-runs the conversion on each boot from old-format values, `boot(NICO, …)` always has a report.

Run → FAILS at the first check.

- [ ] **Step 2: Store the effort wording on the athlete**

In `src/storage/legacy-keys.js`, add `'ta2-effort-display'` to `LEGACY_KEYS` and to `ATHLETE_FIELDS`: `'ta2-effort-display': ['', 'effortDisplay', 'text']`. In `athlete()`, change the initial `effortDisplay: 'chips'` to `effortDisplay: null` so "not chosen" reads as null like the other values. Add `'ta2-moved-dismissed': ['ui', 'movedDismissed', 'text']` the same way.

- [ ] **Step 3: Create `src/app/settings-page.js`**

```js
/* Settings: units, theme, effort wording, and your data. */
import { ctx } from './context.js';
import { esc } from './html.js';
import { unitPref } from './data-access.js';
import { savedLineText, fmtBackup } from './data-sheet.js';

const section = (title, desc, body) => '<section class="ta-rv-sec"><h2 class="ta-title">' + title + '</h2>' + (desc ? '<p class="ta-muted ta-body-sm" style="margin:0 0 10px">' + desc + '</p>' : '') + body + '</section>';
const chips = (act, cur, list) => '<div class="ta-lenses" style="flex-wrap:wrap">' + list.map(o => '<button class="ta-lens" style="min-height:44px" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + esc(o[1]) + '</button>').join('') + '</div>';
const KIND = { idb: 'It is stored in this browser’s database.', local: 'It is stored in this browser’s simple storage, because the database is not available here.', memory: 'This browser is not storing anything right now.' };
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

function movedHTML() {
  const db = ctx.store.db, r = db.kv.migrationReport;
  if (!r || ctx.LS.getItem('ta2-moved-dismissed')) return '';
  const custom = Object.values(db.customExercises).filter(c => !c.deleted && !c.pattern);
  if (!r.relinked.length && !custom.length && !r.unparsed.length) return '';
  const list = items => '<ul class="ta-body-sm" style="margin:6px 0 12px;padding-left:20px">' + items.map(x => '<li>' + x + '</li>').join('') + '</ul>';
  return section('What changed when your data moved', 'Your plan was moved to a safer way of saving. Nothing was deleted. Your old data is kept untouched.',
    (r.relinked.length ? '<div class="ta-body-sm">' + plural(r.relinked.length, 'exercise was', 'exercises were') + ' linked to the exercise their name says. Before, a renamed row was still counted as the exercise it started as.</div>' + list(r.relinked.map(x => esc(x.name) + ' in ' + esc(x.where))) : '') +
    (custom.length ? '<div class="ta-body-sm">' + plural(custom.length, 'exercise is', 'exercises are') + ' your own. They are not counted in the review until you say what they work. Open one in a session and choose Add details.</div>' + list(custom.map(c => esc(c.name))) : '') +
    (r.unparsed.length ? '<div class="ta-body-sm">' + plural(r.unparsed.length, 'entry was', 'entries were') + ' kept as you wrote them, because they could not be read as a number.</div>' + list(r.unparsed.map(u => '"' + esc(u.text) + '" for ' + esc(u.name) + ' in ' + esc(u.where))) : '') +
    '<button class="ta-btn ta-btn--quiet" data-act="moved-dismiss">Got it</button>');
}

export function settingsHTML() {
  const theme = ctx.LS.getItem('ta2-theme') || 'auto', effort = ctx.LS.getItem('ta2-effort-display') === 'rpe' ? 'rpe' : 'chips';
  return '<div class="ta-entry" style="max-width:720px"><div><button class="ta-btn ta-btn--text" style="padding:0" data-nav="today">Back to Today</button></div>' +
    '<h1 class="ta-display" style="font-size:28px;margin:14px 0 4px">Settings</h1>' +
    movedHTML() +
    section('Units', 'Used for load in gym mode and in your plan.', chips('set-units', unitPref(), [['lb', 'Pounds'], ['kg', 'Kilograms']])) +
    section('Theme', '', chips('set-theme', theme, [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Match my device']])) +
    section('Effort', 'How effort is worded. The meaning is the same either way.', chips('set-effort', effort, [['chips', 'Easy, Hard, Max'], ['rpe', 'RPE']])) +
    section('Your data', '', '<p class="ta-body-sm" style="margin:0 0 8px">Your plan and your logs are kept in this browser, on this device. Nothing is sent anywhere. ' + KIND[ctx.store.kind] + '</p>' +
      '<p class="ta-body-sm" style="margin:0 0 8px">Clearing site data removes it, and some phones clear it by themselves if the app is not opened for a while. Adding the app to your home screen and keeping a backup file are what protect it.</p>' +
      '<p class="ta-muted ta-body-sm" style="margin:0 0 12px"><span id="save-line">' + esc(savedLineText()) + '</span>' + esc(fmtBackup()) + '</p>' +
      '<button class="ta-btn ta-btn--quiet" data-act="opendata">Back up or restore</button>') +
    '</div>';
}
```

Export `savedLineText` and `fmtBackup` from `src/app/data-sheet.js` if they are not already exported.

- [ ] **Step 4: Create `src/app/actions/settings.js`**

```js
import { ctx } from '../context.js';
import { render } from '../router.js';
import { setTheme } from '../chrome.js';

function units(act) { ctx.LS.setItem('ta2-units', act.dataset.v === 'kg' ? 'kg' : 'lb'); render(); }
function theme(act) {
  const v = act.dataset.v;
  if (v === 'auto') { ctx.LS.removeItem('ta2-theme'); document.documentElement.setAttribute('data-theme', window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
  else setTheme(v);
  render();
}
function effort(act) { if (act.dataset.v === 'rpe') ctx.LS.setItem('ta2-effort-display', 'rpe'); else ctx.LS.removeItem('ta2-effort-display'); render(); }
function movedDismiss() { ctx.LS.setItem('ta2-moved-dismissed', '1'); render(); }

export const actions = { 'set-units': units, 'set-theme': theme, 'set-effort': effort, 'moved-dismiss': movedDismiss };
```

Register it in `src/app/start.js`.

- [ ] **Step 5: Route, render, and link**

In `src/app/router.js`: in `route()`, add `if(hash==='settings') return {view:'settings'};` beside the other named routes. In `render()`, add a branch beside `progress`:

```js
 } else if(S.current.view==='settings'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+settingsHTML()+'</div>';
```

In `src/app/chrome.js`, in `headerHTML`, add `<a data-nav="settings" aria-current="…">Settings</a>` after the Today link. In `src/app/data-sheet.js`, in `dataLinkHTML`, add after the backup button: `' · <button class="ta-btn ta-btn--text" data-nav="settings">Settings</button>'`.

The bottom nav keeps exactly three tabs: the t06 check for that must still pass.

- [ ] **Step 6: Run and commit**

```bash
npm test
git add -A
git commit -m "Settings: units, theme, effort wording, your data, and what changed in the move"
```

---

### Task E7: Works offline

**Goal:** Installable, and usable with no signal after one visit. Fonts bundled.

**Files:**
- Create: `public/manifest.webmanifest`, `public/icon.svg`
- Create: `scripts/write-sw.mjs`
- Modify: `package.json` (`build`), `index.html`, `src/main.js`, `src/styles/app.css`, `scripts/build-test-html.mjs`
- Modify: `data/LICENSES.md`
- Test: `tests/unit/sw.test.js`

**Acceptance Criteria:**
- [ ] `npm run build` writes `dist/sw.js` listing every file in `dist/`, with a cache name that changes when any file changes
- [ ] The page registers the service worker only in the real build
- [ ] No request goes to Google Fonts: `grep -r "fonts.googleapis" dist src index.html` prints nothing
- [ ] Each font's license is recorded in `data/LICENSES.md` after its license file has been read
- [ ] With the preview loaded once, turning off the network and reloading still opens the app, a session can be run in gym mode, and it is still there when the network returns

**Verify:** `npm run build && node -e "const s=require('fs').readFileSync('dist/sw.js','utf8');console.log(/const FILES = \[/.test(s), /ta-[0-9a-f]{12}/.test(s))"` → `true true`; then the manual offline check in Step 7

**Steps:**

- [ ] **Step 1: Install the fonts and read their licenses**

```bash
npm install @fontsource/shippori-mincho @fontsource/hanken-grotesk @fontsource/dm-mono
cat node_modules/@fontsource/shippori-mincho/LICENSE | head -5
cat node_modules/@fontsource/hanken-grotesk/LICENSE | head -5
cat node_modules/@fontsource/dm-mono/LICENSE | head -5
```

Each is expected to be the SIL Open Font License 1.1. If any is not, stop and ask Nico. Then replace the Fonts section of `data/LICENSES.md` with what was read:

```markdown
## Fonts (bundled with the app, not part of the open data)

- Shippori Mincho, Hanken Grotesk, DM Mono, via the @fontsource packages.
- License: SIL Open Font License 1.1, read from each package's LICENSE file on the date below.
- Checked: (date of this step)
```

- [ ] **Step 2: Bundle the fonts**

In `src/main.js`, add at the top, before `./styles/app.css`:

```js
import '@fontsource/shippori-mincho/500.css';
import '@fontsource/hanken-grotesk/400.css';
import '@fontsource/hanken-grotesk/500.css';
import '@fontsource/dm-mono/400.css';
```

In `src/styles/app.css`, delete the line that starts `@import url('https://fonts.googleapis.com/`.

In `scripts/build-test-html.mjs`, the test page does not need font files. Change the loader line to:

```js
  loader: { '.json': 'json', '.css': 'css', '.woff2': 'empty', '.woff': 'empty' },
```

- [ ] **Step 3: Write the failing test for the service worker writer**

Create `tests/unit/sw.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { serviceWorkerSource } from '../../scripts/write-sw.mjs';

describe('service worker source', () => {
  it('lists the files it was given and names the cache from their content', () => {
    const a = serviceWorkerSource([{ path: 'index.html', hash: 'aaa' }, { path: 'assets/app.js', hash: 'bbb' }]);
    expect(a).toContain('"./"');
    expect(a).toContain('"assets/app.js"');
    expect(/const CACHE = 'ta-[0-9a-f]{12}';/.test(a)).toBe(true);
  });
  it('changes the cache name when a file changes', () => {
    const name = s => /const CACHE = '(ta-[0-9a-f]{12})'/.exec(s)[1];
    const a = serviceWorkerSource([{ path: 'index.html', hash: 'aaa' }]), b = serviceWorkerSource([{ path: 'index.html', hash: 'aab' }]);
    expect(name(a)).not.toBe(name(b));
  });
  it('never lists itself or source maps', () => {
    const a = serviceWorkerSource([{ path: 'sw.js', hash: 'x' }, { path: 'assets/app.js.map', hash: 'y' }, { path: 'index.html', hash: 'z' }]);
    expect(a).not.toContain('"sw.js"');
    expect(a).not.toContain('.map"');
  });
});
```

Run → FAIL.

- [ ] **Step 4: Create `scripts/write-sw.mjs`**

```js
/* Writes dist/sw.js after `vite build`: a service worker that keeps every built file, so the app opens with no signal.
   Run by `npm run build`. The cache name is a hash of the files, so a new build replaces the old cache. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function serviceWorkerSource(files) {
  const keep = files.filter(f => f.path !== 'sw.js' && !f.path.endsWith('.map'));
  const name = 'ta-' + crypto.createHash('sha256').update(keep.map(f => f.path + ':' + f.hash).sort().join('|')).digest('hex').slice(0, 12);
  const list = keep.map(f => (f.path === 'index.html' ? './' : f.path));
  return `/* Generated by scripts/write-sw.mjs. Do not edit. */
const CACHE = '${name}';
const FILES = ${JSON.stringify(list)};
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  if (r.mode === 'navigate') { e.respondWith(fetch(r).catch(() => caches.match('./'))); return; }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r)));
});
`;
}

function walk(dir, base) {
  const out = [];
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) out.push(...walk(p, base));
    else out.push({ path: path.relative(base, p).split(path.sep).join('/'), hash: crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') });
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = walk('dist', 'dist');
  fs.writeFileSync('dist/sw.js', serviceWorkerSource(files));
  console.log('dist/sw.js: ' + files.filter(f => f.path !== 'sw.js' && !f.path.endsWith('.map')).length + ' files cached');
}
```

In `package.json`, change `"build": "vite build"` to `"build": "vite build && node scripts/write-sw.mjs"`.

Run: `npx vitest run tests/unit/sw.test.js` → 3 passed.

- [ ] **Step 5: Manifest, icon, and registration**

Create `public/icon.svg`, a plain stand-in (the seal color on paper) until Nico supplies icon art:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#F2F1ED"/><rect x="136" y="136" width="240" height="240" rx="18" fill="none" stroke="#BB3A24" stroke-width="22"/><text x="256" y="300" text-anchor="middle" font-family="serif" font-size="150" fill="#BB3A24">TA</text></svg>
```

The two colors are the light-theme `paper` (#F2F1ED) and `seal` (#BB3A24) from `design-system/tokens.json`.

Create `public/manifest.webmanifest`, using the same `paper` value for both colors:

```json
{
  "name": "Training Atlas",
  "short_name": "Atlas",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#F2F1ED",
  "theme_color": "#F2F1ED",
  "icons": [{ "src": "icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any" }]
}
```

In `index.html`, inside `<head>`:

```html
<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" href="./icon.svg" type="image/svg+xml">
<meta name="theme-color" content="#F2F1ED">
```

In `src/main.js`, at the end:

```js
if (!__TA_TEST__ && 'serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
```

Known limit to tell Nico: iPhone home-screen icons need a PNG. An SVG icon works for installing on Android and desktop. A PNG icon is a small design task.

- [ ] **Step 6: Build and check**

```bash
npm test
npm run build
grep -r "fonts.googleapis" dist src index.html
```

Expected: all tests pass; the build ends with `dist/sw.js: N files cached`; the grep prints nothing.

- [ ] **Step 7: Manual offline check, then commit**

```bash
npm run preview
```

Open the preview URL in Chrome. In DevTools, Application, Service workers: the worker is active. Reload once. In Network, choose Offline. Reload: the app opens. Start a session, log two sets, finish. Go back Online, reload: the session is in Your progress.

```bash
git add -A
git commit -m "Offline: service worker over every built file, bundled fonts, web app manifest"
```

---

### Task E8: Quality pass, preview, and Nico's phone checklist

**Goal:** Phase 1 is checked against its done-when list and working rules 7 and 8, deployed to the preview, and handed to Nico.

**Files:**
- Create: `tests/legacy/t15-copy-and-controls.js`
- Create: `docs/phase-1-checklist.md`

**Acceptance Criteria:**
- [ ] No screen contains an em dash, an emoji, or a banned word (streak, crush, smash, beast), checked by a suite that visits every route
- [ ] Every button on every screen has visible text or an `aria-label`
- [ ] The phase's done-when list is ticked with evidence (below)
- [ ] The preview URL is deployed and the checklist is given to Nico

**Verify:** `npm test` → all pass; `git push` → the Actions run is green and the Cloudflare preview updates

**Steps:**

- [ ] **Step 1: Write the suite**

Create `tests/legacy/t15-copy-and-controls.js`:

```js
/* Voice and control rules across every screen: no em dashes, no hype words, every button named. */
const {boot,ok,$$,click,txt,sheetT,go,makePlan,finish}=require('./harness.js');
const ROUTES=['atlas','plate:001','start','plan','today','review','progress','baseline','test:pushups','settings','summary'];
let w=boot();makePlan(w);
const pages={};
for(const r of ROUTES){go(w,r);pages[r]=txt(w)+' '+sheetT(w);}
click(w,'[data-act="opendata"]');pages['data sheet']=sheetT(w);click(w,'[data-act="closedata"]');
go(w,'plan');click(w,'[data-act="opensession"]');pages['session sheet']=sheetT(w);
for(const r of Object.keys(pages)){
 ok(r+': no em dash',!/\u2014/.test(pages[r]));
 ok(r+': no hype or guilt words',!/streak|crush|smash|beast|you missed|falling behind/i.test(pages[r]));
 ok(r+': no emoji',!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u.test(pages[r].replace(/[☽☀]/g,'')));
}
for(const r of ROUTES){go(w,r);ok(r+': every button has text or a label',$$(w,'button').every(b=>b.textContent.trim()||b.getAttribute('aria-label')));}
finish([w]);
```

The theme toggle uses the sun and moon characters `☀` and `☽` as its icon, with an `aria-label`. They are excluded from the emoji check on purpose.

Run: `npm run test:legacy` → fix any screen that fails by changing the copy, not the check.

- [ ] **Step 2: Check the three widths by hand**

Run `npm run dev`. At 375 px, 800 px, and 1280 px wide, in light and dark, open: Today, Plan (week board), a session sheet with a row expanded, gym mode, review, progress, settings. For each, confirm: nothing scrolls sideways, every control is at least 44 px (64 px in gym mode), text contrast is readable, and Tab reaches every control in a sensible order. Write what you find in `docs/phase-1-checklist.md` under "Layout check", including anything that fails.

- [ ] **Step 3: Tick the done-when list with evidence**

Create `docs/phase-1-checklist.md`:

```markdown
# Phase 1: done-when, with evidence

Fill each line with the command output or the screen where it was seen.

- [ ] The rebuilt suites and the 95 baseline checks pass. Evidence: last line of `npm test`.
- [ ] Nico's real backup migrates with nothing lost. Evidence: `tests/unit/legacy-keys.test.js`, 6 sessions and 35 rows; `tests/legacy/t12-idb-boot.js`.
- [ ] The library has several hundred licensed exercises with muscle data. Evidence: counts printed by `node scripts/import-exercises.mjs`; `data/LICENSES.md`.
- [ ] No planner field that holds a number or a choice is free text. Evidence: `tests/legacy/t13-structured-rows.js`, first check.
- [ ] Logging a set that went to plan takes one tap. Evidence: `tests/legacy/t02-gym.js`, "one tap logs a set that went to plan".
- [ ] The preview works offline on a phone. Evidence: Nico's check below.

## Layout check

(Findings from Step 2.)

## For Nico, on your phone

Open the preview link. About ten minutes.

1. Add it to your home screen, then open it from there.
2. In Settings, Your data, restore your backup file from 2026-09-30. Read "What changed when your data moved". Does it match what you expect?
3. Open Strength B - Legs and Abs. Is Goblet Squat shown as a squat now? Add details to one of your own exercises.
4. Change a row: sets, a rep range, a load, the effort chip, rest. Does anything still feel like typing into a document?
5. Put your phone in airplane mode. Start a session in gym mode. Log every set that goes to plan with one tap each. Change the effort on one. Finish.
6. Turn airplane mode off. Is the session in Your progress? Does the saved line show a time?
7. Close the app, reopen it. Is everything still there?

Tell Claude what felt wrong, slow, or unclear. Phase 2 does not start until you say this is good.
```

- [ ] **Step 4: Deploy and hand over**

```bash
npm test
git add -A
git commit -m "Phase 1 quality pass and checklist"
git push
```

Wait for the Actions run to go green and the Cloudflare preview to update. Give Nico the preview URL and the "For Nico, on your phone" list. Stop. Do not start Phase 2 until he signs off.
