import { describe, it, expect } from 'vitest';
import { emptyDb, live } from '../../src/storage/records.js';
import { logActivityIn, updateActivityIn, removeActivityIn, restoreActivityIn, activitiesBetween, ACTIVITY_TYPES, INTENSITIES } from '../../src/storage/activities.js';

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
  it('restoring brings a removed one back, and only a removed one', () => {
    const t = tools(emptyDb()); const id = logActivityIn(t, { name: 'Walk' }).activity.id;
    expect(restoreActivityIn(t, id)).toBe(false);
    removeActivityIn(t, id);
    expect(restoreActivityIn(t, id)).toBe(true);
    expect(t.db.activities[id].deleted).toBe(false);
    expect(restoreActivityIn(t, 'nope')).toBe(false);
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
