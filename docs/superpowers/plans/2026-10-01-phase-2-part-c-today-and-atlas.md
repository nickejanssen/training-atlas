# Phase 2, Part C: Today, quick logging, and the Atlas hooks

> Part of [Phase 2: Planner surfaces](2026-10-01-phase-2-planner-surfaces.md). Read the index first. Parts A and B must be complete.

**Goal of this part:** there is a reason to open the app on a day with nothing planned. Today has a rest-day state and a quick log for training outside the plan. Any Atlas entry can be added to the plan, added to a session, or logged as done, each in one tap.

**State of the code in this part.** None of it was run during planning. Every task is test-first.

**What an activity is.** An activity is training that did not come from a planned session: a walk, a class, a game. It is its own record (the `activities` collection has existed since Phase 1 and is already in backups). It has a name, an optional Atlas plate, a kind, optional minutes, an intensity, an optional distance, and a date. Cardio and skill activities feed the endurance count from Part B. No activity is ever counted toward muscle sets, because the app does not know which exercises were done.

---

### Task C1: Activity records

**Goal:** Pure functions to log, change, remove and list activities, with validation in the app's voice.

**Files:**
- Create: `src/storage/activities.js`
- Create: `tests/unit/activities.test.js`

**Acceptance Criteria:**
- [ ] `logActivityIn` saves a valid activity and returns it. It refuses an empty name, minutes outside 1 to 600, and a distance that is not above zero
- [ ] Minutes and distance are optional
- [ ] `updateActivityIn` applies the same rules to a change
- [ ] `removeActivityIn` sets the deleted flag and keeps the record
- [ ] `activitiesBetween` returns live activities in a time range, newest first

**Verify:** `npx vitest run tests/unit/activities.test.js` → all pass

**Steps:**

- [ ] **Step 1: Write the failing test**

Create `tests/unit/activities.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { emptyDb, live } from '../../src/storage/records.js';
import { logActivityIn, updateActivityIn, removeActivityIn, activitiesBetween, ACTIVITY_TYPES, INTENSITIES } from '../../src/storage/activities.js';

const tools = db => { const touched = []; let n = 0; return { db, touched, touch: (c, id) => touched.push(c + ':' + id), now: () => '2026-10-06T15:00:00.000Z', newId: p => p + '-' + (++n) }; };
const withAthlete = () => { const db = emptyDb(); db.athletes.a = { id: 'a', createdAt: 'x', updatedAt: 'x', deleted: false }; return db; };

describe('logging an activity', () => {
  it('offers six kinds and three intensities', () => {
    expect(ACTIVITY_TYPES).toEqual(['strength', 'cardio', 'mobility', 'skill', 'recovery', 'other']);
    expect(INTENSITIES).toEqual(['easy', 'moderate', 'hard']);
  });
  it('saves what was given and fills in the rest', () => {
    const t = tools(withAthlete());
    const r = logActivityIn(t, { name: '  Walk with the dog ', type: 'cardio', minutes: 40, intensity: 'easy', distance: { value: 3, unit: 'km' } });
    expect(r.ok).toBe(true);
    expect(r.activity).toEqual({ id: 'act-1', createdAt: '2026-10-06T15:00:00.000Z', updatedAt: '2026-10-06T15:00:00.000Z', deleted: false, athleteId: 'a',
      date: '2026-10-06T15:00:00.000Z', name: 'Walk with the dog', plate: null, type: 'cardio', minutes: 40, intensity: 'easy', distance: { value: 3, unit: 'km' }, notes: '' });
    expect(t.touched).toEqual(['activities:act-1']);
  });
  it('lets minutes, distance, kind and intensity be left out', () => {
    const r = logActivityIn(tools(emptyDb()), { name: 'Yoga', plate: '330' });
    expect(r.activity).toMatchObject({ name: 'Yoga', plate: '330', type: 'other', minutes: null, intensity: 'moderate', distance: null, athleteId: null });
  });
  it('refuses an empty name', () => {
    const t = tools(emptyDb());
    expect(logActivityIn(t, { name: '   ', type: 'cardio' })).toEqual({ ok: false, error: 'Say what you did.' });
    expect(live(t.db.activities)).toEqual([]);
  });
  it('refuses minutes outside 1 to 600, and rounds to a whole minute', () => {
    const t = tools(emptyDb());
    expect(logActivityIn(t, { name: 'Run', minutes: 0 }).error).toBe('Minutes must be between 1 and 600.');
    expect(logActivityIn(t, { name: 'Run', minutes: 601 }).ok).toBe(false);
    expect(logActivityIn(t, { name: 'Run', minutes: 'soon' }).ok).toBe(false);
    expect(logActivityIn(t, { name: 'Run', minutes: 29.6 }).activity.minutes).toBe(30);
  });
  it('refuses a distance that is not a number above zero, or a unit it does not know', () => {
    const t = tools(emptyDb());
    expect(logActivityIn(t, { name: 'Run', distance: { value: 0, unit: 'km' } }).error).toBe('Distance must be a number above zero.');
    expect(logActivityIn(t, { name: 'Run', distance: { value: 'far', unit: 'km' } }).ok).toBe(false);
    expect(logActivityIn(t, { name: 'Run', distance: { value: 5, unit: 'leagues' } }).ok).toBe(false);
    expect(logActivityIn(t, { name: 'Run', distance: { value: 5, unit: 'mi' } }).activity.distance).toEqual({ value: 5, unit: 'mi' });
  });
  it('falls back to "other" and "moderate" for a kind or intensity it does not know', () => {
    const a = logActivityIn(tools(emptyDb()), { name: 'Thing', type: 'juggling', intensity: 'brutal' }).activity;
    expect(a.type).toBe('other'); expect(a.intensity).toBe('moderate');
  });
  it('keeps a name to 60 characters and notes to 200', () => {
    const a = logActivityIn(tools(emptyDb()), { name: 'x'.repeat(90), notes: 'y'.repeat(300) }).activity;
    expect(a.name.length).toBe(60); expect(a.notes.length).toBe(200);
  });
});

describe('changing and removing an activity', () => {
  it('changes fields under the same rules', () => {
    const t = tools(emptyDb()); const id = logActivityIn(t, { name: 'Walk', minutes: 30 }).activity.id;
    expect(updateActivityIn(t, id, { minutes: 45, intensity: 'hard' }).ok).toBe(true);
    expect(t.db.activities[id]).toMatchObject({ name: 'Walk', minutes: 45, intensity: 'hard' });
    expect(updateActivityIn(t, id, { name: '' }).ok).toBe(false);
    expect(updateActivityIn(t, id, { minutes: null }).ok).toBe(true);
    expect(t.db.activities[id].minutes).toBeNull();
    expect(updateActivityIn(t, 'nope', { name: 'x' }).ok).toBe(false);
  });
  it('removing keeps the record and flags it', () => {
    const t = tools(emptyDb()); const id = logActivityIn(t, { name: 'Walk' }).activity.id;
    expect(removeActivityIn(t, id)).toBe(true);
    expect(t.db.activities[id].deleted).toBe(true);
    expect(removeActivityIn(t, 'nope')).toBe(false);
  });
});

describe('listing activities', () => {
  it('returns live ones in a time range, newest first', () => {
    const t = tools(emptyDb());
    const a = logActivityIn(t, { name: 'Mon', date: '2026-10-05T08:00:00.000Z' }).activity;
    const b = logActivityIn(t, { name: 'Tue', date: '2026-10-06T08:00:00.000Z' }).activity;
    const c = logActivityIn(t, { name: 'Gone', date: '2026-10-06T09:00:00.000Z' }).activity; removeActivityIn(t, c.id);
    logActivityIn(t, { name: 'Next week', date: '2026-10-13T08:00:00.000Z' });
    const from = Date.parse('2026-10-05T00:00:00.000Z'), to = Date.parse('2026-10-12T00:00:00.000Z');
    expect(activitiesBetween(t.db, from, to).map(x => x.id)).toEqual([b.id, a.id]);
  });
});
```

