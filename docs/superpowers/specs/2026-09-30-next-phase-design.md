# Training Atlas: next phase design

Status: product direction agreed in the claude.ai Project on 2026-09-30. The technical sections (5 to 9) were checked against the real code and approved by Nico, section by section, in Claude Code on 2026-09-30. Section 10 records the decisions from that review. The next step is the implementation plan for Phase 1 only.

## 1. Where the product is today

Training Atlas is a single HTML file (`training-atlas-redesign.html`) with two halves: the Atlas, a free catalog of 100 ways to train, and the Planner, the paid part. It follows the design system in `training-atlas-design-system/` (tokens, bundle CSS and JS, component cards, brand book, lifecycle spec, voice guide).

Built so far: intake with ranked goals, a planner workspace (week board, Not scheduled tray, rotation, session sheet with an exercise picker of 70 exercises), a plan review with a score out of 100, six dose gauges, suggestions with apply and undo, a printable report, gym mode with per-set recording, a Progress page with lift trends, guided baseline tests plus custom tests, and block review.

What the code review found, where it differs from the earlier description:

- There is one plan, one repeating week (or a rotation), a block counter, and a fixed block length of 8 weeks. There are no block, season, or multi-plan records.
- Goals are Atlas plate numbers in a list. Rank is list order. There are no targets or dates.
- Exercises have a pattern, equipment, qualities, and default sets, reps, effort, and rest. They have no muscle data.
- Prescriptions are text ("8-10 each", "2 reps left", "90 s") and have no load.
- Logged sets are already structured: load, reps, unit, set number, and time. They lack effort, duration or distance for timed work, and a session status.
- Today already exists as one of three tabs (Atlas, Plan, Today). There is no Settings screen.
- Only one of the six dose ranges cites a source (WHO 2020 for aerobic minutes). The other five are labelled as working ranges awaiting evidence review.

Tests: the original ten jsdom suites were written in chat sandboxes and never saved. One was recovered in full: `tests/legacy/t11.js`, the baseline suite, 95 checks, all passing against the current file and proven to fail against a deliberately broken copy. The other nine are lost apart from notes in `docs/research/training-atlas-jsdom-test-suites.md`. They are rebuilt at the start of Phase 1.

Saving today: everything lives in the browser's localStorage on one device, in about 19 `ta2-` keys, with manual backup and restore. Clearing browser data or switching devices loses the plan unless it was exported.

Standing product rules: plain language, honest evidence with no invented citations, no guilt or streaks, control with guardrails rather than forced opinions, and the app never depends on Claude at runtime.

## 2. Product direction

This section came out of a product brainstorm with Nico and is settled unless testing with real users says otherwise.

**Who pays, in order.** First, self-coached lifters who design their own programs. Then hybrid athletes training strength and endurance for events. Then beginners who need structure. Then coaches building plans for clients. Version 1 is designed for the first group only. The later three shape the data model now so they aren't blocked later, but they don't get features yet.

**What's worth paying for.** People pay for decisions and outcomes, not tools. Logging, exercise libraries, and plan builders are common and mostly free. The paid product is the adaptive loop: you plan, you train in gym mode, the app reads your logs, adjusts next week and next block, and explains each change against your goals. This is the model MacroFactor uses for nutrition, applied to training. The review becomes the explanation layer of that loop rather than a report card. Gym mode is its data source. The Atlas is the free front door and the cheapest way to reach people, through search.

**What makes it different.** Three things, to be protected in every phase. It adapts the program the person wrote, where most adaptive apps generate the program for them. It shows its evidence: every rule and range carries a source or an honest label. It sees the whole week, including unplanned activity and the breadth of the Atlas, where lifting-only apps do not.

**How adjustments reach the user.** Small changes (for example, adding 2.5 kg or one rep after hitting the top of a rep range) apply automatically. Bigger changes (adding or removing sets, swapping exercises, moving sessions, changing a block) are proposed with a reason and wait for approval. Every automatic change is visible in a change log, explained in plain language, and can be undone in one tap. The line between small and big is a setting with a sensible default, and the app never makes a big change silently.

