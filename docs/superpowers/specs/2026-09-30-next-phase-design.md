# Training Atlas: next phase design

Status: product direction agreed in the claude.ai Project on 2026-09-30. The technical sections are a draft for Claude Code to check against the real code, section by section with Nico, before any implementation plan is written.

## 1. Where the product is today

Training Atlas is a single HTML file (`training-atlas-redesign.html`) with two halves: the Atlas, a free catalog of about 100 ways to train, and the Planner, the paid part. It follows the design system in `training-atlas-design-system.zip` (tokens, bundle CSS and JS, component cards, brand book, lifecycle spec, voice guide).

Built so far, per the build chats: intake with ranked goals, a planner workspace (blocks, week board, Not Scheduled tray, A/B/C rotation, session sheet with an exercise picker of about 70 exercises), a plan review with a score out of 100, six dose gauges, suggestions with apply and undo, a printable report, gym mode with per-set recording, a Progress page with lift trends, nine baseline tests plus custom tests, and block review. There are ten automated test suites with over 350 checks, run with Node and jsdom.

Saving today: everything lives in the browser's localStorage on one device, with manual backup and restore. Clearing browser data or switching devices loses the plan unless it was exported.

Standing product rules: plain language, honest evidence with no invented citations, no guilt or streaks, control with guardrails rather than forced opinions, and the app never depends on Claude at runtime.

## 2. Product direction

This section came out of a product brainstorm with Nico and is settled unless testing with real users says otherwise.

**Who pays, in order.** First, self-coached lifters who design their own programs. Then hybrid athletes training strength and endurance for events. Then beginners who need structure. Then coaches building plans for clients. Version 1 is designed for the first group only. The later three shape the data model now so they aren't blocked later, but they don't get features yet.

**What's worth paying for.** People pay for decisions and outcomes, not tools. Logging, exercise libraries, and plan builders are common and mostly free. The paid product is the adaptive loop: you plan, you train in gym mode, the app reads your logs, adjusts next week and next block, and explains each change against your goals. This is the model MacroFactor uses for nutrition, applied to training. The review becomes the explanation layer of that loop rather than a report card. Gym mode is its data source. The Atlas is the free front door and the cheapest way to reach people, through search.

**How adjustments reach the user.** Small changes (for example, adding 2.5 kg or one rep after hitting the top of a rep range) apply automatically. Bigger changes (adding or removing sets, swapping exercises, moving sessions, changing a block) are proposed with a reason and wait for approval. Every automatic change is visible in a change log, explained in plain language, and can be undone in one tap. The line between small and big is a setting with a sensible default, and the app never makes a big change silently.

**What brings people back between blocks.** Four moments, all things the user opens, never nagging: a daily Today view (this session, already adjusted from the last one); a short "next time" note after each session in gym mode; a weekly check-in (what changed this week and why); and ad hoc use, meaning logging unplanned activity for body, mind, or spirit (a walk, a yoga class, meditation, reading) and researching in the Atlas. Ad hoc activity counts in the loop, so the app knows about the long hike before it plans Monday's squats. No streaks, no guilt, and no push notifications without opt-in.

**How the later groups affect the build now.**
- Hybrid athletes: the load engine measures endurance work (time or distance by intensity) alongside lifting volume from the start, so a marathon block isn't reviewed as "low volume."
- Beginners: a guided mode later sits on the same planner and engine (starter plans, more automatic changes). Nothing is built now, but all suggestion and adjustment logic lives in the engine, not the UI.
- Coaches: plans belong to an Athlete record, not directly to the account. Today there's one athlete. This adds one field now and avoids a rewrite later.

**Riskiest assumption.** Self-coached lifters will trust the app's adjustments enough to follow them. That depends on evidence-backed rules, clear explanations, easy undo, and clean structured data. Test it early: once Phase 3's first rules work, have Nico and five to ten other self-coached lifters use it for a block and record what they accepted, undid, and ignored.

**Other assumptions to test.** People will log sets consistently enough for adaptation to work (gym mode must make logging fast). The free Atlas brings in people who later pay for the loop. Self-coached lifters will pay a subscription for this at all. Talking to five to ten of them before launch would test all three.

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