Run: `npx vitest run tests/unit/activities.test.js` → FAIL, the module does not exist.

- [ ] **Step 2: Write `src/storage/activities.js`**

```js
/* Activities: training that did not come from a planned session. A walk, a class, a game.
   Each function takes t = { db, touch, now, newId }. Error text is shown to the person as written. */
import { addRecord, live, patchRecord } from './records.js';
import { currentAthlete } from './plan-queries.js';

export const ACTIVITY_TYPES = ['strength', 'cardio', 'mobility', 'skill', 'recovery', 'other'];
export const INTENSITIES = ['easy', 'moderate', 'hard'];
const UNITS = ['km', 'mi'];

/* Checks the fields that were given and returns them cleaned, or an error. Fields not given are left out. */
function clean(f) {
  const out = {};
  if ('name' in f) { const name = String(f.name || '').trim().slice(0, 60); if (!name) return { error: 'Say what you did.' }; out.name = name; }
  if ('plate' in f) out.plate = f.plate ? String(f.plate) : null;
  if ('type' in f) out.type = ACTIVITY_TYPES.indexOf(f.type) > -1 ? f.type : 'other';
  if ('intensity' in f) out.intensity = INTENSITIES.indexOf(f.intensity) > -1 ? f.intensity : 'moderate';
  if ('minutes' in f) {
    if (f.minutes === null || f.minutes === undefined || f.minutes === '') out.minutes = null;
    else { const m = Math.round(+f.minutes); if (isNaN(m) || m < 1 || m > 600) return { error: 'Minutes must be between 1 and 600.' }; out.minutes = m; }
  }
  if ('distance' in f) {
    if (!f.distance || f.distance.value === '' || f.distance.value === null || f.distance.value === undefined) out.distance = null;
    else {
      const v = +f.distance.value;
      if (isNaN(v) || v <= 0 || v > 1000 || UNITS.indexOf(f.distance.unit) < 0) return { error: 'Distance must be a number above zero.' };
      out.distance = { value: Math.round(v * 100) / 100, unit: f.distance.unit };
    }
  }
  if ('notes' in f) out.notes = String(f.notes || '').slice(0, 200);
  if ('date' in f && f.date) out.date = String(f.date);
  return { fields: out };
}

export function logActivityIn(t, f) {
  const c = clean(Object.assign({ name: '', plate: null, type: 'other', intensity: 'moderate', minutes: null, distance: null, notes: '' }, f));
  if (c.error) return { ok: false, error: c.error };
  const a = currentAthlete(t.db);
  const activity = addRecord(t, 'activities', Object.assign({ id: t.newId('act'), athleteId: a ? a.id : null, date: t.now() }, c.fields));
  return { ok: true, activity };
}

export function updateActivityIn(t, id, f) {
  const cur = t.db.activities[id];
  if (!cur || cur.deleted) return { ok: false, error: 'That entry is not here any more.' };
  const c = clean(f);
  if (c.error) return { ok: false, error: c.error };
  return { ok: true, activity: patchRecord(t, 'activities', id, c.fields) };
}

export function removeActivityIn(t, id) {
  const cur = t.db.activities[id];
  if (!cur || cur.deleted) return false;
  patchRecord(t, 'activities', id, { deleted: true });
  return true;
}

export function activitiesBetween(db, fromMs, toMs) {
  return live(db.activities).filter(a => { const ms = new Date(a.date).getTime(); return ms >= fromMs && ms < toMs; }).sort((a, b) => (a.date < b.date ? 1 : -1));
}
```

In the first test, the key order of the saved record is `id, createdAt, updatedAt, deleted`, then the fields. `toEqual` does not check key order, so the test passes with the order `addRecord` produces.

