# Phase 2, Part B: The load engine and the body map

> Part of [Phase 2: Planner surfaces](2026-10-01-phase-2-planner-surfaces.md). Read the index first. Part A must be complete.

**Goal of this part:** the plan shows what it works from day one. For any session, week, or block the app counts sets per muscle, movement balance, how often each muscle is trained, and endurance time and distance. A front and back body map shades by weekly sets, and a tap shows which exercises contribute. Logged sessions and quick-logged activity feed the same count.

**State of the code in this part.** None of it was run during planning. Every task is test-first. The numbers in the tests were counted by hand from `data/exercises/library.json` as it stands at commit `4a171ee`.

**Counting rules, stated once.** These are the app's conventions, and the app says so on screen. None is presented as a research finding.

1. Sets in **Main work** and **Accessories** are counted. Warm-up, Skill and power, Conditioning and Cooldown are not. This is the same set of sections the review already counts.
2. A set counts **one** for each main muscle of the exercise and **half** for each helper muscle. The half is a counting convention.
3. An exercise with no muscle data is **listed as not counted**. It is never guessed.
4. How often a muscle is trained is the number of sessions a week in which it is a main muscle of at least one counted exercise.
5. Endurance is counted from Conditioning rows, and from Main work rows in Cardio and Skill sessions, when the row's target is a time or a distance. A range counts at its **low end**. If such a session has no timed or measured row, the session's own minutes are used. Intensity is the row's effort (Easy, Hard, Max counts as hard), or the session's intensity when the row has none.

**Known limit, for Nico.** Of the 70 core exercises, 27 have no muscle data in the imported dataset (dip, kettlebell deadlift, band row, kettlebell swing, triceps extension, and others, listed in `data/exercises/merge-report.md`). They show as "not counted yet". Filling them in means writing muscle facts by hand, which needs a source. That is raised in the index under "Stops that need Nico".

---

### Task B1: A row and a session as they are in one week

**Goal:** Pure functions that lay a week's changes over the every-week version of a row.

**Files:**
- Create: `src/engine/week-view.js`
- Create: `tests/unit/week-view.test.js`

**Acceptance Criteria:**
- [ ] `rowForWeek(row, 4)` returns the row with week 4's changed fields on top, and the row itself when week 4 has no changes or no week is given
- [ ] `sessionForWeek` does the same for every row of a session and does not change the session it was given
- [ ] `overrideOf(base, edited)` returns only the fields that differ, from the list of fields a week may change
- [ ] `hasOverride` is true only when the week has at least one changed field

**Verify:** `npx vitest run tests/unit/week-view.test.js` → all pass

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `tests/unit/week-view.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { rowForWeek, sessionForWeek, overrideOf, hasOverride, OVERRIDE_FIELDS } from '../../src/engine/week-view.js';

const row = extra => Object.assign({ id: 'r1', exerciseId: 'goblet', customExerciseId: null, name: 'Goblet squat', sets: 3,
  target: { measure: 'reps', lo: 8, hi: 12, unit: null, side: null }, targetRaw: null, effort: { kind: 'level', level: 'hard' },
  rest: { sec: 90, unit: 's', note: '' }, restRaw: null, load: { value: 40, unit: 'lb' }, notes: '', weeks: {} }, extra || {});

describe('a row in one week', () => {
  it('is the every-week row when that week has no changes', () => {
    const r = row();
    expect(rowForWeek(r, 4)).toBe(r);
    expect(rowForWeek(r, null)).toBe(r);
    expect(rowForWeek(row({ weeks: { 4: {} } }), 4).sets).toBe(3);
  });
  it('has that week\'s changes on top, and nothing else changes', () => {
    const r = row({ weeks: { 4: { sets: 2, load: null } } });
    const w4 = rowForWeek(r, 4);
    expect(w4.sets).toBe(2); expect(w4.load).toBeNull();
    expect(w4.target).toEqual(r.target); expect(w4.name).toBe('Goblet squat'); expect(w4.id).toBe('r1');
    expect(rowForWeek(r, 3).sets).toBe(3);
    expect(r.sets).toBe(3);
  });
  it('ignores fields a week may not change', () => {
    const r = row({ weeks: { 2: { name: 'Something else', exerciseId: 'bench', sets: 5 } } });
    const w2 = rowForWeek(r, 2);
    expect(w2.name).toBe('Goblet squat'); expect(w2.exerciseId).toBe('goblet'); expect(w2.sets).toBe(5);
  });
  it('knows whether a week has changes', () => {
    expect(hasOverride(row({ weeks: { 4: { sets: 2 } } }), 4)).toBe(true);
    expect(hasOverride(row({ weeks: { 4: {} } }), 4)).toBe(false);
    expect(hasOverride(row(), 4)).toBe(false);
  });
});

describe('a session in one week', () => {
  const s = { id: 's1', name: 'A', sections: { warmup: [], skill: [], main: [row({ weeks: { 4: { sets: 1 } } }), row({ id: 'r2' })], acc: [], cond: [], cool: [] } };
  it('applies the week to every row and leaves the session alone', () => {
    const w4 = sessionForWeek(s, 4);
    expect(w4.sections.main.map(r => r.sets)).toEqual([1, 3]);
    expect(s.sections.main[0].sets).toBe(3);
    expect(w4.name).toBe('A');
  });
  it('is the session itself when no week is given', () => { expect(sessionForWeek(s, null)).toBe(s); });
});

describe('what changed in a week', () => {
  it('is only the fields that differ', () => {
    const base = row(), edited = Object.assign({}, base, { sets: 2, notes: 'easy week', name: 'Renamed' });
    expect(overrideOf(base, edited)).toEqual({ sets: 2, notes: 'easy week' });
  });
  it('is empty when nothing differs', () => { expect(overrideOf(row(), row())).toEqual({}); });
  it('records a cleared field as null', () => {
    expect(overrideOf(row(), Object.assign({}, row(), { load: null }))).toEqual({ load: null });
  });
  it('covers sets, target, effort, rest, load and notes', () => {
    expect(OVERRIDE_FIELDS).toEqual(['sets', 'target', 'targetRaw', 'effort', 'rest', 'restRaw', 'load', 'notes']);
  });
});
```

Run: `npx vitest run tests/unit/week-view.test.js` → FAIL, the module does not exist.

- [ ] **Step 2: Write `src/engine/week-view.js`**

```js
/* What a row or a session looks like in one week of the block: the every-week version with that week's changes on top.
   A week may change how much (sets, target, effort, rest, load, notes). It may not change which exercise a row is.
   Pure: no DOM, no storage. */
export const OVERRIDE_FIELDS = ['sets', 'target', 'targetRaw', 'effort', 'rest', 'restRaw', 'load', 'notes'];

export function hasOverride(row, week) {
  const o = row && row.weeks && week ? row.weeks[week] : null;
  return !!o && OVERRIDE_FIELDS.some(f => f in o);
}

export function rowForWeek(row, week) {
  if (!hasOverride(row, week)) return row;
  const out = Object.assign({}, row), o = row.weeks[week];
  for (const f of OVERRIDE_FIELDS) if (f in o) out[f] = o[f];
  return out;
}

export function sessionForWeek(session, week) {
  if (!week) return session;
  const sections = {};
  for (const k of Object.keys(session.sections)) sections[k] = session.sections[k].map(r => rowForWeek(r, week));
  return Object.assign({}, session, { sections });
}

/* The difference between an edited copy and the every-week row: only the fields that differ. */
export function overrideOf(base, edited) {
  const o = {}, val = v => (v === undefined ? null : v);
  for (const f of OVERRIDE_FIELDS) if (JSON.stringify(val(edited[f])) !== JSON.stringify(val(base[f]))) o[f] = val(edited[f]);
  return o;
}
```

Run: `npx vitest run tests/unit/week-view.test.js tests/unit/engine-purity.test.js` → all pass.

- [ ] **Step 3: Commit**

```bash
git add src/engine/week-view.js tests/unit/week-view.test.js
git commit -m "Engine: a row and a session as they are in one week of the block"
```

---

### Task B2: The load engine, from the plan

**Goal:** For a session, a week, or a block, count sets per muscle, sets per movement, sessions per muscle, and endurance minutes and distance, from the plan alone.

**Files:**
- Create: `src/engine/load.js`
- Create: `tests/unit/load.test.js`

**Acceptance Criteria:**
- [ ] On the two-session test plan, the per-muscle counts equal the hand count in the test (shoulders 7.5, calves 6, biceps 5, and the rest)
- [ ] Warm-up and cooldown rows are not counted
- [ ] An exercise with no muscle data is listed under `uncounted` with a reason, and its movement still counts
- [ ] A rotation weights each session by workouts a week divided by rotation length
- [ ] A week's changes are used when a week is given
- [ ] `blockLoad` sums every week of the block and keeps the per-week results
- [ ] Endurance minutes and kilometres follow counting rule 5

**Verify:** `npx vitest run tests/unit/load.test.js` → all pass

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `tests/unit/load.test.js`:

```js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { planLoad, blockLoad, exerciseOf, WORK_SECTIONS, HELPER_WEIGHT } from '../../src/engine/load.js';
import { parseTarget, parseEffort } from '../../src/engine/prescription-text.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/library.json', 'utf8'));
const byId = {}; LIB.forEach(x => { byId[x.id] = x; });
let n = 0;
const row = (exerciseId, sets, extra) => Object.assign({ id: 'r' + (++n), exerciseId, customExerciseId: null, name: byId[exerciseId] ? byId[exerciseId].name : String(exerciseId),
  sets, target: null, targetRaw: null, effort: null, rest: null, restRaw: null, load: null, notes: '', weeks: {} }, extra || {});
const session = (id, name, type, parts, extra) => Object.assign({ id, name, type, int: 'moderate', min: 40,
  sections: Object.assign({ warmup: [], skill: [], main: [], acc: [], cond: [], cool: [] }, parts) }, extra || {});
const sets = (load, m) => (load.muscles[m] ? load.muscles[m].sets : 0);
const opts = extra => Object.assign({ byId, custom: {} }, extra || {});

/* The hand-counted plan. A: goblet 3, push-up 3, one-arm row 3, plank 3, curl 2. B: RDL 3, overhead press 3, pull-up 3, calf raise 3.
   Main muscle = 1 per set, helper = 0.5 per set, from data/exercises/library.json. */
const rdlRow = row('rdl', 3);
const A = session('A', 'Strength A', 'strength', { warmup: [row('jrope', 2)], main: [row('goblet', 3), row('pushup', 3), row('dbrow', 3)], acc: [row('plank', 3), row('curl', 2)], cool: [row('hamstretch', 1)] });
const B = session('B', 'Strength B', 'strength', { main: [rdlRow, row('ohp', 3), row('pullup', 3)], acc: [row('calf', 3)] });
const WEEK = [{ session: A, weight: 1, day: 0 }, { session: B, weight: 1, day: 3 }];
const HAND = { quads: 3, calves: 6, glutes: 3, hamstrings: 4.5, shoulders: 7.5, chest: 4.5, triceps: 3, 'upper-back': 4.5, biceps: 5, lats: 4.5, abs: 3, forearms: 1, 'lower-back': 1.5 };

describe('the counting rules', () => {
  it('counts Main work and Accessories, and a helper muscle as half', () => {
    expect(WORK_SECTIONS).toEqual(['main', 'acc']);
    expect(HELPER_WEIGHT).toBe(0.5);
  });
});

describe('sets per muscle for a week, from the plan', () => {
  const load = planLoad(WEEK, opts());
  it('matches the hand count for every muscle', () => {
    for (const m of Object.keys(HAND)) expect(sets(load, m), m).toBe(HAND[m]);
    expect(Object.keys(load.muscles).sort()).toEqual(Object.keys(HAND).sort());
  });
  it('counts 26 sets in all, and leaves the warm-up and the cooldown out', () => {
    expect(load.sets).toBe(26);
    expect(load.uncounted).toEqual([]);
  });
  it('splits each muscle into main and helper sets', () => {
    expect(load.muscles.shoulders.direct).toBe(3); expect(load.muscles.shoulders.helper).toBe(4.5);
    expect(load.muscles.abs.direct).toBe(3); expect(load.muscles.abs.helper).toBe(0);
  });
  it('says which exercises feed a muscle, biggest first', () => {
    expect(load.muscles.shoulders.rows.map(r => r.name + '|' + r.session + '|' + r.sets + '|' + r.part)).toEqual([
      'Overhead press|Strength B|3|main', 'Goblet squat|Strength A|1.5|helper', 'Push-up|Strength A|1.5|helper', 'One-arm dumbbell row|Strength A|1.5|helper']);
  });
  it('counts how many sessions train each muscle as a main muscle', () => {
    expect(load.muscles.shoulders.sessions).toBe(1);
    expect(load.muscles.calves.sessions).toBe(1);
    expect(load.muscles.glutes.sessions).toBe(0);
    const twice = planLoad([{ session: A, weight: 1, day: 0 }, { session: A, weight: 1, day: 4 }], opts());
    expect(twice.muscles.chest.sessions).toBe(2); expect(twice.muscles.chest.sets).toBe(6);
    expect(twice.muscles.chest.rows.length).toBe(1); expect(twice.muscles.chest.rows[0].sets).toBe(6);
  });
  it('counts sets per movement', () => {
    expect(load.patterns).toEqual({ squat: 3, push: 6, pull: 6, core: 3, arms: 2, hinge: 3, single: 3 });
  });
});

describe('what is not counted', () => {
  it('lists an exercise with no muscle data, and still counts its movement', () => {
    const s = session('S', 'Push day', 'strength', { main: [row('dip', 3), row('pushup', 2)] });
    const load = planLoad([{ session: s, weight: 1, day: 0 }], opts());
    expect(load.uncounted).toEqual([{ sessionId: 'S', session: 'Push day', rowId: s.sections.main[0].id, name: 'Dip', sets: 3, why: 'no-muscles' }]);
    expect(load.patterns.push).toBe(5);
    expect(sets(load, 'chest')).toBe(2); expect(load.sets).toBe(2);
  });
  it('counts your own exercise once it has muscles, and lists it until then', () => {
    const custom = { cx1: { id: 'cx1', name: 'Landmine press', deleted: false, primaryMuscles: ['shoulders'], secondaryMuscles: ['triceps'], pattern: 'push' },
      cx2: { id: 'cx2', name: 'Mystery move', deleted: false, primaryMuscles: null, secondaryMuscles: null, pattern: null } };
    const s = session('S', 'Mine', 'strength', { main: [row(null, 4, { customExerciseId: 'cx1', name: 'Landmine press' }), row(null, 2, { customExerciseId: 'cx2', name: 'Mystery move' }), row(null, 1, { name: 'Typed in' })] });
    const load = planLoad([{ session: s, weight: 1, day: 0 }], opts({ custom }));
    expect(sets(load, 'shoulders')).toBe(4); expect(sets(load, 'triceps')).toBe(2); expect(load.patterns).toEqual({ push: 4 });
    expect(load.uncounted.map(u => u.name + ':' + u.why)).toEqual(['Mystery move:no-muscles', 'Typed in:unknown']);
  });
  it('reads an exercise from the library or from your own', () => {
    expect(exerciseOf({ exerciseId: 'pushup' }, byId, {})).toEqual({ primary: ['chest'], secondary: ['shoulders', 'triceps'], pattern: 'push' });
    expect(exerciseOf({ exerciseId: null, customExerciseId: null }, byId, {})).toBeNull();
  });
});

describe('rotations and single weeks', () => {
  it('weights each session by how often it comes round', () => {
    const load = planLoad([{ session: A, weight: 1.5, day: -1 }, { session: B, weight: 1.5, day: -1 }], opts());
    expect(sets(load, 'quads')).toBe(4.5); expect(sets(load, 'shoulders')).toBe(11.25); expect(load.sets).toBe(39);
    expect(load.muscles.shoulders.sessions).toBe(1.5);
  });
  it('uses a week\'s changes when a week is given', () => {
    rdlRow.weeks = { 4: { sets: 1 } };
    expect(sets(planLoad(WEEK, opts({ week: 4 })), 'hamstrings')).toBe(2.5);
    expect(sets(planLoad(WEEK, opts({ week: 3 })), 'hamstrings')).toBe(4.5);
    expect(sets(planLoad(WEEK, opts()), 'hamstrings')).toBe(4.5);
  });
  it('sums a block week by week', () => {
    rdlRow.weeks = { 4: { sets: 1 } };
    const block = blockLoad(WEEK, 8, opts());
    expect(block.perWeek.length).toBe(8);
    expect(block.sets).toBe(206);
    expect(sets(block, 'hamstrings')).toBe(34);
    expect(sets(block, 'shoulders')).toBe(60);
    rdlRow.weeks = {};
  });
});

describe('endurance', () => {
  const t = text => parseTarget(text), e = text => parseEffort(text);
  const C = session('C', 'Cardio', 'cardio', { warmup: [row('bike-wu', 1, { target: t('5 min') })], cond: [row('z2bike', 1, { target: t('30-45 min'), effort: e('Talk pace') }), row('rowint', 6, { target: t('1 min'), effort: e('Hard') })] }, { int: 'easy', min: 50 });
  const K = session('K', 'Climbing', 'skill', { main: [row(null, 1, { name: 'Climbing session' })] }, { int: 'moderate', min: 45 });
  const R = session('R', 'Run', 'cardio', { cond: [row('run', 1, { target: t('5 km') }), row('sprint', 4, { target: t('20 m'), effort: e('Max') })] }, { int: 'moderate', min: 30 });
  it('counts timed rows at the low end of a range, by intensity', () => {
    const load = planLoad([{ session: C, weight: 1, day: 1 }], opts());
    expect(load.endurance).toEqual({ easy: 30, moderate: 0, hard: 6, minutes: 36, km: 0 });
  });
  it('uses the session\'s minutes when a cardio or skill session has no timed row', () => {
    expect(planLoad([{ session: K, weight: 1, day: 2 }], opts()).endurance).toEqual({ easy: 0, moderate: 45, hard: 0, minutes: 45, km: 0 });
  });
  it('counts distance rows in kilometres', () => {
    expect(planLoad([{ session: R, weight: 1, day: 2 }], opts()).endurance).toEqual({ easy: 0, moderate: 0, hard: 0, minutes: 0, km: 5.08 });
  });
  it('a strength session adds nothing unless it has conditioning', () => {
    expect(planLoad(WEEK, opts()).endurance.minutes).toBe(0);
    const withFinisher = session('F', 'Strength', 'strength', { main: [row('pushup', 3)], cond: [row('rowint', 4, { target: t('1 min'), effort: e('Hard') })] });
    expect(planLoad([{ session: withFinisher, weight: 1, day: 0 }], opts()).endurance.hard).toBe(4);
  });
});
```

