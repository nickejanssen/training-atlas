# Phase 2: Planner surfaces. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers-extended-cc:subagent-driven-development (recommended) or superpowers-extended-cc:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** You can see and manage the whole plan, every surface has clear sections, the plan shows what it works from day one, and there is a reason to open the app on days you do not plan.

**Architecture:** The same plain-JavaScript modules as Phase 1. New screens read and write records directly through tested functions in `src/storage/` (each takes `t = { db, touch, now, newId }`), wrapped for the running app by `src/app/db.js`. Old screens keep the `ta2-` bridge, which is extended only to carry two new fields through (a logged set's section and a row's group link). New pure logic lives in `src/engine/` (the load engine and the per-week view). Every sectioned page outside the Atlas is built from one section component.

**Tech Stack:** Unchanged from Phase 1: Vite 8, esbuild, Vitest 5, jsdom 30, fake-indexeddb 6, IndexedDB, GitHub Actions. Hosting is a Cloudflare Worker serving static files (see `docs/decisions/0001-hosting.md`). No new dependencies.

**User decisions (already made):**
- Start Phase 2. Nico said "start phase 2" on 2026-10-01, after Phase 1 was merged to `main` at his instruction. He has not reported the Phase 1 phone check; if he finds problems there, they are fixed before this phase continues.
- The screen map is agreed, including its four choices: Progress sits under the overview, a deload week is set from the week picker, past seasons have their own read-only screen, and the body map is on the overview, the session sheet, the session summary and the week board. ("Screen map looks right")
- The Atlas may grow beyond 100 plates. ("we may add more content (plates)") Nothing in this plan assumes a count of plates.
- The whole phase is planned at once, in full. ("I want to write it at once. When I write in parts it tends to suffer from drift and confusion.")
- Reusable groups are linked, with detach on any single use. (Spec Section 10.)
- Goals and baseline are sections of the overview, not their own tabs. (Spec Section 10.)
- Per-week changes are allowed. ("Allow per-week overrides now.")
- The load engine and body map are in this phase. (Spec Section 10.)
- The UI must not be verbose, and must be easy on phone and desktop. ("I dont want it to be too verbose", "This should be responsive and usable on phone and desktop easily.")
- The open data in `data/` is CC0. ("Use CC0 for the data folder")

**Spec:** [docs/superpowers/specs/2026-09-30-next-phase-design.md](../specs/2026-09-30-next-phase-design.md), Section 8. **Screen map:** [docs/superpowers/specs/2026-10-01-phase-2-screen-map.md](../specs/2026-10-01-phase-2-screen-map.md).

---

## The parts

| Part | File | What it delivers | Tasks |
| --- | --- | --- | --- |
| A | [Sections, routes, the overview, goals](2026-10-01-phase-2-part-a-overview.md) | The section component, the plan overview at `#plan`, the week board at `#week`, the Goals view, every non-Atlas page on sections | A1 to A5 |
| B | [The load engine and the body map](2026-10-01-phase-2-part-b-load-and-body-map.md) | Sets per muscle, movement balance, frequency and endurance for a session, a week or a block; a front and back body map; the load panel in four places | B1 to B5 |
| C | [Today, quick logging, the Atlas hooks](2026-10-01-phase-2-part-c-today-and-atlas.md) | Activity records, the quick log, Today's rest day, one-tap actions on Atlas entries | C1 to C3 |
| D | [Per-week changes, groups, seasons](2026-10-01-phase-2-part-d-weeks-groups-seasons.md) | A week picker and this-week-only edits, deload weeks, reusable groups, starting a season and looking back | D1 to D6 |
| E | [Instrument feel, desktop layout, finishing](2026-10-01-phase-2-part-e-feel-and-finish.md) | The dial motion, the docked sheet on wide screens, the done-when suite, the quality pass, the preview | E1 to E4 |

Do the parts in order. Inside a part, do the tasks in order. Every task ends with all tests passing and a commit. Work on a branch named `phase-2-planner`, made from `main`.

None of the code in this plan was run during planning. It was written against the files as they stand at commit `4a171ee`. Every task writes its checks first and watches them fail. Where running the code shows a mistake in the plan, fix the code, not the check, unless the check contradicts the spec or the screen map. Record each such difference in the execution notes (Task E4).

Two notes on reading the code blocks. Where a block says to replace a line of an existing file, match on the surrounding text: the source may spell a character such as `·`, `↑` or `−` as an escape (`·`), or the other way round. And line numbers given for test files are as of commit `4a171ee`; if a file has moved on, find the line by its text.