Run: `npx vitest run tests/unit/activities.test.js` → all pass.

- [ ] **Step 3: Commit**

```bash
git add src/storage/activities.js tests/unit/activities.test.js
git commit -m "Activity records: log, change, remove and list training outside the plan"
```

---

### Task C2: The quick log, and Today's rest day

**Goal:** Today says "Rest day" when nothing is planned, offers a quick log on every day, and lists what was logged today.

**Files:**
- Create: `src/app/quick-log.js`
- Create: `src/app/actions/quick-log.js`
- Create: `tests/legacy/t19-today-quick-log.js`
- Modify: `src/app/today.js`, `src/app/router.js`, `src/app/start.js`, `src/styles/app.css`

**Acceptance Criteria:**
- [ ] On a day with a session, Today opens straight into it, as before, and also offers "Log something else you did"
- [ ] On a fixed-days plan, on a day with no session, Today's title is "Rest day", it names the next session and its day, and the next session can still be started from there
- [ ] A rotation has no rest-day state
- [ ] The quick log asks what, what kind, how long, how hard, and (for cardio and skill) how far
- [ ] No number or choice in the quick log is free text. The name is the only typed field, apart from distance, which is a number box
- [ ] Typing in the name survives tapping a chip
- [ ] A saved activity shows under "Also today" with Change and Remove, and in the week's "Done so far" endurance
- [ ] Escape closes the sheet

**Verify:** `npm test` → ALL PASS, including `t19-today-quick-log.js`

**Steps:**

- [ ] **Step 1: Write the failing suite**

Create `tests/legacy/t19-today-quick-log.js`:

```js
/* Today's rest day, and the quick log for training outside the plan. */
const {boot,ok,$,$$,has,click,input,key,txt,sheetT,go,DAY,handPlan,finish}=require('./harness.js');
const acts=w=>Object.values(w.__ta.store.db.activities).filter(a=>!a.deleted);

// ===== a session day =====
let w=boot(handPlan(),'today');
ok('on a session day Today opens straight into the session',$(w,'#app h1').textContent==='Strength A'&&has(w,'[data-act="startsession"][data-id="A"]'));
ok('and offers to log something else',has(w,'[data-act="ql-open"]')&&/Log something else you did/.test(txt(w)));
ok('with nothing logged there is no Also today section',!/Also today/.test(txt(w)));

// ===== a rest day =====
w.__shift+=DAY;w.eval('render()');
ok('on a day with nothing planned the title is Rest day',$(w,'#app h1').textContent==='Rest day');
ok('it names the next session and its day',/Nothing is planned for today\. Next: Thursday, Strength B\./.test(txt(w)));
ok('the next session can still be started from here',has(w,'[data-act="startsession"][data-id="B"][data-day="3"]')&&/Do Thursday.s session today/.test(txt(w)));
ok('the main action on a rest day is the quick log',/Log something you did/.test($(w,'.ta-panel [data-act="ql-open"]').textContent));
ok('no guilt and no streaks on a rest day',!/missed|streak|behind|should/i.test(txt(w)));

// ===== the quick log =====
click(w,'.ta-panel [data-act="ql-open"]');
ok('the sheet asks what, what kind, how long and how hard',/Log something you did/.test(sheetT(w))&&has(w,'#ql-name')&&$$(w,'[data-act="ql-type"]').length===6&&$$(w,'[data-act="ql-int"]').length===3&&has(w,'[data-act="ql-min-inc"]'));
ok('minutes start at 30 and moderate is preselected',$(w,'[data-ql="minutes"]').textContent==='30'&&$(w,'[data-act="ql-int"][aria-pressed="true"]').getAttribute('data-v')==='moderate');
ok('distance is not asked until the kind is cardio or skill',!has(w,'#ql-dist'));
click(w,'[data-act="ql-save"]');
ok('it will not save without a name, and says so',/Say what you did/.test(sheetT(w))&&acts(w).length===0&&has(w,'#ql-name'));
input(w,'#ql-name','Walk with the dog');
click(w,'[data-act="ql-type"][data-v="cardio"]');
ok('typing survives tapping a chip, and distance now shows',$(w,'#ql-name').value==='Walk with the dog'&&has(w,'#ql-dist'));
click(w,'[data-act="ql-min-inc"]');click(w,'[data-act="ql-min-inc"]');
ok('minutes move in fives',$(w,'[data-ql="minutes"]').textContent==='40');
click(w,'[data-act="ql-int"][data-v="easy"]');input(w,'#ql-dist','3');
ok('the distance unit follows the units setting and can be switched',$(w,'[data-act="ql-unit"]').textContent==='mi');
click(w,'[data-act="ql-save"]');
const a=acts(w)[0];
ok('saving records the activity',acts(w).length===1&&a.name==='Walk with the dog'&&a.type==='cardio'&&a.minutes===40&&a.intensity==='easy'&&a.distance.value===3&&a.distance.unit==='mi'&&a.plate===null);
ok('the sheet closes and Today lists it',!has(w,'#ql-name')&&/Also today/.test(txt(w))&&/Walk with the dog/.test(txt(w))&&/Cardio · 40 min · easy · 3 mi/.test(txt(w)));
ok('This week says what was done outside the plan',/Outside the plan this week: Walk with the dog on Tuesday/.test(txt(w)));
go(w,'plan');click(w,'#sec-load [data-act="map-mode"][data-v="done"]');
ok('it feeds this week\'s endurance',/40 min easy/.test($(w,'#sec-load').textContent)&&/3 mi/.test($(w,'#sec-load').textContent));

// ===== change and remove =====
go(w,'today');click(w,'[data-act="ql-edit"]');
ok('an activity reopens with its values',$(w,'#ql-name').value==='Walk with the dog'&&$(w,'[data-act="ql-int"][aria-pressed="true"]').getAttribute('data-v')==='easy'&&$(w,'[data-ql="minutes"]').textContent==='40'&&$(w,'#ql-dist').value==='3');
click(w,'[data-act="ql-int"][data-v="hard"]');click(w,'[data-act="ql-save"]');
ok('and can be changed without making a second one',acts(w).length===1&&acts(w)[0].intensity==='hard');
click(w,'[data-act="ql-open"]');key(w,'Escape');
ok('Escape closes the sheet',!has(w,'#ql-name'));
click(w,'[data-act="act-remove"]');
ok('an activity can be removed',acts(w).length===0&&!/Also today/.test(txt(w)));
ok('removed activities are kept as deleted records',Object.values(w.__ta.store.db.activities).length===1);

// ===== a rotation has no rest day =====
let r=boot(handPlan(),'week');click(r,'[data-act="set-mode"][data-v="rotation"]');r.__shift+=DAY;go(r,'today');
ok('a rotation always shows the next session',$(r,'#app h1').textContent!=='Rest day'&&has(r,'[data-act="startsession"]')&&has(r,'[data-act="ql-open"]'));

// ===== backups carry activities =====
go(w,'today');click(w,'[data-act="ql-open"]');input(w,'#ql-name','Climbing');click(w,'[data-act="ql-type"][data-v="skill"]');click(w,'[data-act="ql-save"]');
click(w,'[data-act="opendata"]');click(w,'[data-act="export-copy"]');
const B=JSON.parse($(w,'#backup-text').value);
ok('a backup carries activities',Object.values(B.db.activities).some(x=>x.name==='Climbing'));

ok('no em dashes on Today or in the sheet',!/\u2014/.test(txt(w)+sheetT(w)+txt(r)));
finish([w,r]);
```

