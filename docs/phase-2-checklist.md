# Phase 2 checklist

Phase 2 is built and every automated check passes. Two things the plan asked for could not be measured here: a real phone, and speed on a throttled processor. Everything else measured fine. The contrast measurement found one problem, a muscle with a single set was almost invisible on the body map, and it was fixed by raising the shade floor (see Quality checks).

## Results

`npm test`, run on branch `phase-2-planner` after the body map shade change (on top of commit c0a3ae7):

- Unit tests, last lines: `Test Files  22 passed (22)` and `Tests  389 passed (389)`.
- Page suites, last line: `1175 checks passed across 24 suites. ALL PASS`. The baseline at the start of Phase 2 was 684 checks.
- `npm run build` succeeds. The built script, `dist/assets/index-*.js`, is 780.51 kB by Vite's own log (units of 1000 bytes), 155 kB gzipped. Phase 1's was 717.13 kB, 135.81 kB gzipped, from the same log. The script grew by 63 kB (about 9%) and the gzipped file by 19 kB. That is under the 150 kB line that would need a note, and under the 1 MB line at which splitting would be required.
- The exercise library JSON (data/exercises/library.json, 476 kB as a file) is still most of the script, with the Atlas plates (123 kB) next. The largest new Phase 2 modules are small by comparison: `storage/groups.js` 8.6 kB, `overview.js` 9.0 kB, `engine/load.js` 7.8 kB, `groups-page.js` 7.1 kB and `load-panel.js` 7.3 kB (source sizes, before minifying). The 25 new source files add about 95 kB of source in all. Splitting the library out is a Phase 3 candidate.

## Done when, with evidence

The spec's Phase 2 "done when" (Section 8) has nine clauses. Each is checked by `tests/legacy/t24-phase-2-done.js` (39 checks), run through the real page in jsdom, unless another source is named.

1. **From any screen you can reach the whole plan in one tap.** t24 visits Atlas, an Atlas entry, Today, the week board, goals, groups, new season, past seasons, review, progress, baseline, settings and the session summary, and checks the Plan tab is there each time ("the whole plan is one tap away", "the Plan tab is on every one of them, phone or desktop").
2. **Goals and baseline are editable from the overview.** "goals are editable from the overview", "baseline is reachable from the overview" and "and a test can be started from there".
3. **Today opens straight into the day's session.** "with a saved plan the app opens on Today, on the day's session".
4. **A warm-up group can be made once and added to seven sessions quickly.** "a warm-up group made once is in seven sessions" and "it took one name and twelve taps".
5. **An Atlas entry can be logged or added to the plan in one tap.** "an Atlas entry is logged in one tap" and "and added to the plan in one tap". The Atlas screenshot is `docs/phase-2-screens/atlas-phone.jpg`.
6. **Every non-Atlas surface uses the section component.** t24 checks Today, the overview, the week board, goals, groups, new season, past seasons, review, progress, baseline and settings. It leaves out the start page, the test pages, the empty summary and gym mode.
7. **The body map matches a hand count on a test plan.** "the body map matches the hand count" (t24) and the unit tests in `tests/unit/load.test.js` and `tests/unit/body-map.test.js`. The screenshots are `docs/phase-2-screens/body-map.jpg` and `docs/phase-2-screens/load-panel-phone.jpg`.
8. **A deload week can be set in a block.** "a deload week can be set in a block". The screenshot is `docs/phase-2-screens/week-board-phone.jpg`.
9. **A new season can be started without losing the old one.** "a new season can be started without losing the old one": two seasons and two blocks exist afterwards, and the sessions moved.

The spec's goal sentence adds two things that t24 also checks: "a rest day has something to do: log what you did, or look at the week", and "a brand new plan shows what it works before anything is logged". The overview is shown in `docs/phase-2-screens/overview-phone.jpg`.

Render cost has its own suite, `tests/legacy/t25-render-cost.js` (50 checks). It counts how often the plan is read and the review is computed per render. It does not measure time.

## Quality checks