Run: `npx vitest run tests/unit/load.test.js` → FAIL, the module does not exist.

- [ ] **Step 2: Write `src/engine/load.js`**

```js
/* The load engine: what a plan, or what was logged, asks of the body.
   Sets per muscle, sets per movement, sessions per muscle, and endurance time and distance.
   The counting rules are conventions, stated in the comments and shown to the person on screen. Nothing here is advice.
   Pure: no DOM, no storage. */
import { effortLevel } from './prescription-text.js';
import { sessionForWeek } from './week-view.js';

/* The sections whose sets are working sets: the same two the review counts. */
export const WORK_SECTIONS = ['main', 'acc'];
/* A set counts one for a main muscle and this much for a helper muscle. A counting convention, not a research finding. */
export const HELPER_WEIGHT = 0.5;

const KM = { m: 0.001, km: 1, mi: 1.609344 };
const INT_LEVEL = { easy: 'easy', moderate: 'moderate', hard: 'hard' };
const round2 = v => Math.round(v * 100) / 100;

/* row or logged set -> { primary, secondary, pattern }, or null when the exercise is not known. */
export function exerciseOf(row, byId, custom) {
  const x = row.exerciseId ? byId[row.exerciseId] : null;
  if (x) return { primary: x.primaryMuscles && x.primaryMuscles.length ? x.primaryMuscles : null, secondary: x.secondaryMuscles || [], pattern: x.pattern || null };
  const c = row.customExerciseId && custom ? custom[row.customExerciseId] : null;
  if (c && !c.deleted) return { primary: c.primaryMuscles && c.primaryMuscles.length ? c.primaryMuscles : null, secondary: c.secondaryMuscles || [], pattern: c.pattern || null };
  return null;
}

function emptyLoad() { return { sets: 0, muscles: {}, patterns: {}, endurance: { easy: 0, moderate: 0, hard: 0, minutes: 0, km: 0 }, uncounted: [] }; }
function muscle(out, id) { return out.muscles[id] || (out.muscles[id] = { sets: 0, direct: 0, helper: 0, sessions: 0, rows: [] }); }
function credit(out, id, n, part, src) {
  const m = muscle(out, id);
  m.sets += n; m[part === 'main' ? 'direct' : 'helper'] += n;
  const same = m.rows.find(r => r.key === src.key && r.part === part);
  if (same) same.sets += n; else m.rows.push({ key: src.key, sessionId: src.sessionId, session: src.session, name: src.name, sets: n, part });
}
/* n sets of one exercise. hit collects the muscles this session trained as a main muscle. */
function addSets(out, x, n, src, hit) {
  if (x && x.pattern) out.patterns[x.pattern] = (out.patterns[x.pattern] || 0) + n;
  if (!x || !x.primary) { out.uncounted.push({ sessionId: src.sessionId, session: src.session, rowId: src.rowId, name: src.name, sets: n, why: x ? 'no-muscles' : 'unknown' }); return; }
  out.sets += n;
  for (const m of x.primary) { credit(out, m, n, 'main', src); hit[m] = 1; }
  for (const m of x.secondary) if (x.primary.indexOf(m) < 0) credit(out, m, n * HELPER_WEIGHT, 'helper', src);
}

/* Easy, moderate or hard: the row's effort when it has one, the session's intensity otherwise. Max counts as hard. */
function levelFor(effort, sessionInt) {
  const l = effortLevel(effort);
  if (l === 'easy') return 'easy';
  if (l === 'hard' || l === 'max') return 'hard';
  return INT_LEVEL[sessionInt] || 'moderate';
}
const isEndurance = s => s.type === 'cardio' || s.type === 'skill';
function addMinutes(out, level, min) { out.endurance[level] += min; out.endurance.minutes += min; }

function addSession(out, s, w, o) {
  const hit = {};
  for (const sec of WORK_SECTIONS) for (const row of (s.sections[sec] || [])) {
    const n = (+row.sets || 0) * w; if (!n) continue;
    addSets(out, exerciseOf(row, o.byId, o.custom), n, { key: s.id + '/' + row.id, sessionId: s.id, session: s.name, rowId: row.id, name: row.name }, hit);
  }
  for (const m of Object.keys(hit)) muscle(out, m).sessions += w;
  let measured = false;
  for (const row of (s.sections.cond || []).concat(isEndurance(s) ? (s.sections.main || []) : [])) {
    const t = row.target, n = (+row.sets || 0) * w;
    if (!t || !n) continue;
    if (t.measure === 'time') { addMinutes(out, levelFor(row.effort, s.int), n * t.lo / 60); measured = true; }
    else if (t.measure === 'distance') { out.endurance.km += n * t.lo * (KM[t.unit] || 0); measured = true; }
  }
  if (!measured && isEndurance(s) && +s.min > 0) addMinutes(out, INT_LEVEL[s.int] || 'moderate', +s.min * w);
}

function finish(out) {
  out.sets = round2(out.sets);
  for (const id of Object.keys(out.muscles)) {
    const m = out.muscles[id];
    m.sets = round2(m.sets); m.direct = round2(m.direct); m.helper = round2(m.helper); m.sessions = round2(m.sessions);
    m.rows.forEach(r => { r.sets = round2(r.sets); delete r.key; });
    m.rows.sort((a, b) => b.sets - a.sets);
  }
  for (const p of Object.keys(out.patterns)) out.patterns[p] = round2(out.patterns[p]);
  for (const k of Object.keys(out.endurance)) out.endurance[k] = round2(out.endurance[k]);
  out.uncounted.forEach(u => { u.sets = round2(u.sets); });
  return out;
}

/* entries: [{ session, weight }] as given by weekEntries(). o = { byId, custom, week }.
   One entry with weight 1 gives the load of a single session. */
export function planLoad(entries, o) {
  const out = emptyLoad();
  for (const e of entries) addSession(out, sessionForWeek(e.session, o.week || null), e.weight, o);
  return finish(out);
}

/* Every week of a block, added up. perWeek keeps each week's own result, first week first. */
export function blockLoad(entries, weeks, o) {
  const out = emptyLoad(), perWeek = [];
  for (let w = 1; w <= weeks; w++) {
    for (const e of entries) addSession(out, sessionForWeek(e.session, w), e.weight, o);
    perWeek.push(planLoad(entries, Object.assign({}, o, { week: w })));
  }
  const done = finish(out); done.perWeek = perWeek;
  return done;
}
```

Run: `npx vitest run tests/unit/load.test.js tests/unit/engine-purity.test.js` → all pass.

If a hand-count check fails, first open `data/exercises/library.json` and confirm the muscles of the exercise in question still match the comment at the top of the test. If the data changed, recount by hand and update `HAND`. If the data did not change, the engine is wrong.

- [ ] **Step 3: Commit**

```bash
git add src/engine/load.js tests/unit/load.test.js
git commit -m "Load engine: sets per muscle, movement balance, frequency and endurance, from the plan"
```

---

### Task B3: Load from what was logged

**Goal:** The same count from logged sessions and quick-logged activity. Logged sets remember which section they came from.

**Files:**
- Modify: `src/engine/load.js`, `tests/unit/load.test.js`
- Modify: `src/storage/legacy-keys.js`, `tests/unit/legacy-keys.test.js`
- Modify: `src/app/actions/gym.js`

**Acceptance Criteria:**
- [ ] `doneLoad(logs, activities, o)` counts one set per logged set in Main work or Accessories, using the set's own `sec`
- [ ] A logged set with no `sec` (logged before this phase) finds its section from the session it belongs to, then from the library's default
- [ ] A timed set in Conditioning, or in Main work of a cardio or skill session, adds its recorded minutes to endurance
- [ ] A cardio or skill activity adds its minutes at its intensity, and its distance. Other activities add nothing to endurance
- [ ] A set logged in gym mode carries `sec`, and the bridge keeps it through a read and a write

**Verify:** `npx vitest run tests/unit/load.test.js tests/unit/legacy-keys.test.js` → all pass. `npm test` → ALL PASS.

**Steps:**

- [ ] **Step 1: Add the failing tests**

Append to `tests/unit/load.test.js`:

```js
import { doneLoad } from '../../src/engine/load.js';

describe('load from what was logged', () => {
  const set = (exerciseId, extra) => Object.assign({ exerciseId, customExerciseId: null, name: byId[exerciseId].name, kind: 'reps', i: 0, set: 1, t: 1 }, extra || {});
  const sessions = { A: A, C: session('C', 'Cardio', 'cardio', { cond: [row('z2bike', 1)] }, { int: 'easy' }) };
  it('counts one set per logged set in Main work or Accessories', () => {
    const log = { sessionId: 'A', name: 'Strength A', date: '2026-10-01T10:00:00.000Z',
      sets: [set('jrope', { sec: 'warmup' }), set('goblet', { sec: 'main' }), set('goblet', { sec: 'main' }), set('goblet', { sec: 'main' }), set('pushup', { sec: 'main' })] };
    const load = doneLoad([log], [], opts({ sessions }));
    expect(sets(load, 'quads')).toBe(3); expect(sets(load, 'chest')).toBe(1); expect(sets(load, 'shoulders')).toBe(2);
    expect(load.sets).toBe(4); expect(load.muscles.quads.sessions).toBe(1);
    expect(load.muscles.quads.rows).toEqual([{ sessionId: 'A', session: 'Strength A', name: 'Goblet squat', sets: 3, part: 'main' }]);
  });
  it('finds the section of an older set from its session, then from the library', () => {
    const log = { sessionId: 'A', name: 'Strength A', date: '2026-10-01T10:00:00.000Z', sets: [set('plank', { kind: 'time' }), set('jrope'), set('bench')] };
    const load = doneLoad([log], [], opts({ sessions }));
    expect(sets(load, 'abs')).toBe(1);        // plank is in A's accessories
    expect(sets(load, 'quads')).toBe(0);      // jump rope is in A's warm-up
    expect(sets(load, 'chest')).toBe(1);      // bench is not in A: the library says Main work
  });
  it('adds recorded minutes of timed endurance sets', () => {
    const log = { sessionId: 'C', name: 'Cardio', date: '2026-10-01T10:00:00.000Z', sets: [set('z2bike', { kind: 'time', sec: 'cond', durationSec: 1800 })] };
    expect(doneLoad([log], [], opts({ sessions })).endurance).toEqual({ easy: 30, moderate: 0, hard: 0, minutes: 30, km: 0 });
  });
  it('adds cardio and skill activities, and leaves other kinds out of endurance', () => {
    const acts = [{ type: 'cardio', minutes: 30, intensity: 'easy', distance: { value: 5, unit: 'km' } },
      { type: 'skill', minutes: 60, intensity: 'hard', distance: null }, { type: 'strength', minutes: 20, intensity: 'hard', distance: null },
      { type: 'cardio', minutes: 0, intensity: 'moderate', distance: { value: 2, unit: 'mi' } }];
    expect(doneLoad([], acts, opts({ sessions }))).toMatchObject({ sets: 0, endurance: { easy: 30, moderate: 0, hard: 60, minutes: 90, km: 8.22 } });
  });
});
```

Append to `tests/unit/legacy-keys.test.js`:

```js
describe('a logged set remembers its section', () => {
  it('keeps sec through a write and a read', () => {
    const db = emptyDb(), ctx = makeCtx();
    const done = { key: 'ex:bwsquat', name: 'Bodyweight squat', ex: 'bwsquat', i: 0, set: 1, kind: 'reps', load: null, reps: 12, unit: 'lb', t: 1, sec: 'main' };
    const old = { key: 'ex:plank', name: 'Plank', ex: 'plank', i: 1, set: 1, kind: 'time', target: '30-45 s', t: 2 };
    const pp = legacyPlan([session('s1', 'A', [])], { log: [{ sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 600, sets: [done, old] }] });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const rec = live(db.logs)[0];
    expect(rec.sets[0].sec).toBe('main'); expect(rec.sets[1].sec).toBeNull();
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan')).log[0];
    expect(back.sets[0].sec).toBe('main'); expect('sec' in back.sets[1]).toBe(false);
  });
});
```

Run both files → the new tests FAIL.

- [ ] **Step 2: Add `doneLoad` to `src/engine/load.js`**

Append:

```js
/* Which section a logged set belongs to: what it recorded, else the row of the same exercise in its session,
   else the library's default section for that exercise. */
function sectionOfLogged(set, session, byId) {
  if (set.sec) return set.sec;
  if (session && session.sections) {
    for (const k of Object.keys(session.sections)) for (const r of session.sections[k]) {
      if ((set.exerciseId && r.exerciseId === set.exerciseId) || (set.customExerciseId && r.customExerciseId === set.customExerciseId)) return k;
    }
  }
  const x = set.exerciseId ? byId[set.exerciseId] : null;
  return x && x.section ? x.section : null;
}

/* logs: log records. activities: activity records. o = { byId, custom, sessions } where sessions is the sessions collection. */
export function doneLoad(logs, activities, o) {
  const out = emptyLoad();
  for (const log of logs) {
    const s = o.sessions ? o.sessions[log.sessionId] : null, hit = {};
    for (const set of (log.sets || [])) {
      const sec = sectionOfLogged(set, s, o.byId);
      if (WORK_SECTIONS.indexOf(sec) > -1) {
        addSets(out, exerciseOf(set, o.byId, o.custom), 1, { key: log.sessionId + '/' + (set.exerciseId || set.customExerciseId || set.name), sessionId: log.sessionId, session: log.name, rowId: null, name: set.name }, hit);
      } else if (set.kind === 'time' && set.durationSec && (sec === 'cond' || (sec === 'main' && s && isEndurance(s)))) {
        addMinutes(out, levelFor(set.effort ? { kind: 'level', level: set.effort } : null, s ? s.int : 'moderate'), set.durationSec / 60);
      }
    }
    for (const m of Object.keys(hit)) muscle(out, m).sessions += 1;
  }
  for (const a of (activities || [])) {
    if (a.type !== 'cardio' && a.type !== 'skill') continue;
    if (+a.minutes > 0) addMinutes(out, INT_LEVEL[a.intensity] || 'moderate', +a.minutes);
    if (a.distance && +a.distance.value > 0) out.endurance.km += +a.distance.value * (KM[a.distance.unit] || 0);
  }
  return finish(out);
}
```

In `addSets`, the uncounted entry uses `src.rowId`, which is `null` for logged sets. That is intended: a logged set has no row to point at.

- [ ] **Step 3: Keep `sec` in the bridge**

In `src/storage/legacy-keys.js`, in `setToRecord`, change the line that builds `r` to include `sec`:

```js
  const r = { exerciseId: link.exerciseId, customExerciseId: link.customExerciseId, name: s.name, i: s.i, set: s.set, kind: s.kind, t: s.t,
    prescribed: s.prescribed || null, effort: s.effort || null, durationSec: s.durationSec === undefined ? null : s.durationSec, sec: s.sec || null };
```

In `recordToSet`, add after the `durationSec` line:

```js
  if (r.sec) s.sec = r.sec;
```

- [ ] **Step 4: Record `sec` in gym mode**

In `src/app/actions/gym.js`, in `act6`, change the line that builds `en` to:

```js
    var kind=setKind(cur.item), en={key:itemKey(cur.item),name:cur.item.name,ex:cur.item.ex||null,i:gym.i,set:gym.setNo,kind:kind,t:Date.now(),sec:cur.sec};
```

`flatItems` already returns `{ item, sec }` for each row, so `cur.sec` is the row's section.

Run: `npx vitest run tests/unit/load.test.js tests/unit/legacy-keys.test.js` → all pass. Run: `npm test` → ALL PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/load.js tests/unit/load.test.js src/storage/legacy-keys.js tests/unit/legacy-keys.test.js src/app/actions/gym.js
git commit -m "Load from what was logged: sets remember their section, activities feed endurance"
```

---

### Task B4: The body map drawing

**Goal:** A front and back figure with one region for every muscle group, shaded by a level from 0 to 1.

**Cost stop, settled this way.** The spec offers two routes: draw in-house, or search for an openly licensed asset. This plan draws a schematic figure in-house from simple shapes. That costs no lookups and needs no license, because nothing is traced or copied. It is a schematic, not an anatomical drawing. If Nico sees it in Task B5's preview and wants a more anatomical figure, the asset search is the fallback: about five to ten lookups to find candidates and read each license, recorded in `data/LICENSES.md`. Stop and tell him the cost before starting that search.

**Files:**
- Create: `src/design/body-map.js`
- Create: `tests/unit/body-map.test.js`
- Create: `design-system/components/BodyMap/README.md`
- Modify: `src/styles/app.css`

**Acceptance Criteria:**
- [ ] Every muscle id in `data/muscles.json` has at least one region, and no region names a muscle that is not in that file
- [ ] `bodyMapSVG(levels, opts)` returns one `<svg role="img">` with a front and a back figure
- [ ] A region with a level above 0 has class `is-worked` and a `fill-opacity` that rises with the level. A region at 0 has neither
- [ ] The selected muscle's regions have class `is-selected`, on both figures
- [ ] Every region carries `data-act="map-muscle"` and `data-v` with its muscle id

**Verify:** `npx vitest run tests/unit/body-map.test.js` → all pass

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `tests/unit/body-map.test.js`:

```js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { bodyMapSVG, REGIONS } from '../../src/design/body-map.js';

const MUSCLES = JSON.parse(fs.readFileSync('data/muscles.json', 'utf8')).map(m => m.id);
const regionsOf = (svg, m) => svg.match(new RegExp('<g class="ta-bm-m[^"]*" data-act="map-muscle" data-v="' + m + '"[^>]*>', 'g')) || [];