## How the spec's thirteen steps map to tasks

| Spec step | Tasks |
| --- | --- |
| 1. Screen map | Done and agreed before this plan. Kept correct in E4. |
| 2. Plan overview | A2, A3 |
| 3. Goals and Baseline as sections of the overview | A3 (both sections), A4 (Goals view), A5 (Baseline leads back) |
| 4. Load engine | B1, B2, B3 |
| 5. Body map | B4, B5 |
| 6. Today: rest day and quick log | C2 |
| 7. Ad hoc logging from Today or any Atlas entry | C1, C2, C3 |
| 8. Atlas hooks | C3 |
| 9. Per-week changes on the week board | D1, D2 |
| 10. Reusable groups | D3, D4 |
| 11. Start a new season | D5, D6 |
| 12. Section component | A1, A5 |
| 13. Instrument feel | E1 |
| Rule 7 (quality is checked) and rule 8 (phone and desktop) | B5 Step 8, E2, E4 |
| Rule 1 (show Nico on his phone) | E4 |

## Files this phase creates or changes

```
src/
  engine/
    week-view.js                 new: a row and a session as they are in one week
    load.js                      new: sets per muscle, movement, frequency, endurance; from the plan and from logs
  storage/
    records.js                   + patchRecord, addRecord
    plan-queries.js              new: current season, block, week; goals, blocks, logs; the week's sessions
    seasons.js                   new: edit the season and its goals; start a new season
    activities.js                new: log, change, remove, list activities
    groups.js                    new: make, use, change, detach, delete groups
    legacy-keys.js               carries a logged set's section and a row's group link; ends the old block
  design/
    body-map.js                  new: the front and back figure
  app/
    section.js                   new: sectionHTML, pageHeadHTML
    db.js                        new: db(), tools(), change()
    overview.js                  new: the plan overview
    goals-page.js                new: the Goals view
    load-panel.js                new: the body map beside its list
    quick-log.js                 new: the quick log sheet and activity rows
    entry-hooks.js               new: an Atlas entry's training actions
    groups-page.js               new: the Groups library, the group editor, the two group steps in the session sheet
    seasons-page.js              new: Start a new season, Past seasons
    feel.js                      new: which values changed, for the dial motion
    plan-edit.js                 + per-week row edits, deload marks, one row-edit function for the sheet, groups in undo
    router.js, chrome.js, start.js, block-review.js, week-board.js, session-sheet.js, today.js, gym.js,
    review-page.js, progress-page.js, baseline-tests.js, settings-page.js, data-access.js      changed
    actions/goals.js, load.js, quick-log.js, entry-hooks.js, weeks.js, groups.js, seasons.js    new
    actions/rows.js, session.js, gym.js, draft.js, block-review.js                              changed
  atlas/entry.js                 shows the training actions
  styles/app.css                 sections, overview, goals, body map, load panel, quick log, week picker, groups, feel, wide screens
tests/
  unit/                          section, plan-queries, seasons, week-view, load, body-map, activities, groups, feel (new);
                                 plan-edit, legacy-keys (extended)
  legacy/                        harness.js (+ seedPlan, seedSession, handPlan); t16 to t24 (new); route changes in existing suites
design-system/components/        Section, BodyMap, PlanOverview, QuickLog, Groups, WeekPicker (new cards)
docs/
  phase-2-checklist.md, phase-2-screens/
  superpowers/plans/2026-10-01-phase-2-execution-notes.md
```

## Names used across parts

These are spelled the same wherever they appear.

