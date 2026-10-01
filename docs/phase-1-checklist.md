# Phase 1: done-when, with evidence

Checked on 2026-10-01, branch `phase-1-foundation`.

- [x] The rebuilt suites and the 95 baseline checks pass. Evidence: `npm test` ends with `Tests 237 passed` and `684 checks passed across 14 suites. ALL PASS`.
- [x] Nico's real backup migrates with nothing lost. Evidence: `tests/unit/legacy-keys.test.js` (6 sessions, 35 rows, ids kept) and `tests/legacy/t12-idb-boot.js` (converted on first run, old data left in place).
- [x] The library has several hundred licensed exercises with muscle data. Evidence: `node scripts/import-exercises.mjs` prints `903 exercises (70 core, 833 added, 43 merged, 27 core without muscles)`; 876 have muscle data; `data/LICENSES.md`.
- [x] No planner field that holds a number or a choice is free text. Evidence: `tests/legacy/t13-structured-rows.js`, first check. Text remains only for names and notes.
- [x] Logging a set that went to plan takes one tap. Evidence: `tests/legacy/t02-gym.js`, "one tap logs a set that went to plan, with its effort".
- [ ] The preview works offline on a phone. Checked on a local preview in a desktop browser only: the service worker is active and the cache holds the build. It still needs the Cloudflare preview and Nico's phone.

## Not done, and why

- The GitHub repo and the Cloudflare Pages preview (Task A7) need Nico's accounts.
- `data/LICENSE` is not written: Nico has not chosen the open license for our own data.
- An iPhone home-screen icon needs a PNG. The current icon is a plain SVG stand-in.
- The layout was measured, not looked at, on desktop and tablet (see below). The preview pane used for checking would not draw reliably at those sizes.

## Layout check

Measured in a real browser against the local preview, at 375, 800 and 1280 px wide.

- Session sheet with structured rows: no sideways scrolling at any of the three widths. Every button and input is at least 44 px after fixes.
- Gym mode at 375 px: no sideways scrolling. Steppers are 52 by 56 px, effort chips 108 by 64 px, Set done 226 by 64 px.
- Seen on a phone-sized screenshot: Plan start, and the session sheet's rows (sets stepper, Reps/Time/Distance, range boxes, Each side, load with unit, effort chips, rest stepper, notes).

Found and fixed during this check:

1. Every bottom sheet (session, data, plan gate, measurement) was drawn in the browser's default serif font. This was already true in the original single file: sheets sit outside the styled root. Fixed in `src/styles/app.css`.
2. On desktop the row's fields overflowed the 640 px sheet. The fields now wrap at any width, and the session sheet is 880 px wide from 1200 px up.
3. Chips, inputs and small buttons inside sheets were 34 to 40 px tall. They are now at least 44 px.
4. The pounds and kilograms button in gym mode was 13 by 28 px. It is now at least 44 by 44 px.

Not checked: contrast in both themes by measurement, and screen reader use. Both are for Nico's pass and the Phase 2 quality check.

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
