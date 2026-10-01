# Training Atlas

Training Atlas is a calm, honest map of every way to train, which turns into your plan and then runs with you in the gym. This design system is the single source of truth for how it looks, moves, and speaks. Build sessions read this file first, then the component cards, then `tokens.json`.

## The idea in one paragraph

Three influences, in this order. **Quiet dojo:** space, restraint, one thing at a time. **Field manual:** everything has an address (a plate number), a place in the four-question system, and a printed-matter precision. **Instrument:** numbers only where data lives, set in mono, readable at arm's length. Sport-brand energy (neon, all caps, "beast mode") is out. If a screen could belong to any fitness app, it is wrong.

## The four questions

Every entry in the Atlas answers one of four questions, and each question owns a pigment:

| Question | Token | Holds |
| --- | --- | --- |
| What you train | `what` (moss) | Capacities: strength, aerobic, mobility, balance, stress regulation |
| How you train | `how` (ochre) | Methods, tools, intensity: periodization, kettlebells, Zone 2 |
| Why you train | `why` (rust) | Goals: longevity, body composition, performance, rehab |
| Where it comes from | `where` (indigo) | Traditions: powerlifting, yoga, tai chi, calisthenics |

Pigments are taxonomy only. They never mean status, success, or error. Always pair a pigment with its word; color alone never carries meaning.

## Color

Ink on paper, in both modes. The app follows the device setting: set `<html data-theme="light|dark">` from `prefers-color-scheme` and let users override in settings. Both themes are first-class; test every screen in both.

- `paper`, `paper-raised`, `paper-sunk`: the three grounds. Separate areas with `rule` hairlines, not shadows.
- `ink`, `ink-muted`: all text. Nothing lighter than `ink-muted` for text.
- `seal` (vermilion): the only loud color. It has exactly three jobs: marking what is in your plan, the single commit action on a screen (Add to plan, Start session, Set done), and the rest timer. If you want red for anything else, you are wrong.
- `danger`: destructive text only, and rare.

## Type

- **Shippori Mincho** (display): titles, entry names, question names. It carries the calm.
- **Hanken Grotesk** (text): reading, buttons, labels. Sentence case always.
- **DM Mono** (data): every number, plate numbers, prescriptions, timers.

Rules: one `display-xl` per screen at most. Body lines stay under 68 characters. Never set labels in all caps. Never accent one word of a headline with color or italics.

## Signature motifs: three, one job each

1. **Plates.** Every entry is a plate with a permanent three-digit number (`001` to `400`), shown in its question's pigment. Plates are the tiles of the Atlas table. The number is an address, like a map plate, so it never changes when entries are added.
2. **Ensō.** Evidence is always an open ensō ring, filled 1 to 5. The gap is the point: weaker evidence leaves a bigger opening. Use `TrainingAtlas.enso(score)`. Never show evidence as stars, bars, or a percentage.
3. **Hanko seal.** Adding something to your plan stamps it with the vermilion seal. The seal appears on plates, entries, and plan items that are yours. It stamps in with the dial motion once, then stays still.

A motif never appears outside its job. No decorative ensō backgrounds, no seals on marketing banners.

## Motion

- **Ink** (`--dur-ink` 600ms, `--ease-ink`): reading surfaces. Content fades in like ink settling; filtered tiles fade rather than reshuffle. No sliding, no bouncing.
- **Dial** (`--dur-dial` 200ms, `--ease-dial` with slight overshoot): planner and gym actions. Button presses, the seal stamp, set completion, drag and drop settle.
- Respect `prefers-reduced-motion`: both durations drop to near zero (already in `bundle.css`).

## Layout

- 4px spacing base (`space-1` to `space-16`). Desktop margins are generous; emptiness is part of the brand.
- Three breakpoints only: phone (below 760px), tablet (760 to 1199px), desktop (1200px and up). The old app had about twelve; collapse them to these.
- Radii: plates and seals are nearly square (`radius-sm`), controls are `radius-md`, sheets are `radius-lg`, and only lens chips are pills.
- Flat surfaces. The one shadow (`shadow-sheet`) is for bottom sheets.

## Iconography

Line icons at 1.5px stroke, 20px on a 24px grid, ink or ink-muted only. Use a single open-source set with that stroke weight (for example Tabler or Lucide at 1.5px) and do not mix sets. Icons never replace words on primary actions. No emoji anywhere in the product.

## Accessibility

- Text meets 4.5:1 on its ground in both themes; controls and focus rings meet 3:1. Every token note says what it is safe on.
- All touch targets are at least 44px; gym mode targets are at least 64px.
- The Atlas table is fully usable by keyboard and screen reader: each plate is a button whose name is its number and title, with its planned or suggested state in the label.
- Pigments always come with their question word, and planned plates are marked by shape (seal) as well as color.

## Rules for the build session

1. Replace the old palette (cream parchment, sage accent, Fraunces, Libre Franklin, IBM Plex Mono) completely. Do not blend old and new.
2. Consolidate the three old button systems (`.btn`, `.ib`, `.lnk`) into `.ta-btn` and its three variants. Consolidate all chip, pill, and tag variants into `.ta-lens` (filters) and `.ta-chip` (labels).
3. Use the token CSS variables everywhere. No hard-coded colors, sizes, or fonts.
4. Build the adaptive front door and lifecycle states described in the Product section.
5. Copy follows the Voice section. If you need text that is not specified, write it in that voice and flag it for review.
6. Sample names, numbers, and ratings in the previews are placeholders. Use the app's real data.

## Things that make it look generic (never do these)

Gradients, glassmorphism, neon, emoji, stock fitness photos, all-caps labels, cards with a colored left border, big-number-plus-gradient heroes, progress confetti, streak flames, motivational hype copy, rounded "friendly" cards everywhere, more than one accent color, and centered-everything layouts.
