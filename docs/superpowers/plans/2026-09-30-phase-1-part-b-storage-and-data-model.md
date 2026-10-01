# Phase 1, Part B: Storage and the data model

> Part of [Phase 1: Foundation](2026-09-30-phase-1-foundation.md). Read the index first. Part A must be complete.

**Goal of this part:** saved data moves from about twenty text values in localStorage to records in IndexedDB, with the old data converted once, nothing lost, and every existing check still passing.

**How it stays safe.** The app's screens are not rewritten in this part. They keep calling `LS.getItem('ta2-…')` and `LS.setItem(…)`. What changes is what stands behind `LS`: a bridge that builds each old value from records on read and updates records on write. The screens move onto records directly in Part E, one at a time.

**State of the code in this part.** Tasks B1 to B6 were written and run in a scratch copy during planning: 88 unit tests pass (including the conversion of Nico's real backup), and all page-level suites pass on the record store (554 checks across 11 suites, including a new suite that runs the app on a stand-in IndexedDB). Task B7 is new UI code that was not run during planning.

**Order.** The spec lists the peel before storage. This plan does storage first, because the storage code was proven against the unpeeled file, it protects data sooner, and it leaves the peel one less thing to move. The peel is Part C.

---

### Task B1: Prescription text parser

**Goal:** Pure functions that turn "8-12 each", "2 reps left", "90 s" into numbers and back.

**Files:**
- Create: `src/engine/prescription-text.js`
- Create: `scripts/extract-library.mjs`
- Create (by that script): `data/exercises/core.json`
- Test: `tests/unit/prescription-text.test.js`

**Acceptance Criteria:**
- [ ] Every reps, effort, and rest text in the 70-exercise library parses and formats back to exactly the same text
- [ ] Text that cannot be read returns `null`, never a guess (`"1O"`, `"5"` as a rest, `"12-8"`)
- [ ] The effort level mapping is: 3 or more reps left is easy, 1 or 2 is hard, 0 is max; only the cues Easy, Talk pace, Hard, Very hard, All-out, Max map to a level

**Verify:** `npx vitest run tests/unit/prescription-text.test.js` → 23 passed

**Steps:**

- [ ] **Step 1: Extract the library to a data file**

Create `scripts/extract-library.mjs`:

~~~~js
/* One-time: writes data/exercises/core.json from the LIB_RAW table in src/legacy/app.js. */
import fs from 'node:fs';
const src = fs.readFileSync('src/legacy/app.js', 'utf8');
const a = src.indexOf('const LIB_RAW=['), b = src.indexOf('\n];', a);
if (a < 0 || b < 0) throw new Error('LIB_RAW not found');
const rows = Function('return ' + src.slice(a + 'const LIB_RAW='.length, b + 2))();
const out = rows.map(r => ({ id: r[0], name: r[1], pattern: r[2], equipment: r[3], qualities: r[4], section: r[5], defaults: { sets: r[6], reps: r[7], effort: r[8], rest: r[9] } }));
if (out.length !== 70) throw new Error('expected 70 exercises, got ' + out.length);
fs.writeFileSync('data/exercises/core.json', JSON.stringify(out, null, 1) + '\n');
console.log('data/exercises/core.json: ' + out.length + ' exercises');
~~~~

Run: `node scripts/extract-library.mjs` → `data/exercises/core.json: 70 exercises`

- [ ] **Step 2: Write the failing test**

Create `tests/unit/prescription-text.test.js`:

~~~~js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { parseTarget, formatTarget, parseSets, parseEffort, formatEffort, effortLevel, parseRest, formatRest } from '../../src/engine/prescription-text.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));

describe('parseTarget', () => {
  it('reads a single number of reps', () => {
    expect(parseTarget('10')).toEqual({ measure: 'reps', lo: 10, hi: 10, unit: null, side: null });
  });
  it('reads a rep range', () => {
    expect(parseTarget('8-12')).toEqual({ measure: 'reps', lo: 8, hi: 12, unit: null, side: null });
  });
  it('reads a per-side marker and keeps its wording', () => {
    expect(parseTarget('8-10 each').side).toBe('each');
    expect(parseTarget('5 each side').side).toBe('each side');
    expect(parseTarget('10 each way').side).toBe('each way');
  });
  it('holds time in seconds and remembers the unit it was written in', () => {
    expect(parseTarget('45 s')).toEqual({ measure: 'time', lo: 45, hi: 45, unit: 's', side: null });
    expect(parseTarget('5 min')).toEqual({ measure: 'time', lo: 300, hi: 300, unit: 'min', side: null });
    expect(parseTarget('30-45 min')).toEqual({ measure: 'time', lo: 1800, hi: 2700, unit: 'min', side: null });
    expect(parseTarget('20-30 s each')).toEqual({ measure: 'time', lo: 20, hi: 30, unit: 's', side: 'each' });
  });
  it('reads distance', () => {
    expect(parseTarget('20 m')).toEqual({ measure: 'distance', lo: 20, hi: 20, unit: 'm', side: null });
    expect(parseTarget('30 m each side')).toEqual({ measure: 'distance', lo: 30, hi: 30, unit: 'm', side: 'each side' });
  });
  it('tolerates the spacing and the word "reps" that people really typed', () => {
    expect(parseTarget('15 - 25')).toEqual(parseTarget('15-25'));
    expect(parseTarget('15 -25 reps')).toEqual(parseTarget('15-25'));
    expect(parseTarget('5 reps')).toEqual(parseTarget('5'));
    expect(parseTarget('  8-12   each ')).toEqual(parseTarget('8-12 each'));
    expect(parseTarget('30s')).toEqual(parseTarget('30 s'));
  });
  it('returns null instead of guessing', () => {
    expect(parseTarget('1O')).toBeNull();          // a letter O, from a real backup
    expect(parseTarget('')).toBeNull();
    expect(parseTarget(null)).toBeNull();
    expect(parseTarget('as many as possible')).toBeNull();
    expect(parseTarget('12-8')).toBeNull();         // a range that runs backwards
    expect(parseTarget('8-12 slowly')).toBeNull();
  });
});

describe('formatTarget', () => {
  it('writes every library prescription back exactly as it was', () => {
    for (const ex of LIB) expect(formatTarget(parseTarget(ex.defaults.reps)), ex.id).toBe(ex.defaults.reps);
  });
  it('normalises loose typing', () => {
    expect(formatTarget(parseTarget('15 - 25'))).toBe('15-25');
    expect(formatTarget(parseTarget('15-30 reps'))).toBe('15-30');
    expect(formatTarget(parseTarget('30s'))).toBe('30 s');
  });
  it('writes nothing for no target', () => {
    expect(formatTarget(null)).toBe('');
  });
});

describe('parseSets', () => {
  it('reads whole numbers from 1 to 20', () => {
    expect(parseSets('3')).toBe(3);
    expect(parseSets(5)).toBe(5);
    expect(parseSets('4.7')).toBe(4);
  });
  it('treats anything unreadable as 1, as the app always has', () => {
    expect(parseSets('')).toBe(1);
    expect(parseSets('lots')).toBe(1);
    expect(parseSets('0')).toBe(1);
  });
  it('caps at 20', () => {
    expect(parseSets('99')).toBe(20);
  });
});

describe('effort', () => {
  it('reads reps left, singular or plural, however it was typed', () => {
    expect(parseEffort('2 reps left')).toEqual({ kind: 'rir', rir: 2 });
    expect(parseEffort('1 rep left')).toEqual({ kind: 'rir', rir: 1 });
    expect(parseEffort('1 reps left')).toEqual({ kind: 'rir', rir: 1 });
    expect(parseEffort('3 rep left')).toEqual({ kind: 'rir', rir: 3 });
    expect(parseEffort('10 reps left')).toEqual({ kind: 'rir', rir: 10 });
  });
  it('keeps any other words as a cue, unchanged', () => {
    expect(parseEffort('Talk pace')).toEqual({ kind: 'cue', text: 'Talk pace' });
    expect(parseEffort('Medium')).toEqual({ kind: 'cue', text: 'Medium' });
    expect(parseEffort('')).toBeNull();
  });
  it('writes every library effort back exactly as it was', () => {
    for (const ex of LIB) expect(formatEffort(parseEffort(ex.defaults.effort)), ex.id).toBe(ex.defaults.effort);
  });
  it('corrects the grammar of what people typed', () => {
    expect(formatEffort(parseEffort('1 reps left'))).toBe('1 rep left');
    expect(formatEffort(parseEffort('3 rep left'))).toBe('3 reps left');
  });
  it('maps to the three chips: several left is easy, one or two is hard, none is max', () => {
    expect(effortLevel(parseEffort('4 reps left'))).toBe('easy');
    expect(effortLevel(parseEffort('3 reps left'))).toBe('easy');
    expect(effortLevel(parseEffort('2 reps left'))).toBe('hard');
    expect(effortLevel(parseEffort('1 rep left'))).toBe('hard');
    expect(effortLevel(parseEffort('0 reps left'))).toBe('max');
  });
  it('maps only the cues that plainly say a level, and leaves the rest unset', () => {
    expect(effortLevel(parseEffort('Easy'))).toBe('easy');
    expect(effortLevel(parseEffort('Talk pace'))).toBe('easy');
    expect(effortLevel(parseEffort('Hard'))).toBe('hard');
    expect(effortLevel(parseEffort('Very hard'))).toBe('hard');
    expect(effortLevel(parseEffort('All-out'))).toBe('max');
    expect(effortLevel(parseEffort('Solid position'))).toBeNull();
    expect(effortLevel(parseEffort('Medium'))).toBeNull();
    expect(effortLevel(null)).toBeNull();
  });
});

describe('rest', () => {
  it('reads seconds and minutes into seconds', () => {
    expect(parseRest('90 s')).toEqual({ sec: 90, unit: 's', note: '' });
    expect(parseRest('2 min')).toEqual({ sec: 120, unit: 'min', note: '' });
    expect(parseRest('30s')).toEqual({ sec: 30, unit: 's', note: '' });
  });
  it('keeps a trailing note', () => {
    expect(parseRest('3 min easy')).toEqual({ sec: 180, unit: 'min', note: 'easy' });
  });
  it('returns null for no rest and for a number with no unit', () => {
    expect(parseRest('')).toBeNull();
    expect(parseRest('5')).toBeNull();              // from a real backup: no unit, so not guessed
  });
  it('writes every library rest back exactly as it was', () => {
    for (const ex of LIB) expect(formatRest(parseRest(ex.defaults.rest)), ex.id).toBe(ex.defaults.rest);
  });
});
~~~~

- [ ] **Step 3: Run it to see it fail**

Run: `npx vitest run tests/unit/prescription-text.test.js`
Expected: FAIL, cannot find `src/engine/prescription-text.js`.

- [ ] **Step 4: Write the implementation**

Create `src/engine/prescription-text.js`:

~~~~js
/* Turns the text people typed for a prescription into numbers, and numbers back into text.
   Pure: no DOM, no storage. Nothing is guessed: text that does not parse returns null and the caller keeps the original. */

const NUM = '(\\d+(?:\\.\\d+)?)';
const SIDE = '(each side|each way|each leg|each arm|per side|each)';
const TARGET_RE = new RegExp('^' + NUM + '(?:\\s*(?:-|\\u2013|to)\\s*' + NUM + ')?\\s*(minutes|mins|min|seconds|secs|sec|s|km|mi|m|reps|rep)?(?:\\s+' + SIDE + ')?$', 'i');

/* "8-12 each" -> {measure:'reps', lo:8, hi:12, unit:null, side:'each'}
   "30-45 s"   -> {measure:'time', lo:30, hi:45, unit:'s', side:null}      (time is held in seconds)
   "5 min"     -> {measure:'time', lo:300, hi:300, unit:'min', side:null}
   "20 m"      -> {measure:'distance', lo:20, hi:20, unit:'m', side:null}
   anything else -> null */
export function parseTarget(text) {
  const t = String(text == null ? '' : text).trim().replace(/\s+/g, ' ');
  if (!t) return null;
  const m = TARGET_RE.exec(t);
  if (!m) return null;
  let lo = +m[1], hi = m[2] === undefined ? lo : +m[2];
  if (hi < lo) return null;
  const u = (m[3] || '').toLowerCase();
  const side = m[4] ? m[4].toLowerCase() : null;
  if (u === 'min' || u === 'mins' || u === 'minutes') return { measure: 'time', lo: lo * 60, hi: hi * 60, unit: 'min', side };
  if (u === 's' || u === 'sec' || u === 'secs' || u === 'seconds') return { measure: 'time', lo, hi, unit: 's', side };
  if (u === 'm' || u === 'km' || u === 'mi') return { measure: 'distance', lo, hi, unit: u, side };
  return { measure: 'reps', lo, hi, unit: null, side };
}

const range = (lo, hi) => (lo === hi ? String(lo) : lo + '-' + hi);

export function formatTarget(target) {
  if (!target) return '';
  let body;
  if (target.measure === 'time') body = target.unit === 'min' ? range(target.lo / 60, target.hi / 60) + ' min' : range(target.lo, target.hi) + ' s';
  else if (target.measure === 'distance') body = range(target.lo, target.hi) + ' ' + target.unit;
  else body = range(target.lo, target.hi);
  return target.side ? body + ' ' + target.side : body;
}

/* Sets were kept as text. The app only ever accepted whole numbers from 1 to 20 and treated anything else as 1. */
export function parseSets(text) {
  const n = parseInt(text, 10);
  return isNaN(n) || n < 1 ? 1 : Math.min(20, n);
}

/* "2 reps left" -> {kind:'rir', rir:2}. Any other words are kept as a cue: {kind:'cue', text:'Talk pace'}. */
export function parseEffort(text) {
  const t = String(text == null ? '' : text).trim().replace(/\s+/g, ' ');
  if (!t) return null;
  const m = /^(\d+)\s*reps?\s*left$/i.exec(t);
  if (m) return { kind: 'rir', rir: +m[1] };
  return { kind: 'cue', text: t };
}

export function formatEffort(effort) {
  if (!effort) return '';
  if (effort.kind === 'rir') return effort.rir === 1 ? '1 rep left' : effort.rir + ' reps left';
  return effort.text || '';
}

/* The three-step effort level shown as chips: 'easy' | 'hard' | 'max', or null when the cue does not say.
   For lifts: several reps left is easy, one or two is hard, none is max. This mapping is a convention, not a research finding. */
const CUE_LEVEL = { 'easy': 'easy', 'talk pace': 'easy', 'hard': 'hard', 'very hard': 'hard', 'all-out': 'max', 'max': 'max' };
export function effortLevel(effort) {
  if (!effort) return null;
  if (effort.kind === 'rir') return effort.rir >= 3 ? 'easy' : (effort.rir >= 1 ? 'hard' : 'max');
  return CUE_LEVEL[String(effort.text || '').toLowerCase()] || null;
}

/* "90 s" -> {sec:90, unit:'s', note:''}; "3 min easy" -> {sec:180, unit:'min', note:'easy'}; '' -> null; "5" -> null */
export function parseRest(text) {
  const t = String(text == null ? '' : text).trim().replace(/\s+/g, ' ');
  if (!t) return null;
  let m = /^(\d+)\s*(?:minutes|mins|min)(?:\s+(.+))?$/i.exec(t);
  if (m) return { sec: +m[1] * 60, unit: 'min', note: m[2] || '' };
  m = /^(\d+)\s*(?:seconds|secs|sec|s)(?:\s+(.+))?$/i.exec(t);
  if (m) return { sec: +m[1], unit: 's', note: m[2] || '' };
  return null;
}

export function formatRest(rest) {
  if (!rest) return '';
  const body = rest.unit === 'min' ? rest.sec / 60 + ' min' : rest.sec + ' s';
  return rest.note ? body + ' ' + rest.note : body;
}
~~~~

- [ ] **Step 5: Run it to see it pass**

Run: `npx vitest run tests/unit/prescription-text.test.js` → 23 passed.

- [ ] **Step 6: Commit**

```bash
git add scripts/extract-library.mjs data/exercises/core.json src/engine/prescription-text.js tests/unit/prescription-text.test.js
git commit -m "engine: parse and format prescription text"
```

---

### Task B2: Exercise identity and record helpers

**Goal:** Decide which exercise a row really is, by the name the person sees, and define the record shapes.

**Files:**
- Create: `src/engine/resolve-exercise.js`
- Create: `src/storage/records.js`

**Acceptance Criteria:**
- [ ] A row whose name matches a different library exercise is re-linked to that exercise
- [ ] A row whose name matches nothing becomes a custom exercise and loses the wrong identity
- [ ] The app's own push-up level names (Knee push-up, Incline push-up) keep the push-up identity
- [ ] `emptyDb()` has thirteen collections plus `kv`

**Verify:** covered by the tests in Task B3 (`npx vitest run tests/unit/legacy-keys.test.js`)

**Why this exists.** Nico's backup has six rows that were renamed without changing identity. "Goblet Squat" was stored as Dumbbell shoulder press, so the review counted leg work as push work.

**Steps:**

- [ ] **Step 1: Create `src/engine/resolve-exercise.js`**

~~~~js
/* Decides which exercise a row really is.
   Why this exists: the old session sheet let you type a new name over an exercise without changing what the app
   thought it was, so "Goblet Squat" could still be counted as a shoulder press. The name the person sees wins.
   Pure: no DOM, no storage. */

export function normName(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[’']/g, '').replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
}

/* Names the app itself gives a library exercise without changing what it is (baseline push-up levels). */
const VARIANT_NAMES = { pushup: ['Knee push-up', 'Incline push-up (hands on a counter or bench)'] };

/* library: [{id, name, aliases?}]  ->  {byId, byName} */
export function buildExerciseIndex(library) {
  const byId = {}, byName = {};
  for (const ex of library) {
    byId[ex.id] = ex;
    for (const n of [ex.name].concat(ex.aliases || [])) { const k = normName(n); if (k && !(k in byName)) byName[k] = ex.id; }
  }
  return { byId, byName };
}

/* row: {ex, name} as stored by the old app. Returns one of:
     {exerciseId, relinked:false}            the stored id and the name agree
     {exerciseId, relinked:true}             the name matches a different library exercise, so the name wins
     {exerciseId:null, customName}           the name matches nothing in the library: a custom exercise */
export function resolveExercise(row, index) {
  const name = String(row && row.name != null ? row.name : '').trim();
  const stored = row && row.ex && index.byId[row.ex] ? row.ex : null;
  const key = normName(name);
  if (stored) {
    if (normName(index.byId[stored].name) === key) return { exerciseId: stored, relinked: false };
    if ((VARIANT_NAMES[stored] || []).some(v => normName(v) === key)) return { exerciseId: stored, relinked: false };
  }
  if (key && index.byName[key]) return { exerciseId: index.byName[key], relinked: index.byName[key] !== stored };
  return { exerciseId: null, customName: name || 'Exercise' };
}
~~~~

- [ ] **Step 2: Create `src/storage/records.js`**

~~~~js
/* The shape of the saved data. Every record has id, createdAt, updatedAt and deleted. */

export const SCHEMA_VERSION = 1;

/* Collections of records, keyed by id. */
export const COLLECTIONS = ['athletes', 'plans', 'seasons', 'goals', 'blocks', 'sessions', 'logs', 'customExercises',
  'testEntries', 'customTests', 'groups', 'activities', 'adjustments'];

export const SECTION_KEYS = ['warmup', 'skill', 'main', 'acc', 'cond', 'cool'];

export function emptyDb() {
  const db = { kv: {} };
  for (const c of COLLECTIONS) db[c] = {};
  return db;
}

/* Unique across devices, so two devices can create records without colliding once sync exists. */
export function newId(prefix) {
  const c = globalThis.crypto;
  const u = c && c.randomUUID ? c.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  return prefix ? prefix + '-' + u : u;
}

export function makeRecord(fields, nowIso) {
  return Object.assign({ id: fields.id, createdAt: nowIso, updatedAt: nowIso, deleted: false }, fields);
}

export function live(collection) {
  return Object.values(collection).filter(r => !r.deleted);
}
~~~~

- [ ] **Step 3: Commit**

```bash
git add src/engine/resolve-exercise.js src/storage/records.js
git commit -m "engine: resolve exercise identity by name; storage: record shapes"
```

---

### Task B3: The bridge between old values and records, and the migration

**Goal:** `readLegacy`, `writeLegacy`, and `migrateLegacy`: every old `ta2-` value can be built from records and written back into records.

**Files:**
- Create: `src/storage/legacy-keys.js`
- Test: `tests/unit/legacy-keys.test.js`
- Uses: `tests/fixtures/nico-backup-2026-09-30.json` (already in the repo)

**Acceptance Criteria:**
- [ ] Nico's backup converts to 6 sessions, 35 rows with their original ids, 1 season, 5 ranked goals, 1 block, 8 custom exercises
- [ ] Two rows are re-linked (Goblet Squat to `goblet`, Romanian Deadlift to `rdl`) and reported
- [ ] Four pieces of text are kept as written and reported: reps `1O`, rest `5` three times
- [ ] Converting what the bridge reads back gives the same result again
- [ ] Every library default round-trips exactly
- [ ] Writing the same plan twice touches no record; changing one session touches only that session
- [ ] A removed session is marked deleted, not erased, and comes back when rewritten
- [ ] A full untouched copy of the old values is kept in `kv.legacySnapshot`

**Verify:** `npx vitest run tests/unit/legacy-keys.test.js` → 31 passed

**Where each old value goes.**

| Old value | Record |
| --- | --- |
| `ta2-draft-plan` | `plan.plates` (order kept), and one Goal per goal plate, ranked by order, on the season |
| `ta2-committed` | `plan.committed` |
| `ta2-plan-prefs` | `athlete.schedule` (null until answered) |
| `ta2-practice-plan` | `plan.mode`, `plan.perWeek`; a Block (number, start, weeks, days, tray, cycle, cursor); Session records; Log records |
| `ta2-tests` | Test entry and custom test records |
| `ta2-units` | `athlete.units` |
| `ta2-height-in`, `-cm`, `ta2-ols-leg`, `ta2-walk-route`, `ta2-test-sound`, `ta2-test-safety` | `athlete.tests` |
| `ta2-last-visit`, `ta2-lens-chosen`, `ta2-start-choice`, `ta2-dismissed`, `ta2-baseline-dismissed` | `athlete.ui` |
| `ta2-gym-state`, `ta2-previous-week`, `ta2-last-backup` | `kv` |
| `ta2-theme` | stays in plain localStorage, because the page reads it before it draws |

A prescription inside a session: `{ id, exerciseId, customExerciseId, name, sets, target, targetRaw, effort, rest, restRaw, load, tempo, progression, notes, weeks }`. `load`, `tempo`, `progression`, and `weeks` (per-week overrides) start empty. They exist now so the migration happens once.

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `tests/unit/legacy-keys.test.js`:

~~~~js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { readLegacy, writeLegacy, migrateLegacy, LEGACY_KEYS } from '../../src/storage/legacy-keys.js';
import { buildExerciseIndex } from '../../src/engine/resolve-exercise.js';
import { emptyDb, live } from '../../src/storage/records.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));
const PLATES = JSON.parse(fs.readFileSync('data/atlas/plates.json', 'utf8'));
const WHY = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const NICO = JSON.parse(fs.readFileSync('tests/fixtures/nico-backup-2026-09-30.json', 'utf8')).data;

function makeCtx(extra) {
  let n = 0; const touched = [];
  return Object.assign({ now: () => '2026-10-01T10:00:00.000Z', newId: p => p + '-' + (++n), exerciseIndex: buildExerciseIndex(LIB),
    isGoalPlate: no => WHY.has(no), touch: (c, id) => touched.push(c + ':' + id), touched, relink: false }, extra || {});
}
const readAll = db => { const out = {}; for (const k of LEGACY_KEYS) { const v = readLegacy(db, k); if (v !== null) out[k] = v; } return out; };
const rows = db => live(db.sessions).flatMap(s => Object.values(s.sections).flat().map(p => Object.assign({ session: s.name }, p)));
const item = (id, ex, name, sets, reps, eff, rest) => ({ id, ex, name, sets, reps, eff, rest, act: '' });
function legacyPlan(sessions, extra) {
  const map = {}; sessions.forEach(s => { map[s.id] = s; });
  return Object.assign({ createdAt: '2026-09-28T13:00:00.000Z', weeks: 8, days: { 0: sessions.map(s => s.id), 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, sessions: map, log: [] }, extra || {});
}
const session = (id, name, main) => ({ id, name, type: 'strength', int: 'moderate', min: 40, format: 'Straight sets', rx: '', notes: '',
  items: { warmup: [], skill: [], main, acc: [], cond: [], cool: [] }, plates: ['204'] });

describe('migrating a real backup (Nico, 2026-09-30)', () => {
  const { db, report } = migrateLegacy(NICO, makeCtx());
  const plan = live(db.plans)[0], block = db.blocks[plan.blockId], athlete = live(db.athletes)[0];

  it('keeps every session and every exercise row', () => {
    expect(live(db.sessions).length).toBe(6);
    expect(rows(db).length).toBe(35);
    const oldIds = Object.values(JSON.parse(NICO['ta2-practice-plan']).sessions).flatMap(s => Object.values(s.items).flat().map(i => i.id)).sort();
    expect(rows(db).map(r => r.id).sort()).toEqual(oldIds);
  });
  it('builds the plan, one season, one block, and the athlete', () => {
    expect(plan.plates).toEqual(['203', '209', '204', '205', '212', '115', '122', '119', '120']);
    expect(plan.committed).toBe(true);
    expect(plan.mode).toBe('rotation');
    expect(plan.perWeek).toBe(4);
    expect(live(db.seasons).length).toBe(1);
    expect(block.number).toBe(1);
    expect(block.weeks).toBe(8);
    expect(block.cycle.length).toBe(5);
    expect(block.tray.length).toBe(2);
    expect(block.startedAt).toBe('2026-09-28T13:06:37.985Z');
    expect(athlete.schedule).toEqual({ days: 4, minutes: 15 });
  });
  it('turns the goal plates into ranked goals on the season', () => {
    const goals = live(db.goals).sort((a, b) => a.rank - b.rank);
    expect(goals.map(g => g.plate)).toEqual(['203', '209', '204', '205', '212']);
    expect(goals.map(g => g.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(goals.every(g => g.seasonId === plan.seasonId)).toBe(true);
  });
  it('re-links a renamed row to the exercise its name says it is', () => {
    const goblet = rows(db).find(r => r.name === 'Goblet Squat');
    expect(goblet.exerciseId).toBe('goblet');                    // was stored as dumbbell shoulder press
    const rdl = rows(db).find(r => r.name === 'Romanian Deadlift');
    expect(rdl.exerciseId).toBe('rdl');                          // was stored as split squat
    expect(report.relinked.map(r => r.name + ': ' + r.was + ' -> ' + r.now).sort()).toEqual(['Goblet Squat: dbohp -> goblet', 'Romanian Deadlift: split -> rdl']);
  });
  it('makes a custom exercise when the name matches nothing, and never keeps the wrong identity', () => {
    const thrust = rows(db).find(r => r.name === 'Lying Hip Thrust');
    expect(thrust.exerciseId).toBeNull();                        // was stored as pull-up
    expect(thrust.customExerciseId).toBeTruthy();
    expect(live(db.customExercises).map(c => c.name).sort()).toEqual(['Banded Bicep Curl', 'Banded Face Pull', 'Decline Bench Crunch',
      'Dumbbell deadlift', 'Hammer Curl', 'Lying Hip Thrust', 'Side Bend', 'Walk']);
  });
  it('uses one custom exercise for the same name in two sessions', () => {
    const crunches = rows(db).filter(r => r.name === 'Decline Bench Crunch');
    expect(crunches.length).toBe(2);
    expect(crunches[0].customExerciseId).toBe(crunches[1].customExerciseId);
  });
  it('leaves custom exercises without muscles or a pattern, to be filled in by the person', () => {
    expect(live(db.customExercises).every(c => c.muscles === null && c.pattern === null)).toBe(true);
  });
  it('turns typed text into numbers', () => {
    const press = rows(db).find(r => r.id === '6cejkus4');       // "5", "5 reps", "1 reps left", "30 s"
    expect(press.sets).toBe(5);
    expect(press.target).toEqual({ measure: 'reps', lo: 5, hi: 5, unit: null, side: null });
    expect(press.effort).toEqual({ kind: 'rir', rir: 1 });
    expect(press.rest).toEqual({ sec: 30, unit: 's', note: '' });
    const raise = rows(db).find(r => r.id === 'trp7a0j8');       // "15 - 25"
    expect(raise.target.lo).toBe(15); expect(raise.target.hi).toBe(25);
    const curl = rows(db).find(r => r.id === 'jkym17u3');        // rest "30s"
    expect(curl.rest.sec).toBe(30);
  });
  it('keeps text it cannot read exactly as written, and lists it', () => {
    const squat = rows(db).find(r => r.id === 'j8bgip3n');       // reps typed as "1O" with a letter O
    expect(squat.target).toBeNull();
    expect(squat.targetRaw).toBe('1O');
    const circles = rows(db).find(r => r.id === 'zv4m0v4w');     // rest typed as "5" with no unit
    expect(circles.rest).toBeNull();
    expect(circles.restRaw).toBe('5');
    expect(report.unparsed.map(u => u.field + ':' + u.text).sort()).toEqual(['reps:1O', 'rest:5', 'rest:5', 'rest:5']);
  });
  it('keeps the same exercise twice in one session as two rows', () => {
    const a = live(db.sessions).find(s => s.name === 'Strength A - Shoulders and Abs');
    expect(a.sections.main.filter(p => p.exerciseId === 'dbohp').length).toBe(2);
  });
  it('keeps an untouched copy of the old data', () => {
    expect(db.kv.legacySnapshot).toEqual(NICO);
    expect(db.kv.schemaVersion).toBe(1);
  });
  it('shows the old app the same plan afterwards, apart from tidied text and re-linked rows', () => {
    const before = JSON.parse(NICO['ta2-practice-plan']), after = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect(Object.keys(after.sessions)).toEqual(Object.keys(before.sessions));
    expect(after.days).toEqual(before.days); expect(after.tray).toEqual(before.tray); expect(after.cycle).toEqual(before.cycle);
    expect(after.mode).toBe('rotation'); expect(after.perWeek).toBe(4); expect(after.createdAt).toBe(before.createdAt);
    const s0 = before.sessions.guoiwxsy, s1 = after.sessions.guoiwxsy;
    expect(s1.name).toBe(s0.name); expect(s1.plates).toEqual(s0.plates);
    expect(s1.items.main.map(i => i.name)).toEqual(s0.items.main.map(i => i.name));
    expect(s1.items.warmup[3].reps).toBe('1O');                  // unreadable text shown as written
    expect(s1.items.main[1].reps).toBe('15-25');                 // "15 - 25" tidied
    expect(s1.items.main[0].eff).toBe('1 rep left');             // "1 reps left" tidied
    expect(readLegacy(db, 'ta2-draft-plan')).toBe(NICO['ta2-draft-plan']);
    expect(readLegacy(db, 'ta2-plan-prefs')).toBe(NICO['ta2-plan-prefs']);
    expect(readLegacy(db, 'ta2-committed')).toBe('1');
  });
  it('is stable: migrating what it shows gives the same result again', () => {
    const once = readAll(db);
    const twice = readAll(migrateLegacy(once, makeCtx()).db);
    expect(twice).toEqual(once);
  });
});

describe('text survives when it was already clean', () => {
  it('every library default comes back exactly as it was', () => {
    const main = LIB.map((ex, i) => item('i' + i, ex.id, ex.name, String(ex.defaults.sets), ex.defaults.reps, ex.defaults.effort, ex.defaults.rest));
    const pp = legacyPlan([session('s1', 'Everything', main)]);
    const { db, report } = migrateLegacy({ 'ta2-practice-plan': JSON.stringify(pp) }, makeCtx());
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect(back.sessions.s1.items.main).toEqual(main);
    expect(report.unparsed).toEqual([]); expect(report.relinked).toEqual([]); expect(report.custom).toEqual([]);
  });
  it('keeps the push-up level names the app itself assigns', () => {
    const pp = legacyPlan([session('s1', 'A', [item('a', 'pushup', 'Knee push-up', '2', '7', '3 reps left', '90 s'), item('b', 'pushup', 'Incline push-up (hands on a counter or bench)', '2', '8-12', '3 reps left', '90 s')])]);
    const { db, report } = migrateLegacy({ 'ta2-practice-plan': JSON.stringify(pp) }, makeCtx());
    expect(rows(db).map(r => r.exerciseId)).toEqual(['pushup', 'pushup']);
    expect(report.relinked).toEqual([]);
  });
});

describe('logs', () => {
  const set = (ex, name, load, reps, n) => ({ key: ex ? 'ex:' + ex : 'nm:' + name.toLowerCase(), name, ex, i: 0, set: n, kind: 'reps', load, reps, unit: 'lb', t: 1 });
  const pp = legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '2', '15-20', '2 reps left', '60 s')])], {
    log: [
      { sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 1200, sets: [set('bwsquat', 'Bodyweight squat', 45, 12, 1), { key: 'ex:plank', name: 'Plank', ex: 'plank', i: 1, set: 1, kind: 'time', target: '30-45 s', t: 2 }] },
      { sessionId: 's1', dayIdx: 0, date: '2026-09-22T10:00:00.000Z', week: 1, name: 'A', dur: 900, sets: [set('dbohp', 'Goblet Squat', 30, 10, 1), set(null, 'Hammer Curl', 25, 10, 1)] }
    ] });
  const { db } = migrateLegacy({ 'ta2-practice-plan': JSON.stringify(pp) }, makeCtx());
  it('move into their own store, newest first when read back', () => {
    expect(live(db.logs).length).toBe(2);
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan')).log;
    expect(back.map(l => l.date)).toEqual(['2026-09-29T10:00:00.000Z', '2026-09-22T10:00:00.000Z']);
    expect(back[0].sets[0]).toEqual(set('bwsquat', 'Bodyweight squat', 45, 12, 1));
    expect(back[0].sets[1]).toEqual({ key: 'ex:plank', name: 'Plank', ex: 'plank', i: 1, set: 1, kind: 'time', target: '30-45 s', t: 2 });
  });
  it('count an entry with no block number as block 1', () => {
    expect(live(db.logs).every(l => l.blockNumber === 1)).toBe(true);
  });
  it('re-link logged sets the same way as plan rows, so history follows the exercise', () => {
    const old = live(db.logs).find(l => l.date.startsWith('2026-09-22'));
    expect(old.sets[0].exerciseId).toBe('goblet');
    expect(old.sets[1].exerciseId).toBeNull();
    expect(old.sets[1].customExerciseId).toBeTruthy();
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan')).log[1];
    expect(back.sets[0].key).toBe('ex:goblet');
    expect(back.sets[1].key).toBe('nm:hammer curl');
  });
  it('leave room for what later phases record: what was prescribed, effort, duration, status', () => {
    const s = live(db.logs)[0].sets[0];
    expect(s.prescribed).toBeNull(); expect(s.effort).toBeNull(); expect(s.durationSec).toBeNull();
    expect(live(db.logs)[0].status).toBeNull();
  });
});

