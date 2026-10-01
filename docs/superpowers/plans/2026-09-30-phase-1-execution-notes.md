# Phase 1: execution notes

Where execution differed from the written plan, and why. The plan files are left as written.

## Part A
- A7 (GitHub repo, Cloudflare Pages) is waiting for Nico. The workflow file and the hosting record are committed.

## Part B
- B7: one page-level check was added to `t01`, not two. A brand-new visitor already has a first save (the empty database is written at start), so "before anything is written the line gives no time" is not a real state. The check that the line shows a time after a save is in.
- B7 was applied by `scripts/wire-saved-line.mjs` so the edits are exact and repeatable.

## Part C
- C1: `golden.json` was captured during planning against the original file with the original harness, and copied in. The capture script is committed for reference.
- C3: `savedLineText` (added in B7) was added to the map under `src/app/data-sheet.js`, as the plan said to.
- C4: unused imports are removed by `scripts/prune-imports.mjs` instead of by hand.
- C5 was applied by `scripts/purify-engine.mjs` (every replacement states how many matches it expects), with `scripts/fix-imports.mjs` adding the imports callers then needed.
- C5 found a problem the page-level suites could not see: after the split, four lookup tables (`byNo`, `byName`, `LIBMAP`, `SECMAP`) were being filled at app start, so the engine gave wrong answers when used without the app (a default plan scored 38, not 81). `scripts/move-initialisers.mjs` moves each into the data module that owns it. The golden tests then pass.
- `reviewContext()` also carries `custom` (the custom exercise records), ready for Task E4.

## Part D
- D1: `data/LICENSE` is not written. It waits for Nico to choose the license for our own data. Nothing else depends on it.
- D3: the dataset was downloaded at commit f00c92c7 (876 entries, about 1 MB). Only its facts are kept in the repo, as `data/vendor/free-exercise-db/exercises.facts.json`. The instruction text and image paths were removed before saving, because their original source is not documented upstream.
- D3: 27 dataset names were matched by hand to core exercises in `data/exercises/aliases.json`. Result: 903 exercises, 876 with muscle data. 27 core exercises have no true match (warm-up walks, breathing, some variations such as Dip and Triceps extension, where the dataset only has specific versions) and are listed in `data/exercises/merge-report.md`.
- D5: two existing picker checks in `t03` assumed a short list and now assert the 60-row cap.

## Part E
- Each task was applied by a short one-off script with exact-match replacements, then the script was deleted. The suites and unit tests are what remain.
- E3: all of `t13` passed on the first run of the planned code. One older `t03` check ("notes disable nothing") was widened to allow steppers that are at their limit.
- E5: the planned check "tapping the chosen chip clears it" tapped the wrong chip (after the squat's last set the next exercise opens with Easy preselected). The check taps Easy.
- E5: tests and code were applied in one step, so the new gym checks were not seen failing first.
- E6: the numbers in `t14` (2 re-linked, 8 own exercises, 4 entries kept as written) held with the full 903-exercise library.
- E7: only the Latin and Latin Extended subsets of the three fonts are bundled, not every script. The service worker also registers on `localhost`, so the offline behavior can be checked with `npm run preview`.
- E7/E8: checking the preview in a browser found four layout problems the suites could not see. They are listed in `docs/phase-1-checklist.md` and fixed.
- E8: the suite visits Today before opening the data sheet, because the summary screen has no saved line.
