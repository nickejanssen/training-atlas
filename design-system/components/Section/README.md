# Section

The one building block for every sectioned page outside the Atlas: Today, the plan overview, Baseline, Progress, Review, Settings, Goals, Groups, and Seasons.

## Parts

1. **Heading.** `title` type, sentence case. Says what the section is, not what to do.
2. **Actions** (optional). At most two buttons, to the right of the heading. On a narrow screen they wrap under it. One of them may be the page's commit action; the rest are quiet.
3. **Description** (optional). One or two plain sentences in muted small text. If a section needs more than two sentences to explain, the section is doing too much.
4. **Body.** Anything.

## Rules

- Sections are separated by a hairline rule and space, never by cards or shadows.
- A page has one `h1` (the page head) and each section has one `h2`.
- Every section is a `<section>` with an `aria-label` equal to its heading, so a screen reader can move between them.
- The description never repeats the heading.
- Use `sectionHTML()` from `src/app/section.js`. Do not hand-write the markup.

## Page head

`pageHeadHTML()` goes above the first section of any page one level under a tab. It carries the way back (a text button, at least 44px tall), an optional kicker line, the page title, and an optional lead sentence.