Run: `npm run test:legacy` → `t19-today-quick-log.js` FAILS at "and offers to log something else".

- [ ] **Step 2: Write `src/app/quick-log.js`**

```js
/* The quick log: one sheet for training that did not come from the plan. */
import { db } from './db.js';
import { unitPref } from './data-access.js';
import { chipRow, esc } from './html.js';
import { DAYS_L, TYPES } from '../engine/constants.js';
import { weekStartMs } from '../engine/schedule.js';
import { activitiesBetween } from '../storage/activities.js';

/* What is in the sheet while it is open. id is set when changing an existing activity. */
export const logSheet = { open: false, id: null, name: '', plate: null, type: 'other', minutes: 30, intensity: 'moderate', distance: '', unit: 'km', err: '' };

export const KIND_LABEL = { strength: TYPES.strength.label, cardio: TYPES.cardio.label, mobility: TYPES.mobility.label, skill: TYPES.skill.label, recovery: TYPES.recovery.label, other: 'Something else' };
const KINDS = ['strength', 'cardio', 'mobility', 'skill', 'recovery', 'other'].map(k => [k, KIND_LABEL[k]]);
const LEVELS = [['easy', 'Easy'], ['moderate', 'Moderate'], ['hard', 'Hard']];
const hasDistance = type => type === 'cardio' || type === 'skill';

export function openQuickLog(seed) {
  Object.assign(logSheet, { open: true, id: null, name: '', plate: null, type: 'other', minutes: 30, intensity: 'moderate', distance: '', unit: unitPref() === 'kg' ? 'km' : 'mi', err: '' }, seed || {});
}
export function editQuickLog(a) {
  openQuickLog({ id: a.id, name: a.name, plate: a.plate, type: a.type, minutes: a.minutes === null ? 0 : a.minutes, intensity: a.intensity,
    distance: a.distance ? String(a.distance.value) : '', unit: a.distance ? a.distance.unit : (unitPref() === 'kg' ? 'km' : 'mi') });
}

export function quickLogHTML() {
  const s = logSheet;
  return '<div class="ta-scrim" data-act="ql-close"></div><div class="ta-sheetwrap" style="max-width:520px"><div class="ta-sheet ta-enter" style="max-height:90vh;overflow:auto" role="dialog" aria-modal="true" aria-label="Log something you did">' +
    '<h2 class="ta-title" style="margin:0 0 4px">' + (s.id ? 'Change what you logged' : 'Log something you did') + '</h2>' +
    '<p class="ta-muted ta-body-sm" style="margin:0 0 14px">For training outside your plan: a walk, a class, a game.</p>' +
    '<label class="ta-body-sm ta-muted" style="display:block">What<input id="ql-name" class="ta-in" maxlength="60" value="' + esc(s.name) + '" placeholder="For example, a walk"></label>' +
    '<div class="ta-body-sm ta-muted" style="margin:14px 0 6px">What kind</div><div class="ta-lenses" style="flex-wrap:wrap">' + chipRow(KINDS, 'ql-type', s.type) + '</div>' +
    '<div class="ta-ql-grid">' +
    '<div><div class="ta-body-sm ta-muted" style="margin-bottom:6px">Minutes</div><div class="ta-rx-step">' +
    '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ql-min-dec" aria-label="Fewer minutes"' + (s.minutes <= 0 ? ' disabled' : '') + '>−</button>' +
    '<span class="ta-data" data-ql="minutes" aria-live="polite">' + (s.minutes > 0 ? s.minutes : 'Not set') + '</span>' +
    '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ql-min-inc" aria-label="More minutes"' + (s.minutes >= 600 ? ' disabled' : '') + '>+</button></div></div>' +
    (hasDistance(s.type) ? '<div><div class="ta-body-sm ta-muted" style="margin-bottom:6px">Distance (optional)</div><div class="ta-rx-range" style="margin-top:0"><input id="ql-dist" class="ta-in" inputmode="decimal" value="' + esc(s.distance) + '" aria-label="Distance, optional"><button class="ta-btn ta-btn--quiet" data-act="ql-unit" aria-label="Switch between kilometres and miles">' + s.unit + '</button></div></div>' : '') +
    '</div>' +
    '<div class="ta-body-sm ta-muted" style="margin:14px 0 6px">How hard</div><div class="ta-lenses">' + chipRow(LEVELS, 'ql-int', s.intensity) + '</div>' +
    '<p id="ql-err" class="ta-body-sm" style="margin:12px 0 0;min-height:20px;color:var(--danger)" role="alert">' + esc(s.err) + '</p>' +
    '<div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="ql-close">Cancel</button><button class="ta-btn ta-btn--commit" style="flex:1" data-act="ql-save">Save</button></div>' +
    '</div></div>';
}

/* "Cardio · 40 min · easy · 3 mi" */
export function activityLine(a) {
  const parts = [KIND_LABEL[a.type] || KIND_LABEL.other];
  if (a.minutes) parts.push(a.minutes + ' min');
  parts.push(a.intensity);
  if (a.distance) parts.push(a.distance.value + ' ' + a.distance.unit);
  return parts.join(' · ');
}
export function activityRowHTML(a) {
  return '<div class="ta-act-row"><div style="min-width:0"><div style="font-weight:500">' + esc(a.name) + '</div><div class="ta-muted ta-body-sm">' + esc(activityLine(a)) + '</div></div>' +
    '<div class="ta-act-row__btns"><button class="ta-btn ta-btn--text" data-act="ql-edit" data-id="' + a.id + '">Change</button><button class="ta-btn ta-btn--text" data-act="act-remove" data-id="' + a.id + '">Remove</button></div></div>';
}
export function todayActivities() {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  return activitiesBetween(db(), d0.getTime(), d0.getTime() + 86400000);
}
/* "Outside the plan this week: Walk on Tuesday, Climbing on Saturday." or '' */
export function weekActivitiesLine() {
  const t0 = weekStartMs(), list = activitiesBetween(db(), t0, t0 + 7 * 86400000).reverse();
  if (!list.length) return '';
  return 'Outside the plan this week: ' + list.map(a => a.name + ' on ' + DAYS_L[(new Date(a.date).getDay() + 6) % 7]).join(', ') + '.';
}
```

