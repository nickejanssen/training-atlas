# Phase 2, Part A: Sections, routes, the plan overview, goals

> Part of [Phase 2: Planner surfaces](2026-10-01-phase-2-planner-surfaces.md). Read the index first.

**Goal of this part:** every non-Atlas page is built from one section component, the Plan tab opens a plan overview with one tap to every part of the plan, and goals are edited from the overview.

**State of the code in this part.** None of it was run during planning. Every task is test-first: write the checks, watch them fail, then make them pass. The code shown is the intended implementation, written against the files as they stand at commit `4a171ee`. Where running it shows a mistake, fix the code, not the check, unless the check contradicts the spec or the screen map.

**How screens reach data from this phase on.** New screens read and write records directly through `src/storage/` functions that take `t = { db, touch, now, newId }`, wrapped for the running app by `src/app/db.js`. Old screens keep using the `ta2-` bridge. After any direct record change, call `ctx.LS.invalidate()` so the bridge rereads (the `change()` helper does this).

---

### Task A1: The section component

**Goal:** One function builds every sectioned block outside the Atlas: heading, short plain description, content, actions.

**Files:**
- Create: `src/app/section.js`
- Create: `tests/unit/section.test.js`
- Create: `design-system/components/Section/README.md`, `design-system/components/Section/preview.html`
- Modify: `src/styles/app.css`
- Modify: `src/app/settings-page.js`
- Modify: `tests/legacy/t04-review.js`, `tests/legacy/t09-progress.js` (selector only, in Task A5)

**Acceptance Criteria:**
- [ ] `sectionHTML({ title, desc, body, actions, id, cls })` returns a `<section class="ta-section">` with an `h2`, and escapes `title` and `desc`
- [ ] `pageHeadHTML({ back, kicker, title, lead })` returns the back link, the `h1`, and the lead
- [ ] Settings is built from `sectionHTML` and `tests/legacy/t14-settings.js` still passes unchanged
- [ ] The design system has a Section card

**Verify:** `npx vitest run tests/unit/section.test.js` → 5 passed. `npm test` → ALL PASS.

**Steps:**

- [ ] **Step 1: Write the failing unit test**

Create `tests/unit/section.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { sectionHTML, pageHeadHTML } from '../../src/app/section.js';

describe('the section component', () => {
  it('has a heading, a description, a body and actions', () => {
    const h = sectionHTML({ id: 'week', title: 'This week', desc: 'Three sessions.', body: '<p>body</p>', actions: '<button>Open</button>' });
    expect(h).toMatch(/^<section class="ta-section" id="sec-week" aria-label="This week">/);
    expect(h).toContain('<h2 class="ta-title">This week</h2>');
    expect(h).toContain('<p class="ta-section__desc ta-muted ta-body-sm">Three sessions.</p>');
    expect(h).toContain('<div class="ta-section__actions no-print"><button>Open</button></div>');
    expect(h).toContain('<div class="ta-section__body"><p>body</p></div>');
  });
  it('leaves out the parts it was not given', () => {
    const h = sectionHTML({ title: 'Units', body: 'x' });
    expect(h).not.toContain('ta-section__desc');
    expect(h).not.toContain('ta-section__actions');
    expect(h).not.toContain(' id=');
  });
  it('escapes the title and the description, and trusts the body', () => {
    const h = sectionHTML({ title: 'A <b> & c', desc: '"quoted"', body: '<i>ok</i>' });
    expect(h).toContain('A &lt;b&gt; &amp; c');
    expect(h).toContain('&quot;quoted&quot;');
    expect(h).toContain('<i>ok</i>');
  });
  it('takes an extra class', () => {
    expect(sectionHTML({ title: 'Suggestions', body: '', cls: 'no-print' })).toMatch(/^<section class="ta-section no-print"/);
  });
});

describe('the page head', () => {
  it('has a way back, a title and a lead', () => {
    const h = pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, kicker: 'Block 1', title: 'Your goals', lead: 'Higher goals count more.' });
    expect(h).toContain('<button class="ta-btn ta-btn--text ta-back" data-nav="plan">Your plan</button>');
    expect(h).toContain('<h1 class="ta-display ta-page-title">Your goals</h1>');
    expect(h).toContain('Block 1');
    expect(h).toContain('Higher goals count more.');
  });
});
```

Run: `npx vitest run tests/unit/section.test.js` → FAIL, `src/app/section.js` does not exist.

- [ ] **Step 2: Write `src/app/section.js`**

```js
/* One shape for every sectioned page outside the Atlas: a heading, a short plain description, content, and actions.
   title and desc are plain text and are escaped. body and actions are HTML built by the caller. */
import { esc } from './html.js';

export function sectionHTML(o) {
  return '<section class="ta-section' + (o.cls ? ' ' + o.cls : '') + '"' + (o.id ? ' id="sec-' + o.id + '"' : '') + ' aria-label="' + esc(o.title) + '">' +
    '<div class="ta-section__head"><h2 class="ta-title">' + esc(o.title) + '</h2>' +
    (o.actions ? '<div class="ta-section__actions no-print">' + o.actions + '</div>' : '') + '</div>' +
    (o.desc ? '<p class="ta-section__desc ta-muted ta-body-sm">' + esc(o.desc) + '</p>' : '') +
    '<div class="ta-section__body">' + (o.body || '') + '</div></section>';
}

/* The top of a page one level under a tab: where you came from, what this is. */
export function pageHeadHTML(o) {
  return (o.back ? '<div class="no-print"><button class="ta-btn ta-btn--text ta-back" data-nav="' + o.back.nav + '">' + esc(o.back.label) + '</button></div>' : '') +
    (o.kicker ? '<div class="ta-muted ta-body-sm ta-page-kicker">' + esc(o.kicker) + '</div>' : '') +
    '<h1 class="ta-display ta-page-title">' + esc(o.title) + '</h1>' +
    (o.lead ? '<p class="ta-muted ta-body-sm ta-page-lead">' + esc(o.lead) + '</p>' : '');
}
```

Run: `npx vitest run tests/unit/section.test.js` → 5 passed.

- [ ] **Step 3: Add the styles**

In `src/styles/app.css`, replace these two lines:

```css
.ta-rv-sec{border-top:1px solid var(--rule);margin-top:28px;padding-top:20px}
.ta-rv-sec h2{margin:0 0 4px}
```

with:

```css
/* ============ SECTIONS (every sectioned page outside the Atlas) ============ */
.ta-section{border-top:1px solid var(--rule);margin-top:28px;padding-top:20px}
.ta-section__head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.ta-section__head h2{margin:0}
.ta-section__actions{display:flex;gap:8px;flex:none}
.ta-section__desc{margin:4px 0 0;max-width:68ch}
.ta-section__body{margin-top:12px}
.ta-section__body:empty{display:none}
.ta-back{padding:0;min-height:44px}
.ta-page-kicker{margin-top:6px}
.ta-entry h1.ta-page-title{font-size:28px;line-height:1.2;margin:6px 0 4px}
.ta-page-lead{margin:0;max-width:68ch}
```

In the `@media print` rule on the next line, change `.ta-rv-sec{break-inside:avoid}` to `.ta-section{break-inside:avoid}`.

`.ta-rv-sec` is still used by the Review and Progress pages until Task A5. Until then, keep the two old lines as well, directly under the new block. Task A5 deletes them.

- [ ] **Step 4: Build Settings from the component**

In `src/app/settings-page.js`, add the import and replace the local `section` helper:

```js
import { sectionHTML } from './section.js';
```

```js
const section = (title, desc, body) => sectionHTML({ title, desc, body });
```

The three call sites that pass a description pass plain text, so escaping does not change what is shown.

Run: `npm test` → ALL PASS (`t14-settings.js` reads text, which is unchanged).

- [ ] **Step 5: Add the design-system card**

Create `design-system/components/Section/README.md`:

```markdown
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
```

Create `design-system/components/Section/preview.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Section</title>
<link rel="stylesheet" href="../bundle.css">
<style>
.ta-section{border-top:1px solid var(--rule);margin-top:28px;padding-top:20px}
.ta-section__head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.ta-section__head h2{margin:0}
.ta-section__actions{display:flex;gap:8px;flex:none}
.ta-section__desc{margin:4px 0 0;max-width:68ch}
.ta-section__body{margin-top:12px}
</style>
</head>
<body class="ta-root" style="padding:24px;max-width:640px;margin:0 auto">
<section class="ta-section" aria-label="This week">
 <div class="ta-section__head"><h2 class="ta-title">This week</h2><div class="ta-section__actions"><button class="ta-btn">Open the week board</button></div></div>
 <p class="ta-section__desc ta-muted ta-body-sm">Three sessions on set days.</p>
 <div class="ta-section__body"><p class="ta-body-sm" style="margin:0">Today: Strength A</p></div>
</section>
<section class="ta-section" aria-label="Baseline">
 <div class="ta-section__head"><h2 class="ta-title">Baseline</h2><div class="ta-section__actions"><button class="ta-btn ta-btn--quiet">Start</button></div></div>
 <p class="ta-section__desc ta-muted ta-body-sm">Not started. Four short tests set your starting levels.</p>
 <div class="ta-section__body"></div>
</section>
</body>
</html>
```

- [ ] **Step 6: Commit**