**What brings people back between blocks.** Four moments, all things the user opens, never nagging: a daily Today view (this session, already adjusted from the last one); a short "next time" note after each session in gym mode; a weekly check-in (what changed this week and why); and ad hoc use, meaning logging unplanned activity for body, mind, or spirit (a walk, a yoga class, meditation, reading) and researching in the Atlas. Ad hoc activity counts in the loop, so the app knows about the long hike before it plans Monday's squats. No streaks, no guilt, and no push notifications without opt-in.

**How the later groups affect the build now.**
- Hybrid athletes: the load engine measures endurance work (time or distance by intensity) alongside lifting volume from the start, so a marathon block isn't reviewed as "low volume."
- Beginners: a guided mode later sits on the same planner and engine (starter plans, more automatic changes). Nothing is built now, but all suggestion and adjustment logic lives in the engine, not the UI.
- Coaches: plans belong to an Athlete record, not directly to the account. Today there's one athlete. This adds one field now and avoids a rewrite later.

**Riskiest assumption.** Self-coached lifters will trust the app's adjustments enough to follow them. That depends on evidence-backed rules, clear explanations, easy undo, and clean structured data. Test it early: once Phase 3's first rules work, have Nico and five to ten other self-coached lifters use it for a block and record what they accepted, undid, and ignored.

**Other assumptions to test.** People will log sets consistently enough for adaptation to work (gym mode must make logging fast). The free Atlas brings in people who later pay for the loop. Self-coached lifters will pay a subscription for this at all. Conversations with five to ten of them start during Phase 1, not after Phase 3, and include watching them use the preview.

## 3. The feedback, and the one cause behind most of it

Nico's feedback after using the current build:

1. He can plan blocks but can't see or manage the whole plan. There's no way back to the plan, goals, and similar items.
2. Baseline, and sections on surfaces outside the Atlas, aren't clearly organized.
3. The product can feel like interactive Google Docs.
4. It's unclear how things are saved.
5. The exercise library is missing many exercises.
6. All inputs are free text.
7. Plan reviews feel generic, not based on his goals, plan, or what the app knows about him.
8. He wants reusable groups, such as the warm-up he does every day.
9. Suggested workout blocks are weak and ignore the review, the existing plan, and goals.
10. It's unclear whether the exercises in each block feed the review. He likes Garmin's workout view, which shows muscles worked and volume from exercises, sets, reps, and rest. The same idea could apply across the Atlas.
11. Should his other chats on wellness, exercise, and diet inform the product?
12. Repo, knowledge base, database, hosting, and GitHub questions.
13. Open source versus a paid web app.

Items 3, 6, 7, 9, and 10 share one cause, and it's also what blocks the adaptive loop. The app stores most of what a person enters as text, so it can't count anything. It can't sum sets per muscle, see that a goal has no matching work, write a review about your actual Tuesday session, or adjust next week from what you logged. Once each exercise is a record that knows its muscles, pattern, and equipment, and each prescription and log holds real numbers (sets, reps or time, load, effort, rest), all of those become calculations on data the app already has. That's why the order below puts the data model first.

## 4. Decisions already made

These are settled unless the code shows a real problem.

**Scope.** Plan all three phases now and build them in order: Foundation, Planner surfaces, Intelligence and adaptation. Only Phase 1 gets an implementation plan now. Plans for Phases 2 and 3 are written when each starts.

**Saving.** Local-first, built so sync can be added later. Data stays in the browser (IndexedDB) and the app works offline. Every record has a stable ID, created and updated timestamps, and a soft-delete flag, so a sync service can be added without reshaping the data. All reads and writes go through one storage module. Accounts and sync come later, with payments.

**Open source stance.** The Atlas content and exercise library are open data under an open license. The planner, gym mode, review, adaptation, and the rest of the app stay closed and paid. For now, one private repo holds everything, with the open data in its own `data/` folder and its own license file, so it can move to a public repo at launch with little effort.

**Hosting.** A private GitHub repo (free) deployed to Cloudflare Pages (free). The terms of both free plans, including build and bandwidth limits, are checked at setup time before deploys are configured.

**Wellness and diet threads.** Use them as input for product requirements, not as data inside the app. The two files from the claude.ai Project (`believe-notes.html` and `Daily_Health_Reference_Fridge_Sheet.html`) are in `docs/research/`. Diet features are out of scope for these three phases.