describe('writing one value at a time, as the screens do', () => {
  it('reads nothing from an empty store', () => {
    const db = emptyDb();
    for (const k of LEGACY_KEYS) expect(readLegacy(db, k), k).toBeNull();
  });
  it('keeps simple values exactly, and reads null once removed', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-plan-prefs', '{"days":4,"minutes":30}', ctx);
    writeLegacy(db, 'ta2-units', 'kg', ctx);
    writeLegacy(db, 'ta2-dismissed', '["add-cardio"]', ctx);
    writeLegacy(db, 'ta2-lens-chosen', '1', ctx);
    writeLegacy(db, 'ta2-last-visit', '1790730087416', ctx);
    writeLegacy(db, 'ta2-gym-state', '{"sid":"s1"}', ctx);
    expect(readLegacy(db, 'ta2-plan-prefs')).toBe('{"days":4,"minutes":30}');
    expect(readLegacy(db, 'ta2-units')).toBe('kg');
    expect(readLegacy(db, 'ta2-dismissed')).toBe('["add-cardio"]');
    expect(readLegacy(db, 'ta2-lens-chosen')).toBe('1');
    expect(readLegacy(db, 'ta2-last-visit')).toBe('1790730087416');
    expect(readLegacy(db, 'ta2-gym-state')).toBe('{"sid":"s1"}');
    writeLegacy(db, 'ta2-units', null, ctx); writeLegacy(db, 'ta2-dismissed', null, ctx); writeLegacy(db, 'ta2-gym-state', null, ctx);
    expect(readLegacy(db, 'ta2-units')).toBeNull();
    expect(readLegacy(db, 'ta2-dismissed')).toBeNull();
    expect(readLegacy(db, 'ta2-gym-state')).toBeNull();
    expect(live(db.athletes).length).toBe(1);
  });
  it('keeps goals in step with the plates: order is rank, and a goal keeps its record when re-ranked', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-draft-plan', '["204","119","211"]', ctx);
    const first = live(db.goals).sort((a, b) => a.rank - b.rank);
    expect(first.map(g => g.plate)).toEqual(['204', '211']);
    writeLegacy(db, 'ta2-draft-plan', '["211","119","204"]', ctx);
    const second = live(db.goals).sort((a, b) => a.rank - b.rank);
    expect(second.map(g => g.plate)).toEqual(['211', '204']);
    expect(second.find(g => g.plate === '204').id).toBe(first.find(g => g.plate === '204').id);
    writeLegacy(db, 'ta2-draft-plan', '["119","204"]', ctx);
    expect(live(db.goals).map(g => g.plate)).toEqual(['204']);
    expect(Object.values(db.goals).filter(g => g.deleted).length).toBe(1);
    expect(readLegacy(db, 'ta2-draft-plan')).toBe('["119","204"]');
  });
  it('does not create a plan just to store an empty plate list', () => {
    const db = emptyDb();
    writeLegacy(db, 'ta2-draft-plan', '[]', makeCtx());
    expect(live(db.plans).length).toBe(0);
  });
  it('touches nothing when the same plan is written twice', () => {
    const db = emptyDb(), ctx = makeCtx();
    const text = JSON.stringify(legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '2', '15-20', '2 reps left', '60 s')])]));
    writeLegacy(db, 'ta2-practice-plan', text, ctx);
    const n = ctx.touched.length;
    writeLegacy(db, 'ta2-practice-plan', text, ctx);
    expect(ctx.touched.length).toBe(n);
  });
  it('touches only the session that changed', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', []), session('s2', 'B', [])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    ctx.touched.length = 0;
    pp.sessions.s2.name = 'B renamed';
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    expect(ctx.touched).toEqual(['sessions:s2']);
    expect(db.sessions.s2.updatedAt >= db.sessions.s2.createdAt).toBe(true);
  });
  it('marks a removed session deleted instead of erasing it, and brings it back on undo', () => {
    const db = emptyDb(), ctx = makeCtx();
    const both = legacyPlan([session('s1', 'A', []), session('s2', 'B', [])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(both), ctx);
    const one = JSON.parse(JSON.stringify(both)); delete one.sessions.s2; one.days[0] = ['s1'];
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(one), ctx);
    expect(db.sessions.s2.deleted).toBe(true);
    expect(Object.keys(JSON.parse(readLegacy(db, 'ta2-practice-plan')).sessions)).toEqual(['s1']);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(both), ctx);
    expect(db.sessions.s2.deleted).toBe(false);
    expect(Object.keys(JSON.parse(readLegacy(db, 'ta2-practice-plan')).sessions)).toEqual(['s1', 's2']);
  });
  it('trusts the stored exercise on ordinary edits: only migration re-links by name', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(legacyPlan([session('s1', 'A', [item('a', 'dbohp', 'Goblet Squat', '3', '8', '', '')])])), ctx);
    expect(rows(db)[0].exerciseId).toBe('dbohp');
  });
  it('starts a new block record when the block number goes up, and carries sessions and history across', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [])], { log: [{ sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 60, sets: [] }] });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const b1 = live(db.plans)[0].blockId;
    pp.block = 2; pp.createdAt = '2026-11-23T10:00:00.000Z';
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const plan = live(db.plans)[0];
    expect(plan.blockId).not.toBe(b1);
    expect(live(db.blocks).map(b => b.number).sort()).toEqual([1, 2]);
    expect(db.sessions.s1.blockId).toBe(plan.blockId);
    expect(live(db.logs).length).toBe(1);
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect(back.block).toBe(2); expect(back.log.length).toBe(1); expect(back.log[0].block).toBe(1);
  });
  it('removing and rewriting the plan (a restore) keeps the same block and history', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [])], { log: [{ sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 60, sets: [] }] });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const first = readLegacy(db, 'ta2-practice-plan');
    writeLegacy(db, 'ta2-practice-plan', null, ctx);
    expect(readLegacy(db, 'ta2-practice-plan')).toBeNull();
    writeLegacy(db, 'ta2-practice-plan', first, ctx);
    expect(readLegacy(db, 'ta2-practice-plan')).toBe(first);
    expect(Object.keys(db.blocks).length).toBe(1);
    expect(Object.keys(db.logs).length).toBe(1);
  });
  it('keeps test results in the order they were added, apart from the plan', () => {
    const db = emptyDb(), ctx = makeCtx();
    const t = { custom: [{ id: 'c-1', name: 'Box jump', unit: 'in' }], entries: [
      { id: 'b', test: 'plank', date: '2026-09-01', value: 60, unit: 'seconds', note: '' },
      { id: 'a', test: 'pushups', date: '2026-08-01', value: 20, unit: 'reps', note: '', variant: 'full' }] };
    writeLegacy(db, 'ta2-tests', JSON.stringify(t), ctx);
    expect(JSON.parse(readLegacy(db, 'ta2-tests'))).toEqual(t);
    t.entries.shift();
    writeLegacy(db, 'ta2-tests', JSON.stringify(t), ctx);
    expect(JSON.parse(readLegacy(db, 'ta2-tests')).entries.map(e => e.id)).toEqual(['a']);
    expect(db.testEntries.b.deleted).toBe(true);
    writeLegacy(db, 'ta2-tests', JSON.stringify({ custom: [], entries: [] }), ctx);
    expect(readLegacy(db, 'ta2-tests')).toBeNull();
  });
  it('ignores text that is not valid, without throwing or changing anything', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', '{not json', ctx);
    writeLegacy(db, 'ta2-practice-plan', '{"days":{}}', ctx);
    writeLegacy(db, 'ta2-tests', 'nope', ctx);
    writeLegacy(db, 'ta2-draft-plan', '{"a":1}', ctx);
    expect(live(db.plans).length).toBe(0);
    expect(live(db.sessions).length).toBe(0);
  });
});
~~~~

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/unit/legacy-keys.test.js`
Expected: FAIL, cannot find `src/storage/legacy-keys.js`.

- [ ] **Step 3: Write the implementation**

Create `src/storage/legacy-keys.js`:

~~~~js
/* The bridge between the old saved format (about twenty "ta2-" text values) and the record model.

   readLegacy(db, key)             -> the text the old app would have found under that key, built from records
   writeLegacy(db, key, text, ctx) -> updates records from that text
   migrateLegacy(values, ctx)      -> a new db built from a whole set of old values (first run, or an old backup file)

   The app's screens still read and write through these until each screen is moved onto records directly.
   ctx = { now(): ISO string, newId(prefix), exerciseIndex, isGoalPlate(no), touch(collection, id), relink, report } */
import { parseTarget, formatTarget, parseSets, parseEffort, formatEffort, parseRest, formatRest } from '../engine/prescription-text.js';
import { resolveExercise, normName } from '../engine/resolve-exercise.js';
import { emptyDb, makeRecord, live, SECTION_KEYS, SCHEMA_VERSION } from './records.js';

/* Order matters for migration: the plan must exist before the things that hang off it. */
export const LEGACY_KEYS = ['ta2-draft-plan', 'ta2-committed', 'ta2-plan-prefs', 'ta2-practice-plan', 'ta2-tests', 'ta2-units',
  'ta2-last-visit', 'ta2-lens-chosen', 'ta2-start-choice', 'ta2-dismissed', 'ta2-baseline-dismissed', 'ta2-previous-week',
  'ta2-height-in', 'ta2-height-cm', 'ta2-ols-leg', 'ta2-walk-route', 'ta2-test-sound', 'ta2-test-safety',
  'ta2-gym-state', 'ta2-last-backup'];

/* Plain values kept on the athlete record: [legacy key, group, field, kind] */
const ATHLETE_FIELDS = {
  'ta2-units': ['', 'units', 'text'],
  'ta2-last-visit': ['ui', 'lastVisit', 'text'],
  'ta2-lens-chosen': ['ui', 'lensChosen', 'text'],
  'ta2-start-choice': ['ui', 'startChoice', 'text'],
  'ta2-baseline-dismissed': ['ui', 'baselineDismissed', 'text'],
  'ta2-dismissed': ['ui', 'dismissed', 'json'],
  'ta2-plan-prefs': ['', 'schedule', 'json'],
  'ta2-height-in': ['tests', 'heightIn', 'text'],
  'ta2-height-cm': ['tests', 'heightCm', 'text'],
  'ta2-ols-leg': ['tests', 'olsLeg', 'text'],
  'ta2-walk-route': ['tests', 'walkRoute', 'text'],
  'ta2-test-sound': ['tests', 'sound', 'text'],
  'ta2-test-safety': ['tests', 'safetyAck', 'text']
};
const KV_FIELDS = { 'ta2-gym-state': 'gymState', 'ta2-previous-week': 'previousWeek', 'ta2-last-backup': 'lastBackupAt' };

const one = coll => live(coll)[0] || null;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function athlete(db, ctx) {
  let a = one(db.athletes);
  if (!a && ctx) {
    a = makeRecord({ id: ctx.newId('ath'), units: null, schedule: null, effortDisplay: 'chips', smallChange: 'load-and-reps',
      increments: { lb: 5, kg: 2.5 }, tests: {}, ui: {} }, ctx.now());
    db.athletes[a.id] = a; ctx.touch('athletes', a.id);
  }
  return a;
}
function plan(db, ctx) {
  let p = one(db.plans);
  if (!p && ctx) {
    const now = ctx.now(), a = athlete(db, ctx);
    const s = makeRecord({ id: ctx.newId('season'), planId: null, name: 'Season 1', startedAt: now, endedAt: null }, now);
    p = makeRecord({ id: ctx.newId('plan'), athleteId: a.id, name: 'My plan', plates: [], committed: false, mode: 'week', perWeek: null,
      seasonId: s.id, blockId: null }, now);
    s.planId = p.id;
    db.seasons[s.id] = s; db.plans[p.id] = p; ctx.touch('seasons', s.id); ctx.touch('plans', p.id);
  }
  return p;
}
function change(db, ctx, coll, rec, fields) {
  const next = Object.assign({}, rec, fields);
  if (same(next, rec)) return rec;
  next.updatedAt = ctx.now();
  db[coll][rec.id] = next; ctx.touch(coll, rec.id);
  return next;
}

/* ---------- rows: one exercise inside a session ---------- */
function customExerciseId(db, ctx, name) {
  const key = normName(name);
  let c = live(db.customExercises).find(x => normName(x.name) === key);
  if (!c) {
    c = makeRecord({ id: ctx.newId('cx'), name: String(name).trim(), muscles: null, pattern: null, equipment: null }, ctx.now());
    db.customExercises[c.id] = c; ctx.touch('customExercises', c.id);
    if (ctx.report) ctx.report.custom.push(c.name);
  }
  return c.id;
}
function linkExercise(db, ctx, row, where) {
  if (!ctx.relink && row.ex && ctx.exerciseIndex.byId[row.ex]) return { exerciseId: row.ex, customExerciseId: null };
  const r = resolveExercise(row, ctx.exerciseIndex);
  if (r.exerciseId) {
    if (r.relinked && ctx.report) ctx.report.relinked.push({ where, name: row.name, was: row.ex || null, now: r.exerciseId });
    return { exerciseId: r.exerciseId, customExerciseId: null };
  }
  return { exerciseId: null, customExerciseId: customExerciseId(db, ctx, r.customName) };
}
function itemToPrescription(db, ctx, item, where) {
  const link = linkExercise(db, ctx, item, where);
  const target = parseTarget(item.reps), rest = parseRest(item.rest);
  const targetRaw = target === null && item.reps ? String(item.reps) : null;
  const restRaw = rest === null && item.rest ? String(item.rest) : null;
  if (ctx.report) {
    if (targetRaw !== null) ctx.report.unparsed.push({ where, name: item.name, field: 'reps', text: targetRaw });
    if (restRaw !== null) ctx.report.unparsed.push({ where, name: item.name, field: 'rest', text: restRaw });
  }
  const p = { id: item.id, exerciseId: link.exerciseId, customExerciseId: link.customExerciseId, name: item.name,
    sets: parseSets(item.sets), target, targetRaw, effort: parseEffort(item.eff), rest, restRaw,
    load: null, tempo: null, progression: null, notes: '', weeks: {} };
  if (item.baseline) p.baseline = item.baseline;
  return p;
}
function prescriptionToItem(p) {
  const item = { id: p.id, ex: p.exerciseId || null, name: p.name, sets: String(p.sets),
    reps: p.targetRaw !== null && p.targetRaw !== undefined ? p.targetRaw : formatTarget(p.target),
    eff: formatEffort(p.effort),
    rest: p.restRaw !== null && p.restRaw !== undefined ? p.restRaw : formatRest(p.rest), act: '' };
  if (p.baseline) item.baseline = p.baseline;
  return item;
}

/* ---------- logged sets ---------- */
function setToRecord(db, ctx, s, where) {
  const link = linkExercise(db, ctx, { ex: s.ex, name: s.name }, where);
  const r = { exerciseId: link.exerciseId, customExerciseId: link.customExerciseId, name: s.name, i: s.i, set: s.set, kind: s.kind, t: s.t,
    prescribed: null, effort: null, durationSec: null };
  if (s.kind === 'reps') { r.load = s.load === undefined ? null : s.load; r.reps = s.reps === undefined ? null : s.reps; r.unit = s.unit || 'lb'; }
  else r.target = s.target || '';
  return r;
}
function recordToSet(r) {
  const key = r.exerciseId ? 'ex:' + r.exerciseId : 'nm:' + String(r.name || '').trim().toLowerCase();
  const s = { key, name: r.name, ex: r.exerciseId || null, i: r.i, set: r.set, kind: r.kind, t: r.t };
  if (r.kind === 'reps') { s.load = r.load; s.reps = r.reps; s.unit = r.unit; } else s.target = r.target;
  return s;
}
const logSig = l => String(l.date) + '|' + String(l.sessionId);

/* ---------- read ---------- */
export function readLegacy(db, key) {
  if (key in ATHLETE_FIELDS) {
    const a = one(db.athletes); if (!a) return null;
    const [group, field, kind] = ATHLETE_FIELDS[key];
    const v = group ? (a[group] || {})[field] : a[field];
    if (v === null || v === undefined) return null;
    return kind === 'json' ? JSON.stringify(v) : String(v);
  }
  if (key in KV_FIELDS) { const v = db.kv[KV_FIELDS[key]]; return v === null || v === undefined ? null : String(v); }
  const p = one(db.plans);
  if (key === 'ta2-draft-plan') return p && p.plates.length ? JSON.stringify(p.plates) : null;
  if (key === 'ta2-committed') return p && p.committed ? '1' : null;
  if (key === 'ta2-tests') {
    const byOrder = (a, b) => a.order - b.order;
    const entries = live(db.testEntries).sort(byOrder), custom = live(db.customTests).sort(byOrder);
    if (!entries.length && !custom.length) return null;
    const strip = r => { const o = Object.assign({}, r); delete o.createdAt; delete o.updatedAt; delete o.deleted; delete o.order; delete o.athleteId; return o; };
    return JSON.stringify({ custom: custom.map(strip), entries: entries.map(strip) });
  }
  if (key === 'ta2-practice-plan') {
    const b = p && p.blockId ? db.blocks[p.blockId] : null; if (!b || b.deleted) return null;
    const sessions = {};
    live(db.sessions).filter(s => s.blockId === b.id).sort((x, y) => x.order - y.order).forEach(s => {
      const items = {}; SECTION_KEYS.forEach(k => { items[k] = (s.sections[k] || []).map(prescriptionToItem); });
      sessions[s.id] = { id: s.id, name: s.name, type: s.type, int: s.int, min: s.min, format: s.format, rx: s.rx, notes: s.notes, items };
      if (s.plates) sessions[s.id].plates = s.plates;
    });
    const log = live(db.logs).sort((x, y) => (x.date < y.date ? 1 : (x.date > y.date ? -1 : y.order - x.order))).map(l => ({
      sessionId: l.sessionId, dayIdx: l.dayIdx, date: l.date, week: l.week, block: l.blockNumber, name: l.name, dur: l.dur, sets: l.sets.map(recordToSet) }));
    const pp = { createdAt: b.startedAt, weeks: b.weeks, days: b.days, sessions, log, tray: b.tray, cycle: b.cycle, cursor: b.cursor, mode: p.mode, block: b.number };
    if (p.perWeek !== null && p.perWeek !== undefined) pp.perWeek = p.perWeek;
    return JSON.stringify(pp);
  }
  return null;
}

/* ---------- write ---------- */
export function writeLegacy(db, key, text, ctx) {
  const gone = text === null || text === undefined;
  if (key in ATHLETE_FIELDS) {
    const a = athlete(db, ctx), [group, field, kind] = ATHLETE_FIELDS[key];
    let v = null;
    if (!gone) { if (kind === 'json') { try { v = JSON.parse(text); } catch (e) { return; } } else v = String(text); }
    if (group) change(db, ctx, 'athletes', a, { [group]: Object.assign({}, a[group], { [field]: v }) });
    else change(db, ctx, 'athletes', a, { [field]: v });
    return;
  }
  if (key in KV_FIELDS) { db.kv[KV_FIELDS[key]] = gone ? null : String(text); ctx.touch('kv', KV_FIELDS[key]); return; }
  if (key === 'ta2-draft-plan') {
    let nos = [];
    if (!gone) { try { nos = JSON.parse(text); } catch (e) { return; } if (!Array.isArray(nos)) return; }
    if (!nos.length && !one(db.plans)) return;
    const p = change(db, ctx, 'plans', plan(db, ctx), { plates: nos.map(String) });
    const goalNos = p.plates.filter(ctx.isGoalPlate), have = {};
    live(db.goals).forEach(g => { if (g.seasonId === p.seasonId) have[g.plate] = g; });
    goalNos.forEach((no, i) => {
      if (have[no]) { change(db, ctx, 'goals', have[no], { rank: i + 1 }); delete have[no]; }
      else { const g = makeRecord({ id: ctx.newId('goal'), seasonId: p.seasonId, plate: no, rank: i + 1, target: null, date: null }, ctx.now()); db.goals[g.id] = g; ctx.touch('goals', g.id); }
    });
    Object.values(have).forEach(g => change(db, ctx, 'goals', g, { deleted: true }));
    return;
  }
  if (key === 'ta2-committed') {
    if (gone && !one(db.plans)) return;
    change(db, ctx, 'plans', plan(db, ctx), { committed: !gone && String(text) === '1' });
    return;
  }
  if (key === 'ta2-tests') {
    let t = { custom: [], entries: [] };
    if (!gone) { try { t = JSON.parse(text); } catch (e) { return; } if (!t || !Array.isArray(t.entries)) return; }
    const a = athlete(db, ctx);
    const sync = (coll, list, prefix) => {
      const seen = {};
      list.forEach((item, order) => {
        const id = item.id || ctx.newId(prefix); seen[id] = 1;
        const fields = Object.assign({}, item, { id, athleteId: a.id, order, deleted: false });
        if (db[coll][id]) change(db, ctx, coll, db[coll][id], fields);
        else { db[coll][id] = makeRecord(fields, ctx.now()); ctx.touch(coll, id); }
      });
      live(db[coll]).forEach(r => { if (!seen[r.id]) change(db, ctx, coll, r, { deleted: true }); });
    };
    sync('testEntries', t.entries, 'te'); sync('customTests', Array.isArray(t.custom) ? t.custom : [], 'ct');
    return;
  }
  if (key === 'ta2-practice-plan') {
    if (gone) {   // the old app only removes this just before a restore writes a new one
      const p0 = one(db.plans);
      if (p0 && p0.blockId && db.blocks[p0.blockId]) change(db, ctx, 'blocks', db.blocks[p0.blockId], { deleted: true });
      live(db.sessions).forEach(x => change(db, ctx, 'sessions', x, { deleted: true }));
      live(db.logs).forEach(l => change(db, ctx, 'logs', l, { deleted: true }));
      return;
    }
    let pp; try { pp = JSON.parse(text); } catch (e) { return; }
    if (!pp || typeof pp !== 'object' || !pp.sessions || !pp.days) return;
    let p = plan(db, ctx);
    const number = pp.block || 1, now = ctx.now(), a = athlete(db, ctx);
    let b = p.blockId ? db.blocks[p.blockId] : null;
    const layout = { startedAt: pp.createdAt || now, weeks: pp.weeks || 8, days: pp.days, tray: Array.isArray(pp.tray) ? pp.tray : [],
      cycle: Array.isArray(pp.cycle) ? pp.cycle : [], cursor: pp.cursor || 0 };
    if (b && b.number === number) b = change(db, ctx, 'blocks', b, Object.assign({ deleted: false }, layout));
    else {
      b = makeRecord(Object.assign({ id: ctx.newId('block'), seasonId: p.seasonId, number }, layout), now);
      db.blocks[b.id] = b; ctx.touch('blocks', b.id);
    }
    p = change(db, ctx, 'plans', p, { blockId: b.id, mode: pp.mode === 'rotation' ? 'rotation' : 'week', perWeek: typeof pp.perWeek === 'number' ? pp.perWeek : null });
    // sessions: update, create, or mark deleted. A deleted session keeps its record, so undo and history still find it.
    const seen = {};
    Object.keys(pp.sessions).forEach((id, order) => {
      const s = pp.sessions[id]; seen[id] = 1;
      const sections = {};
      SECTION_KEYS.forEach(k => { sections[k] = ((s.items || {})[k] || []).map(it => itemToPrescription(db, ctx, it, s.name)); });
      const fields = { id, blockId: b.id, order, name: s.name, type: s.type, int: s.int, min: s.min, format: s.format, rx: s.rx, notes: s.notes,
        plates: Array.isArray(s.plates) ? s.plates : null, sections, deleted: false };
      if (db.sessions[id]) change(db, ctx, 'sessions', db.sessions[id], fields);
      else { db.sessions[id] = makeRecord(fields, now); ctx.touch('sessions', id); }
    });
    live(db.sessions).forEach(s => { if (!seen[s.id]) change(db, ctx, 'sessions', s, { deleted: true }); });
    // logs: history is its own store. Entries are matched by when they happened and which session they were.
    const have = {}; Object.values(db.logs).forEach(l => { have[logSig(l)] = l; });
    const kept = {}, list = Array.isArray(pp.log) ? pp.log : [];
    list.forEach((l, i) => {
      const sig = logSig(l); kept[sig] = 1;
      const fields = { athleteId: a.id, sessionId: l.sessionId, dayIdx: l.dayIdx, date: l.date, week: l.week, blockNumber: l.block || 1, name: l.name, dur: l.dur,
        order: list.length - i, status: null, sets: (l.sets || []).map(s => setToRecord(db, ctx, s, l.name)), deleted: false };
      if (have[sig]) change(db, ctx, 'logs', have[sig], fields);
      else { const r = makeRecord(Object.assign({ id: ctx.newId('log') }, fields), now); db.logs[r.id] = r; ctx.touch('logs', r.id); }
    });
    live(db.logs).forEach(l => { if (!kept[logSig(l)]) change(db, ctx, 'logs', l, { deleted: true }); });
  }
}

/* ---------- first run, and old backup files ---------- */
export function migrateLegacy(values, ctx) {
  const db = emptyDb();
  const report = { relinked: [], custom: [], unparsed: [], skipped: [] };
  const c = Object.assign({ touch() {} }, ctx, { relink: true, report });
  for (const key of LEGACY_KEYS) {
    if (!(key in values) || values[key] === null || values[key] === undefined) continue;
    const before = JSON.stringify(db);
    writeLegacy(db, key, values[key], c);
    if (JSON.stringify(db) === before && !/^(\[\]|)$/.test(String(values[key]))) report.skipped.push(key);
  }
  db.kv.schemaVersion = SCHEMA_VERSION;
  db.kv.migratedAt = ctx.now();
  db.kv.migrationReport = report;
  db.kv.legacySnapshot = Object.assign({}, values);   // the old data, untouched, so a migration can be rerun
  return { db, report };
}
~~~~

- [ ] **Step 4: Run it to see it pass**

Run: `npx vitest run tests/unit/legacy-keys.test.js` → 31 passed.

- [ ] **Step 5: Commit**

```bash
git add src/storage/legacy-keys.js tests/unit/legacy-keys.test.js
git commit -m "storage: bridge old values to records, with migration tested on a real backup"
```

---

### Task B4: The store and its backends

**Goal:** In-memory reads, batched writes, and three backends: IndexedDB, a localStorage fallback, and memory.

**Files:**
- Create: `src/storage/store.js`
- Create: `src/storage/backend-idb.js`
- Test: `tests/unit/store.test.js` (also covers Task B6's `boot.js`; run after B6 for the full count)

**Acceptance Criteria:**
- [ ] Touching the same record three times produces one write containing it once
- [ ] `flush()` writes immediately and resolves when the backend has the data
- [ ] A failed write keeps the changes queued, reports the error, and succeeds on the next flush
- [ ] The IndexedDB backend loads `null` when nothing was saved, and round-trips records and single values
- [ ] `replaceAll` leaves only what it was given

**Verify:** `npx vitest run tests/unit/store.test.js` → 22 passed (after Task B6 adds `boot.js`)

**Steps:**

- [ ] **Step 1: Create `tests/unit/store.test.js`**

~~~~js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { createStore, memoryBackend, localBackend } from '../../src/storage/store.js';
import { idbBackend } from '../../src/storage/backend-idb.js';
import { bootStorage } from '../../src/storage/boot.js';
import { buildExerciseIndex } from '../../src/engine/resolve-exercise.js';
import { emptyDb, live } from '../../src/storage/records.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));
const PLATES = JSON.parse(fs.readFileSync('data/atlas/plates.json', 'utf8'));
const WHY = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const NICO = JSON.parse(fs.readFileSync('tests/fixtures/nico-backup-2026-09-30.json', 'utf8')).data;
const deps = { exerciseIndex: buildExerciseIndex(LIB), isGoalPlate: no => WHY.has(no) };

function fakeStorage(initial, broken) {
  const m = Object.assign({}, initial);
  return { getItem: k => { if (broken) throw new Error('blocked'); return k in m ? m[k] : null; }, setItem: (k, v) => { if (broken) throw new Error('blocked'); m[k] = String(v); },
    removeItem: k => { delete m[k]; }, _all: m };
}
function recordingBackend() {
  const writes = []; let fail = false;
  return { kind: 'local', writes, failNext() { fail = true; }, load: () => null,
    write(ops) { if (fail) { fail = false; return Promise.reject(new Error('disk full')); } writes.push(ops); return Promise.resolve(); }, replaceAll() { return Promise.resolve(); } };
}
/* timers under the test's control */
function manualTimers() { const q = []; return { setTimeout: fn => { q.push(fn); return q.length; }, clearTimeout: id => { q[id - 1] = null; }, runAll() { q.splice(0).forEach(fn => fn && fn()); }, get count() { return q.filter(Boolean).length; } }; }
const rec = (id, extra) => Object.assign({ id, createdAt: 'a', updatedAt: 'a', deleted: false }, extra);

describe('store', () => {
  it('reads come from memory straight away', () => {
    const s = createStore(memoryBackend());
    s.db.sessions.s1 = rec('s1', { name: 'A' });
    expect(s.db.sessions.s1.name).toBe('A');
  });
  it('batches touched records into one write, each record once', async () => {
    const b = recordingBackend(), t = manualTimers(), s = createStore(b, t);
    s.db.sessions.s1 = rec('s1'); s.db.sessions.s2 = rec('s2');
    s.touch('sessions', 's1'); s.touch('sessions', 's2'); s.touch('sessions', 's1');
    expect(b.writes.length).toBe(0);
    expect(s.status().saved).toBe(false);
    expect(t.count).toBe(1);
    t.runAll(); await s.flush();
    expect(b.writes.length).toBe(1);
    expect(b.writes[0].map(o => o.store + ':' + o.key).sort()).toEqual(['sessions:s1', 'sessions:s2']);
    expect(s.status().saved).toBe(true);
    expect(typeof s.status().lastSavedAt).toBe('number');
  });
  it('flush writes at once, without waiting for the timer', async () => {
    const b = recordingBackend(), t = manualTimers(), s = createStore(b, t);
    s.db.kv.gymState = '{"sid":"s1"}'; s.touch('kv', 'gymState');
    await s.flush();
    expect(b.writes.length).toBe(1);
    expect(b.writes[0]).toEqual([{ store: 'kv', key: 'gymState', value: '{"sid":"s1"}' }]);
  });
  it('writes a removed single value as a delete', async () => {
    const b = recordingBackend(), s = createStore(b, manualTimers());
    s.db.kv.gymState = null; s.touch('kv', 'gymState');
    await s.flush();
    expect(b.writes[0]).toEqual([{ store: 'kv', key: 'gymState', value: undefined }]);
  });
  it('tells listeners when saving starts and when it is done', async () => {
    const b = recordingBackend(), s = createStore(b, manualTimers());
    const seen = []; s.onChange(st => seen.push(st.saved));
    s.db.sessions.s1 = rec('s1'); s.touch('sessions', 's1');
    await s.flush();
    expect(seen[0]).toBe(false);
    expect(seen[seen.length - 1]).toBe(true);
  });
  it('keeps the changes and reports the error when a write fails, then succeeds on the next try', async () => {
    const b = recordingBackend(), s = createStore(b, manualTimers());
    s.db.sessions.s1 = rec('s1'); s.touch('sessions', 's1');
    b.failNext();
    const st = await s.flush();
    expect(st.saved).toBe(false);
    expect(String(st.error.message)).toBe('disk full');
    expect(st.pending).toBe(1);
    const again = await s.flush();
    expect(again.saved).toBe(true);
    expect(again.error).toBeNull();
    expect(b.writes.length).toBe(1);
  });
  it('a listener that throws does not stop saving', async () => {
    const b = recordingBackend(), s = createStore(b, manualTimers());
    s.onChange(() => { throw new Error('bad listener'); });
    s.db.sessions.s1 = rec('s1'); s.touch('sessions', 's1');
    await s.flush();
    expect(b.writes.length).toBe(1);
  });
});

describe('IndexedDB backend', () => {
  it('loads null when nothing was ever saved', async () => {
    expect(await idbBackend(new IDBFactory()).load()).toBeNull();
  });
  it('saves records and single values, and loads them back in a new session', async () => {
    const factory = new IDBFactory();
    const s = createStore(idbBackend(factory), manualTimers());
    s.db.kv.schemaVersion = 1; s.db.kv.gymState = '{"sid":"s1"}';
    s.db.sessions.s1 = rec('s1', { name: 'A' }); s.db.logs.l1 = rec('l1', { sets: [{ reps: 5 }] });
    s.touchAll(); await s.flush();
    const loaded = await idbBackend(factory).load();
    expect(loaded.sessions.s1.name).toBe('A');
    expect(loaded.logs.l1.sets).toEqual([{ reps: 5 }]);
    expect(loaded.kv.gymState).toBe('{"sid":"s1"}');
    expect(loaded.kv.schemaVersion).toBe(1);
  });
  it('updates one record without rewriting the others, and deletes a single value', async () => {
    const factory = new IDBFactory();
    const s = createStore(idbBackend(factory), manualTimers());
    s.db.kv.schemaVersion = 1; s.db.kv.gymState = 'x';
    s.db.sessions.s1 = rec('s1', { name: 'A' }); s.db.sessions.s2 = rec('s2', { name: 'B' });
    s.touchAll(); await s.flush();
    s.db.sessions.s2 = rec('s2', { name: 'B2' }); s.touch('sessions', 's2');
    s.db.kv.gymState = null; s.touch('kv', 'gymState');
    await s.flush();
    const loaded = await idbBackend(factory).load();
    expect(loaded.sessions.s1.name).toBe('A');
    expect(loaded.sessions.s2.name).toBe('B2');
    expect('gymState' in loaded.kv).toBe(false);
  });
  it('replaceAll leaves only what it was given', async () => {
    const factory = new IDBFactory();
    const s = createStore(idbBackend(factory), manualTimers());
    s.db.kv.schemaVersion = 1; s.db.sessions.old = rec('old'); s.touchAll(); await s.flush();
    const next = emptyDb(); next.kv.schemaVersion = 1; next.sessions.fresh = rec('fresh');
    await s.setDb(next, { persist: true });
    const loaded = await idbBackend(factory).load();
    expect(Object.keys(loaded.sessions)).toEqual(['fresh']);
    expect(s.db.sessions.fresh.id).toBe('fresh');
  });
});

describe('localStorage fallback backend', () => {
  it('keeps the whole database as one value and loads it immediately', async () => {
    const storage = fakeStorage();
    const s = createStore(localBackend(storage), manualTimers());
    s.db.kv.schemaVersion = 1; s.db.sessions.s1 = rec('s1', { name: 'A' }); s.touchAll(); await s.flush();
    expect(localBackend(storage).load().sessions.s1.name).toBe('A');
  });
  it('reports a full or blocked storage as an error and keeps the data in memory', async () => {
    const storage = fakeStorage({}, true);
    const s = createStore(localBackend({ getItem: () => null, setItem: storage.setItem }), manualTimers());
    s.db.sessions.s1 = rec('s1'); s.touch('sessions', 's1');
    const st = await s.flush();
    expect(st.saved).toBe(false);
    expect(s.db.sessions.s1.id).toBe('s1');
  });
});

describe('starting up', () => {
  const win = (extra) => Object.assign({ navigator: {} }, extra);
  const started = (w) => new Promise(resolve => bootStorage(w, deps, (store, ls) => resolve({ store, ls })));

  it('first run with IndexedDB: converts the old localStorage data and saves it', async () => {
    const factory = new IDBFactory(), storage = fakeStorage(NICO);
    const { store, ls } = await started(win({ indexedDB: factory, localStorage: storage }));
    expect(store.kind).toBe('idb');
    expect(live(store.db.sessions).length).toBe(6);
    expect(ls.getItem('ta2-committed')).toBe('1');
    await store.flush();
    expect(Object.keys((await idbBackend(factory).load()).sessions).length).toBe(6);
  });
  it('leaves the old localStorage data where it was', async () => {
    const storage = fakeStorage(NICO);
    const { store } = await started(win({ indexedDB: new IDBFactory(), localStorage: storage }));
    await store.flush();
    expect(storage._all['ta2-practice-plan']).toBe(NICO['ta2-practice-plan']);
  });
  it('second run: loads what was saved and does not convert again', async () => {
    const factory = new IDBFactory(), storage = fakeStorage(NICO);
    const first = await started(win({ indexedDB: factory, localStorage: storage }));
    first.ls.setItem('ta2-units', 'kg'); await first.store.flush();
    storage.setItem('ta2-units', 'lb');                 // the old copy changes: it must be ignored now
    const second = await started(win({ indexedDB: factory, localStorage: storage }));
    expect(second.ls.getItem('ta2-units')).toBe('kg');
    expect(live(second.store.db.sessions).length).toBe(6);
  });
  it('without IndexedDB it uses localStorage and starts immediately', () => {
    let got = null;
    bootStorage(win({ localStorage: fakeStorage(NICO) }), deps, (store, ls) => { got = { store, ls }; });
    expect(got).not.toBeNull();                         // start was called before bootStorage returned
    expect(got.store.kind).toBe('local');
    expect(got.ls.usingMemory).toBe(false);
    expect(live(got.store.db.sessions).length).toBe(6);
  });
  it('with no storage at all it runs from memory and says so', () => {
    let got = null;
    bootStorage(win({ localStorage: fakeStorage({}, true) }), deps, (store, ls) => { got = { store, ls }; });
    expect(got.store.kind).toBe('memory');
    expect(got.ls.usingMemory).toBe(true);
    got.ls.setItem('ta2-units', 'kg');
    expect(got.ls.getItem('ta2-units')).toBe('kg');     // still works for this visit
  });
  it('a brand new person gets an empty, versioned database', () => {
    let got = null;
    bootStorage(win({ localStorage: fakeStorage() }), deps, (store, ls) => { got = { store, ls }; });
    expect(got.store.db.kv.schemaVersion).toBe(1);
    expect(got.ls.getItem('ta2-practice-plan')).toBeNull();
  });
});

describe('the old storage interface on top of records', () => {
  const start = (initial) => { let got = null; const storage = fakeStorage(initial); bootStorage({ navigator: {}, localStorage: storage }, deps, (store, ls) => { got = { store, ls, storage }; }); return got; };
  it('reads back what was written', () => {
    const { ls } = start();
    ls.setItem('ta2-plan-prefs', '{"days":3,"minutes":45}');
    expect(ls.getItem('ta2-plan-prefs')).toBe('{"days":3,"minutes":45}');
    ls.removeItem('ta2-plan-prefs');
    expect(ls.getItem('ta2-plan-prefs')).toBeNull();
  });
  it('keeps the theme in plain localStorage, where the page can read it before it draws', () => {
    const { ls, storage } = start();
    ls.setItem('ta2-theme', 'dark');
    expect(storage._all['ta2-theme']).toBe('dark');
    expect(ls.getItem('ta2-theme')).toBe('dark');
  });
  it('writes a session in progress at once, not on the batch timer', async () => {
    const { ls, store, storage } = start();
    await store.flush();
    ls.setItem('ta2-gym-state', '{"sid":"s1","i":2}');
    expect(JSON.parse(storage._all['ta3-db']).kv.gymState).toBe('{"sid":"s1","i":2}');
  });
});
~~~~

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/unit/store.test.js`
Expected: FAIL, cannot find `src/storage/store.js`.