All of these were measured by the controller in a real Chromium pane against a production build, with Nico's real backup restored, except the contrast table, which was computed from the tokens in `src/styles/app.css` with the WCAG 2.x formula.

### Contrast

No token was changed. Text needs 4.5, controls and outlines need 3.

| Pair | Needs | Light | Dark | Used by |
| --- | --- | --- | --- | --- |
| ink on paper | 4.5 | 15.26 | 14.50 | body text |
| ink on paper-raised | 4.5 | 16.38 | 13.22 | panels, sheets |
| ink-muted on paper | 4.5 | 5.48 | 6.67 | descriptions, kickers |
| ink-muted on paper-raised | 4.5 | 5.89 | 6.08 | descriptions in panels and sheets |
| ink-muted on paper-sunk | 4.5 | 4.97 | 7.07 | text on sunk areas |
| paper on ink | 4.5 | 15.26 | 14.50 | pressed chips, filled week cells |
| seal-ink on seal | 4.5 | 5.61 | 5.45 | commit buttons |
| rule-strong on paper | 3 | 3.53 | 3.99 | control outlines (`.ta-lens`, `.ta-btn--quiet`), the body map outline, the "now" week cell |
| rule-strong on paper-raised | 3 | 3.79 | 3.64 | the same, inside panels |
| rule-strong on paper-sunk | 3 | 3.20 | 4.23 | the same, on sunk areas |
| focus on paper | 3 | 8.05 | 6.88 | focus ring |
| focus on paper-raised | 3 | 8.64 | 6.27 | focus ring in sheets |
| danger on paper | 4.5 | 8.04 | 6.97 | refusal text in the quick log and the baseline tests, "Delete group" |
| danger on paper-raised | 4.5 | 8.63 | 6.36 | the same, in sheets |
| Body map, ink at level 0.01 (opacity 0.50) on paper-sunk | 3 (data mark) | 3.18 | 4.55 | `.ta-bm-m.is-worked`, lightest possible worked shade |
| Body map, ink at level 1 (opacity 0.90) on paper-sunk | 3 (data mark) | 10.70 | 12.49 | `.ta-bm-m.is-worked`, darkest shade |

Every pair that carries text passes 4.5, and every control or outline passes 3, in both themes. The first measurement found one problem: the body map shaded a worked region at 0.12 plus 0.78 times its level, so a muscle with one set when the most-trained muscle had 14 got an opacity of about 0.20, a ratio of only 1.49 in the light theme and 1.67 in the dark theme, almost the same as an untrained muscle. The floor was raised after that measurement. A worked region is now shaded at 0.50 plus 0.40 times its level, so even one set is at least 0.50, the darkest is still 0.90, and the lightest worked shade is 3.18 in the light theme and 4.55 in the dark theme. `tests/unit/body-map.test.js` has a check that a tiny level never goes below 0.50.

### Overflow

No horizontal scroll on any Phase 2 page at 390, 820 and 1280 wide: plan, week, today, goals, groups, new season, past seasons, review, progress, baseline, settings, atlas and an Atlas entry.

### Layout

At 1280 the week board is seven columns. With a session open it is four columns and the session sheet is docked at the right, 520px wide, full height, with no overlay. The board stays clickable, clicking another session switches the sheet, and Escape closes it and puts the board back to seven columns. The plan overview is one column on a phone, two from 760px and three from 1200px.

### Tap targets

The audit at 390 wide found controls under 44px: the bottom tab links (20px), filter chips (34px), text links (15px), "Why this range" summaries (21px), rank arrows (40px), inline 32px buttons such as Retest, Atlas question tabs (37px), the Atlas search input (24px) and the theme toggle (36px). All were fixed at the root, in commits 827ba9a and b24beee. After the fix every Phase 2 page has zero controls under 44px. Text links count with their extended hit area, which is a pseudo-element and changes no layout. The Atlas filter chips also grew from 34 to 44px, which is a visible Phase 1 change.

### Structure for screen readers

On every Phase 2 page and sheet there is exactly one `h1`, every section is a labelled region with one `h2`, there are no unnamed buttons, links or inputs, there are no duplicate ids, and every figure has a text label. Dialogs are labelled: Session, Group, and "Log something you did". The body map is one labelled image beside a list of real buttons with `aria-pressed`, so the list is the keyboard path.

