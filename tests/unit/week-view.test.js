import { describe, it, expect } from 'vitest';
import { rowForWeek, sessionForWeek, overrideOf, hasOverride, pruneWeeks, OVERRIDE_FIELDS } from '../../src/engine/week-view.js';

const row = extra => Object.assign({ id: 'r1', exerciseId: 'goblet', customExerciseId: null, name: 'Goblet squat', sets: 3,
  target: { measure: 'reps', lo: 8, hi: 12, unit: null, side: null }, targetRaw: null, effort: { kind: 'level', level: 'hard' },
  rest: { sec: 90, unit: 's', note: '' }, restRaw: null, load: { value: 40, unit: 'lb' }, notes: '', weeks: {} }, extra || {});

describe('a row in one week', () => {
  it('is the every-week row when that week has no changes', () => {
    const r = row();
    expect(rowForWeek(r, 4)).toBe(r);
    expect(rowForWeek(r, null)).toBe(r);
    expect(rowForWeek(row({ weeks: { 4: {} } }), 4).sets).toBe(3);
  });
  it('has that week\'s changes on top, and nothing else changes', () => {
    const r = row({ weeks: { 4: { sets: 2, load: null } } });
    const w4 = rowForWeek(r, 4);
    expect(w4.sets).toBe(2); expect(w4.load).toBeNull();
    expect(w4.target).toEqual(r.target); expect(w4.name).toBe('Goblet squat'); expect(w4.id).toBe('r1');
    expect(rowForWeek(r, 3).sets).toBe(3);
    expect(r.sets).toBe(3);
  });
  it('ignores fields a week may not change', () => {
    const r = row({ weeks: { 2: { name: 'Something else', exerciseId: 'bench', sets: 5 } } });
    const w2 = rowForWeek(r, 2);
    expect(w2.name).toBe('Goblet squat'); expect(w2.exerciseId).toBe('goblet'); expect(w2.sets).toBe(5);
  });
  it('knows whether a week has changes', () => {
    expect(hasOverride(row({ weeks: { 4: { sets: 2 } } }), 4)).toBe(true);
    expect(hasOverride(row({ weeks: { 4: {} } }), 4)).toBe(false);
    expect(hasOverride(row(), 4)).toBe(false);
  });
});

describe('a session in one week', () => {
  const s = { id: 's1', name: 'A', sections: { warmup: [], skill: [], main: [row({ weeks: { 4: { sets: 1 } } }), row({ id: 'r2' })], acc: [], cond: [], cool: [] } };
  it('applies the week to every row and leaves the session alone', () => {
    const w4 = sessionForWeek(s, 4);
    expect(w4.sections.main.map(r => r.sets)).toEqual([1, 3]);
    expect(s.sections.main[0].sets).toBe(3);
    expect(w4.name).toBe('A');
  });
  it('is the session itself when no week is given', () => { expect(sessionForWeek(s, null)).toBe(s); });
});

describe('what changed in a week', () => {
  it('is only the fields that differ', () => {
    const base = row(), edited = Object.assign({}, base, { sets: 2, notes: 'easy week', name: 'Renamed' });
    expect(overrideOf(base, edited)).toEqual({ sets: 2, notes: 'easy week' });
  });
  it('is empty when nothing differs', () => { expect(overrideOf(row(), row())).toEqual({}); });
  it('records a cleared field as null', () => {
    expect(overrideOf(row(), Object.assign({}, row(), { load: null }))).toEqual({ load: null });
  });
  it('covers sets, target, effort, rest, load and notes', () => {
    expect(OVERRIDE_FIELDS).toEqual(['sets', 'target', 'targetRaw', 'effort', 'rest', 'restRaw', 'load', 'notes']);
  });
});

describe('dropping single-week changes that no longer differ', () => {
  it('keeps a week that differs and drops one equal to the every-week row', () => {
    const r = row({ weeks: { 2: { sets: 3 }, 3: { sets: 5 }, 4: { notes: '' } } });
    pruneWeeks(r);
    expect(r.weeks).toEqual({ 3: { sets: 5 } });
  });
  it('leaves a row with no weeks alone', () => {
    const a = row(), b = row({ weeks: {} });
    delete a.weeks;
    pruneWeeks(a); pruneWeeks(b);
    expect('weeks' in a).toBe(false);
    expect(b.weeks).toEqual({});
  });
  it('changes the row it is given, but gives it a new weeks object instead of changing the old one', () => {
    const old = { 2: { sets: 3 }, 3: { sets: 5 } }, r = row({ weeks: old });
    pruneWeeks(r);
    expect(old).toEqual({ 2: { sets: 3 }, 3: { sets: 5 } });
    expect(r.weeks).not.toBe(old);
    const same = { 3: { sets: 5 } }, r2 = row({ weeks: same });
    pruneWeeks(r2);
    expect(r2.weeks).toBe(same);
  });
});