- [ ] **Step 3: Create `src/storage/store.js`**

~~~~js
/* The one place saved data lives while the app runs.
   Everything is held in memory (store.db), so screens read it instantly. A change is recorded with touch(),
   and touched records are written to the backend shortly after, in one batch. */
import { emptyDb, COLLECTIONS } from './records.js';

/* backend = { kind: 'idb' | 'local' | 'memory', load(), write(ops, getDb), replaceAll(db) }
   ops = [{ store, key, value }]   value === undefined means delete */
export function createStore(backend, opts) {
  const delay = opts && opts.delay !== undefined ? opts.delay : 300;
  const setTimer = (opts && opts.setTimeout) || setTimeout, clearTimer = (opts && opts.clearTimeout) || clearTimeout;
  let db = emptyDb();
  let pending = new Map(), timer = null, writing = null, lastSavedAt = null, error = null;
  const listeners = [];
  const notify = () => listeners.slice().forEach(fn => { try { fn(status()); } catch (e) { /* a listener must never break saving */ } });

  function status() {
    return { kind: backend.kind, saved: pending.size === 0 && !writing && !error, pending: pending.size, lastSavedAt, error };
  }
  function touch(collection, id) {
    pending.set(collection + '\u0000' + id, [collection, id]);
    if (timer === null) timer = setTimer(() => { timer = null; flush(); }, delay);
    notify();
  }
  function touchAll() {
    for (const c of COLLECTIONS) for (const id of Object.keys(db[c])) pending.set(c + '\u0000' + id, [c, id]);
    for (const k of Object.keys(db.kv)) pending.set('kv\u0000' + k, ['kv', k]);
    if (timer === null) timer = setTimer(() => { timer = null; flush(); }, delay);
    notify();
  }
  /* Writes everything touched so far. Returns a promise that settles when the backend has it. */
  function flush() {
    if (timer !== null) { clearTimer(timer); timer = null; }
    if (writing) return writing.then(flush);
    if (!pending.size) return Promise.resolve(status());
    const batch = pending; pending = new Map();
    const ops = [];
    for (const [collection, id] of batch.values()) {
      const value = collection === 'kv' ? db.kv[id] : db[collection][id];
      ops.push({ store: collection, key: id, value: value === null ? undefined : value });
    }
    const done = () => { writing = null; lastSavedAt = Date.now(); error = null; notify(); return status(); };
    const failed = e => {
      writing = null; error = e || new Error('write failed');
      for (const [k, v] of batch) if (!pending.has(k)) pending.set(k, v);   // keep them for the next try
      notify(); return status();
    };
    let result;
    try { result = backend.write(ops, () => db); } catch (e) { return Promise.resolve(failed(e)); }
    if (result && typeof result.then === 'function') { writing = result.then(done, failed); notify(); return writing; }
    return Promise.resolve(done());
  }
  /* Replace everything (restore from a backup, or reload after another tab saved). */
  function setDb(next, opts2) {
    db = next;
    for (const c of COLLECTIONS) if (!db[c]) db[c] = {};
    if (!db.kv) db.kv = {};
    pending = new Map();
    if (opts2 && opts2.persist) {
      let r; try { r = backend.replaceAll(db); } catch (e) { error = e; notify(); return Promise.resolve(status()); }
      const ok = () => { lastSavedAt = Date.now(); error = null; notify(); return status(); };
      if (r && typeof r.then === 'function') return r.then(ok, e => { error = e; notify(); return status(); });
      return Promise.resolve(ok());
    }
    notify();
    return Promise.resolve(status());
  }
  return {
    get db() { return db; },
    kind: backend.kind,
    touch, touchAll, flush, setDb, status,
    onChange(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i > -1) listeners.splice(i, 1); }; }
  };
}