**Design principles, from the review.** The planner should feel personal, tailored, intuitive, adaptable, flexible, and customizable. In practice: the app uses the person's own goals, history, equipment, and choices in what it shows; it never shows a generic line it cannot tie to their data; every default can be changed; nothing is blocked; and a change can apply once or everywhere.

## 5. Architecture

Plain JavaScript modules, the existing design system CSS and tokens, and Vite as the build tool. No UI framework: nothing in the code points to one, and the design system is vanilla CSS and JS.

Layout:

```
/
  src/
    app/          planner, today, gym mode, review, progress, settings (closed)
    atlas/        Atlas views (closed code, open content)
    engine/       pure logic: load, review, adaptation, suggestions (no DOM, fully unit tested)
    storage/      the one storage module: IndexedDB, migrations, backup
  data/           open data: atlas entries, exercise library, muscle list; own LICENSE
  design-system/  tokens, bundle.css, bundle.js, component docs
  tests/          legacy-style jsdom suites plus new engine and storage tests
  docs/           specs, plans, research, decisions
```

**How the file is split.** Peel it apart in place. Move the whole script into the Vite project unchanged as one legacy module and confirm every test passes. Then lift pieces out one at a time: data files first, then pure logic into `engine/`, then storage, then each screen. Tests stay green after every lift. A one-step rewrite and a parallel new app were both considered and rejected: the first leaves nothing working for a long stretch, and the second means maintaining two apps.

**Rendering stays as it is.** Screens are built as HTML strings and re-rendered, with one click listener reading `data-act`. The single large click handler is broken into one action table per screen. Nothing else about rendering changes.

**Engine purity.** `engine/` holds pure functions that take plan, goal, preference, library, and log data as arguments and return results. No DOM access, no storage calls, and no globals. The current review and plan builders read globals in places, and removing that is the main code change in the split. This lets a server, a coach view, or an AI helper reuse the engine later.

**Storage.** The app reads saved data synchronously while drawing screens, and IndexedDB cannot do that. So the storage module loads everything into memory once at startup. Screens read from memory. Every write updates memory and queues a save to IndexedDB. Details:

- The "Saved" indicator reports when the queue has flushed, with the time.
- Gym mode writes are immediate, with no batching, and are flushed again whenever the app goes to the background.
- When one tab writes, it signals other open tabs to reload their data, so a stale tab cannot save over a newer one.
- The module asks the browser for persistent storage.
- If IndexedDB is unavailable, the app runs from memory and says so plainly, as it does today.

**Tests.** Two layers. The legacy-style suites load one HTML file and reach into page globals, so the build also produces a single inlined HTML file with a small shim exposing those names. That file is internal, for tests only, and is never shipped to users. New `engine/` and `storage/` tests use Vitest with a stand-in for IndexedDB. When storage moves, the legacy-style suites can still seed old-format localStorage, which exercises the migration. Only their read-back helpers change.

**Offline.** An installable web app (a PWA), so gym mode and Today work with no signal. The three fonts (Shippori Mincho, Hanken Grotesk, DM Mono) are bundled in the repo once their licenses are confirmed, since they load from Google's servers today.

**Migration.** On first run, read the old localStorage data, and on import read old backup files, and convert both into the new model. Tests use real old-format data, including Nico's own exported backup. Nobody should lose a plan in the move.

## 6. Data model

**Every record** has id, createdAt, updatedAt, and deleted. The store has a schemaVersion. New ids are generated to be unique across devices. Ids on migrated records are kept as they are.

