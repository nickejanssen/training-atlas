# Phase 1, Part D: Exercise library

> Part of [Phase 1: Foundation](2026-09-30-phase-1-foundation.md). Read the index first. Parts A to C must be complete.

**Goal of this part:** several hundred exercises with muscle data, every source and license recorded, the current 70 kept with their ids, and nothing invented.

**State of the code in this part.** The mapping and merge module (Task D2) and the import script (Task D3) were written and run during planning against sample entries in the dataset's own shape: 16 unit tests pass. The real dataset has not been downloaded. Tasks D4 and D5 were not run.

**What was checked on 2026-09-30.**

| Candidate | License found | Decision |
| --- | --- | --- |
| free-exercise-db (github.com/yuhonas/free-exercise-db) | Unlicense (public domain), stated in its README and LICENSE.md. Over 800 exercises. Derived from wrkout/exercises.json. | Use, facts only. See the note below. |
| wger exercise database | Its docs say exercise data is CC BY-SA 3.0; the repo says "Creative Commons (see individual entries)" | Do not import. Share-alike would bind our whole data folder to the same license, and entries vary. |
| ExerciseDB | Not checked | Do not import unless a clear, permissive data license is found. Check before reconsidering. |

**Provenance note for Nico.** free-exercise-db's license is clear, but where its instruction text and photos originally came from is not documented in the repo. This plan imports only facts: names, muscles, equipment, force, mechanic, category. It does not import instruction text or images. If you want either later, that is a separate decision.

**Open decision for Nico before Task D1 Step 3:** which open license our own `data/` folder carries. The spec says "an open license" without naming one. Options to choose between: CC0 (public domain, simplest for others to reuse), CC BY 4.0 (reuse with credit), or ODbL (share-alike for databases). Claude does not pick this.

---

### Task D1: Muscle list and license records

**Goal:** The fixed muscle list the library, load engine, and body map share, and a record of every third-party source.

**Files:**
- Create: `data/muscles.json`
- Create: `data/LICENSES.md`
- Create: `data/LICENSE` (after Nico chooses)

**Acceptance Criteria:**
- [ ] `data/muscles.json` has 17 groups, each with `id`, `name`, and `region`
- [ ] `data/LICENSES.md` lists free-exercise-db with its license, source URL, the commit used, the date checked, and what was and was not taken
- [ ] `data/LICENSE` exists with the license Nico chose

**Verify:** `node -e "const m=require('./data/muscles.json');console.log(m.length,new Set(m.map(x=>x.id)).size)"` → `17 17`

**Steps:**

- [ ] **Step 1: Create `data/muscles.json`**

The 17 groups are the dataset's own muscle list, with plainer names. This is inside the spec's 15 to 20.

```json
[
 { "id": "chest", "name": "Chest", "region": "upper" },
 { "id": "shoulders", "name": "Shoulders", "region": "upper" },
 { "id": "triceps", "name": "Triceps", "region": "upper" },
 { "id": "biceps", "name": "Biceps", "region": "upper" },
 { "id": "forearms", "name": "Forearms", "region": "upper" },
 { "id": "lats", "name": "Lats", "region": "upper" },
 { "id": "upper-back", "name": "Upper back", "region": "upper" },
 { "id": "traps", "name": "Traps", "region": "upper" },
 { "id": "neck", "name": "Neck", "region": "upper" },
 { "id": "abs", "name": "Abs", "region": "core" },
 { "id": "lower-back", "name": "Lower back", "region": "core" },
 { "id": "glutes", "name": "Glutes", "region": "lower" },
 { "id": "quads", "name": "Quads", "region": "lower" },
 { "id": "hamstrings", "name": "Hamstrings", "region": "lower" },
 { "id": "calves", "name": "Calves", "region": "lower" },
 { "id": "adductors", "name": "Inner thighs", "region": "lower" },
 { "id": "abductors", "name": "Outer hips", "region": "lower" }
]
```

- [ ] **Step 2: Create `data/LICENSES.md`**

```markdown
# Third-party data in this folder

Every dataset or asset brought into `data/` is listed here before it is imported. If a license is unclear, it is not imported.

## free-exercise-db

- Source: https://github.com/yuhonas/free-exercise-db
- License: The Unlicense (public domain), per the repository's README badge and LICENSE.md
- Checked: 2026-09-30
- Commit used: recorded in `data/vendor/free-exercise-db/SOURCE.txt` when downloaded
- Taken: exercise names, primary and secondary muscles, equipment, force, mechanic, category
- Not taken: instruction text and images. Their original source is not documented in the repository.
- How it is used: `scripts/import-exercises.mjs` maps it into `data/exercises/library.json`. Each imported exercise records `source.dataset`, `source.id`, and `source.license`.

## Considered and not imported

- wger exercise database: exercise data is Creative Commons Attribution-ShareAlike (CC BY-SA 3.0 per its documentation, with per-entry variation per its repository). Share-alike conflicts with keeping `data/` under one license of our choosing. Checked 2026-09-30.
- ExerciseDB: license not verified. Not imported.

## Fonts (bundled in Part E)

Recorded in Part E, Task E6, after each license file is read.
```

