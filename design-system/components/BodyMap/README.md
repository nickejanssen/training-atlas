# Body map

A front and back figure that shows how much each muscle group is trained. It appears on the plan overview (this week), in the session sheet, on the week board (a week or the whole block), and in the session summary.

## What it is

A schematic drawn for this app from simple shapes: one region for each of the 17 muscle groups in `data/muscles.json`. It is not an anatomical drawing and it is not traced from anything.

## Rules

- **Ink only.** A worked region is filled with ink, darker for more sets. Even one set is clearly shaded, and the darkest is the most-trained muscle. There are no target ranges. An unworked region is the sunk paper tone with a hairline. No seal color, no question pigments, no red-to-green scales.
- **Shade is relative.** The darkest region is the most-trained muscle in this view. The map says how much, never "enough" or "too little". There are no target ranges on it.
- **Never alone.** The map always sits beside the list of muscles with their set counts. The list is how a keyboard or screen reader user reads the same thing. The figure itself is one labelled image.
- **Tap for detail.** Tapping a region or a list row shows which exercises feed that muscle and how much each adds.
- **Say what is not counted.** Exercises with no muscle data are listed under the map. They are never guessed.
- **Say how it is counted.** The counting rules sit behind "How this is counted", in plain words, including that the half set for a helper muscle is a convention.

## Motion

A region's shade changes with the dial motion (200ms). Nothing else moves.