| Record | What it holds | Where it comes from today |
| --- | --- | --- |
| Athlete | The person a plan is for. Units, theme, days and minutes asked for, effort display, small-change setting, available load increments, test settings (height, leg, route, sound) | About ten separate `ta2-` settings |
| Plan | Name, the sealed Atlas plates, schedule mode (fixed days or rotation), current season and block | `ta2-draft-plan` plus parts of the practice plan |
| Season | A stretch of time with its own ranked goals and event dates. Belongs to a plan | New. One is created by the migration |
| Goal | Atlas plate, rank, optional target (a baseline test and a value), optional date. Belongs to a season | Order of goal plates in the draft list |
| Block | Number, start date, length in weeks, the base week layout (days, tray, rotation order). Belongs to a season | The block counter and the fixed 8 weeks |
| Session | Name, type, difficulty, minutes, notes, six sections holding prescriptions and group uses | Sessions, nearly as they are |
| Prescription | Exercise, sets, a target (reps, time, or distance, as a low and high number), per-side flag, load and unit, effort, rest in seconds, tempo (optional), progression rule and increment (optional), notes, optional per-week overrides | Text fields that need parsing |
| Group | A named, ordered list of prescriptions, such as "Daily warm-up" | New |
| Session log | Date, block, duration, status (completed, partial, skipped), and each set with reps, load, unit, time or distance, effort, and a copy of what was prescribed at the time | The log list inside the plan |
| Custom exercise | Name, muscles, pattern, equipment | Name only today |
| Test entry, custom test | As they are now | `ta2-tests` |
| Ad hoc activity | Unplanned activity for body, mind, or spirit: type (linked to an Atlas entry where possible), duration, intensity, notes | New |
| Adjustment | Rule id, target, before, after, reason in plain language, small or big, auto-applied or proposed, status (applied, accepted, rejected, undone) | New |

The exercise library and the muscle list are fixed files in `data/`, not saved records.

**Hierarchy.** Athlete has Plans. A Plan has Seasons. A Season holds the ranked Goals and has Blocks. A Block has one base week layout of Sessions. A Session has six Sections (warm-up through cooldown) holding Prescriptions and Group uses.

**Why Season is its own record.** Goals change, and history should remember what they were. With goals on the plan, changing them overwrites the old ones, and a review of a past block has nothing to explain it against. It also fits hybrid athletes, whose seasons are built around event dates. In Phase 1 there is exactly one season and no screen for managing seasons.

**Weeks.** A block has one base week. A prescription can carry optional per-week overrides (for example, week 4 at 3 sets instead of 5), which is how a deload or a wave is planned. Nothing extra is stored unless an override is used.

**Prescriptions live inside their session record**, each with its own id so an Adjustment can point at one. A session is saved and, later, synced as a unit. Known limit: if two devices edit the same session at once after sync exists, the later save wins.

**Logs are their own store**, outside the plan. Rebuilding or restoring a plan can never touch history. Each logged set carries a copy of its target at the time, so "what you did against the plan" compares against what was prescribed that day, not today's numbers.

**Exercise.** id, name, aliases, primary muscles, secondary muscles, movement pattern, equipment, unilateral or bilateral, measured by (reps, time, distance), endurance type if any, links to Atlas entries, source dataset, and license. Ids are our own and permanent. The current 70 ids are kept because existing logs are keyed to them. A duplicate from an imported dataset maps onto the existing id through the alias list. Dataset ids are recorded only as a source reference.

**Muscle.** A fixed list of about 15 to 20 groups a person recognizes, with a mapping from any finer-grained dataset.

**Custom exercises.** The migration turns each distinct name a person typed into a custom exercise and re-points old logs to it. Until it has muscles and a pattern, the engine leaves it out of the counts and says so.

**Effort.** One stored value, shown as three one-word chips: Easy, Hard, Max. For lifts these mean several reps left, one or two left, and none left. Cardio and timed work use the same three words. A setting switches the display to RPE for lifters who prefer it. Recording effort is optional on every set.

**Groups are linked.** Editing a group updates every session that uses it. Any single use can be detached to become its own copy. Past logs never change.

**Units.** Load is stored with the unit it was entered in and is never converted in storage. Values in different units are not compared.

**Migration safety.** Text like "8-12 each" or "90 s" parses into numbers. Where something a person typed does not parse, the original text is kept on the prescription and shown as written, with a quiet prompt to set a number. Nothing is guessed. A full copy of the old localStorage data is kept untouched inside the new store, so a migration can be rerun.

**Undo.** The 30-step undo stays, limited to plan editing (plan, season, block, sessions). Deleting a session sets its deleted flag. Logs and test results are never part of undo.

**Backup.** A version 2 format holds all records. Import still accepts version 1 files and runs them through the same migration. A backup kept inside the same browser does not protect against the browser clearing its storage. The real protections are installing the app, persistent storage, and an exported file, and the "Where your data lives" note says this plainly.

## 7. Phase 1: Foundation