- [ ] **Step 3: Create `data/LICENSE`**

Stop and ask Nico which license (see "Open decision" above). Write the chosen license's standard text into `data/LICENSE`. Do not proceed to Task D3 Step 4 (the commit of imported data) without it.

- [ ] **Step 4: Commit**

```bash
git add data/muscles.json data/LICENSES.md
git commit -m "data: muscle list and third-party license records"
```

---

### Task D2: Map and merge

**Goal:** Pure functions that turn a dataset entry into a library entry and merge the imported set with the core 70.

**Files:**
- Create: `src/engine/library-import.js`
- Create: `src/package.json`
- Test: `tests/unit/library-import.test.js`

**Acceptance Criteria:**
- [ ] Imported ids are `fx-` plus the dataset id, lowercased with dashes
- [ ] All 17 dataset muscles and all 12 equipment names map
- [ ] Instruction text and images are not carried over
- [ ] No default prescription is invented: defaults are 3 sets with blank reps, effort, and rest, the same as a custom exercise today
- [ ] The pattern is derived and marked `patternDerived: true`
- [ ] A dataset entry matching a core exercise by name or alias is not added; the core exercise takes its muscles and records where they came from
- [ ] Core exercises with no match keep `primaryMuscles: null` and are listed

**Verify:** `npx vitest run tests/unit/library-import.test.js` → 16 passed

**Steps:**

- [ ] **Step 1: Mark `src/` as ES modules for Node**

Build scripts import from `src/`. Create `src/package.json`:

```json
{
  "type": "module"
}
```

- [ ] **Step 2: Write the failing test**

Create `tests/unit/library-import.test.js`:

~~~~js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { mapExercise, mergeLibraries, importedId, MUSCLE_ID, EQUIPMENT_NAME } from '../../src/engine/library-import.js';

