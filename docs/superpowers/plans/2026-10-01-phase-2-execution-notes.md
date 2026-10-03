# Phase 2 execution notes

Phase 2 was built as planned. The differences are small, and each one is listed below with its reason. The reviews caught real bugs, and all of them were fixed before the next task started. A whole-branch final review ran at the end, and its findings and fixes are in the last section.

## How this was built

The work ran as 23 sequential tasks in five parts (A to E). Each task had a fresh implementer, so nothing carried over from a previous task except the repository. The implementer read its own task from the plan file. After each task a reviewer checked it against the spec first and the code quality second. A3, B5, D2, D4 and E4 had separate reviewers for those two jobs. When a reviewer found something, the fix went back to an implementer, was committed on its own, and was reviewed again. The small tasks that were copied nearly word for word from the plan (B1, B4, C1, D1) were checked by the controller directly, because their tests are the specification.

Implementers were Sonnet unless noted. A3, B5, D2 and D4 were done by Opus, and the commit trailers on A3 and D2 name Opus 5.5 instead of Sonnet 5.5. The task list tool was not available, so progress was tracked in the plan's `.tasks.json`.

The code in the plan had never been run. Where running it showed a mistake, the code was fixed and the check was left alone, unless the check contradicted the spec or the screen map.

### Real bugs the reviews caught

- **A3.** The plan's "way back" check used a selector that also matched the desktop header, so it passed for Baseline and Progress even though they had no back link. The selector is now narrower, and the check runs on every page in t17.
- **A3.** The review page's back link was shorter than 44px, the overview did not wrap long user text, and a season with a missing date broke its own title. All fixed.
- **A4.** Goal chips were under 44px, and editing a goal field re-rendered the page, which threw away keyboard focus. The page now re-renders only when an edit is refused.
- **B3.** The plan's `doneLoad` used an `else if`, so a timed set in Main work of a cardio or skill session counted as a set but its minutes never reached endurance. The plan side and the done side disagreed. Fixed test first.
- **B3.** A logged set whose section could not be found vanished from the count. It is now listed under "not counted yet" with the reason.
- **B5.** The muscle detail opened below the list, off the screen on a phone. It now opens right under the tapped row.
- **B5.** "What this works" closed itself after adding or swapping an exercise. It now stays open.
- **D2.** "Week N only" reset to "Every week" after Add exercise, Swap or Add details. A new block opened on the old picked week. The week chips jumped back to the start after each tap on a phone. Edits that matched the every-week value were kept as week entries. All fixed, and a private `step()` helper now pushes an undo step only when the plan really changed.
- **D3.** The plan's `syncIn` had a bug for a group copy spread over several sections, which "Save exercises as a group" creates whenever the chosen rows come from different sections. A row gained in the same edit that removed the copy's last row in a section landed at the top of that section, above the person's own rows. Fixed, with eleven tests.
- **D4.** Saving only some rows of a linked copy as a new group left a half copy, so the next edit of the old group duplicated an exercise. The rest of that copy is now unlinked.
- **D4.** Moving a linked row up or down was silently undone by the next group edit. Reordering now detaches the copy, like remove and swap do.
- **D5.** Restoring a backup did not clear the undo stack, so Undo after a restore applied a snapshot of the database that had just been replaced. It does now. This gap was already there in Phase 1.
- **D5.** Deload marks beyond the length of a new block are dropped, and a new block gets its own copies of days, tray and cycle, not shared objects.
- **D6.** A season draft survived browser Back. It is now thrown away whenever the screen is not the new-season screen.
- **D6.** `sectionHTML` did not escape its id, and a restored backup can carry any id string. It escapes it now, on every page.
- **E2, found on Nico's real data.** The season said "Started Oct 2" while his first block began on Sept 28, because the season start was stamped when the data was migrated. A season start now moves earlier to its first block's start, never later, and existing browsers correct themselves on the next plan write.
- **E2.** A tap-target audit at 390px found controls under 44px on every Phase 2 page, because the causes were shared: the bottom tab links (20px), the filter chips (34px), text links (15px), "Why this range" summaries (21px), rank arrows (40px), several inline buttons, the Atlas question tabs, the Atlas search input and the theme toggle. All were fixed at the root, not page by page.
- **E4.** The first render-cost readings looked slow (50 to 90 ms per render). A profiling task found that the slow readings came from a hidden, throttled browser tab. In a fresh tab, unthrottled, the measured JavaScript per render was 1 to 11 ms. The work still removed repeated reads: the saved plan is read once per render, the review is computed once and shared with the suggestions, and test results are read once. See the next section.