/* Nothing is kept: used when the browser refuses every kind of storage. */
export function memoryBackend() {
  return { kind: 'memory', load() { return null; }, write() {}, replaceAll() {} };
}

/* The whole database as one text value in localStorage. Used when IndexedDB is not available.
   Loading is immediate, which also makes it the backend the page-level tests run on. */
export function localBackend(storage, key) {
  const KEY = key || 'ta3-db';
  return {
    kind: 'local',
    load() { const s = storage.getItem(KEY); if (!s) return null; try { return JSON.parse(s); } catch (e) { return null; } },
    write(ops, getDb) { storage.setItem(KEY, JSON.stringify(getDb())); },
    replaceAll(db) { storage.setItem(KEY, JSON.stringify(db)); }
  };
}
~~~~

- [ ] **Step 4: Create `src/storage/backend-idb.js`**

~~~~js
/* IndexedDB backend: one object store per collection (records keyed by id), plus "kv" for single values. */
import { COLLECTIONS, emptyDb } from './records.js';

const DB_NAME = 'training-atlas', DB_VERSION = 1;
const req = r => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
const txDone = tx => new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('transaction aborted')); });

export function idbBackend(factory, name) {
  let dbp = null;
  function open() {
    if (!dbp) dbp = new Promise((resolve, reject) => {
      const r = factory.open(name || DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const c of COLLECTIONS) if (!d.objectStoreNames.contains(c)) d.createObjectStore(c, { keyPath: 'id' });
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('database is blocked by another tab'));
    });
    return dbp;
  }
  return {
    kind: 'idb',
    /* Resolves to the saved database, or null when nothing has been saved here yet. */
    async load() {
      const d = await open();
      const tx = d.transaction(COLLECTIONS.concat('kv'), 'readonly');
      const out = emptyDb();
      const jobs = COLLECTIONS.map(c => req(tx.objectStore(c).getAll()).then(list => { for (const rec of list) out[c][rec.id] = rec; }));
      const kv = tx.objectStore('kv');
      jobs.push(Promise.all([req(kv.getAllKeys()), req(kv.getAll())]).then(([keys, values]) => { keys.forEach((k, i) => { out.kv[k] = values[i]; }); }));
      await Promise.all(jobs);
      return out.kv.schemaVersion === undefined ? null : out;
    },
    async write(ops) {
      if (!ops.length) return;
      const d = await open();
      const names = Array.from(new Set(ops.map(o => o.store)));
      const tx = d.transaction(names, 'readwrite');
      for (const o of ops) {
        const s = tx.objectStore(o.store);
        if (o.value === undefined) s.delete(o.key);
        else if (o.store === 'kv') s.put(o.value, o.key);
        else s.put(o.value);
      }
      await txDone(tx);
    },
    async replaceAll(db) {
      const d = await open();
      const tx = d.transaction(COLLECTIONS.concat('kv'), 'readwrite');
      for (const c of COLLECTIONS) { const s = tx.objectStore(c); s.clear(); for (const rec of Object.values(db[c] || {})) s.put(rec); }
      const kv = tx.objectStore('kv'); kv.clear();
      for (const k of Object.keys(db.kv || {})) if (db.kv[k] !== null && db.kv[k] !== undefined) kv.put(db.kv[k], k);
      await txDone(tx);
    }
  };
}
~~~~