This is a check of structure. A real screen reader was not used, and a full keyboard-only pass was not done (see the next section).

### Speed

The plan asked for the overview to render in under 100 ms on a throttled mid-range phone. That could not be measured, because no CPU throttling was available. What was measured: the JavaScript cost of one render is 1 to 11 ms, unthrottled, in a fresh tab. Early readings of 50 to 90 ms came from a hidden, throttled pane tab (`visibilityState` was hidden), not from the code. Commit c0a3ae7 still removed repeated work: the saved plan is read once per render, the review is computed once and shared with the suggestions, and test results are read once. It also moved the docked-sheet CSS from a `body:has()` rule to a class. `t25-render-cost.js` holds the call-count budgets so this does not drift back.

### Screenshots

`docs/phase-2-screens/` has real captures: `atlas-phone.jpg`, `overview-phone.jpg`, `load-panel-phone.jpg`, `week-board-phone.jpg` (a 630px pane, dark theme, Nico's real plan on fixed days), `body-map.jpg` (about 400px pane) and `week-board-desktop-docked-lowres.jpg` (a low-resolution 1280px capture with the sheet docked). There are no light-theme captures, no tablet capture and no full-resolution desktop capture, because the pane would not draw large emulated sizes at full scale.

## What was not verified

- A real phone. Nothing here ran on a phone.
- A real screen reader, and a full keyboard-only pass. Only the structure above and the reviewers' reading of the code were checked.
- Light-theme visuals (only the contrast numbers).
- Offline behavior of the new screens. The service worker caches every built file and was not changed, but it was not tested on the new screens.
- Speed on a throttled processor, so "mid-range phone" speed is unmeasured.
- Drag and drop in a real browser (the settle motion after dropping a session).
- How the dial motions look.
- The design in a landscape phone.
- Known app-wide, and not changed: the page is rebuilt on every change, so keyboard focus returns to the top of the page after a tap. This has been true since Phase 1.

## Known limits

- 27 of the 70 core exercises have no muscle data, so they show as "not counted yet" in the load panel.
- The body map is a schematic drawn from simple shapes. Its regions cannot be reached with a keyboard; the list beside it can.
- The half set for a helper muscle is a labelled convention, not a cited figure.
- There are no target ranges on the map.
- Starting a season removes old goal plates that are not chosen again. The screen says so.
- A gym session begun in one block and finished after a new season starts files under the new block.
- Duplicate session loses notes, load and week changes. This was already the case in Phase 1.
- The library JSON is the largest part of the 780.51 kB script. Splitting it is a Phase 3 candidate.
- The full list of smaller things left alone is in `docs/superpowers/plans/2026-10-01-phase-2-execution-notes.md`.

## Your phone checklist

1. Open the preview address on your phone. Restore your backup from "Saved on this device". Open the Plan tab: you should see your season, your block, this week, and a body map.
2. Tap a muscle on the body map, then tap it in the list. The exercises that feed it should appear both ways.
3. Open the week board from the overview. Use the week chips to pick week 4, tap "Mark as a deload week", then tap "Take one set off". Open a session and check its sets for week 4 only.
4. Open a session, tap "Save exercises as a group", pick your warm-up exercises, and name it. Open the group and add it to two other sessions.
5. Change one number in the group. Open one of the other sessions and confirm it changed there.
6. Open a session and look at "What this works". It should list the muscles that session trains, and tapping one should show which exercises feed it.
7. Go to Today. Tap "Log something else you did", log a walk, and find it under "Also today" and in "Done so far" on the overview.
8. Open any Atlas entry and tap "Log it for today", then "Add to a session".
9. From the overview, open "Start a new season". Look at it, then leave without starting. Nothing should have changed.
10. Turn on airplane mode and reload. The app should still open, and the overview should still show.
11. On a computer, open the same address in a wide window: the overview should have three columns, and a session should open in a panel on the right with the board still usable.