```bash
git add src/app/section.js tests/unit/section.test.js src/styles/app.css src/app/settings-page.js design-system/components/Section
git commit -m "Section component: one shape for every sectioned page, with a design-system card"
```

---

### Task A2: Reading the plan from records

**Goal:** Pure functions that answer "what is the current season, block, week, and week of sessions" from records, and two helpers for changing a record.

**Files:**
- Create: `src/storage/plan-queries.js`
- Create: `src/app/db.js`
- Modify: `src/storage/records.js`
- Create: `tests/unit/plan-queries.test.js`

**Acceptance Criteria:**
- [ ] `currentPlan`, `currentSeason`, `currentBlock`, `seasonGoals`, `seasonBlocks`, `pastSeasons`, `blockLogs`, `blockSessions`, `blockWeek`, and `weekEntries` return what the test fixtures say
- [ ] `weekEntries` gives each session weight 1 on fixed days and `perWeek / length` in a rotation, and skips deleted sessions
- [ ] `patchRecord` stamps `updatedAt`, touches once, and does nothing when nothing changed
- [ ] `addRecord` creates a record with the four standard fields

**Verify:** `npx vitest run tests/unit/plan-queries.test.js` → all pass

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `tests/unit/plan-queries.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { emptyDb, patchRecord, addRecord } from '../../src/storage/records.js';
import { currentPlan, currentSeason, currentBlock, currentAthlete, seasonGoals, seasonBlocks, pastSeasons, blockLogs, blockSessions, blockWeek, weekEntries } from '../../src/storage/plan-queries.js';

const rec = (id, extra) => Object.assign({ id, createdAt: 'a', updatedAt: 'a', deleted: false }, extra);
const empty = () => ({ warmup: [], skill: [], main: [], acc: [], cond: [], cool: [] });
function db1(mode) {
  const db = emptyDb();
  db.athletes.a = rec('a', { units: 'lb' });
  db.seasons.old = rec('old', { planId: 'p', name: 'Season 1', startedAt: '2026-01-05T10:00:00.000Z', endedAt: '2026-06-01T10:00:00.000Z' });
  db.seasons.s = rec('s', { planId: 'p', name: 'Season 2', startedAt: '2026-09-28T10:00:00.000Z', endedAt: null });
  db.plans.p = rec('p', { athleteId: 'a', plates: ['204', '203'], committed: true, mode: mode || 'week', perWeek: mode === 'rotation' ? 4 : null, seasonId: 's', blockId: 'b2' });
  db.goals.g1 = rec('g1', { seasonId: 's', plate: '203', rank: 2 });
  db.goals.g2 = rec('g2', { seasonId: 's', plate: '204', rank: 1 });
  db.goals.g0 = rec('g0', { seasonId: 'old', plate: '209', rank: 1 });
  db.goals.gx = rec('gx', { seasonId: 's', plate: '212', rank: 3, deleted: true });
  db.blocks.b0 = rec('b0', { seasonId: 'old', number: 1, weeks: 8, startedAt: '2026-01-05T10:00:00.000Z', days: {}, tray: [], cycle: [] });
  db.blocks.b1 = rec('b1', { seasonId: 's', number: 2, weeks: 8, startedAt: '2026-09-28T10:00:00.000Z', days: {}, tray: [], cycle: [] });
  db.blocks.b2 = rec('b2', { seasonId: 's', number: 3, weeks: 8, startedAt: '2026-11-23T10:00:00.000Z', days: { 0: ['s1'], 2: ['s2', 'gone'], 4: ['s1'] }, tray: ['s3'], cycle: ['s1', 's2', 'gone'] });
  db.sessions.s1 = rec('s1', { blockId: 'b2', order: 0, name: 'A', sections: empty() });
  db.sessions.s2 = rec('s2', { blockId: 'b2', order: 1, name: 'B', sections: empty() });
  db.sessions.s3 = rec('s3', { blockId: 'b2', order: 2, name: 'Spare', sections: empty() });
  db.sessions.gone = rec('gone', { blockId: 'b2', order: 3, name: 'Deleted', sections: empty(), deleted: true });
  db.logs.l1 = rec('l1', { blockNumber: 2, sets: [] });
  db.logs.l2 = rec('l2', { blockNumber: 3, sets: [] });
  db.logs.l3 = rec('l3', { blockNumber: 3, sets: [], deleted: true });
  return db;
}

describe('reading the plan from records', () => {
  it('finds the athlete, the plan, the current season and the current block', () => {
    const db = db1();
    expect(currentAthlete(db).id).toBe('a');
    expect(currentPlan(db).id).toBe('p');
    expect(currentSeason(db).name).toBe('Season 2');
    expect(currentBlock(db).number).toBe(3);
  });
  it('returns null for each when nothing is saved', () => {
    const db = emptyDb();
    expect(currentPlan(db)).toBeNull(); expect(currentSeason(db)).toBeNull(); expect(currentBlock(db)).toBeNull(); expect(weekEntries(db)).toEqual([]);
  });
  it('lists a season\'s goals by rank, leaving out deleted ones', () => {
    expect(seasonGoals(db1(), 's').map(g => g.plate)).toEqual(['204', '203']);
  });
  it('lists a season\'s blocks in order, and the seasons before this one newest first', () => {
    const db = db1();
    expect(seasonBlocks(db, 's').map(b => b.number)).toEqual([2, 3]);
    expect(pastSeasons(db).map(s => s.id)).toEqual(['old']);
  });
  it('finds the logs of a block by its number and the sessions of a block in order', () => {
    const db = db1();
    expect(blockLogs(db, 3).map(l => l.id)).toEqual(['l2']);
    expect(blockSessions(db, 'b2').map(s => s.id)).toEqual(['s1', 's2', 's3']);
  });
  it('says which week of a block a moment falls in, from 1, never past the last', () => {
    const b = db1().blocks.b2, t0 = new Date(b.startedAt).getTime(), day = 86400000;
    expect(blockWeek(b, t0)).toBe(1);
    expect(blockWeek(b, t0 + 6 * day)).toBe(1);
    expect(blockWeek(b, t0 + 7 * day)).toBe(2);
    expect(blockWeek(b, t0 + 400 * day)).toBe(8);
    expect(blockWeek(b, t0 - day)).toBe(1);
  });
  it('on fixed days, a week is every placed session once per placement', () => {
    const e = weekEntries(db1());
    expect(e.map(x => x.session.id + ':' + x.day + ':' + x.weight)).toEqual(['s1:0:1', 's2:2:1', 's1:4:1']);
  });
  it('in a rotation, each session counts workouts-per-week divided by the rotation length', () => {
    const e = weekEntries(db1('rotation'));
    expect(e.map(x => x.session.id)).toEqual(['s1', 's2']);
    expect(e[0].weight).toBe(2); expect(e[0].day).toBe(-1);
  });
});

describe('changing a record', () => {
  const tools = db => { const touched = []; return { db, touched, touch: (c, id) => touched.push(c + ':' + id), now: () => 'later' }; };
  it('patches fields, stamps the time and touches once', () => {
    const t = tools(db1());
    const r = patchRecord(t, 'seasons', 's', { name: 'Autumn' });
    expect(r.name).toBe('Autumn'); expect(r.updatedAt).toBe('later'); expect(t.touched).toEqual(['seasons:s']);
  });
  it('does nothing when nothing changed, and returns null for a record that is not there', () => {
    const t = tools(db1());
    patchRecord(t, 'seasons', 's', { name: 'Season 2' });
    expect(t.db.seasons.s.updatedAt).toBe('a'); expect(t.touched).toEqual([]);
    expect(patchRecord(t, 'seasons', 'nope', { name: 'x' })).toBeNull();
  });
  it('adds a record with the standard fields', () => {
    const t = tools(emptyDb());
    const r = addRecord(t, 'groups', { id: 'g1', name: 'Warm-up' });
    expect(t.db.groups.g1).toEqual({ id: 'g1', createdAt: 'later', updatedAt: 'later', deleted: false, name: 'Warm-up' });
    expect(r).toBe(t.db.groups.g1); expect(t.touched).toEqual(['groups:g1']);
  });
});
```

Run: `npx vitest run tests/unit/plan-queries.test.js` → FAIL, the module does not exist.

- [ ] **Step 2: Add `patchRecord` and `addRecord` to `src/storage/records.js`**

Append:

```js
/* Change some fields of one record. t = { db, touch, now }. Returns the record, or null when there is none.
   Nothing is written when nothing changed. */
export function patchRecord(t, collection, id, fields) {
  const cur = t.db[collection][id];
  if (!cur) return null;
  const next = Object.assign({}, cur, fields);
  if (JSON.stringify(next) === JSON.stringify(cur)) return cur;
  next.updatedAt = t.now();
  t.db[collection][id] = next; t.touch(collection, id);
  return next;
}

export function addRecord(t, collection, fields) {
  const r = makeRecord(fields, t.now());
  t.db[collection][r.id] = r; t.touch(collection, r.id);
  return r;
}
```

- [ ] **Step 3: Write `src/storage/plan-queries.js`**