describe('the body map', () => {
  it('has a region for every muscle group, and none for anything else', () => {
    const drawn = Array.from(new Set(REGIONS.map(r => r.m))).sort();
    expect(drawn).toEqual(MUSCLES.slice().sort());
  });
  it('draws the front and the back', () => {
    expect(new Set(REGIONS.map(r => r.view))).toEqual(new Set(['front', 'back']));
    expect(REGIONS.filter(r => r.m === 'chest').map(r => r.view)).toEqual(['front']);
    expect(REGIONS.filter(r => r.m === 'glutes').map(r => r.view)).toEqual(['back']);
    expect(REGIONS.filter(r => r.m === 'shoulders').map(r => r.view).sort()).toEqual(['back', 'front']);
  });
  it('is one labelled image', () => {
    const svg = bodyMapSVG({}, { label: 'Body map. Most worked: shoulders.' });
    expect(svg).toMatch(/^<svg class="ta-bodymap" viewBox="0 0 270 262" role="img" aria-label="Body map. Most worked: shoulders.">/);
    expect(svg.match(/<svg/g).length).toBe(1);
    expect(svg).toMatch(/<\/svg>$/);
  });
  it('shades a worked muscle, more for a higher level, and leaves the rest plain', () => {
    const svg = bodyMapSVG({ chest: 1, quads: 0.5, abs: 0 });
    expect(regionsOf(svg, 'chest')[0]).toContain('is-worked');
    expect(regionsOf(svg, 'chest')[0]).toContain('fill-opacity:0.90');
    expect(regionsOf(svg, 'quads')[0]).toContain('fill-opacity:0.51');
    expect(regionsOf(svg, 'abs')[0]).not.toContain('is-worked');
    expect(regionsOf(svg, 'abs')[0]).not.toContain('fill-opacity');
    expect(regionsOf(svg, 'lats')[0]).not.toContain('is-worked');
  });
  it('keeps a level inside 0 to 1', () => {
    expect(regionsOf(bodyMapSVG({ chest: 7 }), 'chest')[0]).toContain('fill-opacity:0.90');
    expect(regionsOf(bodyMapSVG({ chest: -1 }), 'chest')[0]).not.toContain('is-worked');
  });
  it('marks the selected muscle on both figures', () => {
    const svg = bodyMapSVG({ shoulders: 1 }, { selected: 'shoulders' });
    expect(regionsOf(svg, 'shoulders').length).toBe(2);
    expect(regionsOf(svg, 'shoulders').every(g => g.includes('is-selected'))).toBe(true);
    expect(regionsOf(svg, 'chest')[0]).not.toContain('is-selected');
  });
  it('draws paired muscles on both sides and middle ones once', () => {
    const svg = bodyMapSVG({});
    const chest = svg.slice(svg.indexOf('data-v="chest"'));
    expect(chest.slice(0, chest.indexOf('</g></g>')).match(/<rect/g).length).toBe(2);
    const abs = svg.slice(svg.indexOf('data-v="abs"'));
    expect(abs.slice(0, abs.indexOf('</g>')).match(/<rect/g).length).toBe(1);
  });
});
```

Run: `npx vitest run tests/unit/body-map.test.js` → FAIL, the module does not exist.

- [ ] **Step 2: Write `src/design/body-map.js`**

```js
/* The body map: a plain front and back figure drawn for this app from simple shapes, with one region for each
   muscle group in data/muscles.json. It is a schematic, not an anatomical drawing. Nothing is traced or copied.
   Shade says how much, never good or bad. Pure: returns a string. */

/* Each figure is 120 wide and 262 tall. Shapes are drawn for the figure's right half (x from 60 to 120) and mirrored
   across the middle line, unless the region sits on the middle line (mid: true). */
const MIRROR = 'matrix(-1 0 0 1 120 0)';
const E = (cx, cy, rx, ry) => '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/>';
const R = (x, y, w, h, r) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '"/>';
const P = points => '<polygon points="' + points + '"/>';

export const REGIONS = [
  { m: 'neck', view: 'front', mid: true, shape: R(54, 33, 12, 9, 3) },
  { m: 'traps', view: 'front', shape: P('67,37 85,45 67,45') },
  { m: 'shoulders', view: 'front', shape: E(91, 54, 8, 10) },
  { m: 'chest', view: 'front', shape: R(61.5, 48, 21, 19, 6) },
  { m: 'biceps', view: 'front', shape: E(96, 80, 6, 14) },
  { m: 'forearms', view: 'front', shape: E(102, 112, 5, 15) },
  { m: 'abs', view: 'front', mid: true, shape: R(49, 70, 22, 46, 6) },
  { m: 'abductors', view: 'front', shape: E(86, 130, 4.5, 11) },
  { m: 'adductors', view: 'front', shape: E(64.5, 152, 3.5, 15) },
  { m: 'quads', view: 'front', shape: E(76, 168, 9.5, 26) },
  { m: 'calves', view: 'front', shape: E(76, 222, 6, 17) },
  { m: 'neck', view: 'back', mid: true, shape: R(54, 33, 12, 9, 3) },
  { m: 'traps', view: 'back', shape: P('60.5,36 85,45 60.5,60') },
  { m: 'shoulders', view: 'back', shape: E(91, 54, 8, 10) },
  { m: 'upper-back', view: 'back', shape: R(61.5, 61, 21, 14, 5) },
  { m: 'lats', view: 'back', shape: P('61.5,78 84,76 80,102 61.5,108') },
  { m: 'triceps', view: 'back', shape: E(96, 80, 6, 14) },
  { m: 'forearms', view: 'back', shape: E(102, 112, 5, 15) },
  { m: 'lower-back', view: 'back', mid: true, shape: R(49, 110, 22, 13, 5) },
  { m: 'abductors', view: 'back', shape: E(87, 130, 4, 10) },
  { m: 'glutes', view: 'back', shape: E(72, 137, 11, 11) },
  { m: 'hamstrings', view: 'back', shape: E(76, 172, 9.5, 23) },
  { m: 'calves', view: 'back', shape: E(76, 222, 8, 18) }
];

/* The outline of the right half: head, shoulder, arm, side, leg, foot. Mirrored for the left. */
const OUTLINE = 'M60,8 C67,8 72,13 72,21 C72,28 69,32 66,34 L66,41 L84,44 C96,45 101,51 101,62 L105,92 L109,126 C110,132 104,133 102,128 L96,100 L91,78 L89,104 L91,124 C93,150 91,172 88,196 L85,240 L90,252 L70,252 L70,240 L66,200 L61,152 L60,152';

function figure(view, dx, levels, selected) {
  const regions = REGIONS.filter(r => r.view === view).map(r => {
    const lv = Math.max(0, Math.min(1, +levels[r.m] || 0));
    return '<g class="ta-bm-m' + (lv > 0 ? ' is-worked' : '') + (selected === r.m ? ' is-selected' : '') + '" data-act="map-muscle" data-v="' + r.m + '"' +
      (lv > 0 ? ' style="fill-opacity:' + (0.12 + 0.78 * lv).toFixed(2) + '"' : '') + '>' +
      r.shape + (r.mid ? '' : '<g transform="' + MIRROR + '">' + r.shape + '</g>') + '</g>';
  }).join('');
  return '<g transform="translate(' + dx + ' 0)"><g class="ta-bm-outline"><path d="' + OUTLINE + '"/><path d="' + OUTLINE + '" transform="' + MIRROR + '"/></g>' + regions + '</g>';
}

