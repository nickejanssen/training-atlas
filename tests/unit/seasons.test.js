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