Goal: the same app on a sound base, with a much larger exercise library, saving the user can see, and structured data everywhere the loop will need it.

In order:

1. **Repo and deploy.** Vite build, CI running the tests on each push (GitHub Actions), and a Cloudflare Pages preview. Check both free-plan terms first.
2. **Rebuild the missing test suites** against the current single file, one area at a time, starting with gym mode and backup because those protect logged data. Areas: backup and restore, gym session resume and timers, the week board and session sheet, undo, the plan review, goal ranking, rotation, block review, gym mode logging and the session summary, and the Progress page. Each suite is proven to fail against a deliberately broken copy of the app.
3. **Move the app into the build unchanged**, with every suite passing against the built single file.
4. **Peel it apart** into the layout in section 5: data files, then `engine/`, then each screen. No behavior changes.
5. **Storage module** as described in section 5, with export in the new format, import of old backups, and the "Saved" state.
6. **New data model and migration**, tested against real old-format data including Nico's own backup. Season, Group, Ad hoc activity, Adjustment, and per-week overrides exist in the data from here on, so the migration happens once. Their screens come in Phases 2 and 3.
7. **Exercise library.** Research open exercise datasets, check each license, and import the best fit into `data/`. Candidates to check, none verified yet: free-exercise-db (GitHub, yuhonas), the wger exercise database, and ExerciseDB. Reject any dataset whose license conflicts with the open-data plan or blocks commercial use. Map muscles onto the Muscle list. Keep the current 70 exercises and merge duplicates through aliases.
8. **Structured inputs.** Steppers for sets and reps, unit-aware load, the Easy, Hard, Max chips, rest, time, and an exercise picker with search and filters. Text stays only for notes and custom exercise names. A custom exercise asks for its muscles and pattern.
9. **Gym mode.** Prescribed load prefills, the effort chip is preselected from the prescription, timed sets record their duration, and sessions get a status. One-tap logging mostly exists already and must stay one tap.
10. **A minimal Settings screen**: units, theme, effort display, and your data, with a short "Where your data lives" note in plain language.
11. **Offline.** Installable app and bundled fonts.
12. **Preview deploy and a phone checklist for Nico.**

The plan review keeps its current behavior in this phase. It reads the new structured data but gives the same scores. Its rewrite is Phase 3.

Alongside the build, conversations with five to ten self-coached lifters begin.

Cost-check stops before starting: the test rebuild (step 2), the peel (step 4), and the library research and import (step 7). Step 7 also stops for any unclear license.

Done when: the rebuilt suites and the 95 baseline checks pass, Nico's real backup migrates with nothing lost, the library has several hundred licensed exercises with muscle data, no planner field that holds a number or a choice is free text, logging a set that went to plan takes one tap, and the preview works offline on a phone.

## 8. Phase 2: Planner surfaces

Goal: you can see and manage the whole plan, every surface has clear sections, the plan shows what it works from day one, and there's a reason to open the app on days you don't plan.

The three tabs stay: Atlas, Plan, Today. The Plan tab opens the new Plan overview. The week board, goals, baseline, review, and groups sit one level under it, each with a way back.

In order:

1. **Screen map.** Map every surface and the routes between them, and agree it with Nico before building.
2. **Plan overview** (the planner's home): the season and ranked goals, the block timeline, this week, baseline status with next test due, and the latest review. Everything links to its editor, and every editor links back.
3. **Goals and Baseline as sections of the overview**, each with its own edit view, not separate tabs.
4. **Load engine** (in `engine/`): for any session, week, or block, compute working sets per muscle, with primary muscles counting as a full set and secondary muscles as a partial set. The partial-set weight is a modelling choice: cite a source if one is verified, or label it plainly as a convention. Also compute movement pattern balance, weekly frequency per muscle, and endurance load (time or distance by intensity). It works from the plan alone, so it gives value before any logs exist. Ad hoc activity and logs feed it as they arrive.
5. **Body map**: a front and back body in the design system's ink style, shaded by weekly sets per muscle, with a tap to see which exercises contribute. It appears on session, week, and block views, and in gym mode's session summary. Draw it in-house from an openly licensed anatomical outline, or use an openly licensed asset after checking the license.
6. **Today**: add a rest-day state and a quick log of an ad hoc activity. It keeps everything it does now. In this phase it shows the plan as written.
7. **Ad hoc logging** from Today or from any Atlas entry ("I did this").
8. **Atlas hooks**: from any entry, add to plan, add to a session, or log as done, each in one tap.
9. **Per-week changes on the week board**: a week picker for the block, and a choice of "this week only" or "every week" when editing a prescription.
10. **Reusable groups**: create a group from selected rows or from scratch, keep a Groups library, add a group to any session section in one tap, linked with detach.
11. **Start a new season** from the overview: new ranked goals and dates, with the old season and its blocks kept as history.
12. **Section component**: one shared component for sectioned pages outside the Atlas (heading, short plain description, content, actions). Apply it to Baseline, Progress, Review, Settings, Today, and the overview. Add it to the design system with a component card.
13. **Instrument feel**: add the dial motion and seals the design system already describes, where they help, so the planner feels like a tool you operate.

Cost-check stop before starting: the body map asset search.

Done when: from any screen you can reach the whole plan in one tap, goals and baseline are editable from the overview, Today opens straight into the day's session, a warm-up group can be made once and added to seven sessions quickly, an Atlas entry can be logged or added to the plan in one tap, every non-Atlas surface uses the section component, the body map matches a hand count on a test plan, a deload week can be set in a block, and a new season can be started without losing the old one.

## 9. Phase 3: Intelligence and adaptation

Goal: the app reads what you did, adjusts what comes next, and explains why in terms of your goals. This is the paid core.

Principles for this phase:

- Rules lean on what was counted: logged reps, load, and status. The effort chip sharpens a decision when present. A rule that needs data it lacks does nothing and says so.
- Rules respect planned weeks. A week carrying a per-week override, such as a deload, is not a failed week. Rules skip it and never progress off it.
- When more than one rule applies to a prescription after a session, a fixed priority order picks one. There is at most one adjustment per prescription per session.
- Every rule and range shows a verified source or a plain label ("convention" or "working range, not yet reviewed"). Nothing is invented.

In order:

1. **Target ranges**: tie weekly ranges to goals. Look up and verify a source for each range and record the citation. Where none is confirmed, the UI says so.
2. **Adaptation rules**: start with a small set of established coaching rules, each with a plain-language explanation. Double progression (add reps up to the top of the range, then add load and return to the bottom), load changes informed by reported effort, repeating or reducing a prescription after a missed or failed session, and stall handling (after repeated failed progressions, propose a reduction). Each rule produces Adjustment records.
3. **Small and big changes.** Default line: load up or down by one of the person's own increments, and plus or minus one rep within the range they set, apply automatically. Everything else is proposed: sets, exercise swaps, moving sessions, block changes. The line is a setting.
4. **Your own increments and rules.** The athlete record holds the real load steps available (plates, dumbbell jumps). The progression rule and increment can be chosen per exercise, or turned off.
5. **Change log and undo**: every automatic change is listed with its reason and can be undone in one tap. Proposed changes can be accepted, rejected, or accepted all at once for the week. If the person hand-edited a prescription after the app adjusted it, their edit wins: undo shows both values and asks, and never silently overwrites.
6. **Learning from choices**: the app uses what the person accepts, undoes, and rejects. If they undo a kind of change repeatedly, it stops proposing that kind and says why.
7. **Preview before accepting**: a proposed change shows its effect first, with the week's body map and totals before and after. This reuses the existing approach of applying a change to a copy of the plan.
8. **Swap in gym mode**: replace an exercise mid-session, for today only or from now on, with history kept for both.
9. **Post-session note**: after gym mode, a short "next time" note showing what changes and why.
10. **Weekly check-in**: what you did against what was prescribed that day, what the app changed and why, what it proposes, and the body map for the week.
11. **Review rewrite**: every finding points to something specific (a goal, block, session, exercise, baseline result, log, or adjustment), ranked by goal importance. It never says anything generic it can't tie to the data. It explains the loop's reasoning over the block. Findings lead. The 0 to 100 score and gauges stay below them, still labelled as working heuristics.
12. **Patterns you cannot see yourself**: for example, a session that keeps getting skipped on the same day, with a proposal to move it. Each pattern states how many times it was seen, and none is claimed from too little data.
13. **Suggestions rewrite**: each suggestion comes from a review finding and is a concrete edit. The suggested-block builder starts from the current plan, goals, logs, and review, not a blank template.
14. **Atlas extension**: link Atlas entries to muscles, qualities, and energy systems so the body map can show what a training type works. Start with entries where the mapping is clear.
15. **Trust test**: run a block with Nico and, if possible, five to ten other self-coached lifters. With no server, testers tap "export change log" and send a file containing adjustments and their outcomes only. Use it to see what was accepted, undone, and ignored, and adjust the rules and the default line.

Cost-check stop before starting: the evidence lookup for ranges and rules (items 1 and 2).

Done when: logging a session changes the next one in a way you can see and undo, the weekly check-in and review name the user's goals and sessions in every finding, each suggestion traces to a finding, every range and rule shows a verified source or a plain label, a deload week passes through a block without triggering an adjustment, and the trust test has run for one block.

## 10. Decisions from the review with Nico (2026-09-30)

The five open questions, answered:

1. **Reusable groups**: linked, with detach on any single use.
2. **Single-file build**: internal only. It is built for the tests and never offered to users.
3. **Goals and baseline**: sections of the Plan overview, not their own tabs.
4. **Effort scale**: three one-word chips, Easy, Hard, Max, preselected from the prescription so a set that went to plan needs no extra tap. RPE is an optional display. A numeric "reps left" scale was rejected because it is hard to judge mid-session, and the rules lean on counted reps and load instead.
5. **Small versus big changes**: load by one of your own increments and plus or minus one rep are automatic. Everything else asks.

Other decisions:

- The nine lost test suites are all rebuilt before the file is split.
- Season is its own record.
- Per-week overrides are in the data model from Phase 1, with their screen in Phase 2.
- The load engine and body map move from Phase 3 to Phase 2.
- Phase 3 gains: learning from accept and undo, own increments and per-exercise rules, stall handling, swap in gym mode, preview before accepting, and patterns.
- Lifter conversations start during Phase 1.

Things still to verify, not yet checked:

- GitHub's and Cloudflare Pages' current free-plan terms.
- The license of every exercise dataset, the body map asset, and the three fonts.
- How browsers, Safari on iPhone in particular, clear site storage for apps that are not installed.
- The research on how accurately people judge reps left, before any claim about it appears in the app.
- A source for each dose range and each adaptation rule.

Needed from Nico: an export of his own backup from the current app, for the migration tests.

## 11. Out of scope for these phases

Accounts, sync, and payments (the data model is ready for them). Guided mode for beginners and multi-athlete views for coaches (the data model is ready for both). Bring-your-own AI, which should call `engine/` rather than replace it. Health platform integrations (Garmin, Apple Health, Google Health), which would feed the same log and ad hoc activity records later. Diet features. A downloadable single-file version of the app.

## 12. Working rules for the build

1. Show Nico each phase working on his phone before starting the next.
2. Keep all tests passing and add tests for every new engine function, storage function, and adaptation rule. Use test-driven development for everything in `engine/` and `storage/`.
3. All user-facing copy follows the voice guide: plain words, no em dashes, no guilt, no streaks.
4. Verify every dataset and asset license before importing and record it in `data/LICENSES.md`. If a license is unclear, ask Nico.
5. No invented facts, ranges, rules, or citations. When evidence is missing, the UI says so.
6. Before any step that will use a lot of usage (large imports, many web lookups, big rewrites, long agent runs), stop, explain the cost, and propose the cheapest way to do the full job.
7. UI and UX quality is checked, not assumed. Each screen is reviewed against the design system before it is built. Each phase ends with a check of tap-target sizes, contrast in both themes, keyboard and screen reader use, and speed on a mid-range phone. Anything that could belong to any fitness app gets reworked.
8. Every screen is responsive and easy to use on both phone and desktop. Each is designed for the phone first, then laid out for the design system's other two widths (tablet from 760px, desktop from 1200px), and checked at all three before a phase is called done. Gym mode and Today are tuned for one-handed phone use. Planning screens (the overview, week board, session sheet, review) make real use of desktop width and work fully by keyboard and mouse, with drag and drop as an extra and never the only way.
