# Product: lifecycle and the adaptive front door

The Atlas is the hook and is free. Planning and gym mode are paid. Most strangers will not arrive at the home screen: they arrive at a single entry from a search or a shared link. Design every stage for what that person is doing at that moment.

## The front door changes with the user's state

| State | Opens to | Why |
| --- | --- | --- |
| Arrived by a link | That entry, with a quiet path into the Atlas | The entry page is the real front door for strangers. It must be the best screen in the product. |
| First visit, no plan | Plan start: describe what you want, answer a few questions, or start from scratch. Start from scratch opens the plan gate with blank-plan copy, then creates an empty plan and opens the week board. | Lets people who know what they want skip browsing, and lets people who want full control build the whole week by hand. The Atlas is always one tap away in the nav. |
| Has a plan | Today: next session, one tap into gym mode | They came to train, not to browse. |
| Mid-session | Gym mode | Never make someone navigate while holding a barbell. |
| Back after two or more weeks away | Today, with a lighter version of the next session ready | No guilt, no streaks, no "you missed 12 workouts". Start where you are. |

## Lifecycle

1. **Stranger.** Reads one entry. Needs: a clear definition, honest evidence, how to start, and one obvious way to explore more.
2. **First session.** Browses the Atlas through a lens. Aha moment: seeing the whole territory and what fits them.
3. **First plan.** Builds a draft plan without an account, by describing it, answering a few questions, or adding plates from the Atlas (see Plan start). The seal marks each one. Saving the plan or starting a session asks for an account and payment (see Plan gate).
4. **Practice.** Mostly Today and gym mode. The Atlas becomes look-up.
5. **Re-plan.** At the end of each training block (4 to 12 weeks), Today invites a review: what worked, and what to try next. This reopens the Atlas with the current plan sealed, and offers Plan start again for anyone who would rather describe or answer questions. This is the second hook; treat it as a core flow, not a notification.
6. **Teach.** Any entry or plan can be shared as a clean link. Shared links land on the entry page for the recipient.

## The Atlas at 150 to 400 entries

- Desktop and tablet: four columns, one per question, with sticky question headers. Inside each column, entries group by category. Each category shows up to six plates and a "Show all" control.
- Phone: the four questions become tabs. Categories stack below, two plates per row.
- Search sits above everything. Matching plates stay in place and the rest fade to 28 percent. Nothing reshuffles.
- Lenses (goals) highlight fitting plates with the quiet suggested mark. Lenses are built from the Why entries.
- Plate numbers are permanent addresses. New entries take the next free number within their question's range: What 001 to 099, How 100 to 199, Why 200 to 249, Where 250 to 399 (adjust to the real catalog before launch, then freeze).

## Plan start

Three ways to begin. Describe it in a sentence or two, or answer a few questions, and either builds a draft of sealed plates that becomes a suggested week when saved. Start from scratch is different: it creates a blank plan with no plates and no sessions, and opens the week board so the person builds every session by hand. It goes through the plan gate first (see PlanGate) and never sends anyone to the Atlas, because someone who picks it has already decided how they want to work. Describe and questions add to an existing draft; they never replace it.

Plan start is never a one-time screen. It opens on a first visit and stays reachable from the empty Plan tab, the draft plan screen, the empty Today screen, block review, and its own `#start` route. Choosing an option, adding a plate, or using the nav must not remove every way back to it. This was a real bug in the first build: the screen showed once and then could not be found again.

Days a week and minutes a session from describe or questions set how many sessions the week board schedules and how long each runs. Without them the week defaults to 3 sessions of 40 minutes. See the PlanStart component.

## Planner workspace

Suggesting a plan is a fast start, not the finished plan. After someone saves, the week board is fully theirs: open any session, rename it, change its type, difficulty, day, and length, and add, remove, reorder, and edit exercises. Add an empty session or a suggested one, duplicate one, delete one, and undo up to 30 steps. Sessions without a day wait in Not scheduled.