- [ ] **Step 3: Write `src/app/actions/quick-log.js`**

```js
/* The quick log sheet, and the activities listed on Today. */
import { change, db } from '../db.js';
import { toast } from '../html.js';
import { editQuickLog, logSheet, openQuickLog } from '../quick-log.js';
import { render } from '../router.js';
import { logActivityIn, removeActivityIn, updateActivityIn } from '../../storage/activities.js';

function open() { openQuickLog(); render(); }
function close() { logSheet.open = false; render(); }
function edit(act) { const a = db().activities[act.getAttribute('data-id')]; if (!a || a.deleted) return; editQuickLog(a); render(); }
function type(act) { logSheet.type = act.getAttribute('data-v'); render(); }
function intensity(act) { logSheet.intensity = act.getAttribute('data-v'); render(); }
function minutes(act, a) { logSheet.minutes = Math.max(0, Math.min(600, logSheet.minutes + (a === 'ql-min-inc' ? 5 : -5))); render(); }
function unit() { logSheet.unit = logSheet.unit === 'km' ? 'mi' : 'km'; render(); }
function save() {
  const s = logSheet, far = s.type === 'cardio' || s.type === 'skill';
  const fields = { name: s.name, plate: s.plate, type: s.type, intensity: s.intensity, minutes: s.minutes > 0 ? s.minutes : null,
    distance: far && String(s.distance).trim() !== '' ? { value: String(s.distance).trim(), unit: s.unit } : null };
  const r = change(t => (s.id ? updateActivityIn(t, s.id, fields) : logActivityIn(t, fields)));
  if (!r.ok) { s.err = r.error; render(); return; }
  s.open = false; render(); toast(s.id ? 'Changed.' : 'Logged.');
}
function remove(act) {
  if (change(t => removeActivityIn(t, act.getAttribute('data-id')))) { render(); toast('Removed.'); }
}

export const actions = { 'ql-open': open, 'ql-close': close, 'ql-edit': edit, 'ql-type': type, 'ql-int': intensity,
  'ql-min-inc': minutes, 'ql-min-dec': minutes, 'ql-unit': unit, 'ql-save': save, 'act-remove': remove };
```

- [ ] **Step 4: Wire the sheet in**

In `src/app/router.js`, add:

```js
import { logSheet, quickLogHTML } from './quick-log.js';
```

In `render()`, change the line that fills `sr.innerHTML` so the quick log comes second, after the data sheet:

```js
 sr.innerHTML=S.dataOpen?dataSheetHTML():(logSheet.open?quickLogHTML():(S.tSafetyOpen?safetySheetHTML():(mSheet.open&&S.current.view!=='gym'?measureSheetHTML():(sheet.open&&S.current.view!=='gym'?sessionSheetHTML():(S.gateOpen?planGateHTML():'')))));
```

In `src/app/start.js`:

```js
import { actions as quickLogActions } from './actions/quick-log.js';
import { logSheet } from './quick-log.js';
```

Add `quickLogActions` to the `Object.assign({}, …)` list that builds `ACTIONS`.

In the `input` listener, add at the top:

```js
  if(e.target.id==='ql-name'){ logSheet.name=e.target.value; logSheet.err=''; return; }
  if(e.target.id==='ql-dist'){ logSheet.distance=e.target.value; return; }
```

In the `keydown` listener, inside the `Escape` branch, add after the `S.dataOpen` line:

```js
   if(logSheet.open){ logSheet.open=false; render(); return; }
```

- [ ] **Step 5: Give Today its rest day and its list**

In `src/app/today.js`, add the imports:

```js
import { activityRowHTML, todayActivities, weekActivitiesLine } from './quick-log.js';
```

In `todayHTML`, directly after the line `var daysLeft=Math.max(0,(pp.weeks-wk)*7);`, add:

```js
 /* A rest day: fixed days, nothing placed on today, and not the lighter "welcome back" day. */
 var rest=!back&&!isRot(pp)&&next.dayIdx!==todayIndex();
 var acts=todayActivities(), outside=weekActivitiesLine();
```

Replace the three lines that build the head (the `'<div class="ta-muted ta-body-sm">'+(isRot(pp)?'Rotation':…` line, the `(back?'<h1 …Welcome back…':…)` expression, and the `'<div class="ta-panel" style="margin-bottom:24px">'…'</div>'+` panel) with:

```js
  '<div class="ta-muted ta-body-sm">'+(isRot(pp)?'Rotation':DAYS_L[todayIndex()])+', week '+wk+' of '+pp.weeks+'</div>'+
  (back?'<h1 class="ta-display" style="font-size:28px;margin:6px 0 4px">Welcome back.</h1><p class="ta-muted ta-body-sm" style="margin:0 0 20px">A lighter version of today is ready. Start where you are.</p>':
   (rest?'<h1 class="ta-display" style="font-size:28px;margin:6px 0 4px">Rest day</h1><p class="ta-muted ta-body-sm" style="margin:0 0 20px">Nothing is planned for today. Next: '+DAYS_L[next.dayIdx]+', '+esc(s.name)+'.</p>':
        '<h1 class="ta-display" style="font-size:28px;margin:6px 0 20px">'+esc(s.name)+'</h1>'))+
  (rest?
   '<div class="ta-panel" style="margin-bottom:24px"><button class="ta-btn ta-btn--block" data-act="ql-open">Log something you did</button>'+
    (itemCount(s)?'<button class="ta-btn ta-btn--text ta-btn--block" style="margin-top:6px;min-height:44px" data-act="startsession" data-id="'+next.id+'" data-day="'+next.dayIdx+'" data-light="0">Do '+DAYS_L[next.dayIdx]+'’s session today</button>':'')+'</div>':
   '<div class="ta-panel" style="margin-bottom:12px">'+(back?'<div class="ta-display" style="font-size:20px">'+esc(show.name)+'</div>':'')+
    '<div class="ta-data" style="font-size:14px;margin:4px 0 14px">'+itemCount(show)+' exercises · about '+show.min+' min</div>'+
    (itemCount(show)?'<button class="ta-btn ta-btn--commit ta-btn--block" data-act="startsession" data-id="'+next.id+'" data-day="'+next.dayIdx+'" data-light="'+(back?'1':'0')+'">Start session</button>':'<button class="ta-btn ta-btn--block" data-act="opensession" data-id="'+next.id+'">Add exercises first</button>')+(isRot(pp)?'<button class="ta-btn ta-btn--text ta-btn--block" style="margin-top:6px" data-act="rot-skip">Skip to the next session</button>':'')+'</div>'+
   '<p style="margin:0 0 24px"><button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="ql-open">Log something else you did</button></p>')+
  (acts.length?sectionHTML({id:'today-acts',title:'Also today',body:acts.map(activityRowHTML).join('')}):'')+
```

In the same function, change the `today-week` section (added in Task A5) so it carries the line about the week:

```js
  sectionHTML({id:'today-week',title:'This week',body:(isRot(pp)?rotWeekHTML(pp):weekStripHTML(pp))+(outside?'<p class="ta-muted ta-body-sm" style="margin:-12px 0 0">'+esc(outside)+'</p>':'')})+
```

On a rest day the red commit button is not used. The seal color is reserved for the one commit action on a screen, and on a rest day there is none.

Append to `src/styles/app.css`:

```css
/* ============ QUICK LOG AND ACTIVITIES ============ */
.ta-ql-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 20px;margin-top:14px;align-items:start}
@media (max-width:420px){.ta-ql-grid{grid-template-columns:1fr}}
.ta-act-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--rule)}
.ta-act-row__btns{display:flex;gap:12px;flex:none}
.ta-act-row__btns .ta-btn{min-height:44px}
```

Run: `npm test`.

If an existing suite fails because it opened Today on a day with no session and expected the session's name as the title, that check now describes a rest day. Change the check to expect `Rest day` as the title. `[data-act="startsession"]` is still on the page, so checks that tap it keep passing. Do not change any other kind of check.

Expected: ALL PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app/quick-log.js src/app/actions/quick-log.js src/app/today.js src/app/router.js src/app/start.js src/styles/app.css tests/legacy
git commit -m "Today: a rest-day state, a quick log for training outside the plan, and what was logged today"
```

---

### Task C3: The Atlas hooks

**Goal:** From any Atlas entry, with a saved plan: add it to the plan, add it to a session, or log it as done, each in one tap.

**Files:**
- Modify: `src/app/plan-edit.js`, `tests/unit/plan-edit.test.js`
- Create: `src/app/entry-hooks.js`
- Create: `src/app/actions/entry-hooks.js`
- Create: `tests/legacy/t20-atlas-hooks.js`
- Modify: `src/atlas/entry.js`, `src/app/start.js`, `src/styles/app.css`

**Acceptance Criteria:**
- [ ] `setSessionPlateIn` adds or removes a plate number on a session record, never twice, and does nothing when nothing changes
- [ ] With a saved plan, an entry shows "Add to a session" and "I did this" beside the existing "Add to plan"
- [ ] One tap on "Add to a session" adds the plate to the next session, adds it to the plan if it was not there, and then shows every session as a toggle so it can be moved
- [ ] One tap on "I did this" logs an activity for today named after the plate, with a way to add details or undo
- [ ] Adding to a session is one undo step on the week board
- [ ] Without a saved plan the entry is unchanged

**Verify:** `npx vitest run tests/unit/plan-edit.test.js` → all pass. `npm test` → ALL PASS, including `t20-atlas-hooks.js`.

**Steps:**

- [ ] **Step 1: Add the failing unit test**

Append to `tests/unit/plan-edit.test.js`:

```js
import { setSessionPlateIn } from '../../src/app/plan-edit.js';