- [ ] **Step 5: Commit**

The test file imports `boot.js`, which arrives in Task B6, so it cannot pass yet. Commit the two modules now.

```bash
git add src/storage/store.js src/storage/backend-idb.js tests/unit/store.test.js
git commit -m "storage: in-memory store with batched writes; IndexedDB, localStorage and memory backends"
```

---

### Task B5: Backup files, version 2

**Goal:** Export every record in one file, and read both the new format and files made by the old app.

**Files:**
- Create: `src/storage/backup.js`
- Test: `tests/unit/backup.test.js`

**Acceptance Criteria:**
- [ ] Export is `{ app: 'training-atlas', version: 2, schemaVersion: 1, exportedAt, theme, db }`
- [ ] A session in progress, the last-backup time, and the kept copy of old data are not exported
- [ ] A version 2 file reads back to the same records
- [ ] A version 1 file is validated with the old app's exact messages, then converted by `migrateLegacy`
- [ ] A file from a newer schema is refused with its own message
- [ ] Unknown collections and unknown values are never read in

**Verify:** `npx vitest run tests/unit/backup.test.js` → 12 passed

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `tests/unit/backup.test.js`:

~~~~js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { exportBackup, parseBackup } from '../../src/storage/backup.js';
import { migrateLegacy, readLegacy } from '../../src/storage/legacy-keys.js';
import { buildExerciseIndex } from '../../src/engine/resolve-exercise.js';
import { live } from '../../src/storage/records.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));
const PLATES = JSON.parse(fs.readFileSync('data/atlas/plates.json', 'utf8'));
const WHY = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const FILE = fs.readFileSync('tests/fixtures/nico-backup-2026-09-30.json', 'utf8');
const NICO = JSON.parse(FILE).data;
let n = 0;
const ctx = () => ({ now: () => '2026-10-01T10:00:00.000Z', newId: p => p + '-' + (++n), exerciseIndex: buildExerciseIndex(LIB), isGoalPlate: no => WHY.has(no) });
const fresh = () => migrateLegacy(NICO, ctx()).db;
const v2 = (db, extra) => exportBackup(db, Object.assign({ now: '2026-10-01T11:00:00.000Z', theme: 'dark' }, extra));