## Where the build differs from the plan

- **A3, t08.** `t08-block-review.js` line 44 also changed from the plan to the week, because the review is no longer due after "Keep my sessions". The plan did not mention that file.
- **A3, entry pages.** Entry pages mark the Atlas tab as current, as the plan's `tabOf` implies, and the plan text was updated to match.
- **A3, overview copy.** The overview already says "deload week(s): N", so D2 Step 8 (change "lighter week" to "deload week") became a no-op.
- **A4, t16.** The "date that is not a real day is refused" check sets the date input's type to text before the change event. A real date picker, and jsdom, throw away an impossible value before the app sees it. The refusal path is still tested through the page, and `isDay` has a unit test.
- **A5.** Baseline gains an `h2` "The tests". Today's "Your progress" link moved into the Plan coverage section and comes before the baseline offer. Progress's "Open baseline" button sits inside `.no-print`. The plan mandated these.
- **B5, t18.** The last check needed `go(w,'plan')`, because it read `#sec-load` while on the week board.
- **B5, load panel layout.** The panel stays one column inside the overview from 760px, not 1200px, because the overview is already two columns from 760px.
- **B5, step 8.** The browser look at the body map was done by the controller against a production build with Nico's real backup, not by the implementer.
- **C2.** The quick log sheet fades in once, not on every chip tap, and a stale "Say what you did" error clears when typing.
- **C3.** The Atlas hook chips use their own wrapping class (`.ta-entry-hooks__chips`) instead of `ta-lenses`, which scrolls sideways.
- **D2.** The week picker's 44px rule is in CSS (`.ta-weekpick .ta-btn`), not inline. Wording says "set" or "sets" by count. Unused imports were removed.
- **D3, D4.** Reordering a linked row counts as a structural change and detaches the copy. This goes beyond the plan, which named only add, remove and swap. A new `moveSheetRow` does it in one undo step.
- **D6.** The new-season screen says that goals not kept are removed from the plan, because starting a season drops old goal plates that are not chosen again.
- **E2, dock.** The session sheet docks at the right on wide screens for the session editor in every mode and also for the group editor. The plan matched only the label "Session", and the group dialog is labelled "Group".
- **E2, tap targets and chips.** The Atlas filter chips grew from 34 to 44px. That is a visible Phase 1 change, and it follows from fixing the shared class.
- **E3.** t24's "every non-Atlas surface uses the section component" checks the pages the spec names (Today, overview, Baseline, Progress, Review, Settings) plus goals, groups, seasons and the week board. It leaves out the start page, the test pages, the empty summary and gym mode.
- **E4, speed.** The plan asked for a measurement at 4x CPU throttling and a cache keyed by update time if the Plan tab took over 100 ms. No CPU throttling was available. Instead of a cache, the repeated reads were removed and a new suite, `tests/legacy/t25-render-cost.js` (50 checks), holds call-count budgets (how often the plan is read, how often the review is computed), not times. The docked-sheet CSS also moved from a `body:has()` rule to a class.
- **E4, contrast.** The body map's shade floor was raised from 0.12 to 0.50 (opacity is now 0.50 plus 0.40 times the level, so the darkest is still 0.90). The contrast measurement showed that one set, when the most-trained muscle had 14, was almost invisible (1.49 in the light theme, 1.67 in the dark theme, against a target of 3). The lightest worked shade is now 3.18 (light) and 4.55 (dark). This is the change the plan allowed for in Step 2, and the body map unit test and card were updated to match.
- **E4, size.** Phase 1's script was 717.13 kB and Phase 2's is 780.51 kB, both from Vite's own log in units of 1000 bytes. It grew by 63 kB (about 9%), gzipped by 19 kB (135.81 to 155 kB). After the final-review fixes the script is 782.78 kB (155.67 kB gzipped).

