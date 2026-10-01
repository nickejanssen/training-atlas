The progress page shows a person their own change, using only what they have logged or measured. It is reached from Today ("Your progress"), from the session summary, and from block review. Route: `#progress`.

Three sections:

1. Since you started. Sessions logged and sets logged, with the first date. Counts only. No percentages, no streaks, no "you missed."
2. Your lifts and exercises. Built automatically from logged sets, so it needs no extra testing. One row per exercise: the name, the first and latest top set ("45 lb x 11 to 55 lb x 10") with the plain change in load in muted text ("+10 lb"), the dates and number of sessions, and a small sparkline. An exercise logged once says "Logged once, on Sep 14. Do it again to see change." The top set is the heaviest set, and the most reps at that weight. Bodyweight exercises use reps. Timed exercises are not lifts and are left out.
3. Your baseline. The guided tests (see BaselineTests), each row with Start test or Retest, the latest result, the plain change, any health line, history, and a way to enter a result by hand. Plank and sit-and-reach sit under More tests; body weight and waist circumference under Body measurements.

The change on a test is plain subtraction: "8 to 15 reps (+7)". A drop shows as "(-8)". No change shows as "(no change)". Never add a verdict, a color, an arrow, or a target.

Rules that must not be dropped:

- Neutral always. Show numbers side by side and let the person judge. Never "better," "worse," "improved," "record," "on track," "behind," "great job," or a streak. Wording is checked for these.
- Different units are never subtracted. Twelve-minute distance is in miles or kilometres to match the person's unit, and entries in another unit are left out of the change, with a plain note saying so.
- Body measurements are optional and tucked away. They carry no targets, no norms, and no comparison. Say "Skip these if tracking numbers is not helpful for you."
- One-rep-max testing is deliberately not offered. Strength progress comes from the sets people already log.
- A stale test gets a soft line ("Last measured 5 weeks ago. Retest when you are ready."). It is a nudge once, in muted text, never a red badge or a reminder.
- The sparkline is one plain ink line with a text label ("Leg press top set over 3 sessions: 45 lb x 11 to 55 lb x 10"). No red or green, no fill, no axis clutter.
- Test names the person types are always escaped.

Adding a measurement opens a bottom sheet: the test's how-to, a value in the test's unit, a date (default today, never in the future), and an optional note. Bad input is refused with one plain sentence and nothing is saved. Removing an entry or deleting a custom test asks once ("Tap again").

Tests live apart from any plan, so a rebuild or a new block never touches them.