```js
/* Questions about the saved plan, answered from records. Pure: no DOM, no storage, no clock (callers pass the time). */
import { live } from './records.js';

const one = coll => live(coll)[0] || null;
const alive = (coll, id) => { const r = id ? coll[id] : null; return r && !r.deleted ? r : null; };

export function currentAthlete(db) { return one(db.athletes); }
export function currentPlan(db) { return one(db.plans); }
export function currentSeason(db) { const p = currentPlan(db); return p ? alive(db.seasons, p.seasonId) : null; }
export function currentBlock(db) { const p = currentPlan(db); return p ? alive(db.blocks, p.blockId) : null; }

export function seasonGoals(db, seasonId) { return live(db.goals).filter(g => g.seasonId === seasonId).sort((a, b) => a.rank - b.rank); }
export function seasonBlocks(db, seasonId) { return live(db.blocks).filter(b => b.seasonId === seasonId).sort((a, b) => a.number - b.number); }
export function pastSeasons(db) {
  const cur = currentSeason(db);
  return live(db.seasons).filter(s => !cur || s.id !== cur.id).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
}
export function blockLogs(db, number) { return live(db.logs).filter(l => (l.blockNumber || 1) === number); }
export function blockSessions(db, blockId) { return live(db.sessions).filter(s => s.blockId === blockId).sort((a, b) => a.order - b.order); }

/* Which week of the block a moment falls in: from 1, never past the last week. */
export function blockWeek(block, nowMs) {
  const days = Math.floor((nowMs - new Date(block.startedAt).getTime()) / 86400000);
  return Math.max(1, Math.min(block.weeks, Math.floor(days / 7) + 1));
}

/* The sessions that make up one week, with how much each counts.
   Fixed days: every placement counts once. Rotation: workouts a week divided by the rotation's length,
   the same rule the review uses. */
export function weekEntries(db) {
  const p = currentPlan(db), b = currentBlock(db);
  if (!p || !b) return [];
  if (p.mode === 'rotation') {
    const list = (b.cycle || []).map(id => alive(db.sessions, id)).filter(Boolean), L = list.length;
    if (!L) return [];
    let n = +p.perWeek; if (!n || n < 1) n = Math.max(1, Math.min(7, L)); n = Math.min(7, Math.round(n));
    return list.map(session => ({ session, weight: n / L, day: -1 }));
  }
  const out = [];
  for (let d = 0; d < 7; d++) for (const id of ((b.days || {})[d] || [])) { const s = alive(db.sessions, id); if (s) out.push({ session: s, weight: 1, day: d }); }
  return out;
}
```

Run: `npx vitest run tests/unit/plan-queries.test.js` → all pass.

- [ ] **Step 4: Write `src/app/db.js`**

```js
/* The running app's way into records. Screens built from Phase 2 on use this, not the ta2- bridge. */
import { ctx } from './context.js';
import { newId } from '../storage/records.js';

export const db = () => ctx.store.db;
export const tools = () => ({ db: ctx.store.db, touch: ctx.store.touch, now: () => new Date().toISOString(), newId });

/* Run one direct record change, then let the screens that still read the old format see it. */
export function change(fn) {
  const result = fn(tools());
  ctx.LS.invalidate();
  return result;
}
```

- [ ] **Step 5: Commit**

```bash
git add src/storage/plan-queries.js src/storage/records.js src/app/db.js tests/unit/plan-queries.test.js
git commit -m "Read the season, block, week and week of sessions from records"
```

---

### Task A3: Routes, and the plan overview

**Goal:** The Plan tab opens the plan overview. The week board moves to `#week`. Every screen under the overview has a way back to it.

**Files:**
- Create: `src/app/overview.js`
- Create: `tests/legacy/t16-overview.js`
- Modify: `src/app/router.js`, `src/app/block-review.js`, `src/app/chrome.js`, `src/app/week-board.js`, `src/app/review-page.js`, `src/app/actions/draft.js`, `src/styles/app.css`
- Modify: `tests/legacy/t02-gym.js`, `t03-week-board.js`, `t04-review.js`, `t06-atlas-front-door.js`, `t07-rotation.js`, `t08-block-review.js`, `t11.js`, `t12-idb-boot.js`, `t13-structured-rows.js`, `t15-copy-and-controls.js`

**Acceptance Criteria:**
- [ ] With a saved plan, `#plan` shows the overview: season and ranked goals, block timeline, this week, review, baseline, progress
- [ ] `#week` shows the week board, with a "Your plan" link back
- [ ] Before a plan is saved, `#plan` and `#week` both show the draft plan. When the block review is due, both show the replan prompt
- [ ] The Plan tab is marked current on the overview, week board, review, baseline, a single test, and progress
- [ ] Week, review, baseline and progress are each one tap from the overview
- [ ] Every existing suite passes, with route changes only

**Verify:** `npm test` → ALL PASS, including `t16-overview.js`

**Steps:**

- [ ] **Step 1: Write the failing suite**

Create `tests/legacy/t16-overview.js`:

```js
/* The plan overview: the planner's home, and one tap to every part of the plan. */
const {boot,ok,$,$$,has,click,change,txt,toastT,go,PP,PLANNOS,KV,DAY,makePlan,finish}=require('./harness.js');
const sec=(w,id)=>{const el=$(w,'#sec-'+id);return el?el.textContent:'';};
const current=w=>$$(w,'.ta-nav a').filter(a=>a.getAttribute('aria-current')==='page').map(a=>a.dataset.nav).join();

// ===== before a plan is saved, the Plan tab is still the draft =====
let d=boot({'ta2-draft-plan':'["204"]'},'plan');
ok('before saving, the Plan tab shows the draft plan',/Your draft plan/.test(txt(d))&&!has(d,'.ta-overview'));
go(d,'week');ok('and so does the week address',/Your draft plan/.test(txt(d)));

// ===== the overview =====
let w=boot();makePlan(w);go(w,'plan');let T=txt(w);
ok('with a saved plan the Plan tab opens the overview',has(w,'.ta-overview')&&/Your plan/.test(T)&&current(w)==='plan');
ok('the head says which block and week',/Block 1 · week 1 of 8/.test(T));
ok('it names the season and when it started',/Season 1/.test(sec(w,'season'))&&/Started /.test(sec(w,'season')));
ok('it lists the ranked goals with their share',$$(w,'.ta-ov-goals li').length===2&&/\d+%/.test(sec(w,'season')));
ok('the block timeline has one cell per week and marks this week',$$(w,'#sec-blocks .ta-ov-week').length===8&&$$(w,'#sec-blocks .ta-ov-week.is-now').length===1&&/Week 1 of 8/.test(sec(w,'blocks'))&&/0 sessions logged/.test(sec(w,'blocks')));
ok('This week shows the strip and what is next',/Today: /.test(sec(w,'week'))&&has(w,'#sec-week [data-nav="week"]'));
ok('the review section shows the score',/\d+\s*out of 100/.test(sec(w,'review')));
ok('baseline says it is not started',/Not started/.test(sec(w,'baseline'))&&/Start/.test($(w,'#sec-baseline [data-nav="baseline"]').textContent));
ok('progress says nothing is logged yet',/Nothing logged yet/.test(sec(w,'progress')));
ok('every section is a labelled region with one heading',$$(w,'.ta-overview .ta-section').every(s=>s.getAttribute('aria-label')&&s.querySelectorAll('h2').length===1));

// ===== one tap to every part, and a way back =====
for(const [nav,re] of [['week',/This week/],['review',/Plan review/],['baseline',/Your baseline/],['progress',/Your progress/]]){
 go(w,'plan');click(w,'.ta-overview [data-nav="'+nav+'"]');
 ok('one tap from the overview reaches '+nav,w.location.hash==='#'+nav&&re.test(txt(w)));
 ok(nav+' keeps the Plan tab current',current(w)==='plan');
 if(nav==='week'||nav==='review') ok(nav+' has a way back to the overview',has(w,'.ta-page-pad [data-nav="plan"]'));   // baseline and progress get theirs in Task A5, checked in t17
}
go(w,'test:pushups');ok('a single test keeps the Plan tab current',current(w)==='plan');
go(w,'today');ok('Today keeps the Today tab current',current(w)==='today');

// ===== the week board lives at its own address =====
go(w,'week');
ok('the week board still has its controls',has(w,'[data-act="addsession"]')&&$$(w,'.ta-day-row').length===7);

// ===== the overview follows what is saved =====
go(w,'today');click(w,'[data-act="startsession"]');
while(!/That is the session/.test(txt(w))) click(w,'[data-act="gymdone"]');
click(w,'[data-act="gymfinish"]');go(w,'plan');
ok('after a session the block and progress say one is logged',/1 session logged/.test(sec(w,'blocks'))&&/1 session logged since/.test(sec(w,'progress')));
w.__shift+=7*DAY;w.eval('render()');
ok('a week later the timeline has moved on',/Week 2 of 8/.test(sec(w,'blocks'))&&$$(w,'#sec-blocks .ta-ov-week.is-done').length===1);

// ===== when the block review is due, the Plan tab asks about the next block =====
w.__shift+=49*DAY;go(w,'plan');
ok('when the block is over the Plan tab shows the replan prompt',/Time to plan your next block/.test(txt(w)));
go(w,'week');ok('and so does the week address',/Time to plan your next block/.test(txt(w)));

// ===== rotation =====
let r=boot();makePlan(r);go(r,'week');click(r,'[data-act="set-mode"][data-v="rotation"]');go(r,'plan');
ok('in a rotation the overview says so',/Your rotation/.test(sec(r,'week'))&&/Next in the rotation: /.test(sec(r,'week')));

ok('no em dashes on the overview',!/\u2014/.test(T+txt(r)));
finish([d,w,r]);
```