**Scope.** Plan all three phases now and build them in order: Foundation, Planner surfaces, Intelligence and adaptation.

**Saving.** Local-first, built so sync can be added later. Data stays in the browser (IndexedDB) and the app works offline. Every record has a stable ID, created and updated timestamps, and a soft-delete flag, so a sync service can be added without reshaping the data. All reads and writes go through one storage module. Accounts and sync come later, with payments.

**Open source stance.** The Atlas content and exercise library are open data under an open license. The planner, gym mode, review, adaptation, and the rest of the app stay closed and paid. For now, one private repo holds everything, with the open data in its own `data/` folder and its own license file, so it can move to a public repo at launch with little effort.

**Hosting.** A private GitHub repo (free) deployed to Cloudflare Pages (free). GitHub's free plan only offers Pages for public repos, and Pages for private repos requires GitHub Pro or higher. Cloudflare Pages' free plan deploys from public or private GitHub repos and allows 500 builds a month. If sync and accounts come later, Cloudflare's own server and database products let the app grow without changing hosts. Claude Code should re-check these terms, including bandwidth limits, at setup time.

**Wellness and diet threads.** Use them as input for product requirements, not as data inside the app. The two files from the claude.ai Project (`believe-notes.html` and `Daily_Health_Reference_Fridge_Sheet.html`) go into `docs/research/`. Diet features are out of scope for these three phases.

## 5. Architecture

Move from one HTML file to a small repo with modules. Keep it light: plain JavaScript modules, the existing design system CSS and tokens, and a simple build tool (Vite is the likely pick, but Claude Code should confirm it suits the existing code). No UI framework unless the existing code already points to one, since the design system is written as vanilla CSS and JS.

Proposed layout (Claude Code may adjust after reading the code):

```
/
  app/            planner, today, gym mode, review, progress, settings (closed)
  atlas/          Atlas views (closed code, open content)
  data/           open data: atlas entries, exercise library, muscle list; own LICENSE
  design-system/  tokens, bundle.css, bundle.js, component docs
  engine/         pure logic: load, review, adaptation, suggestions (no DOM, fully unit tested)
  storage/        the one storage module: IndexedDB, migrations, backup
  tests/          ported jsdom suites plus new engine tests
  docs/           specs, plans, research, decisions
```

The rule that matters most: `engine/` holds pure functions that take plan and log data and return results. No DOM access and no storage calls. That makes the review and adaptation testable and lets a server, a coach view, or an AI helper reuse them later.

**Offline.** Make it an installable web app (a PWA) so gym mode and Today work with no signal.

**Single-file build.** The original goal was a zero-setup single file. A build can still output one inlined HTML file as a secondary target if Nico wants it. Open question, see section 10.

**Migration.** On first run, read the old localStorage data and old backup files and convert them into the new model, with tests using real old-format data. Nobody should lose a plan in the move.

## 6. Data model

A starting sketch. Claude Code should reconcile it with the current code's structures.

**Athlete.** The person a plan is for. One per account for now. Holds goals, baseline results, and preferences such as the small-change threshold.

**Exercise.** id, name, aliases, primary muscles, secondary muscles, movement pattern (squat, hinge, push, pull, carry, and so on), equipment, unilateral or bilateral, measured by (reps, time, distance), endurance type if any, links to Atlas entries, source dataset, and license.

**Muscle.** A fixed list of muscle groups used by exercises, the load engine, and the body map. Keep it to what a person recognizes (about 15 to 20 groups), with a mapping from any finer-grained dataset.

**Prescription** (one exercise inside a session). exercise id, sets, reps or time or distance, load and unit, effort (shown in plain language), rest, tempo (optional), progression rule (optional), notes. All numeric fields are structured inputs, not text.

**Group** (reusable). A named, ordered list of prescriptions, such as "Daily warm-up." See section 10 for linked versus copied.

**Plan hierarchy.** Athlete has Plans. A plan contains a Season (goals, ranked, with event dates) containing Blocks containing Weeks (or a rotation) containing Sessions containing Sections (warm-up through cooldown) containing Prescriptions and Groups.

**Goals.** Ranked, each linked to Atlas qualities, with an optional target (a baseline test and a target value) and a date.