describe('exporting', () => {
  it('writes a version 2 Training Atlas backup with every record', () => {
    const db = fresh(), o = JSON.parse(v2(db));
    expect(o.app).toBe('training-atlas'); expect(o.version).toBe(2); expect(o.schemaVersion).toBe(1);
    expect(o.exportedAt).toBe('2026-10-01T11:00:00.000Z'); expect(o.theme).toBe('dark');
    expect(Object.keys(o.db.sessions).length).toBe(6);
    expect(Object.keys(o.db.customExercises).length).toBe(8);
    expect(Object.keys(o.db.plans).length).toBe(1);
  });
  it('leaves out what only describes this device', () => {
    const db = fresh(); db.kv.gymState = '{"sid":"x"}'; db.kv.lastBackupAt = '123';
    const o = JSON.parse(v2(db));
    expect('gymState' in o.db.kv).toBe(false);
    expect('lastBackupAt' in o.db.kv).toBe(false);
    expect('legacySnapshot' in o.db.kv).toBe(false);
  });
  it('includes records marked deleted, so history and undo survive a restore', () => {
    const db = fresh(); const id = Object.keys(db.sessions)[0]; db.sessions[id].deleted = true;
    expect(JSON.parse(v2(db)).db.sessions[id].deleted).toBe(true);
  });
});

describe('reading a version 2 backup', () => {
  it('gives back the same records', () => {
    const db = fresh(), r = parseBackup(v2(db), ctx());
    expect(r.error).toBeUndefined(); expect(r.version).toBe(2); expect(r.theme).toBe('dark');
    for (const c of ['plans', 'seasons', 'goals', 'blocks', 'sessions', 'customExercises', 'athletes']) expect(r.db[c], c).toEqual(db[c]);
    expect(readLegacy(r.db, 'ta2-practice-plan')).toBe(readLegacy(db, 'ta2-practice-plan'));
  });
  it('ignores collections and single values it does not know', () => {
    const o = JSON.parse(v2(fresh())); o.db.evil = { x: { id: 'x' } }; o.db.kv.gymState = 'x';
    const r = parseBackup(JSON.stringify(o), ctx());
    expect('evil' in r.db).toBe(false);
    expect('gymState' in r.db.kv).toBe(false);
  });
  it('refuses a file from a newer version instead of half-reading it', () => {
    const o = JSON.parse(v2(fresh())); o.schemaVersion = 99;
    expect(parseBackup(JSON.stringify(o), ctx()).error).toBe('This backup was made by a newer version of Training Atlas. Update the app, then try again.');
  });
  it('refuses records with the wrong shape, naming the part', () => {
    const bad = (edit) => { const o = JSON.parse(v2(fresh())); edit(o.db); return parseBackup(JSON.stringify(o), ctx()).error; };
    expect(bad(db => { const id = Object.keys(db.sessions)[0]; delete db.sessions[id].sections; })).toBe('The backup has an entry that looks damaged (sessions).');
    expect(bad(db => { const id = Object.keys(db.sessions)[0]; db.sessions[id].id = 'other'; })).toBe('The backup has an entry that looks damaged (sessions).');
    expect(bad(db => { db.plans = []; })).toBe('The backup has an entry that looks damaged (plans).');
    expect(bad(db => { const id = Object.keys(db.blocks)[0]; db.blocks[id].days = 'x'; })).toBe('The backup has an entry that looks damaged (blocks).');
    expect(bad(db => { const id = Object.keys(db.plans)[0]; delete db.plans[id].deleted; })).toBe('The backup has an entry that looks damaged (plans).');
  });
  it('refuses a backup with no records', () => {
    expect(parseBackup(JSON.stringify({ app: 'training-atlas', version: 2, schemaVersion: 1, db: {} }), ctx()).error).toBe('That backup is empty.');
  });
});

