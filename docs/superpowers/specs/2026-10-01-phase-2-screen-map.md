# Phase 2 screen map

Status: agreed by Nico on 2026-10-01 and built in Phase 2. ("Screen map looks right"; he noted the Atlas may gain more plates later, so nothing here or in the build assumes a count of plates.)

The three tabs stay: Atlas, Plan, Today. Every screen below is one tap from its parent and has a way back to it.

## Atlas tab

| Screen | Address | Reached from | What is new in Phase 2 |
|---|---|---|---|
| Atlas home | `#atlas` | Atlas tab | Nothing |
| Atlas entry | `#plate:N` | Atlas home | Three one-tap actions: Add to plan, Add to a session, Log it for today |

## Plan tab

| Screen | Address | Reached from | What is new in Phase 2 |
|---|---|---|---|
| Start choice and draft | `#start`, `#plan` | Plan tab, only while no plan is saved | Nothing |
| Plan overview | `#plan` | Plan tab, once a plan is saved | New. Season and ranked goals, block timeline, this week, baseline status with next test due, latest review, body map for the week |
| Week board | `#week` | Overview, "This week" | Week picker for the block. Editing a prescription asks "this week only" or "every week". A week can be marked as a deload |
| Session sheet | opens over the week board | Any session on the week board | Add a group. Body map for the session |
| Goals | `#goals` | Overview, goals section | New edit view for ranked goals and season dates |
| New season | `#season-new` | Overview, season section | New. New ranked goals and dates. The old season moves to history |
| Past seasons | `#seasons` | Overview, season section | New. Read-only list of old seasons and their blocks |
| Baseline | `#baseline` | Overview, baseline section | Moves under the overview. Back goes to the overview |
| A single test | `#test:ID` | Baseline | Nothing |
| Review | `#review` | Overview, review section | Back goes to the overview |
| Progress | `#progress` | Overview, progress link | Back goes to the overview |
| Groups | `#groups` | Overview, groups link, and the session sheet | New. Library of reusable groups. Create, edit, delete |

## Today tab

| Screen | Address | Reached from | What is new in Phase 2 |
|---|---|---|---|
| Today | `#today` | Today tab | Rest-day state. Quick log of an activity |
| Quick log | opens over Today or an Atlas entry | Today, or "Log it for today" on an Atlas entry | New |
| Gym mode | `#gym:ID` | Today, Start session | Nothing |
| Session summary | `#summary` | Gym mode, on finish | Body map for the session |

## Reached from every main screen

| Screen | Address | Reached from |
|---|---|---|
| Back up or restore | opens over the current screen | The "Saved on this device" line |
| Settings | `#settings` | The "Saved on this device" line |

## What changes for someone using the app today

1. The Plan tab opens the overview instead of the week board. The week board is one tap further, at "This week".
2. Baseline, Review, and Progress keep their addresses, but their back links go to the overview.
3. `#plan` and `#week` are the same screen today. They become two screens. The existing tests that open `#plan` expecting the week board will be updated to open `#week`, with no change to what they check.

## Choices made here that the spec does not state

1. Progress sits under the overview. The spec lists the week board, goals, baseline, review, and groups there, and does not mention Progress.
2. A deload week is set from the week board's week picker, not from a separate block editor.
3. Past seasons get their own read-only screen, so the overview stays short.
4. The body map appears on the overview for the current week, in the session sheet, and in the session summary. A block-level body map sits on the week board when "whole block" is picked in the week picker.

## Layout at the three widths

Phone: every screen is a single column. Tablet (from 760px): the overview becomes two columns. Desktop (from 1200px): the overview is three columns, and the week board shows all seven days side by side with the session sheet docked at the right instead of covering the board.