Run: `npm run test:legacy` → `t16-overview.js` FAILS on its first overview check.

- [ ] **Step 2: Write `src/app/overview.js`**

```js
/* The planner's home: the whole plan on one screen, and one tap to every part of it. */
import { db } from './db.js';
import { latestEntry, ppLoad, reviewContext } from './data-access.js';
import { esc, pgDate } from './html.js';
import { fmtResult } from './progress-page.js';
import { pageHeadHTML, sectionHTML } from './section.js';
import { rotWeekHTML, weekStripHTML } from './today.js';
import { byNo } from '../data/atlas.js';
import { BASE_ORDER } from '../engine/baseline.js';
import { DAYS_L } from '../engine/constants.js';
import { rankWeights } from '../engine/plan-builder.js';
import { weeksSince } from '../engine/progress.js';
import { buildSuggestions, reviewCompute } from '../engine/review.js';
import { isRot, nextSessionForToday, todayIndex, weekNumber } from '../engine/schedule.js';
import { blockLogs, currentBlock, currentSeason, seasonBlocks, seasonGoals } from '../storage/plan-queries.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

function seasonSection(d, season) {
  const goals = seasonGoals(d, season.id), ws = rankWeights(Math.min(5, goals.length));
  const list = goals.length
    ? '<ol class="ta-ov-goals">' + goals.map((g, i) => {
        const p = byNo[g.plate];
        return '<li><span class="ta-ov-goal">' + esc(p ? p.name : 'Goal') + '</span>' +
          (i < 5 ? '<span class="ta-data ta-muted">' + Math.round(ws[i] * 100) + '%</span>' : '<span class="ta-muted ta-body-sm">not counted</span>') +
          (g.target ? '<span class="ta-muted ta-body-sm ta-ov-goal-note">' + esc(g.target) + (g.date ? ', by ' + esc(pgDate(g.date)) : '') + '</span>' : '') + '</li>';
      }).join('') + '</ol>'
    : '<p class="ta-muted ta-body-sm" style="margin:0">No goals chosen. The review uses general fitness until you pick one.</p>';
  return sectionHTML({ id: 'season', title: season.name,
    desc: 'Started ' + pgDate(season.startedAt) + (season.targetDate ? '. Aiming for ' + pgDate(season.targetDate) : '') + '.',
    body: list });
}

function blocksSection(d, season, pp) {
  const cur = currentBlock(d), wk = weekNumber(pp);
  const rows = seasonBlocks(d, season.id).map(b => {
    const isCur = !!cur && b.id === cur.id, n = blockLogs(d, b.number).length, kinds = b.weekKinds || {};
    let cells = '';
    for (let i = 1; i <= b.weeks; i++) {
      const st = !isCur || i < wk ? 'done' : (i === wk ? 'now' : 'ahead');
      cells += '<span class="ta-ov-week is-' + st + (kinds[i] === 'deload' ? ' is-deload' : '') + '"></span>';
    }
    const deloads = Object.keys(kinds).filter(k => kinds[k] === 'deload');
    const where = isCur ? 'Week ' + wk + ' of ' + b.weeks : 'Finished';
    return '<div class="ta-ov-block"><div class="ta-ov-block__head"><span style="font-weight:500">Block ' + b.number + '</span>' +
      '<span class="ta-muted ta-body-sm">' + where + ' · ' + plural(n, 'session', 'sessions') + ' logged' + (deloads.length ? ' · lighter week: ' + deloads.join(', ') : '') + '</span></div>' +
      '<div class="ta-ov-weeks" role="img" aria-label="' + (isCur ? 'Week ' + wk + ' of ' + b.weeks : 'All ' + b.weeks + ' weeks finished') + '">' + cells + '</div></div>';
  }).join('');
  return sectionHTML({ id: 'blocks', title: 'Blocks', desc: 'A block is a run of weeks with the same sessions. At the end you look at what happened and plan the next one.', body: rows });
}

function weekSection(pp) {
  const rot = isRot(pp), next = nextSessionForToday(pp), s = next && pp.sessions[next.id];
  const line = !s ? 'Nothing is scheduled yet.'
    : (rot ? 'Next in the rotation: ' + s.name : (next.dayIdx === todayIndex() ? 'Today: ' + s.name : 'Next: ' + DAYS_L[next.dayIdx] + ', ' + s.name));
  return sectionHTML({ id: 'week', title: rot ? 'Your rotation' : 'This week',
    actions: '<button class="ta-btn" data-nav="week">Open the week board</button>',
    body: (rot ? rotWeekHTML(pp) : weekStripHTML(pp)) + '<p class="ta-body-sm" style="margin:0">' + esc(line) + '</p>' });
}

function reviewSection(pp) {
  const rc = reviewContext(), rv = reviewCompute(pp, rc), scored = rv.m.scheduled > 0, top = scored ? buildSuggestions(pp, rc)[0] : null;
  return sectionHTML({ id: 'review', title: 'Review',
    desc: scored ? 'How well this week fits your goals, on paper. A guide, not a grade.' : 'Place a session on the week to get a score.',
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="review">See the review</button>',
    body: scored ? '<div class="ta-ov-score"><span class="ta-display">' + rv.score + '</span> <span class="ta-muted">out of 100</span></div>' +
      (top ? '<p class="ta-body-sm" style="margin:8px 0 0">Top suggestion: ' + esc(top.title) + '</p>' : '') : '' });
}

function baselineSection() {
  const core = BASE_ORDER.filter(t => !t.opt), done = core.filter(t => latestEntry(t.id)), todo = core.filter(t => !latestEntry(t.id))[0];
  const due = done.filter(t => weeksSince(latestEntry(t.id).date) >= 4)[0];
  const line = todo
    ? (done.length ? done.length + ' of ' + core.length + ' tests done. Next: ' + todo.name + ', about ' + todo.mins + ' min.' : 'Not started. ' + core.length + ' short tests set your starting levels.')
    : (due ? 'All ' + core.length + ' done. ' + due.name + ' is ready to retest.' : 'All ' + core.length + ' done. Nothing is due yet.');
  const rows = done.map(t => { const e = latestEntry(t.id);
    return '<div class="ta-ov-row"><span>' + esc(t.name) + '</span><span class="ta-data ta-body-sm">' + esc(fmtResult(t.id, e)) + '</span><span class="ta-muted ta-body-sm">' + esc(pgDate(e.date)) + '</span></div>'; }).join('');
  return sectionHTML({ id: 'baseline', title: 'Baseline', desc: line,
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="baseline">' + (todo ? (done.length ? 'Continue' : 'Start') : 'Open') + '</button>', body: rows });
}

function progressSection(pp) {
  const logs = pp.log.filter(l => l.sets && l.sets.length), first = logs.length ? logs[logs.length - 1] : null;
  return sectionHTML({ id: 'progress', title: 'Progress',
    desc: logs.length ? plural(logs.length, 'session', 'sessions') + ' logged since ' + pgDate((first.date || '').slice(0, 10)) + '.' : 'Nothing logged yet. Finish a session and it shows up here.',
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="progress">See your progress</button>' });
}

export function overviewHTML() {
  const pp = ppLoad(), d = db(), season = currentSeason(d);
  if (!pp || !season) return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">Your plan</h1><p class="ta-body-sm ta-muted">No plan yet.</p><p><button class="ta-btn ta-btn--commit" data-nav="start">Build a plan</button></p></div>';
  return '<div class="ta-entry ta-overview-page">' +
    pageHeadHTML({ kicker: 'Block ' + (pp.block || 1) + ' · week ' + weekNumber(pp) + ' of ' + pp.weeks, title: 'Your plan' }) +
    '<div class="ta-overview">' +
    '<div class="ta-overview__col">' + seasonSection(d, season) + blocksSection(d, season, pp) + '</div>' +
    '<div class="ta-overview__col">' + weekSection(pp) + reviewSection(pp) + '</div>' +
    '<div class="ta-overview__col">' + baselineSection() + progressSection(pp) + '</div>' +
    '</div></div>';
}
```

- [ ] **Step 3: Add the routes**

In `src/app/router.js`, replace the line `if(hash==='plan'||hash==='week') return {view:'plan'};` with:

```js
 if(hash==='plan') return {view:'plan'};
 if(hash==='week') return {view:'week'};
```

Replace the import `import { planRouteHTML } from './block-review.js';` with:

```js
import { planRouteHTML, weekRouteHTML } from './block-review.js';
```

In `render()`, directly after the `plan` branch, add a `week` branch:

```js
 } else if(S.current.view==='week'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+weekRouteHTML()+dataLinkHTML()+'</div>';
```

In `src/app/block-review.js`, add the import and replace `planRouteHTML`:

```js
import { overviewHTML } from './overview.js';
```

```js
/* Both addresses agree until there is a saved plan, and again when the block is over. */
export function planRouteHTML(){
 if(!isCommitted()) return draftPlanHTML();
 if(reviewIsDue()) return replanPromptHTML();
 return overviewHTML();
}
export function weekRouteHTML(){
 if(!isCommitted()) return draftPlanHTML();
 if(reviewIsDue()) return replanPromptHTML();
 return weekBoardHTML();
}
```

- [ ] **Step 4: Mark the right tab, and add the ways back**

In `src/app/chrome.js`, add above `headerHTML`:

```js
/* Which tab a screen belongs to. Everything one level under the plan overview belongs to Plan. */
var PLAN_VIEWS=['plan','week','review','baseline','test','progress','goals','groups','season-new','seasons'];
var TODAY_VIEWS=['today','summary'];
function tabOf(view){ return PLAN_VIEWS.indexOf(view)>-1?'plan':(TODAY_VIEWS.indexOf(view)>-1?'today':(view==='atlas'||view==='entry'?'atlas':'')); }
function cur(tab){ return tabOf(S.current.view)===tab?'page':'false'; }
```

In both `headerHTML` and `navHTML`, replace the three `aria-current="'+(…)+'"` expressions for Atlas, Plan and Today with `aria-current="'+cur('atlas')+'"`, `aria-current="'+cur('plan')+'"`, and `aria-current="'+cur('today')+'"`. Leave the Settings link as it is.

In `src/app/week-board.js`, in `weekBoardHTML`, replace:

```js
 return '<div class="ta-entry" style="max-width:760px"><div class="ta-muted ta-body-sm">Block '+(pp.block||1)+' · week '+wk+' of '+pp.weeks+'</div>'+
```

with:

```js
 return '<div class="ta-entry" style="max-width:760px"><div class="no-print"><button class="ta-btn ta-btn--text ta-back" data-nav="plan">Your plan</button></div><div class="ta-muted ta-body-sm">Block '+(pp.block||1)+' · week '+wk+' of '+pp.weeks+'</div>'+
```

In `src/app/review-page.js`, change the button text `Back to the week` to `Your plan`. The `data-nav="plan"` on it is already right.

In `src/app/actions/draft.js`, in `act4` (the blank plan), change `location.hash='plan';` to `location.hash='week';`. A blank plan should land on the board, where the first session is added.

- [ ] **Step 5: Add the overview styles**

Append to `src/styles/app.css`:

```css
/* ============ PLAN OVERVIEW ============ */
.ta-entry.ta-overview-page{max-width:1200px}
.ta-overview{display:block}
.ta-overview>.ta-overview__col:first-child>.ta-section:first-child{border-top:0;margin-top:18px;padding-top:0}
.ta-ov-goals{list-style:none;margin:0;padding:0;counter-reset:goal}
.ta-ov-goals li{counter-increment:goal;display:grid;grid-template-columns:24px 1fr auto;gap:2px 8px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--rule)}
.ta-ov-goals li::before{content:counter(goal);font:400 14px/1 var(--f-data);color:var(--ink-muted)}
.ta-ov-goal-note{grid-column:2/-1}
.ta-ov-block{margin-bottom:14px}
.ta-ov-block__head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}
.ta-ov-weeks{display:flex;gap:4px;margin-top:8px}
.ta-ov-week{flex:1;height:14px;border-radius:3px;background:var(--paper-sunk)}
.ta-ov-week.is-done{background:var(--ink)}
.ta-ov-week.is-now{background:transparent;border:1.5px solid var(--rule-strong)}
.ta-ov-week.is-deload{height:8px;align-self:flex-end}
.ta-ov-score .ta-display{font-size:44px;line-height:1}
.ta-ov-row{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:8px 0;border-bottom:1px solid var(--rule)}
.ta-ov-row>:last-child{grid-column:1/-1}
@media (min-width:760px){
 .ta-overview{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 var(--space-8);align-items:start}
 .ta-overview>.ta-overview__col>.ta-section:first-child{border-top:0;margin-top:18px;padding-top:0}
}
@media (min-width:760px) and (max-width:1199px){
 .ta-overview>.ta-overview__col:nth-child(3){grid-column:1/-1;border-top:1px solid var(--rule);margin-top:28px;padding-top:2px}
}
@media (min-width:1200px){
 .ta-overview{grid-template-columns:repeat(3,minmax(0,1fr));gap:0 var(--space-12)}
}
```

A lighter week is drawn shorter, not in a different color, because color alone never carries meaning here. Its week number is also written in the line above the cells.

- [ ] **Step 6: Point the existing suites at the right address**

These suites opened `#plan` to reach the week board. The rule: where the next step reads or clicks something that lives on the week board (`opensession`, `addsession`, `undo`, `set-mode`, `rot-*`, `pw-*`, `restore-prev`, `drop-prev`, `.ta-day-row`, the day tag `Done`), open `week`. What each check asserts does not change.

| File and line | Change |
| --- | --- |
| `t02-gym.js:109` | `go(w,'plan')` → `go(w,'week')` |
| `t03-week-board.js:9` | `go(w,'plan')` → `go(w,'week')` |
| `t03-week-board.js:122` | `boot(dump(w),'plan')` → `boot(dump(w),'week')` |
| `t03-week-board.js:143` | `e.location.hash==='#plan'` → `e.location.hash==='#week'` |
| `t04-review.js:74` | check name → `'the review links back to the plan'`; `/Back to the week/` → `/Your plan/` |
| `t06-atlas-front-door.js:70` | check name → `'the Plan tab shows the plan overview once a plan is saved'`; `/This week/.test(txt(a))` → `has(a,'.ta-overview')` (add `has` to the destructured imports if it is not there) |
| `t07-rotation.js:7`, `:35`, `:70` | `go(w,'plan')` → `go(w,'week')` |
| `t08-block-review.js:12` | `go(w,'plan')` → `go(w,'week')` |
| `t08-block-review.js:60` | `go(r,'plan')` → `go(r,'week')` |
| `t08-block-review.js:64` | the second `go(k,'plan')` (after `replan-rebuild`) → `go(k,'week')` |
| `t11.js:152` | `go(x,'plan')` → `go(x,'week')` |
| `t12-idb-boot.js:25`, `:32` | `boot(…,'plan',…)` → `boot(…,'week',…)` |
| `t13-structured-rows.js:8` | `go(w,'plan')` → `go(w,'week')` |
| `t13-structured-rows.js:70` | `boot(NICO,'plan')` → `boot(NICO,'week')` |
| `t15-copy-and-controls.js:3` | add `'week'` to `ROUTES`, after `'plan'` |
| `t15-copy-and-controls.js:8` | `go(w,'plan')` → `go(w,'week')` |

Left alone on purpose, because they run before a plan is saved or while the block review is due, where both addresses show the same screen: `t01-backup.js:69`, `t04-review.js:12`, `:78`, `:89`, `t05-intake-goals.js:21`, `:58`, `:61`, `:96`, `t06-atlas-front-door.js:71`, `:73`, `t08-block-review.js:20`, `:44`, `:49`, `:50`, `:67`, `:72`.

Run: `npm test`. If a suite still fails, read the failing check. If it failed because it landed on the overview, apply the rule above to that line. If it failed for any other reason, the code is wrong, not the test.

Expected: ALL PASS, with `t16-overview.js` passing.

- [ ] **Step 7: Commit**

```bash
git add src/app/overview.js src/app/router.js src/app/block-review.js src/app/chrome.js src/app/week-board.js src/app/review-page.js src/app/actions/draft.js src/styles/app.css tests/legacy
git commit -m "Plan overview: the Plan tab opens the whole plan, the week board moves to its own address"
```

---

### Task A4: Goals, edited from the overview

**Goal:** A Goals view under the overview: rename the season, set a date to aim for, rank goals, add and remove them, and note what reaching each one looks like.

**Files:**
- Create: `src/storage/seasons.js`
- Create: `tests/unit/seasons.test.js`
- Create: `src/app/goals-page.js`
- Create: `src/app/actions/goals.js`
- Modify: `src/app/overview.js`, `src/app/router.js`, `src/app/start.js`, `src/styles/app.css`
- Modify: `tests/legacy/t16-overview.js`

**Acceptance Criteria:**
- [ ] `updateSeasonIn` refuses an empty name and a date that is not `YYYY-MM-DD`, and saves a valid change
- [ ] `updateGoalIn` saves a note of up to 120 characters and a valid date, and clears either when given an empty value
- [ ] `#goals` lists the ranked goals with up, down and remove, each with a note and a date
- [ ] Goals that are not in the plan are offered as chips, and one tap adds one
- [ ] The overview's season section has an "Edit goals" button, and shows a renamed season and a goal's note
- [ ] A goal's note and date survive a change of rank

**Verify:** `npx vitest run tests/unit/seasons.test.js` → all pass. `npm test` → ALL PASS.

**Steps:**

- [ ] **Step 1: Write the failing unit test**