describe('a plate on a session', () => {
  it('is added once, and removed', () => {
    const t = tools(db1());
    expect(setSessionPlateIn(t, 's1', '115', true)).toBe(true);
    expect(t.db.sessions.s1.plates).toEqual(['115']);
    setSessionPlateIn(t, 's1', '115', true);
    expect(t.db.sessions.s1.plates).toEqual(['115']);
    setSessionPlateIn(t, 's1', '204', true);
    setSessionPlateIn(t, 's1', '115', false);
    expect(t.db.sessions.s1.plates).toEqual(['204']);
  });
  it('touches only when something changed, and reports a missing session', () => {
    const t = tools(db1());
    setSessionPlateIn(t, 's1', '115', false);
    expect(t.touched).toEqual([]);
    expect(setSessionPlateIn(t, 'nope', '115', true)).toBe(false);
  });
});
```

Run: `npx vitest run tests/unit/plan-edit.test.js` → the new tests FAIL.

- [ ] **Step 2: Add `setSessionPlateIn` to `src/app/plan-edit.js`**

Add after `editSessionIn`:

```js
/* Put a plate on a session, or take it off. The plates on a session are the pips shown on its card. */
export function setSessionPlateIn(t, sessionId, plateNo, on) {
  return editSessionIn(t, sessionId, s => {
    const list = Array.isArray(s.plates) ? s.plates.slice() : [], i = list.indexOf(plateNo);
    if (on && i < 0) list.push(plateNo);
    if (!on && i > -1) list.splice(i, 1);
    s.plates = list;
  });
}
```

The test's session has no `plates` field, and removing a plate from it produces an empty list where there was none. `editSessionIn` compares the whole record, so that would count as a change. Guard it: in the function above, change the last line of the callback to:

```js
    if (list.length || Array.isArray(s.plates)) s.plates = list;
```

Run: `npx vitest run tests/unit/plan-edit.test.js` → all pass.

- [ ] **Step 3: Write the failing suite**

Create `tests/legacy/t20-atlas-hooks.js`:

```js
/* From any Atlas entry: add to plan, add to a session, or log as done, each in one tap. */
const {boot,ok,$,$$,has,click,txt,sheetT,toastT,go,PP,PLANNOS,handPlan,finish}=require('./harness.js');
const acts=w=>Object.values(w.__ta.store.db.activities).filter(a=>!a.deleted);
const plates=(w,id)=>w.__ta.store.db.sessions[id].plates||[];
const NO='115';

// ===== without a saved plan the entry is as it was =====
let n=boot(null,'plate:'+NO);
ok('without a saved plan there are no session or log actions',!has(n,'[data-act="entry-session"]')&&!has(n,'[data-act="entry-did"]')&&has(n,'#entry-add'));

// ===== with a saved plan =====
let w=boot(handPlan(),'plate:'+NO);
const name=w.eval('byNo["'+NO+'"].name');
ok('an entry offers all three actions',has(w,'#entry-add')&&has(w,'[data-act="entry-session"]')&&has(w,'[data-act="entry-did"]'));
ok('both new actions are full-size buttons with words',$$(w,'.ta-entry-hooks .ta-btn').every(b=>b.textContent.trim().length>3));

// add to a session
click(w,'[data-act="entry-session"]');
ok('one tap adds the plate to the next session',plates(w,'A').includes(NO)&&/Added to Strength A/.test(toastT(w)));
ok('and to the plan, if it was not there',PLANNOS(w).includes(NO)&&/Remove from plan/.test($(w,'#entry-add').textContent));
ok('it then shows every session so it can be moved',$$(w,'[data-act="entry-session-toggle"]').length===2&&$(w,'[data-act="entry-session-toggle"][data-id="A"]').getAttribute('aria-pressed')==='true'&&$(w,'[data-act="entry-session-toggle"][data-id="B"]').getAttribute('aria-pressed')==='false');
click(w,'[data-act="entry-session-toggle"][data-id="B"]');click(w,'[data-act="entry-session-toggle"][data-id="A"]');
ok('a session can be switched on and off',plates(w,'B').includes(NO)&&!plates(w,'A').includes(NO));
go(w,'week');
ok('the plate shows on that session\'s card',new RegExp(NO).test($(w,'[data-act="opensession"][data-id="B"]').textContent)&&!new RegExp(NO).test($(w,'[data-act="opensession"][data-id="A"]').textContent));
click(w,'[data-act="undo"]');
ok('each change is one undo step',plates(w,'A').includes(NO)&&plates(w,'B').includes(NO));

// I did this
go(w,'plate:'+NO);click(w,'[data-act="entry-did"]');
ok('one tap logs it for today, named after the plate',acts(w).length===1&&acts(w)[0].plate===NO&&acts(w)[0].name===name&&acts(w)[0].minutes===null&&/Logged for today/.test(toastT(w)));
ok('with a way to add details or undo',has(w,'.ta-entry-hooks [data-act="ql-edit"]')&&has(w,'.ta-entry-hooks [data-act="act-remove"]'));
click(w,'.ta-entry-hooks [data-act="ql-edit"]');
ok('Add details opens the quick log with the name filled in',/Change what you logged/.test(sheetT(w))&&$(w,'#ql-name').value===name);
click(w,'[data-act="ql-close"]');
go(w,'today');
ok('Today lists it',/Also today/.test(txt(w))&&new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(txt(w)));
go(w,'plate:'+NO);click(w,'.ta-entry-hooks [data-act="act-remove"]');
ok('undo removes it',acts(w).length===0&&!has(w,'.ta-entry-hooks [data-act="ql-edit"]'));

// another entry starts clean
go(w,'plate:204');
ok('another entry does not carry the last one\'s state',!has(w,'[data-act="entry-session-toggle"]')&&!has(w,'.ta-entry-hooks [data-act="ql-edit"]'));

