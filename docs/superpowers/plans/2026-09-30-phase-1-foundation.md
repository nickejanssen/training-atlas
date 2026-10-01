# Phase 1: Foundation. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers-extended-cc:subagent-driven-development (recommended) or superpowers-extended-cc:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The same Training Atlas app on a sound base: built from modules, guarded by tests, saving to records in IndexedDB with the old data converted, a library of several hundred licensed exercises, structured inputs, gym mode that records what the adaptive loop needs, and working offline.

**Architecture:** Plain JavaScript modules built by Vite, no UI framework. `src/engine` is pure logic, `src/storage` is the only code that touches saved data (everything in memory, written behind), and screens build HTML strings dispatched through per-screen action tables. Page-level tests run in jsdom against a single inlined test build; pure logic and storage are unit tested with Vitest.

**Tech Stack:** Vite 8, esbuild, Vitest 5, jsdom 30, fake-indexeddb 6, acorn and periscopic (for the one-time peel tools), IndexedDB, a hand-written service worker, GitHub Actions, Cloudflare Pages.

**User decisions (already made):**
- Rebuild all nine lost test suites before the file is split. ("1, go ahead")
- The single-file build is internal, for tests only. ("Internal only")
- Season is its own record. Per-week overrides are in the data model now. ("Allow per-week overrides now.")
- Effort is three one-word chips, Easy, Hard, Max, preselected from the prescription. RPE is an optional wording. A numeric reps-left scale was rejected. ("I find reps left feels difficult to judge", "I dont want it to be too verbose")
- Reusable groups are linked, with detach. (Phase 2 screen; the record exists from Phase 1.)
- Small changes that apply automatically are load by one of your own increments and plus or minus one rep. Everything else asks. (Phase 3; the setting exists on the athlete record from Phase 1.)
- The whole of Phase 1 is planned in full detail now. ("Everything in full detail now")
- After the plan is written, carry on into executing it. ("When complete, take the next action until you run out of usage")
- Every screen must be responsive and easy on phone and desktop.
- The repo's commit email is nickejanssen@gmail.com.

**Spec:** [docs/superpowers/specs/2026-09-30-next-phase-design.md](../specs/2026-09-30-next-phase-design.md), Section 7.

---

## The parts

| Part | File | What it delivers | Tasks | Run during planning? |
| --- | --- | --- | --- | --- |
| A | [Safety net](2026-09-30-phase-1-part-a-safety-net.md) | Ten test suites (541 checks), proof each can fail, the app inside a Vite build unchanged, CI, preview deploy | A1 to A8 | A1 to A5 yes. A6 to A8 are config and a document. |
| B | [Storage and the data model](2026-09-30-phase-1-part-b-storage-and-data-model.md) | Records in IndexedDB, one-time conversion of old data, version 2 backups, the saved line | B1 to B7 | B1 to B6 yes: 88 unit tests, 554 page-level checks. B7 no. |
| C | [Peel](2026-09-30-phase-1-part-c-peel.md) | The single file split into 40 modules by three tools; a pure engine | C1 to C5 | C1 to C4 yes: all checks pass after each tool. C5 no. |
| D | [Exercise library](2026-09-30-phase-1-part-d-exercise-library.md) | Several hundred exercises with muscles, licenses recorded, a picker that copes | D1 to D5 | D2 and D3's script yes, on sample entries. The real dataset is not yet downloaded. |
| E | [Inputs, gym mode, settings, offline](2026-09-30-phase-1-part-e-inputs-gym-offline.md) | Structured rows, custom exercise details, gym mode records effort and status, Settings, service worker and bundled fonts, the phone checklist | E1 to E8 | No. Test-first throughout. |

Do the parts in order. Inside a part, do the tasks in order. Every task ends with all tests passing and a commit.

## One difference from the spec's order

The spec lists the peel (its step 4) before storage (steps 5 and 6). This plan does storage first (Part B), then the peel (Part C). The storage code was proven against the unpeeled file, it protects saved data sooner, and it leaves the peel less to move. Nothing in the spec depends on the other order.

## How the spec's twelve steps map to tasks

| Spec step | Tasks |
| --- | --- |
| 1. Repo and deploy | A1, A6, A7 |
| 2. Rebuild the missing suites | A2, A3, A4 |
| 3. Move the app into the build unchanged | A5 |
| 4. Peel it apart | C1 to C5 |
| 5. Storage module | B4, B5, B6, B7 |
| 6. New data model and migration | B1, B2, B3, B6 |
| 7. Exercise library | D1 to D5 |
| 8. Structured inputs | E1, E2, E3, E4 |
| 9. Gym mode | E5 |
| 10. Settings screen | E6 |
| 11. Offline | E7 |
| 12. Preview deploy and phone checklist | E8 |
| Lifter conversations begin | A8 |

## Files this phase creates