const CORE = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));
/* Entries in the dataset's own shape (see its schema.json). The first is the example from its README. */
const SAMPLE = [
  { id: 'Alternate_Incline_Dumbbell_Curl', name: 'Alternate Incline Dumbbell Curl', force: 'pull', level: 'beginner', mechanic: 'isolation', equipment: 'dumbbell',
    primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'], instructions: ['Sit down on an incline bench...'], category: 'strength', images: ['Alternate_Incline_Dumbbell_Curl/0.jpg'] },
  { id: 'Barbell_Squat', name: 'Barbell Squat', force: 'push', level: 'beginner', mechanic: 'compound', equipment: 'barbell',
    primaryMuscles: ['quadriceps'], secondaryMuscles: ['calves', 'glutes', 'hamstrings', 'lower back'], instructions: [], category: 'strength', images: [] },
  { id: 'Pushups', name: 'Push-up', force: 'push', level: 'beginner', mechanic: 'compound', equipment: 'body only',
    primaryMuscles: ['chest'], secondaryMuscles: ['shoulders', 'triceps'], instructions: [], category: 'strength', images: [] },
  { id: 'Hamstring_Stretch', name: 'Hamstring Stretch', force: 'static', level: 'beginner', mechanic: null, equipment: null,
    primaryMuscles: ['hamstrings'], secondaryMuscles: [], instructions: [], category: 'stretching', images: [] },
  { id: 'Box_Jump_Multiple_Response', name: 'Box Jump (Multiple Response)', force: null, level: 'beginner', mechanic: 'compound', equipment: 'other',
    primaryMuscles: ['hamstrings'], secondaryMuscles: ['abductors', 'adductors', 'calves', 'glutes', 'quadriceps'], instructions: [], category: 'plyometrics', images: [] },
  { id: 'Leg_Extensions', name: 'Leg Extensions', force: 'push', level: 'beginner', mechanic: 'isolation', equipment: 'machine',
    primaryMuscles: ['quadriceps'], secondaryMuscles: [], instructions: [], category: 'strength', images: [] },
  { id: 'Nameless', name: '  ', primaryMuscles: ['chest'], secondaryMuscles: [], category: 'strength' },
  { id: 'No_Muscles', name: 'Mystery Move', primaryMuscles: [], secondaryMuscles: [], category: 'strength' }
];

describe('mapExercise', () => {
  it('takes the facts and gives the exercise our own permanent id', () => {
    const ex = mapExercise(SAMPLE[0]);
    expect(ex.id).toBe('fx-alternate-incline-dumbbell-curl');
    expect(ex.name).toBe('Alternate Incline Dumbbell Curl');
    expect(ex.primaryMuscles).toEqual(['biceps']);
    expect(ex.secondaryMuscles).toEqual(['forearms']);
    expect(ex.equipment).toEqual(['Dumbbells']);
    expect(ex.measure).toBe('reps');
    expect(ex.source).toEqual({ dataset: 'free-exercise-db', id: 'Alternate_Incline_Dumbbell_Curl', license: 'Unlicense' });
  });
  it('does not import instruction text or images', () => {
    const ex = mapExercise(SAMPLE[0]);
    expect('instructions' in ex).toBe(false);
    expect('images' in ex).toBe(false);
  });
  it('maps every dataset muscle onto our list of 17', () => {
    expect(Object.keys(MUSCLE_ID).length).toBe(17);
    expect(new Set(Object.values(MUSCLE_ID)).size).toBe(17);
    expect(mapExercise(SAMPLE[1]).secondaryMuscles).toEqual(['calves', 'glutes', 'hamstrings', 'lower-back']);
    expect(mapExercise(SAMPLE[1]).primaryMuscles).toEqual(['quads']);
  });
  it('maps every dataset equipment name', () => {
    expect(Object.keys(EQUIPMENT_NAME).length).toBe(12);
    expect(mapExercise(SAMPLE[3]).equipment).toEqual([]);           // null equipment
    expect(mapExercise(SAMPLE[5]).equipment).toEqual(['Machines']);
  });
  it('derives a pattern and a section, and marks the pattern as derived', () => {
    expect(mapExercise(SAMPLE[1]).pattern).toBe('squat');           // compound, quads
    expect(mapExercise(SAMPLE[5]).pattern).toBe('legs');            // isolation, quads
    expect(mapExercise(SAMPLE[0]).pattern).toBe('arms');
    expect(mapExercise(SAMPLE[3]).pattern).toBe('mob');
    expect(mapExercise(SAMPLE[4]).pattern).toBe('power');
    expect(SAMPLE.slice(0, 6).every(s => mapExercise(s).patternDerived === true)).toBe(true);
    expect(mapExercise(SAMPLE[1]).section).toBe('main');
    expect(mapExercise(SAMPLE[0]).section).toBe('acc');
    expect(mapExercise(SAMPLE[3]).section).toBe('cool');
    expect(mapExercise(SAMPLE[4]).section).toBe('skill');
  });
  it('treats stretching and cardio as timed', () => {
    expect(mapExercise(SAMPLE[3]).measure).toBe('time');
  });
  it('invents no default prescription and no qualities', () => {
    expect(mapExercise(SAMPLE[1]).defaults).toEqual({ sets: 3, reps: '', effort: '', rest: '' });
    expect(mapExercise(SAMPLE[1]).qualities).toEqual([]);
  });
  it('skips entries with no name or no primary muscle', () => {
    expect(mapExercise(SAMPLE[6])).toBeNull();
    expect(mapExercise(SAMPLE[7])).toBeNull();
    expect(mapExercise(null)).toBeNull();
  });
  it('makes ids from the dataset id, not the display name', () => {
    expect(importedId('Box_Jump_Multiple_Response')).toBe('fx-box-jump-multiple-response');
    expect(importedId('3_4_Sit-Up')).toBe('fx-3-4-sit-up');
  });
});

describe('mergeLibraries', () => {
  const imported = SAMPLE.map(mapExercise).filter(Boolean);
  const { library, report } = mergeLibraries(CORE, imported, { backsquat: ['Barbell Squat'] });
  const byId = Object.fromEntries(library.map(x => [x.id, x]));

  it('keeps all 70 core exercises with their ids, first', () => {
    expect(library.slice(0, 70).map(x => x.id)).toEqual(CORE.map(x => x.id));
  });
  it('does not add a dataset entry that is a core exercise under the same name', () => {
    expect(library.some(x => x.id === 'fx-pushups')).toBe(false);
    expect(byId.pushup.primaryMuscles).toEqual(['chest']);
    expect(byId.pushup.secondaryMuscles).toEqual(['shoulders', 'triceps']);
  });
  it('uses the alias list when the names differ', () => {
    expect(library.some(x => x.id === 'fx-barbell-squat')).toBe(false);
    expect(byId.backsquat.primaryMuscles).toEqual(['quads']);
    expect(byId.backsquat.aliases).toEqual(['Barbell Squat']);
  });
  it('records where a core exercise got its muscles from', () => {
    expect(byId.pushup.source).toEqual({ dataset: 'training-atlas', musclesFrom: { dataset: 'free-exercise-db', id: 'Pushups', license: 'Unlicense' } });
  });
  it('adds the rest', () => {
    expect(report.added).toBe(3);                                    // the curl, the box jump variation, leg extensions
    expect(byId['fx-leg-extensions'].name).toBe('Leg Extensions');
  });
  it('matches names loosely: case and hyphens do not matter', () => {
    expect(byId.hamstretch.primaryMuscles).toEqual(['hamstrings']);  // "Hamstring Stretch" vs our "Hamstring stretch"
  });
  it('leaves core exercises with no match without muscles, and lists them, instead of guessing', () => {
    expect(byId.cars.primaryMuscles).toBeNull();
    expect(report.coreWithoutMuscles).toContain('cars');
    expect(report.coreWithoutMuscles).not.toContain('pushup');
    expect(report.coreWithoutMuscles.length).toBe(70 - 3);
  });
});
~~~~

Run: `npx vitest run tests/unit/library-import.test.js` → FAIL, module not found.

- [ ] **Step 3: Write the implementation**

Create `src/engine/library-import.js`:

~~~~js
/* Maps exercises from the free-exercise-db dataset onto our library shape, and merges them with the core library.
   Only facts are taken (name, muscles, equipment, force, mechanic, category). Instruction text and images are not imported.
   Pure: no DOM, no storage, no network. */
import { normName } from './resolve-exercise.js';

/* dataset muscle name -> our muscle id (see data/muscles.json) */
export const MUSCLE_ID = { 'abdominals': 'abs', 'abductors': 'abductors', 'adductors': 'adductors', 'biceps': 'biceps', 'calves': 'calves',
  'chest': 'chest', 'forearms': 'forearms', 'glutes': 'glutes', 'hamstrings': 'hamstrings', 'lats': 'lats', 'lower back': 'lower-back',
  'middle back': 'upper-back', 'neck': 'neck', 'quadriceps': 'quads', 'shoulders': 'shoulders', 'traps': 'traps', 'triceps': 'triceps' };

/* dataset equipment -> the equipment names the app already uses, plus a few it did not have */
export const EQUIPMENT_NAME = { 'barbell': 'Barbell', 'dumbbell': 'Dumbbells', 'kettlebells': 'Kettlebell', 'machine': 'Machines', 'cable': 'Cables',
  'body only': 'Bodyweight', 'bands': 'Resistance bands', 'medicine ball': 'Medicine ball', 'exercise ball': 'Exercise ball',
  'foam roll': 'Foam roller', 'e-z curl bar': 'EZ curl bar', 'other': 'Other' };

/* The old review groups sets by movement pattern, so an imported exercise needs one until the muscle-based load engine
   replaces it (Phase 2). This is derived from the dataset's category, mechanic and primary muscle. It is a convention,
   marked patternDerived, not a fact from the dataset. */
function derivePattern(src, primary) {
  if (src.category === 'stretching') return 'mob';
  if (src.category === 'cardio') return 'cardio';
  if (src.category === 'plyometrics') return 'power';
  const compound = src.mechanic === 'compound';
  if (primary === 'quads') return compound ? 'squat' : 'legs';
  if (primary === 'hamstrings' || primary === 'glutes' || primary === 'lower-back') return compound ? 'hinge' : 'legs';
  if (primary === 'calves' || primary === 'adductors' || primary === 'abductors') return 'legs';
  if (primary === 'chest') return 'push';
  if (primary === 'shoulders' || primary === 'triceps') return compound ? 'push' : 'arms';
  if (primary === 'lats' || primary === 'upper-back' || primary === 'traps') return 'pull';
  if (primary === 'biceps' || primary === 'forearms') return 'arms';
  if (primary === 'abs') return 'core';
  return null;
}
function deriveSection(src) {
  if (src.category === 'stretching') return 'cool';
  if (src.category === 'cardio') return 'cond';
  if (src.category === 'plyometrics') return 'skill';
  return src.mechanic === 'isolation' ? 'acc' : 'main';
}

/* Our ids are permanent and our own. "fx-" marks an exercise that came from this dataset. */
export function importedId(datasetId) {
  return 'fx-' + String(datasetId).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/* One dataset entry -> one library entry, or null when it has no usable name or primary muscle. */
export function mapExercise(src) {
  if (!src || typeof src.name !== 'string' || !src.name.trim() || !src.id) return null;
  const muscles = list => (Array.isArray(list) ? list : []).map(m => MUSCLE_ID[m]).filter(Boolean);
  const primary = muscles(src.primaryMuscles), secondary = muscles(src.secondaryMuscles).filter(m => primary.indexOf(m) < 0);
  if (!primary.length) return null;
  const timed = src.category === 'stretching' || src.category === 'cardio';
  return {
    id: importedId(src.id), name: src.name.trim(), aliases: [],
    pattern: derivePattern(src, primary[0]), patternDerived: true,
    equipment: src.equipment && EQUIPMENT_NAME[src.equipment] ? [EQUIPMENT_NAME[src.equipment]] : [],
    qualities: [], section: deriveSection(src),
    /* No default prescription is invented. A new row starts like a custom exercise: 3 sets and blank targets. */
    defaults: { sets: 3, reps: '', effort: '', rest: '' },
    primaryMuscles: primary, secondaryMuscles: secondary, measure: timed ? 'time' : 'reps',
    source: { dataset: 'free-exercise-db', id: src.id, license: 'Unlicense' }
  };
}

/* core: our 70 exercises. imported: mapped dataset entries. aliases: { coreId: [dataset names that mean the same exercise] }.
   A dataset entry that matches a core exercise by name or alias is not added; the core exercise takes its muscle data. */
export function mergeLibraries(core, imported, aliases) {
  const byName = {};
  for (const ex of core) {
    byName[normName(ex.name)] = ex.id;
    for (const a of (aliases && aliases[ex.id]) || []) byName[normName(a)] = ex.id;
  }
  const muscleFor = {}, merged = [], added = [], seen = {};
  for (const ex of imported) {
    const coreId = byName[normName(ex.name)];
    if (coreId) { if (!muscleFor[coreId]) muscleFor[coreId] = ex; merged.push({ coreId, from: ex.name }); continue; }
    if (seen[ex.id]) continue;
    seen[ex.id] = 1; added.push(ex);
  }
  const coreOut = core.map(ex => {
    const m = muscleFor[ex.id];
    return Object.assign({}, ex, {
      aliases: ((aliases && aliases[ex.id]) || []).slice(),
      primaryMuscles: m ? m.primaryMuscles : null, secondaryMuscles: m ? m.secondaryMuscles : null,
      source: m ? { dataset: 'training-atlas', musclesFrom: m.source } : { dataset: 'training-atlas' }
    });
  });
  return {
    library: coreOut.concat(added),
    report: { added: added.length, merged, coreWithoutMuscles: coreOut.filter(ex => !ex.primaryMuscles).map(ex => ex.id) }
  };
}
~~~~

Run: `npx vitest run tests/unit/library-import.test.js` → 16 passed.

- [ ] **Step 4: Commit**

```bash
git add src/package.json src/engine/library-import.js tests/unit/library-import.test.js
git commit -m "engine: map free-exercise-db entries and merge them with the core library"
```

---

### Task D3: Import the dataset

**Goal:** `data/exercises/library.json` with several hundred exercises, and a merge report.

**Files:**
- Create: `scripts/import-exercises.mjs`
- Create: `data/vendor/free-exercise-db/exercises.json` (downloaded)
- Create: `data/vendor/free-exercise-db/SOURCE.txt`
- Create: `data/exercises/aliases.json`
- Create (by the script): `data/exercises/library.json`, `data/exercises/merge-report.md`

**Acceptance Criteria:**
- [ ] `library.json` holds the 70 core exercises first, with their original ids, then the imported ones
- [ ] More than 300 exercises have `primaryMuscles`
- [ ] No exercise has an `instructions` or `images` field
- [ ] `merge-report.md` lists every core exercise without muscle data, with possible matches

**Verify:** `node scripts/import-exercises.mjs` → `library.json: N exercises (70 core, …)` with N above 370

**Cost stop.** This step downloads one file of about 1 MB and writes a file of similar size. The alias pass in Step 3 is a read of about 70 lines of the report. Small. The stop that matters is the license decision in Task D1.

**Steps:**

- [ ] **Step 1: Create `scripts/import-exercises.mjs`**

~~~~js
/* Builds data/exercises/library.json from our 70 core exercises and the free-exercise-db dataset.
   Usage: node scripts/import-exercises.mjs [path-to-dataset-json]
   Default dataset path: data/vendor/free-exercise-db/exercises.json (see data/LICENSES.md for where it comes from).
   Also writes data/exercises/merge-report.md, which lists what was merged and which core exercises still have no muscles. */
import fs from 'node:fs';
import { mapExercise, mergeLibraries } from '../src/engine/library-import.js';
import { normName } from '../src/engine/resolve-exercise.js';

const VENDOR = process.argv[2] || 'data/vendor/free-exercise-db/exercises.json';
const core = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));
const aliases = fs.existsSync('data/exercises/aliases.json') ? JSON.parse(fs.readFileSync('data/exercises/aliases.json', 'utf8')) : {};
const raw = JSON.parse(fs.readFileSync(VENDOR, 'utf8'));
if (!Array.isArray(raw)) throw new Error('expected the dataset to be an array of exercises');