ok('no em dashes on the entry',!/\u2014/.test(txt(w)+txt(n)));
finish([n,w]);
```

Run: `npm run test:legacy` → `t20-atlas-hooks.js` FAILS at "an entry offers all three actions".

- [ ] **Step 4: Write `src/app/entry-hooks.js`**

```js
/* What an Atlas entry can do for your training, once a plan is saved: add it to a session, or log it as done. */
import { db } from './db.js';
import { isCommitted, ppLoad } from './data-access.js';
import { esc } from './html.js';

/* Which entry has its session list open, and which activity was just logged from it. Reset when another entry opens. */
export const entryState = { no: null, pick: false, didId: null };

export function entryHooksHTML(p) {
  if (!isCommitted()) return '';
  const pp = ppLoad(); if (!pp) return '';
  if (entryState.no !== p.no) { entryState.no = p.no; entryState.pick = false; entryState.didId = null; }
  const ids = Object.keys(pp.sessions);
  const did = entryState.didId && db().activities[entryState.didId] && !db().activities[entryState.didId].deleted ? entryState.didId : null;
  const chips = entryState.pick ? '<div class="ta-body-sm ta-muted" style="margin:12px 0 6px">In these sessions. Tap to change.</div><div class="ta-lenses" style="flex-wrap:wrap">' +
    ids.map(id => { const s = pp.sessions[id], on = (s.plates || []).indexOf(p.no) > -1;
      return '<button class="ta-lens" style="min-height:44px" data-act="entry-session-toggle" data-id="' + id + '" data-no="' + p.no + '" aria-pressed="' + on + '">' + esc(s.name) + '</button>'; }).join('') + '</div>' : '';
  const logged = did ? '<p class="ta-body-sm" style="margin:12px 0 0">Logged for today. <button class="ta-btn ta-btn--text" style="min-height:44px" data-act="ql-edit" data-id="' + did + '">Add details</button> <button class="ta-btn ta-btn--text" style="min-height:44px" data-act="act-remove" data-id="' + did + '">Undo</button></p>' : '';
  return '<div class="ta-entry-hooks"><h2 class="ta-heading" style="margin:28px 0 10px">In your training</h2>' +
    '<div class="ta-entry-hooks__btns">' +
    (ids.length ? '<button class="ta-btn ta-btn--quiet" data-act="entry-session" data-no="' + p.no + '">Add to a session</button>' : '') +
    '<button class="ta-btn ta-btn--quiet" data-act="entry-did" data-no="' + p.no + '">I did this</button></div>' + chips + logged + '</div>';
}
```

- [ ] **Step 5: Write `src/app/actions/entry-hooks.js`**

```js
/* The Atlas entry's training actions. Each is one tap. */
import { change } from '../db.js';
import { isPlanned, ppLoad, toggleFocused } from '../data-access.js';
import { entryState } from '../entry-hooks.js';
import { toast } from '../html.js';
import { pushUndo, setSessionPlateIn } from '../plan-edit.js';
import { render } from '../router.js';
import { byNo } from '../../data/atlas.js';
import { nextSessionForToday } from '../../engine/schedule.js';
import { logActivityIn } from '../../storage/activities.js';

function setPlate(sessionId, no, on) { pushUndo(); change(t => setSessionPlateIn(t, sessionId, no, on)); }

/* One tap: the next session gets it. The list of sessions then opens, so it can be moved. */
function addToSession(act) {
  const no = act.getAttribute('data-no'), pp = ppLoad(); if (!pp) return;
  const next = nextSessionForToday(pp), id = next ? next.id : Object.keys(pp.sessions)[0];
  if (!id) { toast('Add a session to your plan first.'); return; }
  if (!isPlanned(no)) toggleFocused(no);
  setPlate(id, no, true);
  entryState.no = no; entryState.pick = true;
  render(); toast('Added to ' + pp.sessions[id].name + '.');
}
function toggleSession(act) {
  const no = act.getAttribute('data-no'), id = act.getAttribute('data-id');
  setPlate(id, no, act.getAttribute('aria-pressed') !== 'true');
  render();
}
/* One tap: logged for today, named after the plate. Details are optional and come after. */
function did(act) {
  const no = act.getAttribute('data-no'), p = byNo[no]; if (!p) return;
  const r = change(t => logActivityIn(t, { name: p.name, plate: no }));
  if (!r.ok) { toast(r.error); return; }
  entryState.no = no; entryState.didId = r.activity.id;
  render(); toast('Logged for today.');
}

export const actions = { 'entry-session': addToSession, 'entry-session-toggle': toggleSession, 'entry-did': did };
```

- [ ] **Step 6: Wire it in**

In `src/atlas/entry.js`, add the import:

```js
import { entryHooksHTML } from '../app/entry-hooks.js';
```

In `entryHTML`, add the hooks directly after the evidence panel. Change `evidencePanelHTML(p)+` to:

```js
  evidencePanelHTML(p)+
  entryHooksHTML(p)+
```

In `src/app/start.js`:

```js
import { actions as entryHookActions } from './actions/entry-hooks.js';
```

Add `entryHookActions` to the `Object.assign({}, …)` list that builds `ACTIONS`.

Append to `src/styles/app.css`:

```css
/* ============ ATLAS ENTRY: TRAINING ACTIONS ============ */
.ta-entry-hooks__btns{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ta-entry-hooks__btns .ta-btn:only-child{grid-column:1/-1}
```

Run: `npm test` → ALL PASS.

The test's undo check: after switching B on and A off, one Undo puts A back on (the last change was taking A off), and B stays on.

- [ ] **Step 7: Commit**

```bash
git add src/app/plan-edit.js tests/unit/plan-edit.test.js src/app/entry-hooks.js src/app/actions/entry-hooks.js src/atlas/entry.js src/app/start.js src/styles/app.css tests/legacy/t20-atlas-hooks.js
git commit -m "Atlas hooks: add an entry to a session or log it as done, each in one tap"
```