The exercise picker draws on the exercise library, filtered by the session section and by the equipment in the plan, and always lets someone name their own. Guardrails are notes that say what is true and let the person decide: an empty session, no warm-up, equipment outside the plan, hard sessions on neighboring days. They never block an action. This follows a stated goal: give control with guardrails, and do not force an opinion.

Two ways to run the plan, switched on the week board: Fixed days, or Rotation, where sessions form an ordered cycle and the next one is always waiting on Today, whatever the weekday. See WeekBoard.

Goals are ranked, up to five, and rank drives everything: the mix of sessions in the starter week, the focus of the strength and mobility sessions, the review's goal coverage, and the rebuild at block review. Ranking is chosen in step 1 of "Answer a few questions," and the up and down arrows on the draft plan screen and the review page change it later. See GoalRanking.

Block review protects the person's work: the default is Keep my sessions, and rebuilding from plates saves the old week so it can be restored. History is never deleted. See BlockReview.

## Plan review

The review answers "will this week do what I want?" on paper. It gives a score out of 100 in four visible parts (goal coverage, weekly dose, balance and recovery, fit with your life), six dose gauges, ranked suggestions that can be applied or dismissed, expected results with timelines and confidence labels, an overall confidence rating, and a plain statement of what it cannot see. The same page prints as a report. See the PlanReview component.

Rules that must not be dropped: evidence strength never lowers the score; a part that lacks its input (no answers about days or minutes) is left out, not guessed; every range names its source or says it still needs review; nothing is blocked, and every suggestion can be undone or dismissed; the page never presents itself as medical advice.

Known limits: in a rotation, the review scales the cycle by workouts per week, and flags two hard sessions in a row only when someone trains four or more days a week. The scoring weights and the quality-coverage rule are working heuristics, not research findings. All dose ranges except the WHO aerobic guideline still need the human evidence review before launch.

## Progress

Progress proves value by showing a person their own change, and nothing else. It comes from two sources: the sets they log in gym mode (top set per exercise over time, with no extra testing) and optional baseline tests they choose to measure. See ProgressPage and BlockReview.

The rules are the product's honesty rules applied to change. Numbers are shown side by side and subtracted plainly ("8 to 15 (+7)"). Nothing is scored, graded, colored, or called better or worse. There are no streaks, no adherence percentages, and no missed-workout counts. Units are never mixed in a subtraction. Only real logged numbers appear, and a blank stays a blank.

Baseline tests are guided, not just logged. The battery is resting heart rate (optional), a one-leg stance (10-second hold, then timed), a 30-second chair stand, paced push-ups (a 2-minute timer with an on-screen Down and Up cue), a 12-minute walk or run, and waist-to-height ratio (optional). Each has plain steps, a verified link to see it done, a safety line, and a timer or calculator. Results set starting levels in the plan (push-up version and reps, sit-to-stands before squats, balance work in warm-ups, walking or running for easy cardio). Only two health lines appear, both from published research or guidance: the 10-second one-leg hold and waist under half your height. Plank and sit-and-reach remain as optional extras, and one-rep-max testing is left out on purpose. See BaselineTests.

Block review opens on this evidence for the block that just ended. Tests are stored apart from plans, so a new block, a rebuild, or a restore of a plan never erases them, and they are included in backups.

Not built yet: connecting measurements from health apps and wearables, and any inference from the data (trends beyond first-to-latest, estimates, or suggestions). Both need an architecture decision first.

## Your data and backups

The app is one file with no account, so a plan lives only in the browser on one device. Never let anyone lose it silently.