const mapped = [], skipped = [];
for (const r of raw) { const m = mapExercise(r); if (m) mapped.push(m); else skipped.push(r && r.name ? r.name : '(no name)'); }
const { library, report } = mergeLibraries(core, mapped, aliases);

/* For each core exercise with no match, suggest dataset names that share words, for a person to judge. */
const words = s => new Set(normName(s).split(' ').filter(w => w.length > 2));
const candidates = id => {
  const ex = core.find(c => c.id === id), w = words(ex.name);
  return mapped.map(m => ({ name: m.name, n: Array.from(words(m.name)).filter(x => w.has(x)).length }))
    .filter(c => c.n >= Math.min(2, w.size)).sort((a, b) => b.n - a.n).slice(0, 5).map(c => c.name);
};

fs.writeFileSync('data/exercises/library.json', JSON.stringify(library, null, 1) + '\n');
const lines = ['# Exercise library merge report', '',
  'Generated by `scripts/import-exercises.mjs`. Do not edit by hand.', '',
  '- Dataset entries read: ' + raw.length,
  '- Skipped (no name or no primary muscle): ' + skipped.length,
  '- Added to the library: ' + report.added,
  '- Merged into a core exercise: ' + report.merged.length,
  '- Library size: ' + library.length,
  '- Core exercises still without muscle data: ' + report.coreWithoutMuscles.length, '',
  '## Merged', '', ...report.merged.map(m => '- `' + m.coreId + '` takes muscles from "' + m.from + '"'), '',
  '## Core exercises without muscle data', '',
  'To link one, add the matching dataset name to `data/exercises/aliases.json` under its id and rerun. If nothing in the dataset is the same exercise, leave it: the app says it is not counted.', '',
  ...report.coreWithoutMuscles.map(id => { const c = candidates(id); return '- `' + id + '` ' + core.find(x => x.id === id).name + (c.length ? ': possible matches: ' + c.map(n => '"' + n + '"').join(', ') : ': no similar name found'); }), ''];