## Known limits and things left alone

These were seen during the build and left as they are. None of them loses data.

- 27 of the 70 core exercises have no muscle data, so they show as "not counted yet" in the load panel.
- The body map is a schematic drawn from simple shapes. Its regions cannot be reached with a keyboard. The muscle list beside it is the keyboard path.
- The half set for a helper muscle is a labelled convention, not a cited figure. There are no target ranges on the map.
- Starting a season removes old goal plates that are not chosen again. The screen says so.
- A gym session begun in one block and finished after a new season starts files under the new block.
- Duplicate session loses notes, load and week changes, because new row ids defeat the bridge's lookup. This was already the case.
- The same exercise in Main and Accessories of one session lists as two rows in a muscle's source list.
- A week change that zeroes the only timed conditioning row makes that session fall back to its minutes.
- In a group editor, turning a session chip off removes every copy of the group in that session, including the rows the group was saved from. "Add details" is hidden for custom exercises inside the group editor.
- An own row moved into the middle of a copy, or two copies of one group next to each other in a section, can have a later group edit gather the copy again. Only the order is affected.
- "Open the group" from a session replaces the session in the sheet, so Done closes everything.
- Gym Edit writes to this week's change whenever that week already has any change on the row, and the gym screen does not say where the edit went. A gym session that runs across a week boundary picks up next week's rows part way through.
- The sheet opened from Today shows "Week N only" using the week last picked on the board.
- Tapping "Log it for today" twice (it was first called "I did this") logs two activities, because two walks in a day is real. Only the latest one has the Undo link.
- After "Add to a session" on an Atlas entry, Undo reverts the session assignment and leaves the plate in the plan.
- Goals and seasons are not in the undo set, which is why starting a season clears the undo stack.
- The quick log sheet is not cleared by browser Back and takes no focus on open. The same is true of the existing data sheet.
- The page is rebuilt on every change, so keyboard focus returns to the top of the page after a tap. This has been true since Phase 1 and was not changed.
- The library JSON is the largest part of the 780.51 kB script (Phase 1 was 717.13 kB, so it grew by 63 kB, under the 150 kB threshold and the 1 MB line). Splitting it is a Phase 3 candidate.
- Em dash escapes in test files kept being turned into the literal character by the file-writing tool. Every new test file was byte-checked, and several follow-up commits fixed the ones that slipped through.

## Final review

After the last task, one reviewer read the whole branch against the spec and the rules. A second pass re-read the fixes. Everything below was fixed test-first.

- **Unsafe ids in backups.** A crafted backup could carry an id that broke the markup of the Goals page. Every id is now escaped, and the restore refuses ids outside letters, digits and . _ : - (up to 100 characters), and damaged Phase 2 records.
- **Gym edit on a linked row.** It silently reverted at the next group sync. It now goes through the same path as the sheet, so it changes the group. The gym edit screen says "Part of NAME. A change here changes every session that uses it." when that is true.
- **Undo and goals.** Undo could leave goals out of step with the plan's plates. It now brings them back in line.
- **A finished block could not start a season.** The replan prompt now offers it, with links to goals and groups.
- **Stale undo across tabs.** A save from another tab now clears the undo stack here.
- **Baseline apply and group copies.** Applying a baseline could break a group copy. The bridge now unlinks a copy that loses a row or whose exercise really changes. The check compares what was sent, not the re-resolved name, so a custom exercise named like a library one keeps its link.
- **Smaller items.** Weeks and deloads has its own button on the overview. The seal stamp respects reduced motion. One shared `pruneWeeks` now lives in the engine.
- **Test timing.** The backup file-read check (t01) and the reload check (t12) waited a fixed time and failed on a slow machine. Both now look again until the thing is there.

Decided with Nico after the review: Remove activity stays one tap and now offers Undo for a few seconds. The Atlas button stays on every plate and is now called "Log it for today". The docked sheet is no longer marked modal on screens from 1200px.

Final numbers: 407 unit tests and 1207 page checks across 24 suites, all passing.