- Records: `patchRecord(t, collection, id, fields)`, `addRecord(t, collection, fields)`, `live(collection)`.
- Queries: `currentAthlete`, `currentPlan`, `currentSeason`, `currentBlock`, `seasonGoals`, `seasonBlocks`, `pastSeasons`, `blockLogs`, `blockSessions`, `blockWeek`, `weekEntries`.
- App access: `db()`, `tools()`, `change(fn)`.
- Sections: `sectionHTML(o)`, `pageHeadHTML(o)`, `needsPlanHTML(title)`.
- Week view: `OVERRIDE_FIELDS`, `hasOverride`, `rowForWeek`, `sessionForWeek`, `overrideOf`.
- Load: `WORK_SECTIONS`, `HELPER_WEIGHT`, `exerciseOf`, `planLoad`, `blockLoad`, `doneLoad`; in the app `weekPlanLoad`, `blockPlanLoad`, `sessionPlanLoad`, `weekDoneLoad`, `logLoad`, `latestLog`, `loadPanelHTML`, `mapState`.
- Body map: `REGIONS`, `bodyMapSVG(levels, o)`.
- Activities: `ACTIVITY_TYPES`, `INTENSITIES`, `logActivityIn`, `updateActivityIn`, `removeActivityIn`, `activitiesBetween`; in the app `logSheet`, `openQuickLog`, `editQuickLog`, `quickLogHTML`.
- Plan editing: `editRowIn`, `clearWeekIn`, `setWeekKindIn`, `lightenWeekIn`, `setSessionPlateIn` and their app wrappers `editRow`, `clearWeek`, `setWeekKind`, `lightenWeek`; `sheetTarget()`, `sheetRow(target, rowId)`, `editSheetRow(target, rowId, fn, structural)`, `removeSheetRow(sessionId, rowId)`; `boardWeek(pp)`; `sessionThisWeek(pp, id)`.
- Groups: `GROUP_ROW_FIELDS`, `rowFromDefaults`, `createGroupIn`, `groupFromRowsIn`, `addGroupToSessionIn`, `removeGroupFromSessionIn`, `editGroupIn`, `detachIn`, `deleteGroupIn`, `groupUses`. A linked row carries `group: { id, rowId, inst }`; in the old item shape the same thing is `g`.
- Seasons: `isDay`, `updateSeasonIn`, `updateGoalIn`, `startSeasonIn`; in the app `newSeasonDraft()`.
- State kept in memory only: `S.boardWeek`, `S.lightenAsk`, `S.newSeason`, `S.stampDay`, `S.settleId`, `sheet.scope`, `sheet.week`, `sheet.gid`, `sheet.loadOpen`, `sheet.sel`, `sheet.selName`, `mapState`, `logSheet`, `entryState`.

## New fields on existing records

No migration is needed: every new field is optional and read with a default. `schemaVersion` stays 1, so Phase 1 backups restore unchanged and Phase 2 backups carry the new fields.

| Record | Field | Meaning |
| --- | --- | --- |
| season | `targetDate` | A day to aim for, `YYYY-MM-DD`, or absent |
| goal | `target`, `date` | What reaching it looks like, and by when. Both existed as empty fields since Phase 1 |
| block | `weekKinds` | `{ 4: 'deload' }` |
| block | `endedAt` | When the next block or season began |
| row in a session | `group` | `{ id, rowId, inst }` when the row is a linked copy of a group's row |
| row in a session | `weeks` | `{ 4: { sets: 2 } }`. Existed since Phase 1; this phase writes it |
| logged set | `sec` | The section the set came from |
| group | `name`, `section`, `rows` | The collection existed since Phase 1; this phase gives it a shape |
| activity | `name`, `plate`, `type`, `minutes`, `intensity`, `distance`, `date`, `notes` | Same |

## Stops that need Nico

Everything else proceeds without waiting.

| Where | What is needed |
| --- | --- |
| Before Task A1 | **Go-ahead to execute.** This is a long run: 23 tasks, roughly the size of Phase 1's execution. The cheapest way to do all of it is one task at a time in a single session, test-first, with no parallel agents. |
| B5 Step 8 | **Look at the body map.** It is a schematic drawn from simple shapes, which cost no lookups and needed no license. If he wants a more anatomical figure, the fallback is a search for an openly licensed asset: about five to ten lookups to find candidates and read each license. That search does not start without his say. |
| Part B, known limit | **27 core exercises have no muscle data** (dip, kettlebell deadlift, band row, kettlebell swing, triceps extension, and others in `data/exercises/merge-report.md`). They show as "not counted yet". Filling them in means writing muscle facts by hand. Options: leave them as they are; or he names a source he trusts and they are filled in from it, with the source recorded. Nothing is filled in from memory. |
| E4 | **Try the preview on his phone** and sign off before Phase 3 is planned. |

## What this phase deliberately does not do

- No change to what the review scores or suggests. The suggestions rewrite is Phase 3.
- No adaptation. Today shows the plan as written for the current week. "Take one set off" on a deload week is a one-tap edit the person asks for, not a rule the app applies.
- No target ranges on the body map. Shade is relative to the most-trained muscle in view. Dose ranges with sources are Phase 3.
- No source is claimed for counting a helper muscle as half a set. It is labelled a convention on screen. If a verified source is found later, the label changes and the source is cited.
- No accounts, sync, payments, health integrations, or a downloadable single file (spec Section 11).