fs.writeFileSync('data/exercises/merge-report.md', lines.join('\n'));
console.log('library.json: ' + library.length + ' exercises (' + core.length + ' core, ' + report.added + ' added, ' + report.merged.length + ' merged, ' + report.coreWithoutMuscles.length + ' core without muscles)');
~~~~

- [ ] **Step 2: Download the dataset at a fixed commit and record it**

```bash
mkdir -p data/vendor/free-exercise-db
COMMIT=$(git ls-remote https://github.com/yuhonas/free-exercise-db.git refs/heads/main | cut -f1)
curl -fsSL "https://raw.githubusercontent.com/yuhonas/free-exercise-db/$COMMIT/dist/exercises.json" -o data/vendor/free-exercise-db/exercises.json
printf 'Source: https://github.com/yuhonas/free-exercise-db\nCommit: %s\nFile: dist/exercises.json\nDownloaded: %s\nLicense: The Unlicense\n' "$COMMIT" "$(date -u +%Y-%m-%d)" > data/vendor/free-exercise-db/SOURCE.txt
node -e "const d=require('./data/vendor/free-exercise-db/exercises.json');console.log(d.length,'entries;',new Set(d.flatMap(x=>x.primaryMuscles)).size,'muscles')"
```

Expected: more than 800 entries and 17 muscles. If the muscle count is not 17, stop: the dataset changed shape and `MUSCLE_ID` needs a look.