/* levels: { muscleId: 0 to 1 }.  o = { selected: muscleId, label: text for screen readers } */
export function bodyMapSVG(levels, o) {
  o = o || {};
  return '<svg class="ta-bodymap" viewBox="0 0 270 262" role="img" aria-label="' + String(o.label || 'Body map').replace(/"/g, '&quot;') + '">' +
    figure('front', 0, levels || {}, o.selected) + figure('back', 150, levels || {}, o.selected) + '</svg>';
}
```

Run: `npx vitest run tests/unit/body-map.test.js` → all pass.

- [ ] **Step 3: Add the styles**

Append to `src/styles/app.css`:

```css
/* ============ BODY MAP ============ */
.ta-bodymap{display:block;width:100%;max-width:300px;height:auto}
.ta-bm-outline path{fill:none;stroke:var(--rule-strong);stroke-width:1;stroke-linejoin:round}
.ta-bm-m{fill:var(--paper-sunk);stroke:var(--rule);stroke-width:.75;cursor:pointer;transition:fill-opacity var(--dur-dial) var(--ease-dial)}
.ta-bm-m.is-worked{fill:var(--ink);stroke:none}
.ta-bm-m.is-selected{stroke:var(--focus);stroke-width:2}
```

The map uses ink only. It never uses the seal color, which has three jobs and this is not one of them, and never a question pigment.

- [ ] **Step 4: Add the design-system card**

Create `design-system/components/BodyMap/README.md`:

```markdown
# Body map

A front and back figure that shows how much each muscle group is trained. It appears on the plan overview (this week), in the session sheet, on the week board (a week or the whole block), and in the session summary.

## What it is

A schematic drawn for this app from simple shapes: one region for each of the 17 muscle groups in `data/muscles.json`. It is not an anatomical drawing and it is not traced from anything.

## Rules

- **Ink only.** A worked region is filled with ink, darker for more sets. An unworked region is the sunk paper tone with a hairline. No seal color, no question pigments, no red-to-green scales.
- **Shade is relative.** The darkest region is the most-trained muscle in this view. The map says how much, never "enough" or "too little". There are no target ranges on it.
- **Never alone.** The map always sits beside the list of muscles with their set counts. The list is how a keyboard or screen reader user reads the same thing. The figure itself is one labelled image.
- **Tap for detail.** Tapping a region or a list row shows which exercises feed that muscle and how much each adds.
- **Say what is not counted.** Exercises with no muscle data are listed under the map. They are never guessed.
- **Say how it is counted.** The counting rules sit behind "How this is counted", in plain words, including that the half set for a helper muscle is a convention.

## Motion

A region's shade changes with the dial motion (200ms). Nothing else moves.
```

- [ ] **Step 5: Commit**

```bash
git add src/design/body-map.js tests/unit/body-map.test.js src/styles/app.css design-system/components/BodyMap
git commit -m "Body map: a schematic front and back figure with a region for every muscle group"
```

---

### Task B5: The load panel, on the overview, the session sheet, the week board and the summary

**Goal:** The body map and its list, wherever a session, a week, or a block is shown.

**Files:**
- Create: `src/app/load-panel.js`
- Create: `src/app/actions/load.js`
- Create: `tests/legacy/t18-load.js`
- Modify: `tests/legacy/harness.js` (add `seedPlan`)
- Modify: `src/app/overview.js`, `src/app/session-sheet.js`, `src/app/week-board.js`, `src/app/gym.js`, `src/app/start.js`, `src/styles/app.css`

**Acceptance Criteria:**
- [ ] On the hand-counted test plan, the overview's Training load section shows the hand count for every muscle
- [ ] Tapping a muscle, on the figure or in the list, shows the exercises that feed it with their sets, and tapping again hides them
- [ ] "Done so far" shows sets from this week's logs, and is empty before anything is logged
- [ ] The session sheet shows one session's load behind "What this works"
- [ ] The week board shows the week, or the whole block
- [ ] The session summary shows what the logged session worked
- [ ] Exercises with no muscle data are listed as not counted
- [ ] The counting rules are stated on screen, including that the half set is a convention
- [ ] In a real browser at phone, tablet and desktop widths, the figure looks like a body, front and back

**Verify:** `npm test` → ALL PASS, including `t18-load.js`. Then the browser check in Step 8.

**Steps:**

- [ ] **Step 1: Add `seedPlan` to the harness**

In `tests/legacy/harness.js`, add above `module.exports`:

```js
/* A saved plan with exactly the sessions given, for suites that need known contents.
   rows are [exerciseId, name, sets, reps, effort, rest]. days maps a weekday index (0 = Monday) to session ids. */
const seedItem=(sid,i,r)=>({id:sid+'-'+i,ex:r[0],name:r[1],sets:String(r[2]),reps:r[3]||'',eff:r[4]||'',rest:r[5]||'',act:''});
function seedSession(id,name,type,parts,extra){
 const items={warmup:[],skill:[],main:[],acc:[],cond:[],cool:[]};let i=0;
 for(const k of Object.keys(parts||{})) items[k]=parts[k].map(r=>seedItem(id,i++,r));
 return Object.assign({id,name,type,int:'moderate',min:40,format:'Straight sets',rx:'',notes:'',items,plates:[]},extra||{});
}
function seedPlan(sessions,days,extra){
 const mon=new Date();mon.setDate(mon.getDate()-((mon.getDay()+6)%7));mon.setHours(9,0,0,0);
 const map={};sessions.forEach(s=>{map[s.id]=s;});
 const d={0:[],1:[],2:[],3:[],4:[],5:[],6:[]};for(const k of Object.keys(days)) d[k]=days[k];
 return {'ta2-draft-plan':'["204"]','ta2-committed':'1','ta2-plan-prefs':'{"days":2,"minutes":40}','ta2-lens-chosen':'1','ta2-start-choice':'1',
  'ta2-practice-plan':JSON.stringify(Object.assign({createdAt:mon.toISOString(),weeks:8,days:d,sessions:map,tray:[],log:[],mode:'week',block:1},extra||{}))};
}
/* The hand-counted plan used by the load suites: see tests/unit/load.test.js for the count. */
function handPlan(){
 const A=seedSession('A','Strength A','strength',{main:[['goblet','Goblet squat',3,'8-12','Hard','90 s'],['pushup','Push-up',3,'8-15','Hard','90 s'],['dbrow','One-arm dumbbell row',3,'8-12 each','Hard','90 s']],acc:[['plank','Plank',3,'30-45 s','','45 s'],['curl','Biceps curl',2,'10-15','Hard','60 s']]});
 const B=seedSession('B','Strength B','strength',{main:[['rdl','Romanian deadlift',3,'8-10','Hard','2 min'],['ohp','Overhead press',3,'5-8','Hard','2 min'],['pullup','Pull-up',3,'3-8','Hard','2 min']],acc:[['calf','Calf raise',3,'12-20','Hard','60 s']]});
 return seedPlan([A,B],{0:['A'],3:['B']});
}
```

Add `seedSession,seedPlan,handPlan` to `module.exports`.

- [ ] **Step 2: Write the failing suite**

Create `tests/legacy/t18-load.js`:

```js
/* The load panel and the body map: what the plan works, from day one. */
const {boot,ok,$,$$,has,click,txt,sheetT,go,handPlan,seedPlan,seedSession,finish}=require('./harness.js');
const HAND={quads:'3',calves:'6',glutes:'3',hamstrings:'4.5',shoulders:'7.5',chest:'4.5',triceps:'3','upper-back':'4.5',biceps:'5',lats:'4.5',abs:'3',forearms:'1','lower-back':'1.5'};
const setsOf=(w,root,m)=>{const el=$(w,root+' .ta-bm-row[data-v="'+m+'"] .ta-bm-sets');return el?el.textContent:null;};
const shown=(w,root)=>$$(w,root+' .ta-bm-row').map(r=>r.getAttribute('data-v'));

// ===== the overview: this week, from the plan =====
let w=boot(handPlan(),'plan');
ok('the overview has a Training load section with one body map',has(w,'#sec-load')&&$$(w,'#sec-load svg.ta-bodymap').length===1);
ok('every muscle shows the hand count',Object.keys(HAND).every(m=>setsOf(w,'#sec-load',m)===HAND[m]));
ok('and no other muscle is listed',shown(w,'#sec-load').length===Object.keys(HAND).length);
ok('the list runs from most to least',shown(w,'#sec-load')[0]==='shoulders'&&shown(w,'#sec-load')[1]==='calves');
ok('the most-trained muscle is the darkest and an untrained one is plain',/fill-opacity:0\.90/.test($(w,'#sec-load .ta-bm-m[data-v="shoulders"]').getAttribute('style'))&&!$(w,'#sec-load .ta-bm-m[data-v="neck"]').classList.contains('is-worked'));
ok('the image has a text label naming the most-trained muscle',/Shoulders/.test($(w,'#sec-load svg.ta-bodymap').getAttribute('aria-label')));
ok('it says how often each muscle is trained',/1 session/.test($(w,'#sec-load .ta-bm-row[data-v="shoulders"]').textContent));
ok('it shows sets by movement',/Push 6/.test($(w,'#sec-load').textContent)&&/Pull 6/.test($(w,'#sec-load').textContent));
ok('the counting rules are stated, and the half set is called a convention',/Main work and Accessories/.test($(w,'#sec-load').textContent)&&/half a set/.test($(w,'#sec-load').textContent)&&/convention/.test($(w,'#sec-load').textContent));

// ===== tap a muscle =====
click(w,'#sec-load .ta-bm-row[data-v="shoulders"]');
let det=$(w,'#sec-load .ta-bm-detail').textContent;
ok('tapping a muscle lists the exercises that feed it',/Overhead press/.test(det)&&/Strength B/.test(det)&&/Goblet squat/.test(det)&&/helper/.test(det));
ok('and marks it on both figures',$$(w,'#sec-load .ta-bm-m.is-selected').length===2&&$(w,'#sec-load .ta-bm-row[data-v="shoulders"]').getAttribute('aria-pressed')==='true');
click(w,'#sec-load .ta-bm-m[data-v="chest"] rect');
ok('tapping a region on the figure does the same',/Push-up/.test($(w,'#sec-load .ta-bm-detail').textContent)&&$(w,'#sec-load .ta-bm-row[data-v="chest"]').getAttribute('aria-pressed')==='true');
click(w,'#sec-load .ta-bm-row[data-v="chest"]');
ok('tapping it again hides the detail',!has(w,'#sec-load .ta-bm-detail'));

// ===== done so far =====
click(w,'#sec-load [data-act="map-mode"][data-v="done"]');
ok('before anything is logged, Done so far says so',/Nothing logged this week/.test($(w,'#sec-load').textContent)&&shown(w,'#sec-load').length===0);
go(w,'today');click(w,'[data-act="startsession"]');
while(!/That is the session/.test(txt(w))) click(w,'[data-act="gymdone"]');
click(w,'[data-act="gymfinish"]');
ok('the summary shows what the session worked',has(w,'#sec-summary-load svg.ta-bodymap')&&setsOf(w,'#sec-summary-load','quads')==='3'&&setsOf(w,'#sec-summary-load','biceps')==='3.5'&&setsOf(w,'#sec-summary-load','abs')==='3');
go(w,'plan');
ok('Done so far then shows the logged session',setsOf(w,'#sec-load','quads')==='3'&&setsOf(w,'#sec-load','shoulders')==='4.5'&&setsOf(w,'#sec-load','calves')==='1.5'&&setsOf(w,'#sec-load','lats')==='1.5');
click(w,'#sec-load [data-act="map-mode"][data-v="plan"]');
ok('and Planned still shows the plan',setsOf(w,'#sec-load','shoulders')==='7.5');

// ===== the session sheet =====
go(w,'week');click(w,'[data-act="opensession"][data-id="B"]');
ok('the session sheet keeps the load behind a button',has(w,'#sheet-root [data-act="sheet-load"]')&&!has(w,'#sheet-root svg.ta-bodymap'));
click(w,'#sheet-root [data-act="sheet-load"]');
ok('opening it shows this session only',setsOf(w,'#sheet-root','hamstrings')==='3'&&setsOf(w,'#sheet-root','shoulders')==='3'&&setsOf(w,'#sheet-root','quads')===null);
click(w,'[data-act="rx-sets-inc"][data-row="B-0"]');
ok('it follows an edit at once',setsOf(w,'#sheet-root','hamstrings')==='4');
click(w,'[data-act="closesession"]');

// ===== the week board: a week, or the whole block =====
ok('the week board shows this week',has(w,'#sec-board-load svg.ta-bodymap')&&setsOf(w,'#sec-board-load','hamstrings')==='5.5');
click(w,'#sec-board-load [data-act="map-scope"][data-v="block"]');
ok('and the whole block, eight weeks added up',setsOf(w,'#sec-board-load','hamstrings')==='44'&&/8 weeks/.test($(w,'#sec-board-load').textContent));
click(w,'#sec-board-load [data-act="map-scope"][data-v="week"]');

// ===== not counted, endurance, and an empty plan =====
const S=seedSession('S','Mixed','strength',{main:[['dip','Dip',3,'6-12','Hard','2 min'],['pushup','Push-up',2,'8-15','Hard','90 s']],cond:[['rowint','Rowing intervals',6,'1 min','Hard','1 min easy']]});
const C=seedSession('C','Easy cardio','cardio',{cond:[['z2bike','Zone 2 bike',1,'30-45 min','Talk pace','']]},{int:'easy'});
let m=boot(seedPlan([S,C],{0:['S'],2:['C']}),'plan');
ok('an exercise with no muscle data is listed as not counted',/1 exercise is not counted yet/.test($(m,'#sec-load').textContent)&&/Dip/.test($(m,'#sec-load').textContent));
ok('endurance shows minutes by intensity',/30 min easy/.test($(m,'#sec-load').textContent)&&/6 min hard/.test($(m,'#sec-load').textContent));
let e=boot(seedPlan([seedSession('E','Empty','strength',{})],{0:['E']}),'plan');
ok('a plan with nothing to count says what to do',/Nothing to count yet/.test($(e,'#sec-load').textContent)&&!has(e,'#sec-load .ta-bm-row'));

ok('no em dashes in the load panel',!/\u2014/.test($(w,'#sec-load').textContent+$(m,'#sec-load').textContent+$(e,'#sec-load').textContent));
finish([w,m,e]);
```

Run: `npm run test:legacy` → `t18-load.js` FAILS at "the overview has a Training load section".

The hamstrings numbers on the week board: after one more set on the Romanian deadlift the week is 1.5 + 4 = 5.5, and eight weeks is 44.

- [ ] **Step 3: Write `src/app/load-panel.js`**

```js
/* The load panel: the body map beside its list, wherever a session, a week or a block is shown. */
import { ctx } from './context.js';
import { db } from './db.js';
import { unitPref } from './data-access.js';
import { chipRow, esc } from './html.js';
import { bodyMapSVG } from '../design/body-map.js';
import MUSCLES from '../../data/muscles.json';
import { blockLoad, doneLoad, planLoad } from '../engine/load.js';
import { weekStartMs } from '../engine/schedule.js';
import { currentBlock, weekEntries } from '../storage/plan-queries.js';
import { live } from '../storage/records.js';

/* Which muscle is open, and which view of the week. Kept while the app is open, not saved. */
export const mapState = { muscle: null, mode: 'plan', scope: 'week' };

const NAME = {}; MUSCLES.forEach(m => { NAME[m.id] = m.name; });
const PATTERN_NAME = { squat: 'Squat', hinge: 'Hinge', single: 'Single leg', legs: 'Other leg work', push: 'Push', pull: 'Pull', arms: 'Arms', core: 'Core', carry: 'Carry', cardio: 'Cardio', mob: 'Mobility', power: 'Power', balance: 'Balance', warm: 'Warm-up', breath: 'Breathing' };
const num = v => String(Math.round(v * 10) / 10);
const plural = (n, one, many) => num(n) + ' ' + (Math.round(n * 10) / 10 === 1 ? one : many);
const o0 = week => ({ week: week || null, byId: ctx.deps.exerciseIndex.byId, custom: db().customExercises, sessions: db().sessions });

export function weekPlanLoad(week) { return planLoad(weekEntries(db()), o0(week)); }
export function blockPlanLoad() { const b = currentBlock(db()); return blockLoad(weekEntries(db()), b ? b.weeks : 1, o0()); }
export function sessionPlanLoad(sessionId, week) { const s = db().sessions[sessionId]; return s && !s.deleted ? planLoad([{ session: s, weight: 1, day: -1 }], o0(week)) : null; }
export function weekDoneLoad() {
  const t0 = weekStartMs(), t1 = t0 + 7 * 86400000, d = db();
  const inWeek = r => { const t = new Date(r.date).getTime(); return t >= t0 && t < t1; };
  return doneLoad(live(d.logs).filter(inWeek), live(d.activities).filter(inWeek), o0());
}
export function logLoad(log) { return doneLoad([log], [], o0()); }
export function latestLog() { return live(db().logs).sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null; }

function enduranceLine(e) {
  const parts = [];
  if (e.easy) parts.push(num(e.easy) + ' min easy');
  if (e.moderate) parts.push(num(e.moderate) + ' min moderate');
  if (e.hard) parts.push(num(e.hard) + ' min hard');
  if (e.km) parts.push(unitPref() === 'kg' ? num(e.km) + ' km' : num(e.km / 1.609344) + ' mi');
  return parts.length ? '<p class="ta-body-sm ta-bm-line"><span style="font-weight:500">Endurance</span> ' + esc(parts.join(', ')) + '</p>' : '';
}
function patternLine(p) {
  const keys = Object.keys(p).filter(k => p[k] > 0).sort((a, b) => p[b] - p[a] || (a < b ? -1 : 1));
  return keys.length ? '<p class="ta-body-sm ta-bm-line"><span style="font-weight:500">By movement</span> ' + keys.map(k => esc(PATTERN_NAME[k] || k) + ' ' + num(p[k])).join(' · ') + '</p>' : '';
}
function uncountedHTML(list) {
  if (!list.length) return '';
  const names = []; list.forEach(u => { if (names.indexOf(u.name) < 0) names.push(u.name); });
  return '<details class="ta-bm-more"><summary class="ta-body-sm">' + names.length + ' exercise' + (names.length === 1 ? ' is' : 's are') + ' not counted yet</summary>' +
    '<p class="ta-muted ta-body-sm" style="margin:6px 0 0">' + names.map(esc).join(', ') + '. There is no muscle data for ' + (names.length === 1 ? 'it' : 'them') + ' yet, so nothing is guessed. Your own exercises count once you add details in the session.</p></details>';
}
const RULES = '<details class="ta-bm-more"><summary class="ta-body-sm">How this is counted</summary><p class="ta-muted ta-body-sm" style="margin:6px 0 0">Sets in Main work and Accessories are counted. Warm-up, skill, conditioning and cooldown are not. Each set counts one for a main muscle and half a set for a helper muscle. That half is a counting convention, not a research finding. Darker means more sets in this view. It does not mean enough or too much.</p></details>';

/* load: a result from the load engine. o = { freq: show sessions per muscle, emptyText } */
export function loadPanelHTML(load, o) {
  o = o || {};
  const ids = Object.keys(load.muscles).filter(m => load.muscles[m].sets > 0).sort((a, b) => load.muscles[b].sets - load.muscles[a].sets || (NAME[a] < NAME[b] ? -1 : 1));
  const tail = patternLine(load.patterns) + enduranceLine(load.endurance) + uncountedHTML(load.uncounted);
  if (!ids.length) return '<div class="ta-loadpanel"><p class="ta-muted ta-body-sm" style="margin:0">' + esc(o.emptyText || 'Nothing to count yet. Add exercises to Main work or Accessories.') + '</p>' + tail + '</div>';
  const max = load.muscles[ids[0]].sets, levels = {};
  ids.forEach(m => { levels[m] = load.muscles[m].sets / max; });
  const sel = ids.indexOf(mapState.muscle) > -1 ? mapState.muscle : null;
  const list = ids.map(m => {
    const x = load.muscles[m];
    return '<button class="ta-bm-row" data-act="map-muscle" data-v="' + m + '" aria-pressed="' + (sel === m) + '">' +
      '<span class="ta-bm-name">' + esc(NAME[m] || m) + '</span>' +
      (o.freq && x.sessions ? '<span class="ta-muted ta-body-sm ta-bm-freq">' + plural(x.sessions, 'session', 'sessions') + '</span>' : '<span></span>') +
      '<span class="ta-data ta-bm-sets">' + num(x.sets) + '</span>' +
      '<span class="ta-meter ta-bm-bar" aria-hidden="true"><i style="width:' + Math.round(100 * levels[m]) + '%"></i></span></button>';
  }).join('');
  const detail = sel ? '<div class="ta-panel ta-bm-detail" role="status"><div style="font-weight:500">' + esc(NAME[sel]) + ': ' + plural(load.muscles[sel].sets, 'set', 'sets') + '</div>' +
    load.muscles[sel].rows.map(r => '<div class="ta-bm-src"><span>' + esc(r.name) + ' <span class="ta-muted ta-body-sm">' + esc(r.session) + '</span></span><span class="ta-data ta-body-sm">' + num(r.sets) + ' ' + (r.part === 'main' ? 'main' : 'helper') + '</span></div>').join('') + '</div>' : '';
  return '<div class="ta-loadpanel">' +
    '<div class="ta-loadpanel__grid"><div class="ta-loadpanel__map">' + bodyMapSVG(levels, { selected: sel, label: 'Body map, front and back. Most worked: ' + NAME[ids[0]] + ', ' + plural(max, 'set', 'sets') + '.' }) +
    '<div class="ta-muted ta-body-sm ta-bm-caption"><span>Front</span><span>Back</span></div></div>' +
    '<div class="ta-loadpanel__list"><div class="ta-muted ta-body-sm" style="margin-bottom:4px">Sets for each muscle. Tap one to see where they come from.</div>' + list + '</div></div>' +
    detail + tail + RULES + '</div>';
}

export function modeChipsHTML() { return '<div class="ta-lenses" style="margin-bottom:10px">' + chipRow([['plan', 'Planned'], ['done', 'Done so far']], 'map-mode', mapState.mode) + '</div>'; }
export function scopeChipsHTML(week) { return '<div class="ta-lenses" style="margin-bottom:10px">' + chipRow([['week', 'Week ' + week], ['block', 'Whole block']], 'map-scope', mapState.scope) + '</div>'; }
```

- [ ] **Step 4: Write `src/app/actions/load.js`**

```js
/* The body map and its list: which muscle is open, planned or done, a week or the whole block. */
import { mapState } from '../load-panel.js';
import { render } from '../router.js';
import { sheet } from '../session-sheet.js';

/* Regions of the figure are SVG elements, so read attributes rather than dataset. */
function muscle(act) { const m = act.getAttribute('data-v'); mapState.muscle = mapState.muscle === m ? null : m; render(); }
function mode(act) { mapState.mode = act.getAttribute('data-v') === 'done' ? 'done' : 'plan'; mapState.muscle = null; render(); }
function scope(act) { mapState.scope = act.getAttribute('data-v') === 'block' ? 'block' : 'week'; mapState.muscle = null; render(); }
function sheetLoad() { sheet.loadOpen = !sheet.loadOpen; render(); }

export const actions = { 'map-muscle': muscle, 'map-mode': mode, 'map-scope': scope, 'sheet-load': sheetLoad };
```

- [ ] **Step 5: Wire it in**

In `src/app/start.js`:

```js
import { actions as loadActions } from './actions/load.js';
```

Add `loadActions` to the `Object.assign({}, …)` list that builds `ACTIONS`.

In the click listener, the dispatcher reads `act.dataset.act`. An SVG element has no `dataset` in every environment, so change:

```js
   var a=act.dataset.act;
```

to:

```js
   var a=act.getAttribute('data-act');
```

In `src/app/overview.js`, add the import and the section, and put it in the middle column between the week and the review:

```js
import { loadPanelHTML, mapState, modeChipsHTML, weekDoneLoad, weekPlanLoad } from './load-panel.js';
```

```js
function loadSection(pp) {
  const done = mapState.mode === 'done';
  return sectionHTML({ id: 'load', title: 'Training load',
    desc: done ? 'What you have logged since Monday.' : 'What this week asks of each muscle, counted from your plan.',
    body: modeChipsHTML() + loadPanelHTML(done ? weekDoneLoad() : weekPlanLoad(weekNumber(pp)), { freq: !done, emptyText: done ? 'Nothing logged this week yet.' : '' }) });
}
```

In `overviewHTML`, change the middle column to:

```js
    '<div class="ta-overview__col">' + weekSection(pp) + loadSection(pp) + reviewSection(pp) + '</div>' +
```

In `src/app/session-sheet.js`, add the imports:

```js
import { loadPanelHTML, sessionPlanLoad } from './load-panel.js';
import { weekNumber } from '../engine/schedule.js';
```

(`isRot` and `whereIs` are already imported from `../engine/schedule.js`; add `weekNumber` to that import instead of a second line.)

Add `loadOpen:false` to the `sheet` object. In `sessionSheetHTML`, directly after the `notes` panel line (the one that starts `(notes.length?'<div class="ta-panel" style="margin-top:16px;…`), add:

```js
  '<div style="margin-top:14px"><button class="ta-btn ta-btn--quiet" data-act="sheet-load" aria-expanded="'+!!sheet.loadOpen+'">'+(sheet.loadOpen?'Hide what this works':'What this works')+'</button>'+(sheet.loadOpen?'<div style="margin-top:12px">'+loadPanelHTML(sessionPlanLoad(s.id,weekNumber(pp)),{})+'</div>':'')+'</div>'+
```

In `openSheet`, add `sheet.loadOpen=false;` so each session starts with it closed.

In `src/app/week-board.js`, add the imports:

```js
import { blockPlanLoad, loadPanelHTML, mapState, scopeChipsHTML, weekPlanLoad } from './load-panel.js';
import { sectionHTML } from './section.js';
```

In `weekBoardHTML`, replace the last line `(rot?rotBodyHTML(pp):fixedBodyHTML(pp))+'</div>';` with:

```js
  (rot?rotBodyHTML(pp):fixedBodyHTML(pp))+
  sectionHTML({id:'board-load',title:'Training load',desc:mapState.scope==='block'?'Every week of this block added up: '+pp.weeks+' weeks.':'What week '+wk+' asks of each muscle.',
   body:scopeChipsHTML(wk)+loadPanelHTML(mapState.scope==='block'?blockPlanLoad():weekPlanLoad(wk),{freq:mapState.scope!=='block'})})+
  '</div>';
```

In `src/app/gym.js`, add the imports:

```js
import { latestLog, loadPanelHTML, logLoad } from './load-panel.js';
import { sectionHTML } from './section.js';
```

In `summaryHTML`, replace `'</p>'+rows+` with:

```js
'</p>'+rows+
  (function(){ var lg=latestLog(); return lg?sectionHTML({id:'summary-load',title:'What this session worked',body:loadPanelHTML(logLoad(lg),{emptyText:'Nothing in Main work or Accessories was logged.'})}):''; })()+
```

- [ ] **Step 6: Add the panel styles**

Append to `src/styles/app.css`:

```css
/* ============ LOAD PANEL ============ */
.ta-loadpanel__grid{display:grid;grid-template-columns:1fr;gap:14px}
.ta-loadpanel__map{max-width:300px}
.ta-bm-caption{display:grid;grid-template-columns:1fr 1fr;text-align:center;margin-top:2px}
.ta-bm-row{appearance:none;display:grid;grid-template-columns:1fr auto auto;gap:2px 10px;align-items:baseline;width:100%;min-height:44px;padding:6px 8px;border:0;border-bottom:1px solid var(--rule);background:transparent;color:var(--ink);font:400 15px/1.3 var(--f-text);text-align:left;cursor:pointer;border-radius:0}
.ta-bm-row[aria-pressed=true]{background:var(--paper-raised);box-shadow:inset 2px 0 0 var(--ink)}
.ta-bm-bar{grid-column:1/-1;height:4px;margin:2px 0 0}
.ta-bm-sets{min-width:36px;text-align:right}
.ta-bm-detail{margin-top:12px;padding:12px 14px;border-radius:8px}
.ta-bm-src{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--rule);margin-top:6px}
.ta-bm-line{margin:12px 0 0}
.ta-bm-more{margin-top:10px}
.ta-bm-more summary{cursor:pointer;min-height:44px;display:flex;align-items:center}
@media (min-width:520px){.ta-loadpanel__grid{grid-template-columns:minmax(180px,260px) 1fr;align-items:start}}
```

Inside the overview's middle column on a desktop the column is narrow, so the grid there stays single-column:

```css
@media (min-width:1200px){.ta-overview .ta-loadpanel__grid{grid-template-columns:1fr}}
```

Run: `npm test` → ALL PASS.

- [ ] **Step 7: Check that undo and other tabs still behave**

`mapState` lives in memory only. Confirm by reading the code that nothing in this task writes to the store. `git diff --stat` must show no change under `src/storage/` in this task.

- [ ] **Step 8: Look at it in a real browser**

Jsdom cannot tell whether the figure looks like a body. Run `npm run build && npm run preview`, open the preview, restore `tests/fixtures/nico-backup-2026-09-30.json` from the "Back up or restore" sheet, and open the Plan tab.

At 390px, 820px and 1280px wide, in light and dark themes, check:

1. The figure reads as a front and a back body. Arms, legs and torso are in proportion and nothing overlaps the outline.
2. Every region can be tapped with a thumb. Small ones (neck, forearms, inner thighs) are also reachable through the list.
3. The darkest region is clearly darker than a lightly trained one, in both themes.
4. The list never scrolls sideways.

The coordinates in `REGIONS` and `OUTLINE` are a starting point. Adjust them by eye until check 1 passes. The unit test checks structure, not coordinates, so it keeps passing. Take a screenshot at each width for Nico and save them in `docs/phase-2-screens/`.

If the figure cannot be made to look right from simple shapes, stop. Tell Nico, with the screenshots, and give him the cost of the asset search described at the top of Task B4.

- [ ] **Step 9: Commit**

```bash
git add src/app/load-panel.js src/app/actions/load.js src/app/overview.js src/app/session-sheet.js src/app/week-board.js src/app/gym.js src/app/start.js src/styles/app.css src/design/body-map.js tests/legacy/harness.js tests/legacy/t18-load.js docs/phase-2-screens
git commit -m "Load panel and body map on the overview, session sheet, week board and summary"
```