## Self-review against the spec

| Spec requirement (Section 8 and the Section 12 rules) | Where |
| --- | --- |
| The three tabs stay; the Plan tab opens the overview; everything else sits one level under it with a way back | A3, A4, A5, D4, D6; `t16`, `t17`, `t24` |
| Overview: season and ranked goals, block timeline, this week, baseline status with next test due, latest review; everything links to its editor and back | A3, A4 |
| Goals and Baseline as sections of the overview, each with its own edit view | A3, A4, A5 |
| Load engine in `engine/`: sets per muscle, primary full and secondary partial, pattern balance, weekly frequency, endurance by intensity; works from the plan alone; logs and activity feed it | B2, B3 |
| The partial-set weight is cited or labelled plainly as a convention | B2 (`HELPER_WEIGHT` comment), B5 ("How this is counted"), `t18` |
| Body map: front and back, ink style, shaded by weekly sets, tap to see contributing exercises; on session, week and block views and in the session summary | B4, B5 |
| Body map asset: drawn in-house or licensed asset after checking | B4 (drawn in-house, no asset; fallback is a cost stop) |
| Today: rest-day state and quick log; keeps everything it does; shows the plan as written | C2, D2 (the current week's version) |
| Ad hoc logging from Today or any Atlas entry | C2, C3 |
| Atlas hooks: add to plan, add to a session, log as done, each in one tap | C3 |
| Per-week changes: a week picker, and "this week only" or "every week" | D1, D2 |
| Reusable groups: from selected rows or from scratch, a library, add to any section in one tap, linked with detach | D3, D4 |
| Start a new season from the overview; the old season and its blocks kept as history | D5, D6 |
| Section component, applied to Baseline, Progress, Review, Settings, Today, the overview; a design-system card | A1, A5; `t17` |
| Instrument feel: dial motion and seals where they help | E1 |
| Done when: whole plan in one tap from any screen | `t24` |
| Done when: goals and baseline editable from the overview | A4, A5; `t24` |
| Done when: Today opens straight into the day's session | C2; `t24` |
| Done when: a warm-up group made once and added to seven sessions quickly | D3 (unit), D4 (`t22`), `t24` (twelve taps) |
| Done when: an Atlas entry logged or added to the plan in one tap | C3; `t24` |
| Done when: every non-Atlas surface uses the section component | A5; `t17`, `t24` |
| Done when: the body map matches a hand count on a test plan | B2 (unit, hand count), B5 (`t18`), `t24` |
| Done when: a deload week can be set in a block | D1, D2; `t21`, `t24` |
| Done when: a new season can be started without losing the old one | D5, D6; `t23`, `t24` |
| Rule 2: tests stay passing; test-first for `engine/` and `storage/` | Every task; B1 to B3, C1, D1, D3, D5 and A2, A4 start with a failing unit test |
| Rule 3: plain words, no em dashes, no guilt, no streaks | Each suite's last check; `t15` extended in E3 |
| Rule 4: licenses checked before importing | Nothing is imported in this phase. The body map is drawn in-house |
| Rule 5: no invented facts, ranges, rules or citations | Counting rules are labelled conventions; no target ranges on the map; uncounted exercises are listed, never guessed |
| Rule 6: stop before expensive steps | "Stops that need Nico" |
| Rule 7: quality is checked, not assumed | B5 Step 8, E2 Step 3, E4 Steps 2 to 4 |
| Rule 8: phone first, then tablet and desktop; planning screens use desktop width; keyboard and mouse; drag and drop never the only way | A3 (overview grid), E2 |

Placeholder scan: no TBD or TODO remains. Three things are deliberately left open and listed under "Stops that need Nico": the go-ahead, the look of the body map, and the 27 exercises with no muscle data.

Known risks in this plan, stated plainly:

1. The code was not run. The most likely places for a mistake are the session sheet changes in D2 and D4, where three kinds of edit (a group, one week, the row itself) meet, and the existing suites' route changes in A3.
2. The body map's coordinates were written without seeing them. B5 Step 8 exists for that.
3. The overview computes the review and the load on every render. E4 Step 4 measures it and says what to do if it is slow.
4. Duplicating a session copies its rows with new ids, so the copy does not carry the original's single-week changes. That is the existing duplicate behavior meeting a new feature. It is left as is and noted here; if Nico wants copies to carry them, it is a small change to the bridge.