- Every main screen carries one quiet line: "Saved on this device. Back up or restore." It is a link, not a nag: no badges, no reminders, no guilt.
- The Your data sheet offers Download backup, Copy as text (for browsers that block downloads), Restore from text, and Restore from file. Restoring replaces what is on the device and always asks once first.
- Restore validates before it writes: it must be a Training Atlas backup, known keys only, and the plan must have the right shape. A bad file changes nothing.
- If the browser refuses to store anything, the app keeps working in memory for the session, says so plainly, and still lets the person copy a backup.
- Only restore backups this app made. Restoring a hand-edited file can break screens.

## Coverage

Coverage is a Planner concern, not an Atlas one. Show it as the ensō coverage ring on Today and in the plan summary: one percentage, split by the four questions. Suggested plates in the Atlas are the only gap signal. The suggestion logic needs a mapping from goals (Why) to capacities and methods (What, How). Confirm this mapping exists in the data before building suggestions.

## Plan gate (free to paid)

Browsing, reading entries, lenses, sharing, and building a draft plan are free and need no account. The gate appears when someone saves a plan, schedules it on the week board, or starts gym mode. The gate is a calm bottom sheet that shows their own draft plan (sealed plates) and one commit button. No countdowns, no fake discounts, no feature comparison walls.

## Gym mode

Gym mode is a fixed dark instrument view: `gym-ground`, `gym-text`, and `gym-muted`, which hold the same value in both themes. It does not follow the app's light or dark setting. This is deliberate: if it swapped `ink`/`paper` the way an inverted mode normally would, it would turn bright white on a phone set to dark mode, which is wrong for a gym at night. Use the gym tokens for every gym mode surface, never `ink`, `paper`, or `ink-muted` directly.

A session in progress survives a reload, a phone lock, or a closed tab for up to 8 hours, and reopening the app goes straight back to the same exercise and set (a shared entry link still wins). Timers run from timestamps, not from counting ticks, so a locked phone cannot freeze the session clock or the rest timer, and the screen wake lock is requested again whenever the app becomes visible. There is always a way out: "Leave session" offers Log it and finish, Discard it, or Keep going. Never trap someone in a session.

One exercise at a time: name, set count, load and reps in `data-hero`, rest timer with a seal-colored meter, one 64px commit button (Set done), and a small Edit. Keep the screen awake. Everything is reachable with one thumb.

Gym mode records what was done, one set at a time. Each set has a load and reps, shown in large steppers (minus and plus) and typeable, with the unit (pounds or kilograms) one tap away and remembered. The numbers are prefilled: from last time's matching set when the exercise was done before, otherwise from the prescription (reps only, load blank). Each new set starts from the numbers just logged. Timed exercises have no boxes and are logged as done. Undo last set is always one tap away, on the set screen and the rest screen. After the final set the screen says "That is the session," shows the last set, and offers Undo last set and Finish session, so a slip on the last set can be fixed before it is written. Nothing is logged until Finish. Logged sets, the numbers in the boxes, and the review screen all survive a reload.

The session summary follows Finish: "Session logged." with the session name, minutes, and set and exercise counts, then each exercise with its sets and, when the exercise was done before, "Last time" beneath it. The wording is neutral. No verdicts, no records, no arrows, no color for better or worse, and no streaks. Just the numbers, side by side. The summary reads from the log, so it works after the session is renamed or deleted. Leaving early with no sets logged goes straight back to Today, with no empty summary.

## Evidence

Every rating shows the ensō, the word for the level (Anecdotal, Emerging, Moderate, Strong, Very strong), one line on why, one line on what would change it, the number of sources, and the date it was last reviewed. Map the app's current evidence scale onto these five levels; if it is not 1 to 5, keep the ring and change the fill steps. Ratings should be reviewed by a qualified human before public launch.

## Open items

- Watch card is a draft and needs its own iteration.
- Suggestion logic depends on a goals-to-capacities mapping in the data.
- Evidence sourcing and review process need an owner.
- A small user test of the front door, plan start, planner workspace, and plan gate is parked until after the first build.
- The describe parser matches phrases to plate names. It needs wider phrase coverage as the catalog grows toward 150 to 400 entries.