**Session log.** Actual sets against the prescription: reps, load, effort, and notes, plus completed, partial, or skipped.

**Ad hoc activity.** Unplanned activity for body, mind, or spirit: type (linked to an Atlas entry where possible), duration, intensity, and notes. It counts in the load engine and the weekly check-in.

**Adjustment.** Every change the app makes or proposes: rule id, target (prescription, session, or block), before, after, reason in plain language, small or big, auto-applied or proposed, and status (applied, accepted, rejected, or undone). This is the change log, and it's also the data for testing the riskiest assumption.

**Every record** has id, createdAt, updatedAt, and deleted. The store has a schemaVersion.

## 7. Phase 1: Foundation

Goal: the same app on a sound base, with a much larger exercise library, saving the user can see, and structured data everywhere the loop will need it.

1. Repo setup: import the current file and design system, set up the build, CI running the tests on each push (GitHub Actions), and deploy to Cloudflare Pages.
2. Split the single file into the layout above without changing behavior. The ported test suites must pass before anything else changes.
3. Storage module: IndexedDB, autosave, a visible "Saved" state with time, automatic local backups, export and import, and the localStorage migration. Add a short "Where your data lives" note in Settings in plain language.
4. Data model: add Athlete, structured prescriptions and logs, and Adjustment records, even though adaptation arrives in Phase 3, so the migration happens once.
5. Exercise library: research open exercise datasets, check each license, and import the best fit into `data/`. Candidates to check, none verified yet: free-exercise-db (GitHub, yuhonas), the wger exercise database, and ExerciseDB. Reject any dataset whose license conflicts with the open-data plan or blocks commercial use of the app. Map muscles onto the Muscle list. Keep the current 70 exercises and merge duplicates.
6. Structured inputs: replace free-text fields with inputs backed by the data model, including an exercise picker with search and filters, steppers for sets and reps, unit-aware load, effort, rest, and time. Text stays only for notes and custom exercises, and a custom exercise still asks for its muscles and pattern so it counts in the engine.
7. Gym mode logging: make recording a set as fast as possible (pre-filled from the prescription, one tap to confirm), since adaptation depends on consistent logs.

Done when: all old tests pass, the migration test passes, the library has several hundred licensed exercises with muscle data, no planner field that holds a number or a choice is free text, and logging a set in gym mode takes one tap when you hit the prescription.

## 8. Phase 2: Planner surfaces

Goal: you can see and manage the whole plan, every surface has clear sections, and there's a reason to open the app on days you don't plan.