```
index.html                         page shell and Vite entry
vite.config.mjs
legacy/training-atlas-redesign.html   the original app, frozen, for reference
design-system/                     tokens, bundle css and js, component cards, brand, voice (renamed)
data/
  LICENSE, LICENSES.md             the open-data license (Nico chooses) and every third-party source
  muscles.json                     17 muscle groups
  atlas/plates.json, goal-focus.json, goal-how.json
  exercises/core.json              the original 70
  exercises/library.json           core plus imported, generated
  exercises/aliases.json           hand-kept: which dataset names are the same as a core exercise
  vendor/free-exercise-db/         the downloaded dataset and where it came from
public/                            manifest and icon
scripts/
  extract-legacy.mjs, extract-library.mjs, wire-storage.mjs      one-time moves
  peel-state.mjs, peel-wrappers.mjs, peel-map.json, peel-split.mjs, peel-actions.mjs   one-time peel tools
  build-test-html.mjs              builds the single test page
  import-exercises.mjs             builds library.json
  write-sw.mjs                     writes the service worker after a build
src/
  main.js                          boots storage, then the app
  engine/                          pure: constants, plan-builder, schedule, review, intake, progress, baseline,
                                   prescription-text, resolve-exercise, library-import
  storage/                         records, store, backend-idb, boot, legacy-keys (the bridge), backup
  data/                            atlas.js, library.js (load the JSON)
  design/motifs.js                 ensō, coverage ring, seal
  atlas/                           labels, atlas-home, entry
  app/                             context, data-access, plan-edit, html, chrome, router, start, and one module per screen
  app/actions/                     one click-action table per screen
  styles/app.css
tests/
  legacy/                          harness, run-all, t01 to t15 page-level suites, capture-golden
  unit/                            Vitest: engine, storage, tools
  fixtures/                        Nico's backup, golden.json
docs/decisions/                    0001-hosting.md, 0002-architecture.md
docs/phase-1-checklist.md
.github/workflows/test.yml
```

## Stops that need Nico

These cannot be done by Claude alone. Everything else proceeds without waiting.

| Where | What is needed |
| --- | --- |
| A7 | Create the private GitHub repo (his account) and connect Cloudflare Pages (his account). |
| D1 Step 3 | Choose the open license for `data/` (CC0, CC BY 4.0, or ODbL). |
| D3 | Know that only facts are imported from free-exercise-db, because the source of its instruction text and photos is not documented. Say if that is not what he wants. |
| E7 | A PNG icon for iPhone home screens, when he has art. |
| E8 | Try the preview on his phone and sign off before Phase 2. |

## Known problems in the current app that this phase fixes

Found while writing the tests and reading Nico's backup. They are not asserted as correct by any suite.

1. Renaming an exercise row kept its old identity (six rows in Nico's plan). Fixed for existing data by the migration in B3, and removed as a possibility in E3 and E4.
2. Gym mode's Edit button did not save. Fixed in E5.
3. The same exercise twice in one session shared history. Rows have their own ids in records from B3; history by row is a Phase 3 use.
4. Some review suggestions lower the score and are still offered. Left as is: the suggestions rewrite is Phase 3.

## Self-review against the spec

| Spec requirement (Section 7 "Done when" and Section 12 rules) | Where |
| --- | --- |
| Rebuilt suites and the 95 baseline checks pass | A2, A3; every later task's verify |
| Each suite proven against a broken copy | A4 |
| Nico's real backup migrates with nothing lost | B3 (unit), B6 (`t12`), E6 (the report he can read) |
| Text that cannot be parsed is kept as written with a prompt | B1, B3, E3 |
| A full copy of the old data is kept | B3, B6 |
| Every record has id, createdAt, updatedAt, deleted; schemaVersion | B2, B3 |
| Season, Group, Ad hoc activity, Adjustment, per-week overrides exist in the data | B2 (collections), B3 (season, `weeks`), E1 (overrides survive edits) |
| Logs in their own store, each set with a copy of what was prescribed | B3, E1, E5 |
| Gym saves are immediate; flush when hidden | B6 (`boot.js`, `t12`), B7 |
| Another tab cannot save over newer data | B7 |
| Ask for persistent storage; say what protects the data | B6 (`boot.js`), B7, E6 |
| Version 2 backup; version 1 still imports | B5, B6 |
| Undo limited to plan editing; delete is a flag | B3, E2 |
| Engine is pure | C5 (with a test that enforces it) |
| Several hundred licensed exercises with muscles; licenses recorded; 70 kept with ids; duplicates merged by alias | D1 to D4 |
| No planner field holding a number or choice is free text | E3, E4 |
| A custom exercise asks for muscles and pattern, and says so when not counted | E4, E6 |
| One tap logs a set that went to plan | E5 |
| Timed sets record duration; sessions have a status | E5 |
| A minimal Settings screen with "Where your data lives" | E6 |
| Installable, fonts bundled, works offline | E7 |
| Plain words, no em dashes, no guilt, no streaks | every suite's last checks; E8 `t15` |
| Responsive on phone and desktop; tap targets; contrast; keyboard | E3 CSS, E8 Step 2 |
| No invented facts, ranges, or rules | D2 (no default prescriptions, derived pattern is labelled), E1 (the level mapping is labelled a convention) |
| The review keeps its current behavior | C5 golden tests; D4 keeps the builder on the core 70 |
| Preview deploy and a phone checklist | A7, E8 |
| Lifter conversations begin | A8 |

Placeholder scan: no TBD or TODO remains. Two things are deliberately left to Nico and are listed under "Stops that need Nico": the data license text and icon art.

Naming check across parts: `startApp(LS, store, deps, reload)`, `ctx`, `S`, `readLegacy`, `writeLegacy`, `migrateLegacy`, `createStore`, `bootStorage`, `createLegacyLS`, `exportBackup`, `parseBackup`, `reviewContext`, `editSession`, `findRow`, `sessionRecord`, `pushUndo`, `popUndo`, and `effortLevel` are spelled the same wherever they appear.