- [ ] **Step 3: First import, then the alias pass**

```bash
echo '{}' > data/exercises/aliases.json
node scripts/import-exercises.mjs
```

Open `data/exercises/merge-report.md`. For each core exercise listed without muscle data, look at its possible matches. Add an alias only when the dataset entry is the same exercise, not a variation. Example of the format:

```json
{
  "backsquat": ["Barbell Squat"],
  "bench": ["Barbell Bench Press - Medium Grip"]
}
```

Rerun `node scripts/import-exercises.mjs` after editing. Leave exercises that have no true match (warm-up walks, breathing, mobility flows). The app will say they are not counted.

- [ ] **Step 4: Check and commit**

```bash
node -e "const l=require('./data/exercises/library.json');console.log(l.length,'total;',l.filter(x=>x.primaryMuscles).length,'with muscles;',l.filter(x=>'instructions' in x||'images' in x).length,'with text or images')"
git add scripts/import-exercises.mjs data/vendor data/exercises data/LICENSE
git commit -m "data: import free-exercise-db facts, merged with the core library"
```

Expected: total above 370, with muscles above 300, with text or images 0.

---

### Task D4: The app uses the merged library

**Goal:** The picker, the review, and the plan builder read `data/exercises/library.json`.

**Files:**
- Modify: `src/data/library.js`
- Modify: `src/engine/review.js` (`SET_GROUP`)
- Modify: `src/main.js` (the exercise index for storage)
- Test: `tests/unit/library.test.js`
- Test: `tests/legacy/t03-week-board.js` (two checks added)

**Acceptance Criteria:**
- [ ] `LIB` has every library exercise in the short shape the app uses, core exercises first
- [ ] `LIBMAP.backsquat` and every other core id still resolve with the same defaults as before
- [ ] Imported isolation leg exercises (pattern `legs`) count toward Leg sets in the review
- [ ] The plan builder still picks only from the core 70, so starter weeks do not change (golden tests still pass)
- [ ] All existing page-level checks pass

**Verify:** `npm test` → all pass

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `tests/unit/library.test.js`:

```js
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { LIB, LIBMAP, CORE_IDS } from '../../src/data/library.js';

const core = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));

describe('the library the app uses', () => {
  it('has the 70 core exercises first, then the imported ones', () => {
    expect(LIB.slice(0, 70).map(x => x.id)).toEqual(core.map(x => x.id));
    expect(LIB.length).toBeGreaterThan(370);
  });
  it('keeps every core default exactly', () => {
    for (const c of core) {
      const x = LIBMAP[c.id];
      expect({ n: x.n, p: x.p, eq: x.eq, q: x.q, sec: x.sec, sets: x.sets, reps: x.reps, eff: x.eff, rest: x.rest }, c.id)
        .toEqual({ n: c.name, p: c.pattern, eq: c.equipment, q: c.qualities, sec: c.section, sets: c.defaults.sets, reps: c.defaults.reps, eff: c.defaults.effort, rest: c.defaults.rest });
    }
  });
  it('knows which ids are core', () => {
    expect(CORE_IDS.size).toBe(70);
    expect(CORE_IDS.has('backsquat')).toBe(true);
  });
  it('carries muscles where the data has them, and null where it does not', () => {
    expect(LIB.filter(x => Array.isArray(x.pm)).length).toBeGreaterThan(300);
    expect(LIB.every(x => x.pm === null || x.pm.length > 0)).toBe(true);
  });
  it('gives every exercise an equipment list, with Bodyweight when the dataset named none', () => {
    expect(LIB.every(x => Array.isArray(x.eq) && x.eq.length > 0)).toBe(true);
  });
});
```

