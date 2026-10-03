# Plan overview

The planner's home. The Plan tab opens it once a plan is saved. It shows the whole plan and is one tap from every part of it.

## Sections, in order

1. **The season.** Its name, when it started, the date it aims for, and the ranked goals with their share. Actions: Edit goals. Links: Start a new season, Past seasons.
2. **Blocks.** One row per block in the season. A row of cells, one per week: filled for done, outlined for now, sunk for ahead. A deload week is a shorter cell and is also named in words.
3. **This week.** The week strip, what is next, and the way to the week board.
4. **Training load.** The body map for this week: planned, or done so far.
5. **Review.** The score and the top suggestion.
6. **Baseline.** How many tests are done and what is due.
7. **Progress.** How much is logged.
8. **Groups.** How many are saved.

## Layout

One column on a phone. Two from 760px. Three from 1200px: the plan (season, blocks), this week (week, load, review), your measures (baseline, progress, groups).

## Rules

- Every section is a Section component.
- Each section has at most one button, and it leads to that section's own screen. Every one of those screens has "Your plan" as its way back.
- Nothing on the overview is edited in place. It shows, and it leads.
- The only loud color on this screen is none: the overview has no commit action.