Create `tests/unit/seasons.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { emptyDb } from '../../src/storage/records.js';
import { updateSeasonIn, updateGoalIn, isDay } from '../../src/storage/seasons.js';

const rec = (id, extra) => Object.assign({ id, createdAt: 'a', updatedAt: 'a', deleted: false }, extra);
const tools = db => { const touched = []; let n = 0; return { db, touched, touch: (c, id) => touched.push(c + ':' + id), now: () => 'later', newId: p => p + '-' + (++n) }; };
function db1() {
  const db = emptyDb();
  db.seasons.s = rec('s', { planId: 'p', name: 'Season 1', startedAt: '2026-09-28T10:00:00.000Z', endedAt: null });
  db.goals.g = rec('g', { seasonId: 's', plate: '204', rank: 1, target: null, date: null });
  return db;
}

describe('a calendar day', () => {
  it('is a real YYYY-MM-DD date', () => {
    expect(isDay('2026-12-20')).toBe(true);
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('20 Dec')).toBe(false);
    expect(isDay('')).toBe(false);
  });
});

describe('editing the season', () => {
  it('renames it and sets a date to aim for', () => {
    const t = tools(db1());
    expect(updateSeasonIn(t, 's', { name: '  Autumn base  ', targetDate: '2026-12-20' })).toEqual({ ok: true });
    expect(t.db.seasons.s.name).toBe('Autumn base');
    expect(t.db.seasons.s.targetDate).toBe('2026-12-20');
    expect(t.touched).toEqual(['seasons:s']);
  });
  it('refuses an empty name and says why', () => {
    const t = tools(db1());
    expect(updateSeasonIn(t, 's', { name: '   ' })).toEqual({ ok: false, error: 'A season needs a name.' });
    expect(t.db.seasons.s.name).toBe('Season 1'); expect(t.touched).toEqual([]);
  });
  it('refuses a date that is not a real day, and clears the date when given nothing', () => {
    const t = tools(db1());
    expect(updateSeasonIn(t, 's', { targetDate: 'soon' }).ok).toBe(false);
    updateSeasonIn(t, 's', { targetDate: '2026-12-20' });
    expect(updateSeasonIn(t, 's', { targetDate: '' })).toEqual({ ok: true });
    expect(t.db.seasons.s.targetDate).toBeNull();
  });
  it('keeps a name to 60 characters', () => {
    const t = tools(db1());
    updateSeasonIn(t, 's', { name: 'x'.repeat(80) });
    expect(t.db.seasons.s.name.length).toBe(60);
  });
});

describe('editing a goal', () => {
  it('saves a note and a date', () => {
    const t = tools(db1());
    expect(updateGoalIn(t, 'g', { target: ' Run 5 km without stopping ', date: '2026-12-01' })).toEqual({ ok: true });
    expect(t.db.goals.g.target).toBe('Run 5 km without stopping');
    expect(t.db.goals.g.date).toBe('2026-12-01');
  });
  it('clears either when given nothing, and keeps a note to 120 characters', () => {
    const t = tools(db1());
    updateGoalIn(t, 'g', { target: 'y'.repeat(200), date: '2026-12-01' });
    expect(t.db.goals.g.target.length).toBe(120);
    updateGoalIn(t, 'g', { target: '', date: '' });
    expect(t.db.goals.g.target).toBeNull(); expect(t.db.goals.g.date).toBeNull();
  });
  it('refuses a date that is not a real day', () => {
    const t = tools(db1());
    expect(updateGoalIn(t, 'g', { date: '2026-13-01' })).toEqual({ ok: false, error: 'That date is not a real day.' });
  });
  it('says so when the goal is not there', () => {
    expect(updateGoalIn(tools(db1()), 'nope', { target: 'x' }).ok).toBe(false);
  });
});
```

Run: `npx vitest run tests/unit/seasons.test.js` → FAIL, the module does not exist.

- [ ] **Step 2: Write `src/storage/seasons.js`**

```js
/* Changes to the season and its goals. Each takes t = { db, touch, now, newId } and returns { ok } or { ok:false, error }.
   The error text is shown to the person as it is, so it is written in the app's voice. */
import { patchRecord } from './records.js';

export function isDay(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
const BAD_DAY = 'That date is not a real day.';
const dayOrNull = v => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim());

export function updateSeasonIn(t, seasonId, fields) {
  const s = t.db.seasons[seasonId];
  if (!s || s.deleted) return { ok: false, error: 'That season is not here any more.' };
  const next = {};
  if ('name' in fields) {
    const name = String(fields.name || '').trim().slice(0, 60);
    if (!name) return { ok: false, error: 'A season needs a name.' };
    next.name = name;
  }
  if ('targetDate' in fields) {
    const d = dayOrNull(fields.targetDate);
    if (d !== null && !isDay(d)) return { ok: false, error: BAD_DAY };
    next.targetDate = d;
  }
  patchRecord(t, 'seasons', seasonId, next);
  return { ok: true };
}

export function updateGoalIn(t, goalId, fields) {
  const g = t.db.goals[goalId];
  if (!g || g.deleted) return { ok: false, error: 'That goal is not in your plan any more.' };
  const next = {};
  if ('target' in fields) { const text = String(fields.target || '').trim().slice(0, 120); next.target = text || null; }
  if ('date' in fields) {
    const d = dayOrNull(fields.date);
    if (d !== null && !isDay(d)) return { ok: false, error: BAD_DAY };
    next.date = d;
  }
  patchRecord(t, 'goals', goalId, next);
  return { ok: true };
}
```

Run: `npx vitest run tests/unit/seasons.test.js` → all pass.

- [ ] **Step 3: Add the failing page checks**

In `tests/legacy/t16-overview.js`, directly above the line `ok('no em dashes on the overview', …`, add:

```js
// ===== goals, edited from the overview =====
let g=boot();makePlan(g);go(g,'plan');
ok('the season section offers Edit goals',has(g,'#sec-season [data-nav="goals"]'));
click(g,'#sec-season [data-nav="goals"]');let GT=txt(g);
ok('one tap reaches the goals view, under the Plan tab, with a way back',g.location.hash==='#goals'&&/Your goals/.test(GT)&&current(g)==='plan'&&has(g,'#app .ta-back[data-nav="plan"]'));
const goalNames=()=>$$(g,'.ta-goal-row .ta-goal-name').map(x=>x.textContent);
const recGoals=()=>Object.values(g.__ta.store.db.goals).filter(x=>!x.deleted).sort((a,b)=>a.rank-b.rank);
ok('it lists the two ranked goals',goalNames().length===2&&recGoals().length===2);
const first=goalNames()[0];
change(g,'[data-goal-note="'+recGoals()[0].id+'"]','Ten full push-ups');
change(g,'[data-goal-date="'+recGoals()[0].id+'"]','2026-12-20');
ok('a note and a date are saved on the goal',recGoals()[0].target==='Ten full push-ups'&&recGoals()[0].date==='2026-12-20');
click(g,'[data-act="goaldown"]');
ok('ranking lower moves it and keeps its note and date',goalNames()[1]===first&&recGoals()[1].target==='Ten full push-ups'&&recGoals()[1].date==='2026-12-20');
change(g,'[data-goal-date="'+recGoals()[1].id+'"]','2026-02-30');
ok('a date that is not a real day is refused in plain words',/not a real day/.test(toastT(g))&&recGoals()[1].date==='2026-12-20');
const before=PLANNOS(g).length;
click(g,'[data-act="goal-add"]');
ok('one tap adds a goal that was not in the plan',PLANNOS(g).length===before+1&&goalNames().length===3&&recGoals().length===3);
click(g,$$(g,'[data-act="goalrm"]')[2]);
ok('a goal can be removed',goalNames().length===2&&recGoals().length===2);
change(g,'[data-season="name"]','Autumn base');change(g,'[data-season="targetDate"]','2026-12-20');
change(g,'[data-season="name"]','   ');
ok('the season can be renamed, and an empty name is refused',/A season needs a name/.test(toastT(g))&&Object.values(g.__ta.store.db.seasons)[0].name==='Autumn base');
go(g,'plan');
ok('the overview shows the new name, the date, and the note',/Autumn base/.test(sec(g,'season'))&&/Aiming for /.test(sec(g,'season'))&&/Ten full push-ups/.test(sec(g,'season')));
let ng=boot(null,'goals');
ok('with no saved plan the goals view says to save one first',/Save a plan first/.test(txt(ng)));
```

Change the last two lines of the file to:

```js
ok('no em dashes on the overview or the goals view',!/\u2014/.test(T+txt(r)+GT));
finish([d,w,r,g,ng]);
```

Run: `npm run test:legacy` → `t16-overview.js` FAILS at "the season section offers Edit goals".

- [ ] **Step 4: Write `src/app/goals-page.js`**