Run: `npx vitest run tests/unit/library.test.js` → FAIL.

- [ ] **Step 2: Rewrite `src/data/library.js`**

Replace the whole file:

```js
/* The exercise library in the short shape the app's screens use.
   n name, p pattern, eq equipment, q qualities, sec default section, sets/reps/eff/rest default prescription,
   pm primary muscles, sm secondary muscles (null when the data has none: the app then says it is not counted). */
import LIBRARY from '../../data/exercises/library.json';
import CORE from '../../data/exercises/core.json';

export const CORE_IDS = new Set(CORE.map(x => x.id));
export const LIB = LIBRARY.map(x => ({ id: x.id, n: x.name, p: x.pattern, eq: x.equipment && x.equipment.length ? x.equipment : ['Bodyweight'], q: x.qualities || [],
  sec: x.section, sets: x.defaults.sets, reps: x.defaults.reps, eff: x.defaults.effort, rest: x.defaults.rest,
  pm: x.primaryMuscles || null, sm: x.secondaryMuscles || null, aliases: x.aliases || [], core: CORE_IDS.has(x.id) }));
export const LIBMAP = {};
LIB.forEach(x => { LIBMAP[x.id] = x; });
```

Remove the `LIB.forEach(...)` line that filled `LIBMAP` from `startApp` in `src/app/start.js`: the module now fills it itself.

- [ ] **Step 3: Keep the plan builder on the core 70**

In `src/engine/plan-builder.js`, in `pickEx`, change `const c=LIB.filter(x=>x.p===pattern&&` to `const c=LIB.filter(x=>x.core&&x.p===pattern&&`. In `src/engine/review.js`, in `exForGroup`, change `var c=LIB.filter(function(x){return pats.indexOf(x.p)>-1&&` to `var c=LIB.filter(function(x){return x.core&&pats.indexOf(x.p)>-1&&`.

Reason: starter weeks and suggestions were tuned on the core list. Widening what the app picks by itself is a Phase 3 decision. The person can pick anything.

- [ ] **Step 4: Count imported leg work**

In `src/engine/review.js`, change `var SET_GROUP={squat:'Legs',single:'Legs',hinge:'Legs',push:'Push',pull:'Pull'};` to add `legs:'Legs'`.

- [ ] **Step 5: Use the merged library for exercise identity in storage**

In `src/main.js`, change `import LIBRARY from '../data/exercises/core.json';` to `import LIBRARY from '../data/exercises/library.json';`. Custom rows whose names match an imported exercise now link to it on migration.

- [ ] **Step 6: Add two page-level checks**

In `tests/legacy/t03-week-board.js`, after the check `'turning off the section chip shows every exercise'`, add:

```js
ok('the library has several hundred exercises',w.eval('LIB.length')>370);
input(w,'#pick-q','leg extension');click(w,'[data-act="pick-mine"]');
ok('search finds imported exercises by name',picks(w).some(id=>/^fx-/.test(id)));
input(w,'#pick-q','');click(w,'[data-act="pick-mine"]');
```

- [ ] **Step 7: Run and commit**

```bash
npm test
git add -A
git commit -m "Use the merged exercise library in the picker, review and storage"
```

Expected: all unit tests pass, including the golden tests (starter weeks unchanged). All page-level suites pass, with t03 two checks higher.

---

### Task D5: A picker that works with several hundred exercises

**Goal:** Finding an exercise among several hundred takes a few keystrokes or two taps.

**Files:**
- Modify: `src/app/session-sheet.js` (`pickListHTML`, `pickerHTML`)
- Modify: `src/app/actions/session.js`
- Test: `tests/legacy/t03-week-board.js` (five checks added)

**Acceptance Criteria:**
- [ ] Search matches the name and aliases, any word order
- [ ] A row of muscle chips filters by primary muscle
- [ ] The list shows at most 60 rows and says how many more match
- [ ] Each row shows equipment and, where known, primary muscles
- [ ] Exercises without muscle data say "Not counted yet"

**Verify:** `npm test` → all pass

**Steps:**

- [ ] **Step 1: Add the failing checks to `tests/legacy/t03-week-board.js`**

After the two checks added in Task D4:

```js
click(w,'[data-act="pick-mine"]');click(w,'[data-act="pick-all"]');
ok('a long list is cut at 60 rows and says how many more there are',picks(w).length===60&&/Showing 60 of \d+\. Search or pick a muscle to narrow it/.test($(w,'#pick-list').textContent));
click(w,'[data-act="pick-muscle"][data-v="biceps"]');
ok('a muscle chip filters to exercises that mainly train it',picks(w).length>0&&picks(w).every(id=>w.eval('LIBMAP["'+id+'"].pm.indexOf("biceps")')>-1));
click(w,'[data-act="pick-muscle"][data-v="biceps"]');
input(w,'#pick-q','press bench');
ok('search matches words in any order',picks(w).indexOf('bench')>-1);
input(w,'#pick-q','hip and shoulder');
ok('an exercise with no muscle data says it is not counted yet',/Not counted yet/.test($(w,'#pick-list').textContent));
input(w,'#pick-q','bench');
ok('rows show the main muscles where known',/Chest/.test($(w,'#pick-list').textContent));
input(w,'#pick-q','');click(w,'[data-act="pick-all"]');click(w,'[data-act="pick-mine"]');
```