describe('reading a version 1 backup (files made by the old app)', () => {
  it('converts a real one', () => {
    const r = parseBackup(FILE, ctx());
    expect(r.error).toBeUndefined(); expect(r.version).toBe(1);
    expect(live(r.db.sessions).length).toBe(6);
    expect(r.report.relinked.length).toBe(2);
    expect(r.db.kv.legacySnapshot['ta2-practice-plan']).toBe(NICO['ta2-practice-plan']);
  });
  it('carries the theme separately', () => {
    const o = JSON.parse(FILE); o.data['ta2-theme'] = 'dark';
    const r = parseBackup(JSON.stringify(o), ctx());
    expect(r.theme).toBe('dark');
    expect('ta2-theme' in r.db.kv.legacySnapshot).toBe(false);
  });
  it('keeps every refusal the old app had, word for word', () => {
    const v1 = data => JSON.stringify({ app: 'training-atlas', version: 1, data });
    expect(parseBackup('hello', ctx()).error).toBe('That is not a readable backup. Paste the whole text, from the first { to the last }.');
    expect(parseBackup(JSON.stringify({ app: 'other', version: 1, data: {} }), ctx()).error).toBe('That is not a Training Atlas backup.');
    expect(parseBackup(JSON.stringify({ app: 'training-atlas', version: 3, data: {} }), ctx()).error).toBe('That is not a Training Atlas backup.');
    expect(parseBackup(JSON.stringify({ app: 'training-atlas', version: 1, data: [] }), ctx()).error).toBe('That is not a Training Atlas backup.');
    expect(parseBackup(v1({ 'something-else': '1' }), ctx()).error).toBe('That backup is empty.');
    expect(parseBackup(v1({ 'ta2-practice-plan': '{"sessions":{},"days":{}}' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-practice-plan).');
    expect(parseBackup(v1({ 'ta2-practice-plan': '{"sessions":{},"days":{},"log":[],"mode":"sideways"}' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-practice-plan).');
    expect(parseBackup(v1({ 'ta2-draft-plan': '[1,2]' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-draft-plan).');
    expect(parseBackup(v1({ 'ta2-tests': '{"entries":[{"test":"x"}]}' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-tests).');
    expect(parseBackup(v1({ 'ta2-plan-prefs': '[]' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-plan-prefs).');
    expect(parseBackup(v1({ 'ta2-committed': 1 }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-committed).');
  });
  it('never writes a value the app does not know', () => {
    const r = parseBackup(JSON.stringify({ app: 'training-atlas', version: 1, data: { 'ta2-draft-plan': '["204"]', 'evil-key': 'x' } }), ctx());
    expect('evil-key' in r.db.kv.legacySnapshot).toBe(false);
  });
});
~~~~

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/unit/backup.test.js`
Expected: FAIL, cannot find `src/storage/backup.js`.

- [ ] **Step 3: Write the implementation**

Create `src/storage/backup.js`:

~~~~js
/* Backup files: write the current format (version 2, all records) and read both formats.
   Reading validates before anything is replaced: a bad file changes nothing. Pure: no DOM, no storage. */
import { COLLECTIONS, SCHEMA_VERSION, emptyDb } from './records.js';
import { migrateLegacy } from './legacy-keys.js';

/* The values a version 1 backup may carry. Anything else in the file is ignored. */
export const V1_KEYS = ['ta2-draft-plan', 'ta2-committed', 'ta2-last-visit', 'ta2-lens-chosen', 'ta2-plan-prefs', 'ta2-practice-plan',
  'ta2-start-choice', 'ta2-theme', 'ta2-dismissed', 'ta2-previous-week', 'ta2-units', 'ta2-tests', 'ta2-height-in', 'ta2-height-cm',
  'ta2-ols-leg', 'ta2-walk-route', 'ta2-test-sound', 'ta2-test-safety', 'ta2-baseline-dismissed'];

/* Single values that belong in a backup. A session in progress, the last-backup time, and the kept copy of the
   old data stay out: they describe this device, not the person's training. */
const KV_IN_BACKUP = ['schemaVersion', 'previousWeek', 'migratedAt'];

export function exportBackup(db, opts) {
  const out = { kv: {} };
  for (const c of COLLECTIONS) out[c] = db[c] || {};
  for (const k of KV_IN_BACKUP) if (db.kv[k] !== null && db.kv[k] !== undefined) out.kv[k] = db.kv[k];
  return JSON.stringify({ app: 'training-atlas', version: 2, schemaVersion: SCHEMA_VERSION, exportedAt: opts.now, theme: opts.theme || null, db: out });
}

const NOT_READABLE = 'That is not a readable backup. Paste the whole text, from the first { to the last }.';
const NOT_OURS = 'That is not a Training Atlas backup.';
const EMPTY = 'That backup is empty.';
const damaged = what => ({ error: 'The backup has an entry that looks damaged (' + what + ').' });
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

function readV1(o, ctx) {
  if (!isObj(o.data)) return { error: NOT_OURS };
  const values = {}; let n = 0;
  for (const k of V1_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(o.data, k)) continue;
    const v = o.data[k];
    if (typeof v !== 'string' || v.length > 2000000) return damaged(k);
    try {
      if (k === 'ta2-draft-plan') { const a = JSON.parse(v); if (!Array.isArray(a) || a.some(x => typeof x !== 'string')) return damaged(k); }
      else if (k === 'ta2-practice-plan') {
        const pp = JSON.parse(v);
        if (!isObj(pp) || !isObj(pp.sessions) || !isObj(pp.days) || !Array.isArray(pp.log)) return damaged(k);
        if ((pp.cycle !== undefined && (!Array.isArray(pp.cycle) || pp.cycle.some(x => typeof x !== 'string'))) ||
            (pp.mode !== undefined && pp.mode !== 'week' && pp.mode !== 'rotation') ||
            (pp.perWeek !== undefined && typeof pp.perWeek !== 'number') ||
            (pp.block !== undefined && typeof pp.block !== 'number')) return damaged(k);
      }
      else if (k === 'ta2-tests') {
        const t = JSON.parse(v);
        if (!isObj(t) || !Array.isArray(t.entries) || t.entries.some(e => !e || typeof e.test !== 'string' || typeof e.value !== 'number' || typeof e.date !== 'string' || typeof e.unit !== 'string') ||
            (t.custom !== undefined && (!Array.isArray(t.custom) || t.custom.some(c => !c || typeof c.id !== 'string' || typeof c.name !== 'string' || typeof c.unit !== 'string')))) return damaged(k);
      }
      else if (k === 'ta2-plan-prefs') { const q = JSON.parse(v); if (!isObj(q)) return damaged(k); }
    } catch (e) { return damaged(k); }
    values[k] = v; n++;
  }
  if (!n) return { error: EMPTY };
  const theme = values['ta2-theme'] || null; delete values['ta2-theme'];
  const { db, report } = migrateLegacy(values, ctx);
  return { db, theme, version: 1, count: n, report };
}

function readV2(o) {
  if (typeof o.schemaVersion !== 'number' || !isObj(o.db)) return { error: NOT_OURS };
  if (o.schemaVersion > SCHEMA_VERSION) return { error: 'This backup was made by a newer version of Training Atlas. Update the app, then try again.' };
  const db = emptyDb(); let n = 0;
  for (const c of COLLECTIONS) {
    const coll = o.db[c];
    if (coll === undefined) continue;
    if (!isObj(coll)) return damaged(c);
    for (const id of Object.keys(coll)) {
      const r = coll[id];
      if (!isObj(r) || r.id !== id || typeof r.createdAt !== 'string' || typeof r.updatedAt !== 'string' || typeof r.deleted !== 'boolean') return damaged(c);
      if (c === 'sessions' && !isObj(r.sections)) return damaged(c);
      if (c === 'logs' && !Array.isArray(r.sets)) return damaged(c);
      if (c === 'blocks' && (!isObj(r.days) || typeof r.number !== 'number')) return damaged(c);
      if (c === 'plans' && !Array.isArray(r.plates)) return damaged(c);
      if (c === 'testEntries' && (typeof r.test !== 'string' || typeof r.value !== 'number')) return damaged(c);
      db[c][id] = r; n++;
    }
  }
  if (!n) return { error: EMPTY };
  if (isObj(o.db.kv)) for (const k of KV_IN_BACKUP) if (o.db.kv[k] !== undefined) db.kv[k] = o.db.kv[k];
  db.kv.schemaVersion = SCHEMA_VERSION;
  return { db, theme: typeof o.theme === 'string' ? o.theme : null, version: 2, count: n };
}

/* text -> { error } or { db, theme, version, count }.  ctx is what migrateLegacy needs, for version 1 files. */
export function parseBackup(text, ctx) {
  let o;
  try { o = JSON.parse(text); } catch (e) { return { error: NOT_READABLE }; }
  if (!isObj(o) || o.app !== 'training-atlas') return { error: NOT_OURS };
  if (o.version === 1) return readV1(o, ctx);
  if (o.version === 2) return readV2(o);
  return { error: NOT_OURS };
}
~~~~

- [ ] **Step 4: Run it to see it pass**

Run: `npx vitest run tests/unit/backup.test.js` → 12 passed.

- [ ] **Step 5: Commit**

```bash
git add src/storage/backup.js tests/unit/backup.test.js
git commit -m "storage: version 2 backups; old backups still read and convert"
```

---

### Task B6: Start the app on the store

**Goal:** The app boots storage first, converts old data on a first run, and every screen reads through the bridge.

**Files:**
- Create: `src/storage/boot.js`
- Create: `scripts/wire-storage.mjs` (run once)
- Modify (by that script): `src/legacy/app.js`, `src/main.js`
- Modify: `tests/legacy/harness.js` (replace)
- Modify: `tests/legacy/t01-backup.js` (replace)
- Modify: `tests/legacy/t11.js` (two edits)
- Create: `tests/legacy/t12-idb-boot.js`

**Acceptance Criteria:**
- [ ] `npm test` reports 88 unit tests passed and `554 checks passed across 11 suites. ALL PASS`
- [ ] In the test build the raw localStorage holds `ta3-db` and no `ta2-practice-plan` after a plan is saved
- [ ] With a stand-in IndexedDB: the page draws nothing until data has loaded, a plan survives a reload, a set logged in gym mode is on disk within 40 ms, and old data is converted and left in place
- [ ] `npm run build` still succeeds

**Verify:** `npm test` → `Tests 88 passed` and `554 checks passed across 11 suites. ALL PASS`

**What changes in the app.** `src/legacy/app.js` used to run at import time. It becomes `export function startApp(LS, store, deps)`, so nothing runs before the data is in memory. Its own localStorage wrapper is deleted and `LS` arrives as an argument. Backup export and restore call `src/storage/backup.js`.

**Why the suites still run synchronously.** jsdom has no IndexedDB, so in the page-level suites the app falls back to the localStorage backend, which loads immediately. The IndexedDB path is covered by the unit tests and by `t12-idb-boot.js`, which plugs a stand-in database into the page and waits for startup.

**What changes in the tests.** The suites keep calling `w.localStorage.getItem('ta2-…')`. The harness routes those calls to the app's bridge once the app has started, so the checks themselves do not change. `dump(w)` returns the old-format values, so booting a second window from a dump re-runs the conversion every time. Three suites assert the backup format and need edits: `t01` (replaced below) and `t11` (two edits).

**Steps:**

- [ ] **Step 1: Create `src/storage/boot.js`**

~~~~js
/* Starts storage: picks a backend, loads what is saved, and on a first run converts the old localStorage data.
   Calls start(store, ls) once the data is in memory. With IndexedDB that is a moment after the page loads;
   with the localStorage fallback it is immediate. */
import { createStore, memoryBackend, localBackend } from './store.js';
import { idbBackend } from './backend-idb.js';
import { migrateLegacy, readLegacy, writeLegacy, LEGACY_KEYS } from './legacy-keys.js';
import { newId } from './records.js';

/* Values that stay in plain localStorage: the theme has to be known before the first paint. */
const PASS_THROUGH = { 'ta2-theme': 1 };

function usableLocalStorage(win) {
  try { const s = win.localStorage; s.setItem('ta2-storage-check', '1'); const ok = s.getItem('ta2-storage-check') === '1'; s.removeItem('ta2-storage-check'); return ok ? s : null; }
  catch (e) { return null; }
}
function oldValues(storage) {
  const out = {};
  if (!storage) return out;
  for (const k of LEGACY_KEYS) { try { const v = storage.getItem(k); if (v !== null) out[k] = v; } catch (e) { /* skip */ } }
  return out;
}

/* The old storage interface (getItem, setItem, removeItem), now backed by records.
   Screens that have not been moved onto records yet keep using this. */
export function createLegacyLS(store, win, deps) {
  const plain = usableLocalStorage(win);
  let cache = {};
  const ctx = () => ({ now: () => new Date().toISOString(), newId, exerciseIndex: deps.exerciseIndex, isGoalPlate: deps.isGoalPlate, touch: store.touch, relink: false });
  return {
    get usingMemory() { return store.kind === 'memory'; },
    get failed() { return !!store.status().error; },
    getItem(k) {
      if (PASS_THROUGH[k]) { try { return plain ? plain.getItem(k) : null; } catch (e) { return null; } }
      if (!(k in cache)) cache[k] = readLegacy(store.db, k);
      return cache[k];
    },
    setItem(k, v) {
      if (PASS_THROUGH[k]) { try { if (plain) plain.setItem(k, String(v)); } catch (e) { /* theme is a convenience */ } return; }
      writeLegacy(store.db, k, String(v), ctx()); cache = {};
      if (k === 'ta2-gym-state') store.flush();          // a set just logged must not wait for the batch
    },
    removeItem(k) {
      if (PASS_THROUGH[k]) { try { if (plain) plain.removeItem(k); } catch (e) { /* ignore */ } return; }
      writeLegacy(store.db, k, null, ctx()); cache = {};
      if (k === 'ta2-gym-state') store.flush();
    },
    keys() { return LEGACY_KEYS.concat(Object.keys(PASS_THROUGH)); },
    invalidate() { cache = {}; }
  };
}

export function bootStorage(win, deps, start) {
  const plain = usableLocalStorage(win);
  const ctx = { now: () => new Date().toISOString(), newId, exerciseIndex: deps.exerciseIndex, isGoalPlate: deps.isGoalPlate };
  function begin(backend, data) {
    const store = createStore(backend);
    if (data) store.setDb(data);
    else {                                              // nothing saved in this backend yet: bring the old data across
      const { db } = migrateLegacy(oldValues(plain), ctx);
      store.setDb(db); store.touchAll(); store.flush();
    }
    start(store, createLegacyLS(store, win, deps));
  }
  const fallback = () => { const b = plain ? localBackend(plain) : memoryBackend(); begin(b, b.load()); };
  let factory = null; try { factory = win.indexedDB || null; } catch (e) { factory = null; }
  if (!factory) { fallback(); return; }
  const idb = idbBackend(factory);
  idb.load().then(data => begin(idb, data), fallback);
  try { if (win.navigator.storage && win.navigator.storage.persist) win.navigator.storage.persist().catch(() => {}); } catch (e) { /* optional */ }
}
~~~~

- [ ] **Step 2: Run the unit tests**

Run: `npx vitest run` → `Tests 88 passed` (23 + 31 + 22 + 12).

- [ ] **Step 3: Create `scripts/wire-storage.mjs`**

Every edit must match exactly once or the script stops without writing.

~~~~js
/* One-time edit: puts the app on the record store.
   Before: src/legacy/app.js runs at import time and reads localStorage through its own small wrapper (LS).
   After:  it exports startApp(LS, store, deps), called by src/main.js once storage has loaded,
           and LS is the bridge from src/storage/boot.js. Backup export and restore use src/storage/backup.js.
   Every edit must match exactly once, or the script stops without writing. Run once: node scripts/wire-storage.mjs */
import fs from 'node:fs';
const once = (s, find, put, label) => { if (s.split(find).length !== 2) throw new Error('expected exactly one match for: ' + label); return s.replace(find, () => put); };

let s = fs.readFileSync('src/legacy/app.js', 'utf8');
if (s.includes('export function startApp(')) throw new Error('already wired');

// 1. imports
s = once(s, "import GOAL_HOW_DATA from '../../data/atlas/goal-how.json';\n",
  "import GOAL_HOW_DATA from '../../data/atlas/goal-how.json';\nimport { exportBackup, parseBackup as readBackup } from '../storage/backup.js';\nimport { newId } from '../storage/records.js';\n", 'data imports');

// 2. remove the old localStorage wrapper; LS now arrives as an argument
const a = s.indexOf('var LS=(function(){'), b = s.indexOf('})();', a);
if (a < 0 || b < 0) throw new Error('old LS wrapper not found');
s = s.slice(0, a) + s.slice(b + '})();'.length);

// 3. the whole app becomes one function, so nothing runs before storage is ready
const first = s.indexOf('/* ===== Motifs');
if (first < 0) throw new Error('start of app code not found');
s = s.slice(0, first) + 'export function startApp(LS, store, deps){\n' + s.slice(first) + '}\n';

// 4. backup: write version 2, read versions 1 and 2
const e0 = s.indexOf('function exportPayload(){'), e1 = s.indexOf('function fmtBackup(){');
if (e0 < 0 || e1 < 0 || e1 < e0) throw new Error('backup functions not found');
s = s.slice(0, e0) + `function exportPayload(){
 return exportBackup(store.db,{now:new Date().toISOString(),theme:LS.getItem('ta2-theme')});
}
function parseBackup(text){
 return readBackup(text,{now:function(){return new Date().toISOString();},newId:newId,exerciseIndex:deps.exerciseIndex,isGoalPlate:deps.isGoalPlate});
}
function applyBackup(b){
 store.setDb(b.db,{persist:true}); LS.invalidate();
 if(b.theme) LS.setItem('ta2-theme',b.theme);
 stopGymTimers(); gym.sid=null; gym.leaving=false; gym.resting=false;
 PLAN=loadPlan(); sessionBackCached=null; startMode=null;
 try{ var t=LS.getItem('ta2-theme'); if(t) document.documentElement.setAttribute('data-theme',t); }catch(e){}
}
` + s.slice(e1);
s = once(s, 'applyBackup(pr.data); restoreArmed=false; dataOpen=false;', 'applyBackup(pr); restoreArmed=false; dataOpen=false;', 'restore handler');

// 5. test hooks: let the suites reach the storage bridge and the store
s = once(s, "if (typeof __TA_TEST__ !== 'undefined' && __TA_TEST__) {", "if (typeof __TA_TEST__ !== 'undefined' && __TA_TEST__) {\n  window.__ta = { legacy: LS, store };", 'test hooks');

fs.writeFileSync('src/legacy/app.js', s);
fs.writeFileSync('src/main.js', `import './styles/app.css';
import PLATES from '../data/atlas/plates.json';
import LIBRARY from '../data/exercises/core.json';
import { buildExerciseIndex } from './engine/resolve-exercise.js';
import { bootStorage } from './storage/boot.js';
import { startApp } from './legacy/app.js';

const goalPlates = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const deps = { exerciseIndex: buildExerciseIndex(LIBRARY), isGoalPlate: no => goalPlates.has(no) };
bootStorage(window, deps, (store, ls) => startApp(ls, store, deps));
`);
console.log('wired: src/legacy/app.js now exports startApp(LS, store, deps); src/main.js boots storage first');
~~~~

- [ ] **Step 4: Run it**

Run: `node scripts/wire-storage.mjs`
Expected: `wired: src/legacy/app.js now exports startApp(LS, store, deps); src/main.js boots storage first`

- [ ] **Step 5: Replace `tests/legacy/harness.js`**

Changes from Part A: `route(w)` sends `ta2-` reads and writes to the app's bridge; `ready(w)` waits for an IndexedDB start; `boot` accepts `opts.idb`; `dump` lists the bridge's keys. Keep the default app path pointing at `legacy/training-atlas-redesign.html`.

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
/* Once storage lives in records, tests keep using w.localStorage for ta2- keys: route those calls to the app. */
function route(w){
 if(!w.__ta||!w.__ta.legacy||w.__routed) return;
 w.__routed=true;
 const L=w.__ta.legacy,managed=new Set(L.keys().filter(k=>k!=='ta2-theme')),P=w.Storage.prototype,g=P.getItem,s=P.setItem,r=P.removeItem;
 P.getItem=function(k){return managed.has(k)?L.getItem(k):g.call(this,k);};
 P.setItem=function(k,v){if(managed.has(k)){L.setItem(k,v);return;}s.call(this,k,v);};
 P.removeItem=function(k){if(managed.has(k)){L.removeItem(k);return;}r.call(this,k);};
 w.__raw={getItem:k=>g.call(w.localStorage,k)};
}
/* With IndexedDB the app starts a moment after the page loads. Resolves once it has. */
function ready(w){return new Promise((resolve,reject)=>{const t0=Date.now();(function poll(){if(w.__ta){route(w);resolve(w);}else if(Date.now()-t0>5000)reject(new Error('app did not start'));else setTimeout(poll,5);})();});}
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
   if(opts.idb) w.indexedDB=opts.idb;
   if(opts.noStorage){Object.defineProperty(w,'localStorage',{configurable:true,get(){throw new Error('storage blocked');}});}
   else if(store){for(const k in store)w.localStorage.setItem(k,store[k]);}
   w.__errs=[];w.addEventListener('error',e=>w.__errs.push(e.message));
  }});
 const w=dom.window;route(w);
 return w;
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
const dump=w=>{const o={};const keys=w.__ta&&w.__ta.legacy?w.__ta.legacy.keys():Array.from({length:w.localStorage.length},(_,i)=>w.localStorage.key(i));for(const k of keys){const v=w.localStorage.getItem(k);if(v!==null)o[k]=v;}return o;};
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
module.exports={boot,ready,ok,$,$$,has,click,change,input,key,txt,sheetT,toastT,go,dump,PP,TS,PLANNOS,KV,DAY,makePlan,strengthIds,finish,html};
~~~~

- [ ] **Step 6: Replace `tests/legacy/t01-backup.js`**

Changes from Part A: the export checks assert version 2 records; the refusal checks use a version 1 file built from the same plan (`pay1`), which keeps every old refusal covered; two checks are added for restoring an old-format file.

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
ok('the backup is labelled as a version 2 Training Atlas backup with a timestamp',P.app==='training-atlas'&&P.version===2&&P.schemaVersion===1&&!isNaN(new Date(P.exportedAt).getTime()));
const one=c=>Object.values(P.db[c]).filter(r=>!r.deleted);
ok('it carries the plan, the plates, the prefs and the saved flag as records',one('plans').length===1&&one('plans')[0].committed===true&&one('plans')[0].plates.length===3&&JSON.stringify(one('athletes')[0].schedule)==='{"days":3,"minutes":45}'&&one('blocks').length===1&&one('seasons').length===1&&one('goals').length===2);
ok('the sessions inside match what is stored',Object.keys(P.db.sessions).sort().join()===Object.keys(PP(w).sessions).sort().join());
ok('what only describes this device is left out of the backup',!('gymState' in P.db.kv)&&!('lastBackupAt' in P.db.kv)&&!('legacySnapshot' in P.db.kv));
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
ok('a wrong version is refused',/not a Training Atlas backup/.test(tryRestore(y,JSON.stringify({app:'training-atlas',version:3,db:{}}))));
ok('a backup with no known keys is refused as empty',/That backup is empty/.test(tryRestore(y,JSON.stringify({app:'training-atlas',version:1,data:{'something-else':'1'}}))));
/* an old-format (version 1) backup of the same plan, as the old app would have written it */
const V1KEYS=['ta2-draft-plan','ta2-committed','ta2-plan-prefs','ta2-practice-plan'];
const v1data=()=>{const d={};V1KEYS.forEach(k=>{d[k]=KV(w,k);});return d;};
const pay1=JSON.stringify({app:'training-atlas',version:1,exportedAt:new Date().toISOString(),data:v1data()});
const withKey=(k,v)=>{const b=JSON.parse(pay1);b.data[k]=JSON.stringify(v);return JSON.stringify(b);};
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
const extra=JSON.parse(pay);extra.db.evil={x:{id:'x'}};extra.db.kv.gymState='x';
z=boot();click(z,'[data-act="opendata"]');input(z,'#backup-text',JSON.stringify(extra));click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('parts the app does not know are never written',!('evil' in z.__ta.store.db)&&KV(z,'ta2-gym-state')===null&&!!KV(z,'ta2-practice-plan'));
z=boot();click(z,'[data-act="opendata"]');input(z,'#backup-text',pay1);click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('a backup made by the old app still restores',JSON.stringify(PP(z).days)===JSON.stringify(PP(w).days)&&Object.keys(PP(z).sessions).join()===Object.keys(PP(w).sessions).join()&&JSON.stringify(PLANNOS(z))===JSON.stringify(PLANNOS(w))&&z.location.hash==='#today');
ok('and the old data is kept untouched inside the new store',z.__ta.store.db.kv.legacySnapshot['ta2-practice-plan']===KV(w,'ta2-practice-plan'));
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
 ok('and the backup still contains the in-memory plan',Object.keys(np.db.sessions).length===3&&Object.values(np.db.plans)[0].committed===true);
 click(n,'[data-act="closedata"]');click(n,'[data-act="startsession"]');
 ok('gym mode warns that sets will not be remembered',/Not saving on this device/.test(txt(n)));
 ok('no em dashes in the data sheet or banners',!/\u2014/.test(sheetT(y)+txt(n)));
 finish([w,y,z,f,n]);
},500);
~~~~

- [ ] **Step 7: Edit `tests/legacy/t11.js` (two edits, no check changes meaning)**

Edit 1. Delete its own `function boot(store,hash){ … }` definition (the block from `function boot(store,hash){` up to, not including, `const $=(w,s)=>w.document.querySelector(s);`) and put this line in its place, so it uses the shared boot and gets the routing:

```js
const {boot}=require('./harness.js');
```

Edit 2. Replace these two lines:

```js
const pay=$(x,'#backup-text').value;const D=JSON.parse(pay).data;
ok('backup carries tests and the new settings',['ta2-tests','ta2-height-in','ta2-ols-leg','ta2-walk-route','ta2-test-sound','ta2-test-safety'].every(k=>k in D));
```

with:

```js
const pay=$(x,'#backup-text').value;const D=JSON.parse(pay).db, AT=Object.values(D.athletes)[0].tests;
ok('backup carries tests and the new settings',Object.keys(D.testEntries).length===2&&AT.heightIn==='70'&&AT.olsLeg==='right'&&AT.walkRoute==='track'&&AT.sound==='0'&&!!AT.safetyAck);
```

- [ ] **Step 8: Create `tests/legacy/t12-idb-boot.js`**

~~~~js
/* The same app on IndexedDB. jsdom has no IndexedDB, so the other suites run on the localStorage fallback;
   this one plugs in a stand-in (fake-indexeddb) and checks startup, first-run conversion, and saving. */
const {boot,ready,ok,$,has,click,txt,go,PP,KV,makePlan,finish}=require('./harness.js');
const {IDBFactory}=require('fake-indexeddb');
const fs=require('fs');const path=require('path');
const NICO=JSON.parse(fs.readFileSync(path.join(__dirname,'..','fixtures','nico-backup-2026-09-30.json'),'utf8')).data;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const factory=new IDBFactory();
 let w=boot(null,'',{idb:factory});
 ok('with IndexedDB the page waits for the data before it draws',$(w,'#app').innerHTML==='');
 await ready(w);
 ok('then it starts, on IndexedDB',w.__ta.store.kind==='idb'&&/What do you want from training\?/.test(txt(w)));
 makePlan(w);await w.__ta.store.flush();
 ok('a saved plan is written to IndexedDB, not to localStorage',w.__ta.store.status().saved&&w.__raw.getItem('ta3-db')===null&&w.__raw.getItem('ta2-practice-plan')===null);
 const before=JSON.stringify(PP(w));
 let r=boot(null,'',{idb:factory});await ready(r);
 ok('a reload finds the plan again and opens on Today',JSON.stringify(PP(r))===before&&has(r,'[data-act="startsession"]'));
 // a set logged in gym mode is on disk without waiting for the batch timer
 click(r,'[data-act="startsession"]');click(r,'[data-act="gymdone"]');await wait(40);
 let r2=boot(null,'',{idb:factory});await ready(r2);
 ok('a session in progress survives a reload straight away',has(r2,'.ta-gym')&&r2.eval('gym.done.length')===1);
 // first run on a device that has the old data
 const f2=new IDBFactory();
 let n=boot(NICO,'plan',{idb:f2});await ready(n);
 ok('old localStorage data is converted on first run',/Your rotation/.test(txt(n))&&/Strength A - Shoulders and Abs/.test(txt(n))&&Object.keys(PP(n).sessions).length===6);
 ok('the old data is left in place',n.__raw.getItem('ta2-practice-plan')===NICO['ta2-practice-plan']);
 ok('and an untouched copy is kept inside the new store',n.__ta.store.db.kv.legacySnapshot['ta2-practice-plan']===NICO['ta2-practice-plan']);
 ok('renamed rows are re-linked by name: Goblet Squat is a squat again',Object.values(PP(n).sessions).some(s=>s.items.main.some(i=>i.name==='Goblet Squat'&&i.ex==='goblet')));
 await n.__ta.store.flush();
 n.localStorage.clear();
 let n2=boot(null,'plan',{idb:f2});await ready(n2);
 ok('after that the plan no longer depends on localStorage',Object.keys(PP(n2).sessions).length===6);
 finish([w,r,r2,n,n2]);
})().catch(e=>{console.log('FAIL: '+e.stack);process.exit(1);});
~~~~

- [ ] **Step 9: Run everything**

```bash
npm test
npm run build
```

Expected: `Tests 88 passed`, then `554 checks passed across 11 suites. ALL PASS`, then a Vite build summary.

`npm run test:prove` no longer applies to the built app and still runs against `legacy/training-atlas-redesign.html`. It will report the suites as not caught, because the suites now expect the new backup format. Remove `prove.js` and the `test:prove` script in this commit: its job, proving the suites could fail, was done in Part A.

```bash
git rm tests/legacy/prove.js
```

and delete the `"test:prove"` line from `package.json`.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "Run the app on the record store: IndexedDB with fallback, one-time conversion of old data, version 2 backups"
```

---

### Task B7: Saved line, background flush, and other tabs

**Goal:** The person can see when their data was last saved, a backgrounded phone flushes at once, and a second tab cannot save over newer data.

**Files:**
- Modify: `src/storage/boot.js`
- Modify: `src/legacy/app.js` (`dataLinkHTML`, `dataSheetHTML`, and the end of `startApp`)
- Test: `tests/unit/tabs.test.js`
- Test: `tests/legacy/t01-backup.js` (two checks added, one replaced)

**Acceptance Criteria:**
- [ ] The line under each main screen reads `Saved on this device. Last saved 9:41 PM.` (time in the device's format) once anything has been written, and `Saved on this device.` before that
- [ ] If a write fails the line reads `Could not save just now. Your changes are kept while this page is open.`
- [ ] With no storage at all it still reads `Not saved on this device.`
- [ ] When the page is hidden or closed, pending writes are flushed immediately
- [ ] When another tab saves, this tab reloads its data from the backend and redraws
- [ ] The Your data sheet says where data lives in plain words (text below)

**Verify:** `npm test` → all unit tests and all page-level suites pass

**This task was not run during planning.** Write the tests first and watch them fail.

**Steps:**

- [ ] **Step 1: Write the failing unit test**

Create `tests/unit/tabs.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { watchOtherTabs } from '../../src/storage/boot.js';

/* two fake BroadcastChannel ends that deliver to each other */
function channelPair() {
  const ends = [];
  class Chan { constructor() { this.onmessage = null; ends.push(this); } postMessage(data) { ends.filter(e => e !== this).forEach(e => e.onmessage && e.onmessage({ data })); } close() {} }
  return Chan;
}
const fakeStore = () => { const ls = []; return { listeners: ls, onChange(fn) { ls.push(fn); }, emit(st) { ls.forEach(fn => fn(st)); } }; };

describe('other tabs', () => {
  it('tells other tabs after a write has landed, and only then', () => {
    const Chan = channelPair(), a = fakeStore(), b = fakeStore();
    let reloads = 0;
    watchOtherTabs({ BroadcastChannel: Chan }, a, () => {});
    watchOtherTabs({ BroadcastChannel: Chan }, b, () => { reloads++; });
    a.emit({ saved: false, lastSavedAt: null });
    expect(reloads).toBe(0);
    a.emit({ saved: true, lastSavedAt: 1000 });
    expect(reloads).toBe(1);
    a.emit({ saved: true, lastSavedAt: 1000 });       // same write: no second signal
    expect(reloads).toBe(1);
    a.emit({ saved: true, lastSavedAt: 2000 });
    expect(reloads).toBe(2);
  });
  it('does nothing where BroadcastChannel does not exist', () => {
    expect(() => watchOtherTabs({}, fakeStore(), () => {})).not.toThrow();
  });
});
```

Run: `npx vitest run tests/unit/tabs.test.js` → FAIL, `watchOtherTabs` is not exported.

- [ ] **Step 2: Add `watchOtherTabs` and `reloadFromBackend` to `src/storage/boot.js`**

Add at the end of the file:

```js
/* Tell other tabs when this one has saved, and call onOtherTabSaved when another one has. */
export function watchOtherTabs(win, store, onOtherTabSaved) {
  if (typeof win.BroadcastChannel !== 'function') return;
  const chan = new win.BroadcastChannel('training-atlas-store');
  let last = null;
  store.onChange(st => {
    if (st.saved && st.lastSavedAt && st.lastSavedAt !== last) { last = st.lastSavedAt; chan.postMessage({ type: 'saved', at: st.lastSavedAt }); }
  });
  chan.onmessage = e => { if (e && e.data && e.data.type === 'saved') onOtherTabSaved(); };
}
```

In `bootStorage`, change `begin` so the backend is kept on the store and `start` receives a reload function. Replace:

```js
    start(store, createLegacyLS(store, win, deps));
```

with:

```js
    const ls = createLegacyLS(store, win, deps);
    const reload = () => Promise.resolve(backend.load()).then(db => { if (db) { store.setDb(db); ls.invalidate(); } });
    start(store, ls, reload);
```

In `src/main.js`, replace the last line with:

```js
bootStorage(window, deps, (store, ls, reload) => startApp(ls, store, deps, reload));
```

and in `src/legacy/app.js` change the signature to `export function startApp(LS, store, deps, reload){`.

Run: `npx vitest run tests/unit/tabs.test.js` → 2 passed.

- [ ] **Step 3: Add two failing page-level checks to `tests/legacy/t01-backup.js` and replace one**

After the line `ok('main screens carry the quiet saved line', …);` add:

```js
ok('before anything is written the line gives no time',!/Last saved/.test(txt(boot())));
w.eval('__ta.store.flush()');w.eval('render()');
ok('once something is written it says when',/Saved on this device\. Last saved \d/.test(txt(w)));
```

Replace the existing check `'the sheet explains where data lives and that no backup exists yet'` with:

```js
ok('the sheet explains where data lives, what can remove it, and that no backup exists yet',/kept in this browser, on this device/.test(sheetT(w))&&/Clearing site data removes it/.test(sheetT(w))&&/You have not backed up yet/.test(sheetT(w)));
```

Run: `npm run test:legacy` → t01 FAILS on the two added checks and the replaced one.

- [ ] **Step 4: Change the saved line and the sheet copy in `src/legacy/app.js`**

Replace the body of `dataLinkHTML` with:

```js
function savedLineText(){
 var st=store.status();
 if(st.kind==='memory') return 'Not saved on this device. ';
 if(st.error) return 'Could not save just now. Your changes are kept while this page is open. ';
 var when=st.lastSavedAt?' Last saved '+new Date(st.lastSavedAt).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+'.':'';
 return 'Saved on this device.'+when+' ';
}
function dataLinkHTML(){
 return '<p class="ta-muted ta-body-sm" style="margin:36px 0 0;text-align:center"><span id="save-line">'+esc(savedLineText())+'</span><button class="ta-btn ta-btn--text" data-act="opendata">Back up or restore</button></p>';
}
```

In `dataSheetHTML`, replace the sentence that starts `Your plan and sessions are saved on this device, in this browser.` with:

```
Your plan and your logs are kept in this browser, on this device. Nothing is sent anywhere. Clearing site data removes it, and some phones clear it by themselves if the app is not opened for a while. Adding the app to your home screen and keeping a backup file are what protect it.
```

Just before the closing `}` of `startApp`, after `render();`, add:

```js
store.onChange(function(){ var el=document.getElementById('save-line'); if(el){ var t=savedLineText(); if(el.textContent!==t) el.textContent=t; } });
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden') store.flush(); });
window.addEventListener('pagehide',function(){ store.flush(); });
watchOtherTabs(window,store,function(){ if(reload) reload().then(function(){ PLAN=loadPlan(); render(); }); });
```

and add `import { watchOtherTabs } from '../storage/boot.js';` to the imports at the top of the file.

- [ ] **Step 5: Run everything**

Run: `npm test`
Expected: all unit tests pass, and the page-level suites pass with t01 now at 43 checks.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Show when data was last saved; flush when hidden; reload when another tab saves"
```