```js
/* Goals, one level under the plan overview: the season's name and date, and its ranked goals. */
import { S } from './context.js';
import { db } from './db.js';
import { isCommitted } from './data-access.js';
import { esc } from './html.js';
import { pageHeadHTML, sectionHTML } from './section.js';
import { PLATES, byNo } from '../data/atlas.js';
import { rankWeights } from '../engine/plan-builder.js';
import { currentSeason, seasonGoals } from '../storage/plan-queries.js';

export function needsPlanHTML(title) {
  return '<div class="ta-entry"><h1 class="ta-display" style="font-size:28px">' + esc(title) + '</h1><p class="ta-body-sm ta-muted">Save a plan first. Then this is where you manage it.</p><p><button class="ta-btn" data-nav="plan">Go to the plan</button></p></div>';
}

export function goalsHTML() {
  const d = db(), season = currentSeason(d);
  if (!isCommitted() || !season) return needsPlanHTML('Your goals');
  const goals = seasonGoals(d, season.id), ws = rankWeights(Math.min(5, goals.length)), n = goals.length;
  const rows = goals.map((g, i) => {
    const p = byNo[g.plate], name = p ? p.name : 'Goal';
    return '<div class="ta-panel ta-goal-row">' +
      '<div class="ta-goal-row__head"><span class="ta-display ta-goal-rank">' + (i + 1) + '</span>' +
      '<span class="ta-goal-title"><span class="ta-goal-name" style="font-weight:500">' + esc(name) + '</span><span class="ta-muted ta-body-sm" style="display:block">' + (i < 5 ? Math.round(ws[i] * 100) + '% of the plan' : 'Not counted. The first five count.') + '</span></span>' +
      '<span class="ta-goal-btns">' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goalup" data-no="' + g.plate + '" aria-label="Rank ' + esc(name) + ' higher"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goaldown" data-no="' + g.plate + '" aria-label="Rank ' + esc(name) + ' lower"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="goalrm" data-no="' + g.plate + '" aria-label="Remove ' + esc(name) + '">×</button></span></div>' +
      '<div class="ta-goal-fields">' +
      '<label class="ta-body-sm ta-muted">What reaching it looks like (optional)<input class="ta-in" maxlength="120" data-goal-note="' + g.id + '" value="' + esc(g.target || '') + '" placeholder="For example, ten full push-ups"></label>' +
      '<label class="ta-body-sm ta-muted">By when (optional)<input class="ta-in" type="date" data-goal-date="' + g.id + '" value="' + esc(g.date || '') + '"></label>' +
      '</div></div>';
  }).join('');
  const have = {}; goals.forEach(g => { have[g.plate] = 1; });
  const spare = PLATES.filter(p => p.group === 'why' && !have[p.no]);
  const chips = spare.length
    ? '<div class="ta-lenses" style="flex-wrap:wrap">' + spare.map(p => '<button class="ta-lens" data-act="goal-add" data-no="' + p.no + '">' + esc(p.name) + '</button>').join('') + '</div>'
    : '<p class="ta-muted ta-body-sm" style="margin:0">Every goal in the Atlas is already in your plan.</p>';
  return '<div class="ta-entry" style="max-width:720px">' +
    pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, title: 'Your goals', lead: 'Higher goals count more in the review and shape the sessions built for you.' }) +
    sectionHTML({ id: 'goals-season', title: 'This season', desc: 'A season is a stretch of training toward these goals. Name it whatever helps you.',
      body: '<div class="ta-goal-fields"><label class="ta-body-sm ta-muted">Name<input class="ta-in" maxlength="60" data-season="name" value="' + esc(season.name) + '"></label>' +
        '<label class="ta-body-sm ta-muted">Aiming for (optional)<input class="ta-in" type="date" data-season="targetDate" value="' + esc(season.targetDate || '') + '"></label></div>' }) +
    sectionHTML({ id: 'goals-ranked', title: n === 1 ? 'Your goal' : 'Your goals, in order', desc: n ? 'Use the arrows to change the order. The first five count.' : 'No goals chosen. The review uses general fitness until you pick one.', body: rows }) +
    sectionHTML({ id: 'goals-add', title: 'Add a goal', desc: 'Tap one to add it to the end of your list.', body: chips }) +
    '</div>';
}
```

- [ ] **Step 5: Write `src/app/actions/goals.js`**

```js
/* Goals view: adding a goal, and saving the season's and each goal's fields. */
import { change } from '../db.js';
import { isPlanned, toggleFocused } from '../data-access.js';
import { toast } from '../html.js';
import { render } from '../router.js';
import { byNo } from '../../data/atlas.js';
import { currentSeason } from '../../storage/plan-queries.js';
import { updateGoalIn, updateSeasonIn } from '../../storage/seasons.js';

function add(act) {
  const no = act.dataset.no, p = byNo[no];
  if (!p || isPlanned(no)) return;
  toggleFocused(no);
  render(); toast(p.name + ' added to your goals.');
}

export const actions = { 'goal-add': add };

/* change events from the goals view's inputs */
export function onGoalsChange(el) {
  const r = change(t => {
    if (el.dataset.season) { const s = currentSeason(t.db); return s ? updateSeasonIn(t, s.id, { [el.dataset.season]: el.value }) : { ok: true }; }
    if (el.dataset.goalNote) return updateGoalIn(t, el.dataset.goalNote, { target: el.value });
    return updateGoalIn(t, el.dataset.goalDate, { date: el.value });
  });
  if (!r.ok) toast(r.error);
  render();
}
```

`goalup`, `goaldown` and `goalrm` already exist in `src/app/actions/draft.js` and work on the plate list, which the bridge turns into goal ranks. They need no change. Because the bridge only updates `rank` on a goal that is still in the list, a goal's note and date survive a change of rank.

- [ ] **Step 6: Wire it in**

In `src/app/router.js`, add the import and the route:

```js
import { goalsHTML } from './goals-page.js';
```

In `route()`, after the `week` line:

```js
 if(hash==='goals') return {view:'goals'};
```

In `render()`, after the `week` branch:

```js
 } else if(S.current.view==='goals'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+goalsHTML()+'</div>';
```

In `src/app/start.js`, add the import, merge the table, and route the change events:

```js
import { actions as goalsActions, onGoalsChange } from './actions/goals.js';
```

Add `goalsActions` to the end of the `Object.assign({}, …)` list that builds `ACTIONS`.

In the `change` listener, directly after the line `if(t.dataset.rx){ onRowChange(t); return; }`, add:

```js
  if(t.dataset.season||t.dataset.goalNote||t.dataset.goalDate){ onGoalsChange(t); return; }
```

In `src/app/overview.js`, give the season section its action. In `seasonSection`, change the `sectionHTML({ id: 'season', …` call to include:

```js
    actions: '<button class="ta-btn ta-btn--quiet" data-nav="goals">Edit goals</button>',
```

Append to `src/styles/app.css`:

```css
/* ============ GOALS VIEW ============ */
.ta-goal-row{padding:12px 14px;margin-bottom:8px;border-radius:8px}
.ta-goal-row__head{display:flex;align-items:center;gap:10px}
.ta-goal-rank{font-size:22px;width:24px;text-align:center;flex:none}
.ta-goal-title{flex:1;min-width:0}
.ta-goal-btns{display:flex;gap:4px;flex:none}
.ta-goal-btns .ta-mini-btn{min-width:44px;min-height:44px}
.ta-goal-fields{display:grid;grid-template-columns:1fr;gap:10px;margin-top:10px}
.ta-goal-fields label{display:flex;flex-direction:column;gap:3px;min-width:0}
.ta-goal-fields .ta-in{height:44px}
@media (min-width:760px){.ta-goal-fields{grid-template-columns:2fr 1fr}}
```

Run: `npm test` → ALL PASS.

- [ ] **Step 7: Commit**

```bash
git add src/storage/seasons.js tests/unit/seasons.test.js src/app/goals-page.js src/app/actions/goals.js src/app/overview.js src/app/router.js src/app/start.js src/styles/app.css tests/legacy/t16-overview.js
git commit -m "Goals view under the overview: rank, add, remove, and say what reaching each one looks like"
```

---

### Task A5: Baseline, Progress, Review and Today on the section component

**Goal:** Every non-Atlas page is built from `sectionHTML`, and Baseline, Progress and Review lead back to the overview.

**Files:**
- Modify: `src/app/review-page.js`, `src/app/progress-page.js`, `src/app/baseline-tests.js`, `src/app/today.js`, `src/styles/app.css`
- Modify: `tests/legacy/t04-review.js`, `tests/legacy/t09-progress.js`
- Create: `tests/legacy/t17-sections.js`

**Acceptance Criteria:**
- [ ] Review, Progress, Baseline, Today, Settings, the overview and Goals each have at least one `.ta-section`, and every `.ta-section` has exactly one `h2` and an `aria-label`
- [ ] No page uses `.ta-rv-sec`, and the class is gone from the stylesheet
- [ ] Baseline and Progress have a "Your plan" link back to the overview
- [ ] Each page has exactly one `h1`
- [ ] The text of every page is unchanged, apart from the back links

**Verify:** `npm test` → ALL PASS, including `t17-sections.js`

**Steps:**

- [ ] **Step 1: Write the failing suite**

Create `tests/legacy/t17-sections.js`:

```js
/* Every sectioned page outside the Atlas is built from the one section component. */
const {boot,ok,$,$$,has,txt,go,makePlan,finish}=require('./harness.js');
const PAGES=['today','plan','goals','review','progress','baseline','settings'];
let w=boot();makePlan(w);
for(const r of PAGES){
 go(w,r);
 const secs=$$(w,'#app .ta-section');
 ok(r+': built from sections',secs.length>=1);
 ok(r+': every section has one heading and a label',secs.every(s=>s.querySelectorAll('h2').length===1&&s.getAttribute('aria-label')===s.querySelector('h2').textContent));
 ok(r+': one page title',$$(w,'#app h1').length===1);
 ok(r+': the old section class is gone',!has(w,'.ta-rv-sec'));
}
for(const r of ['goals','review','progress','baseline']){go(w,r);ok(r+': links back to the plan',has(w,'.ta-page-pad [data-nav="plan"]'));}
go(w,'settings');ok('settings links back to Today',has(w,'.ta-page-pad [data-nav="today"]'));
ok('the stylesheet no longer has the old section class',!/\.ta-rv-sec/.test(w.document.querySelector('style').textContent));
finish([w]);
```

Run: `npm run test:legacy` → `t17-sections.js` FAILS on Review ("the old section class is gone").

- [ ] **Step 2: Review**

In `src/app/review-page.js`, add `import { sectionHTML } from './section.js';` and replace the seven `ta-rv-sec` lines at the end of `reviewHTML` (from `'<div class="ta-rv-sec"><h2 class="ta-title">Your week</h2>'` to the closing `</div></div>';`) with:

```js
  sectionHTML({title:'Your week',body:week})+
  sectionHTML({title:'Weekly dose',desc:'The shaded band is the sweet spot. The dot is your week. These are guides, and nothing is blocked.',body:rv.gauges.map(gaugeHTML).join('')})+
  sectionHTML({title:'Suggestions',cls:'no-print',desc:'Ranked by how much each would move the score. Apply one, and undo if you disagree. Dismiss anything you do not want to see.',body:sugs+(dis.length?'<p style="margin:12px 0 0"><button class="ta-btn ta-btn--text" style="padding:0" data-act="rv-restore">Bring back '+dis.length+' dismissed</button></p>':'')})+
  sectionHTML({title:'Goal coverage',desc:'Higher goals count more. Use the arrows to change the order.',body:goalsHTML})+
  sectionHTML({title:'What to expect, and when',desc:'Typical timelines for people who follow a plan like this. Yours will differ.',body:outHTML})+
  sectionHTML({title:'Confidence',body:cfHTML})+
  sectionHTML({title:'What this review cannot see',body:'<p class="ta-body-sm" style="margin:0">It scores the plan on paper. It cannot see your nutrition, sleep, stress, injuries, or how your body responds. Scores and timelines are guides, not promises or medical advice. If you have a health condition or an injury, check the plan with a clinician first.</p>'})+
  '</div>';
```

- [ ] **Step 3: Progress**

In `src/app/progress-page.js`, add `import { pageHeadHTML, sectionHTML } from './section.js';`. In `progressHTML`, replace everything from `return '<div class="ta-entry" style="max-width:720px"><div class="no-print">` to the end of the function with:

```js
 return '<div class="ta-entry" style="max-width:720px">'+
  pageHeadHTML({back:{nav:'plan',label:'Your plan'},title:'Your progress',lead:'Your own numbers, side by side. Nothing here is scored or graded, and it only shows what you have logged.'})+
  sectionHTML({title:'Since you started',body:logs.length?'<p class="ta-body-sm" style="margin:0">'+logs.length+' session'+(logs.length===1?'':'s')+' logged, '+nSets+' set'+(nSets===1?'':'s')+', starting '+esc(pgDate((first.date||'').slice(0,10)))+'.</p>':'<p class="ta-muted ta-body-sm" style="margin:0">Nothing logged yet. Finish a session and it appears here.</p>'})+
  sectionHTML({title:'Your lifts and exercises',desc:'The top set is your heaviest set, and the most reps at that weight. Bodyweight exercises use reps.',body:hist.length?hist.map(function(h){return liftRowHTML(h);}).join(''):'<p class="ta-muted ta-body-sm" style="margin:0">Log a session with load and reps and your lifts show up here.</p>'})+
  sectionHTML({title:'Your baseline',desc:'Four tests plus two optional ones. Each test has step-by-step instructions, a timer, and a link to see it done. Use the same method each time.',
   actions:'<button class="ta-btn ta-btn--text" style="padding:0" data-nav="baseline">Open baseline</button>',
   body:core.map(testRowHTML).join('')+
    (more.length?'<details style="margin-top:14px"><summary class="ta-body-sm" style="cursor:pointer">More tests</summary>'+more.map(testRowHTML).join('')+'</details>':'')+
    '<details style="margin-top:10px"><summary class="ta-body-sm" style="cursor:pointer">Body measurements (optional)</summary><p class="ta-muted ta-body-sm" style="margin:8px 0 0">Skip these if tracking numbers is not helpful for you. There are no targets here and nothing is compared to a norm.</p>'+body.map(testRowHTML).join('')+'</details>'+
    '<div style="margin-top:14px">'+(custom.length?custom.map(testRowHTML).join(''):'')+'<button class="ta-btn ta-btn--quiet" data-act="mt-new" style="margin-top:8px">Add your own test</button></div>'})+
  '</div>';
```

- [ ] **Step 4: Baseline**

In `src/app/baseline-tests.js`, add `import { pageHeadHTML, sectionHTML } from './section.js';`. In `baselinePageHTML`, replace everything from `return '<div class="ta-entry" style="max-width:680px">` to the end of the function with:

```js
 return '<div class="ta-entry" style="max-width:680px">'+
  pageHeadHTML({back:{nav:'plan',label:'Your plan'},title:'Your baseline'})+
  '<p class="ta-body-sm" style="margin:0">Four short tests, plus two optional ones. They set your starting levels and let you see your own change later. About 35 minutes all together, or do one at a time. Retest every 4 to 6 weeks.</p>'+
  '<p class="ta-muted ta-body-sm" style="margin:8px 0 0">Done in this order, balance comes before you are tired and the walk or run comes last. <button class="ta-btn ta-btn--text" style="padding:0;min-height:0" data-act="t-safety">Safety notes</button> <button class="ta-btn ta-btn--text" style="padding:0;min-height:0" data-nav="progress">Your progress</button></p>'+
  (nextT?'<div style="margin:18px 0 6px"><button class="ta-btn ta-btn--commit ta-btn--block" data-act="t-open" data-id="'+nextT.id+'">Start: '+esc(nextT.name)+'</button></div>':'<p class="ta-body-sm" style="margin:18px 0 6px">Every test has a result. Retest any of them below when you are ready.</p>')+
  sectionHTML({title:'The tests',body:rows})+
  sectionHTML({title:'How your results shape your plan',
   body:(ins.length?ins.map(function(x){return '<div class="ta-body-sm" style="margin-top:6px">'+esc(x)+'</div>';}).join(''):'<div class="ta-muted ta-body-sm">After your first tests, your push-up level, leg work, balance work, and cardio type are set from your own results.</div>')+
    (ins.length&&isCommitted()?'<button class="ta-btn ta-btn--quiet" style="margin-top:10px" data-act="bl-apply">Apply to my current sessions</button>':'')+
    '<p class="ta-muted ta-body-sm" style="margin:16px 0 0">Results are your own numbers, shown side by side. The only health lines shown are the 10-second balance hold and waist under half your height, both from published research or guidance.</p>'})+
  '</div>';
```

The link to Progress stays on the page, as text beside "Safety notes", because `t09-progress.js` and the test flow use it.

- [ ] **Step 5: Today**

In `src/app/today.js`, add `import { sectionHTML } from './section.js';`. In `todayHTML`, replace everything from the line `'<div style="font-weight:500;font-size:14px">This week</div>'+(isRot(pp)?rotWeekHTML(pp):weekStripHTML(pp))+` to the closing `'</div>';` with:

```js
  sectionHTML({id:'today-week',title:'This week',body:(isRot(pp)?rotWeekHTML(pp):weekStripHTML(pp))})+
  sectionHTML({id:'today-coverage',title:'Plan coverage',body:'<div style="display:flex;gap:16px;align-items:center">'+coverage(cov,96)+'<div class="ta-muted ta-body-sm">'+cov.map(function(c){return c.group+' '+c.covered+'/'+c.total;}).join(' · ')+'</div></div>'+
   '<p style="margin:14px 0 0"><button class="ta-btn ta-btn--text" style="padding:0" data-nav="progress">Your progress</button></p>'})+
  (!back&&isCommitted()&&!loadTests().entries.length&&!ctx.LS.getItem('ta2-baseline-dismissed')?'<div class="ta-panel" style="margin-top:18px;padding:14px 16px;border-radius:8px"><div style="font-weight:500">Take your baseline, if you like.</div><div class="ta-muted ta-body-sm" style="margin:4px 0 10px">Four short tests, each with a timer and step-by-step instructions. They set your starting levels and let you see your own change later. About 35 minutes, or one test at a time.</div><div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-nav="baseline">See the tests</button><button class="ta-btn ta-btn--text" data-act="baseline-dismiss">Not now</button></div></div>':'')+
  (!back?sectionHTML({id:'today-review',title:reviewDue?'Block review is ready':'Block review in '+daysLeft+' days',desc:'See what worked and what to try next.',actions:reviewDue?'<button class="ta-btn ta-btn--quiet" data-act="blockreview">Preview</button>':''}):'')+
  '</div>';
```

The two "no plan" and "nothing scheduled" returns near the top of `todayHTML` are single messages, not sectioned pages, and stay as they are. `t17-sections.js` opens Today with a plan, so it sees the sections.

- [ ] **Step 6: Remove the old class**

In `src/styles/app.css`, delete the two `.ta-rv-sec` lines kept in Task A1.

In `tests/legacy/t04-review.js` lines 24, 27 and 34, and `tests/legacy/t09-progress.js` lines 25 and 41, replace `.ta-rv-sec` with `.ta-section`. Nothing else in those checks changes.

Run: `npm test` → ALL PASS.

If a check in `t09-progress.js` or `t11.js` fails on Today or Progress, compare the page text before and after: the text must be the same apart from "Back to Today" becoming "Your plan" on Progress, and "Your progress" becoming an inline link on Baseline. Fix the page, not the check, unless the check asserts one of those two links.

- [ ] **Step 7: Commit**

```bash
git add src/app/review-page.js src/app/progress-page.js src/app/baseline-tests.js src/app/today.js src/styles/app.css tests/legacy/t04-review.js tests/legacy/t09-progress.js tests/legacy/t17-sections.js
git commit -m "Baseline, Progress, Review and Today are built from the section component and lead back to the plan"
```