Run: `npm run test:legacy` → t03 FAILS on these five.

- [ ] **Step 2: Replace `pickListHTML` and `pickerHTML` in `src/app/session-sheet.js`**

Add `muscle:null` to the `sheet` object's initial fields, and `import MUSCLES from '../../data/muscles.json';` to the imports.

```js
var MUSCLE_NAME={}; MUSCLES.forEach(function(m){MUSCLE_NAME[m.id]=m.name;});
function pickMatches(){
 var A=planEquipSet(), words=(sheet.q||'').toLowerCase().split(/\s+/).filter(Boolean);
 return LIB.filter(function(x){
  if(!sheet.all&&!words.length&&!sheet.muscle&&x.sec!==sheet.sec) return false;
  if(sheet.mine&&!x.eq.some(function(e){return A.has(e);})) return false;
  if(sheet.muscle&&!(x.pm&&x.pm.indexOf(sheet.muscle)>-1)) return false;
  if(words.length){ var hay=(x.n+' '+x.aliases.join(' ')).toLowerCase(); if(!words.every(function(w){return hay.indexOf(w)>-1;})) return false; }
  return true;
 });
}
export function pickListHTML(){
 var all=pickMatches(), list=all.slice(0,60);
 if(!list.length) return '<p class="ta-muted ta-body-sm">Nothing matches. Turn off a filter, or add your own below.</p>';
 return list.map(function(x){
  var muscles=x.pm?x.pm.map(function(m){return MUSCLE_NAME[m]||m;}).join(', '):'Not counted yet';
  return '<button class="ta-panel" style="display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin-bottom:8px;padding:10px 12px;border-radius:8px" data-act="pick-add" data-ex="'+x.id+'"><span style="font-weight:500">'+esc(x.n)+'</span><span class="ta-muted ta-body-sm" style="display:block;margin-top:2px">'+esc(muscles)+' · '+esc(x.eq.join(', '))+(x.reps?' · '+x.sets+' × '+esc(x.reps):'')+'</span></button>';
 }).join('')+(all.length>60?'<p class="ta-muted ta-body-sm">Showing 60 of '+all.length+'. Search or pick a muscle to narrow it.</p>':'');
}
export function pickerHTML(){
 var sec=SECMAP[sheet.sec];
 return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">Add to '+esc(sec.label.toLowerCase())+'</h2><button class="ta-btn ta-btn--text" data-act="pickback">Back</button></div>'+
  '<label class="ta-search" style="margin:12px 0 10px"><span aria-hidden="true">⌕</span><input id="pick-q" placeholder="Search exercises" aria-label="Search exercises" value="'+esc(sheet.q)+'"></label>'+
  '<div class="ta-lenses" style="margin-bottom:8px;flex-wrap:wrap"><button class="ta-lens" data-act="pick-all" aria-pressed="'+(!sheet.all)+'">Fits '+esc(sec.label.toLowerCase())+'</button><button class="ta-lens" data-act="pick-mine" aria-pressed="'+sheet.mine+'">My equipment</button></div>'+
  '<div class="ta-lenses" style="margin-bottom:12px;flex-wrap:wrap" aria-label="Filter by muscle">'+MUSCLES.map(function(m){return '<button class="ta-lens" data-act="pick-muscle" data-v="'+m.id+'" aria-pressed="'+(sheet.muscle===m.id)+'">'+esc(m.name)+'</button>';}).join('')+'</div>'+
  '<div id="pick-list">'+pickListHTML()+'</div>'+
  '<div style="border-top:1px solid var(--rule);margin-top:14px;padding-top:14px"><div class="ta-body-sm ta-muted" style="margin-bottom:6px">Not in the list?</div><div style="display:flex;gap:8px"><input id="pick-free" class="ta-in" placeholder="Name your own exercise" aria-label="Your own exercise"><button class="ta-btn ta-btn--quiet" data-act="pick-free">Add</button></div></div>';
}
```

- [ ] **Step 3: Add the muscle action in `src/app/actions/session.js`**

Add a function and register it in `actions`:

```js
function actMuscle(act, a, e){ sheet.muscle=sheet.muscle===act.dataset.v?null:act.dataset.v; render(); }
```

```js
 "pick-muscle": actMuscle,
```

In the `pickex` action, also reset the filter: add `sheet.muscle=null;` beside `sheet.q='';`.

- [ ] **Step 4: Run and commit**

```bash
npm test
git add -A
git commit -m "Picker: search any word order, filter by muscle, cap long lists"
```