1. Information architecture review first: map every surface and how you move between them. The current problem is that you can reach blocks but not get back to the plan and goals.
2. Plan overview page (the planner's home): the season and ranked goals, the block timeline, this week, baseline status with next test due, and the latest review. Everything links to its editor, and every editor links back.
3. Goals and baseline become sections of the Plan overview, each with its own edit view, rather than separate top-level tabs. They only make sense next to the plan they drive. Nico to confirm (section 10).
4. Today view: today's session (or rest day), ready to start in gym mode, plus quick log of an ad hoc activity. In this phase it shows the plan as written. Phase 3 adds the adjustments.
5. Ad hoc logging: log unplanned body, mind, or spirit activity from Today or from any Atlas entry ("I did this").
6. Atlas hooks: from any entry, add to plan, add to a session, or log as done. Researching in the Atlas should lead to action in one tap.
7. Section pattern: one shared component for sectioned pages outside the Atlas (heading, short plain description, content, actions), taken from the Atlas styling that works. Apply it to Baseline, Progress, Review, Settings, Today, and the Plan overview. Add it to the design system with a component card.
8. Reusable groups: create a group from selected rows or from scratch, keep a Groups library, and add a group to any session section in one tap.
9. With structured inputs from Phase 1, most of the "interactive Google Docs" feel should go. Here, add the instrument parts the design system already describes (dial motion, seals) where they help, so the planner feels like a tool you operate.

Done when: from any screen you can reach the whole plan in one tap, goals and baseline are editable from the overview, Today opens straight into the day's session, a warm-up group can be made once and added to seven sessions quickly, an Atlas entry can be logged or added to the plan in one tap, and every non-Atlas surface uses the section component.

## 9. Phase 3: Intelligence and adaptation

Goal: the app reads what you did, adjusts what comes next, and explains why in terms of your goals. This is the paid core.

1. Load engine (in `engine/`): for any session, week, or block, compute working sets per muscle, with primary muscles counting as a full set and secondary muscles as a partial set. The partial-set weight is a modelling choice: document it and cite a source if one exists, or label it plainly as a convention. Also compute movement pattern balance, weekly frequency per muscle, and endurance load (time or distance by intensity), and include ad hoc activity.
2. Body map component: a front and back body in the design system's ink style, shaded by weekly sets per muscle, with a tap to see which exercises contribute. It appears on session, week, and block views, and in gym mode's session summary. Draw it in-house from an openly licensed anatomical outline, or use an openly licensed asset after checking the license.
3. Target ranges: tie weekly ranges to goals. Use sourced ranges that already exist in the Atlas entries. Where no sourced range exists, say so in the UI rather than inventing one.
4. Adaptation rules: start with a small set of established coaching rules, each with a plain-language explanation and a source or clear label. Examples: double progression (add reps up to the top of the range, then add load and return to the bottom), load changes from reported effort, and repeating or reducing a prescription after a missed or failed session. Each rule produces Adjustment records. Small adjustments apply automatically, and big ones are proposed. When there isn't enough logged data, the rule does nothing and says so.
5. Change log and undo: every automatic change is listed with its reason and can be undone in one tap. Proposed changes can be accepted, rejected, or accepted all at once for the week.
6. Post-session note: after gym mode, a short "next time" note showing what changes and why.
7. Weekly check-in: what you did against the plan, what the app changed and why, what it proposes, and the body map for the week.
8. Review rewrite: every finding points to something specific (a goal, block, session, exercise, baseline result, log, or adjustment), ranked by goal importance. It never says anything generic it can't tie to the data. It explains the adaptive loop's reasoning over the block.
9. Suggestions rewrite: each suggestion comes from a review finding and is a concrete edit. The suggested-block builder starts from the current plan, goals, logs, and review, not a blank template.
10. Atlas extension: link Atlas entries to muscles, qualities, and energy systems so the same map idea can show what a training type works. Start with entries where the mapping is clear.
11. Trust test: run a block with Nico and, if possible, five to ten other self-coached lifters. Use the Adjustment records to see what was accepted, undone, and ignored, and adjust the rules and the small-change threshold.

Done when: logging a session changes the next one in a way you can see and undo, the weekly check-in and review name the user's goals and sessions in every finding, each suggestion traces to a finding, the body map matches a hand count on a test plan, and the trust test has run for one block.

## 10. Open questions for Nico

1. Reusable groups: should editing a group update every session that uses it (linked), or should each use be an independent copy? Recommendation: linked by default, with "detach" on any single use.
2. Keep a single-file build as a second output, or drop it now that the app is hosted?
3. Goals and baseline as sections of the Plan overview (recommended) or their own tabs?
4. Effort scale shown to users: RPE, reps in reserve, or a plain three-step scale that maps to both?
5. Default line between small and big changes: for example, load up to one standard increment and plus or minus one rep as small, and everything else as big?

## 11. Out of scope for these phases

Accounts, sync, and payments (the data model is ready for them). Guided mode for beginners and multi-athlete views for coaches (the data model is ready for both). Bring-your-own AI, which should call `engine/` rather than replace it. Health platform integrations (Garmin, Apple Health, Google Health), which would feed the same log and ad hoc activity records later. Diet features.

## 12. Working rules for the build

1. Show Nico each phase working on his phone before starting the next.
2. Keep all tests passing and add tests for every new engine function and adaptation rule.
3. All user-facing copy follows the voice guide: plain words, no em dashes, no guilt, no streaks.
4. Verify every dataset and asset license before importing and record it in `data/LICENSES.md`.
5. No invented facts, ranges, rules, or citations. When evidence is missing, the UI says so.
6. Before any step that will use a lot of usage (large imports, many web lookups, big rewrites), stop, explain the cost, and propose the cheapest way to do the full job.
