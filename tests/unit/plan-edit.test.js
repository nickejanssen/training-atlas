import { describe, it, expect } from 'vitest';
import { snapshotPlan, restorePlan, editSessionIn, findRow, setSessionPlateIn, editRowIn, clearWeekIn, setWeekKindIn, lightenWeekIn } from '../../src/app/plan-edit.js';
import { emptyDb } from '../../src/storage/records.js';

const rec = (id, extra) => Object.assign({ id, createdAt: 'a', updatedAt: 'a', deleted: false }, extra);
const row = (id, extra) => Object.assign({ id, exerciseId: 'bwsquat', customExerciseId: null, name: 'Bodyweight squat', sets: 3, target: null, targetRaw: null, effort: null, rest: null, restRaw: null, load: null, notes: '', weeks: {} }, extra);
function db1() {
  const db = emptyDb();
  db.plans.p = rec('p', { blockId: 'b', mode: 'week' });
  db.blocks.b = rec('b', { number: 1, days: { 0: ['s1'] }, tray: [] });
  db.sessions.s1 = rec('s1', { blockId: 'b', name: 'A', sections: { warmup: [], skill: [], main: [row('r1'), row('r2')], acc: [], cond: [], cool: [] } });
  db.logs.l = rec('l', { sets: [] });
  return db;
}
const tools = db => { const touched = []; return { db, touched, touch: (c, id) => touched.push(c + ':' + id), now: () => 'later' }; };

describe('editing a session record', () => {
  it('finds a row and its section', () => {
    const f = findRow(db1().sessions.s1, 'r2');
    expect(f.section).toBe('main'); expect(f.index).toBe(1); expect(f.row.id).toBe('r2');
    expect(findRow(db1().sessions.s1, 'nope')).toBeNull();
  });
  it('saves the change, stamps it, and touches only that session', () => {
    const t = tools(db1());
    editSessionIn(t, 's1', s => { findRow(s, 'r1').row.sets = 5; });
    expect(t.db.sessions.s1.sections.main[0].sets).toBe(5);
    expect(t.db.sessions.s1.updatedAt).toBe('later');
    expect(t.touched).toEqual(['sessions:s1']);
  });
  it('does nothing for a session that does not exist', () => {
    const t = tools(db1());
    expect(editSessionIn(t, 'nope', () => {})).toBe(false);
    expect(t.touched).toEqual([]);
  });
});

describe('undo snapshots', () => {
  it('cover plan, block and sessions, and never logs', () => {
    const snap = JSON.parse(snapshotPlan(db1()));
    expect(Object.keys(snap).sort()).toEqual(['blocks', 'groups', 'plans', 'sessions']);
  });
  it('restore puts an edited session back', () => {
    const t = tools(db1()), snap = snapshotPlan(t.db);
    editSessionIn(t, 's1', s => { s.name = 'Changed'; });
    t.touched.length = 0;
    restorePlan(t, snap);
    expect(t.db.sessions.s1.name).toBe('A');
    expect(t.touched).toContain('sessions:s1');
  });
  it('restore marks a session created since as deleted, and brings a deleted one back', () => {
    const t = tools(db1()), snap = snapshotPlan(t.db);
    t.db.sessions.s2 = rec('s2', { blockId: 'b', name: 'New', sections: {} });
    t.db.sessions.s1 = Object.assign({}, t.db.sessions.s1, { deleted: true });
    restorePlan(t, snap);
    expect(t.db.sessions.s2.deleted).toBe(true);
    expect(t.db.sessions.s1.deleted).toBe(false);
  });
  it('restore leaves logs alone', () => {
    const t = tools(db1()), snap = snapshotPlan(t.db);
    t.db.logs.l2 = rec('l2', { sets: [] });
    restorePlan(t, snap);
    expect(Object.keys(t.db.logs).sort()).toEqual(['l', 'l2']);
    expect(t.db.logs.l2.deleted).toBe(false);
  });
});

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

function db2() {
  const db = db1();
  db.blocks.b = rec('b', { number: 1, weeks: 8, days: { 0: ['s1'] }, tray: [] });
  db.sessions.s1 = rec('s1', { blockId: 'b', name: 'A', sections: { warmup: [row('w1', { sets: 2 })], skill: [], main: [row('r1'), row('r2', { sets: 1 })], acc: [row('a1', { sets: 2 })], cond: [], cool: [] } });
  return db;
}
const rowOf = (db, id) => findRow(db.sessions.s1, id).row;

describe('changing a row for every week or for one week', () => {
  it('with no week, changes the row itself', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', null, r => { r.sets = 5; });
    expect(rowOf(t.db, 'r1').sets).toBe(5); expect(rowOf(t.db, 'r1').weeks).toEqual({});
  });
  it('with a week, keeps only what differs under that week', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; r.load = { value: 60, unit: 'kg' }; });
    expect(rowOf(t.db, 'r1').sets).toBe(3);
    expect(rowOf(t.db, 'r1').weeks).toEqual({ 4: { sets: 2, load: { value: 60, unit: 'kg' } } });
    expect(t.touched).toEqual(['sessions:s1']);
  });
  it('a second change to the same week builds on the first', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; });
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = r.sets - 1; r.notes = 'easy'; });
    expect(rowOf(t.db, 'r1').weeks[4]).toEqual({ sets: 1, notes: 'easy' });
  });
  it('changing a week back to the every-week value removes the week', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; });
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 3; });
    expect(rowOf(t.db, 'r1').weeks).toEqual({});
  });
  it('an every-week change leaves a week\'s own value alone', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; });
    editRowIn(t, 's1', 'r1', null, r => { r.sets = 6; });
    expect(rowOf(t.db, 'r1').sets).toBe(6); expect(rowOf(t.db, 'r1').weeks[4]).toEqual({ sets: 2 });
  });
  it('an every-week change that matches a week\'s own value removes that week, and keeps the others', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; });
    editRowIn(t, 's1', 'r1', 6, r => { r.sets = 1; });
    editRowIn(t, 's1', 'r1', null, r => { r.sets = 2; });
    expect(rowOf(t.db, 'r1').sets).toBe(2); expect(rowOf(t.db, 'r1').weeks).toEqual({ 6: { sets: 1 } });
  });
  it('a week cannot change which exercise the row is', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.exerciseId = 'bench'; r.name = 'Bench press'; });
    expect(rowOf(t.db, 'r1').exerciseId).toBe('bwsquat'); expect(rowOf(t.db, 'r1').weeks).toEqual({});
  });
  it('clearing a week removes its changes', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; });
    editRowIn(t, 's1', 'r1', 6, r => { r.sets = 1; });
    clearWeekIn(t, 's1', 'r1', 4);
    expect(rowOf(t.db, 'r1').weeks).toEqual({ 6: { sets: 1 } });
  });
});

describe('weeks of a block', () => {
  it('marks and unmarks a deload week', () => {
    const t = tools(db2());
    expect(setWeekKindIn(t, 'b', 4, 'deload')).toBe(true);
    expect(t.db.blocks.b.weekKinds).toEqual({ 4: 'deload' });
    setWeekKindIn(t, 'b', 4, null);
    expect(t.db.blocks.b.weekKinds).toEqual({});
  });
  it('refuses a week outside the block', () => {
    const t = tools(db2());
    expect(setWeekKindIn(t, 'b', 9, 'deload')).toBe(false);
    expect(setWeekKindIn(t, 'b', 0, 'deload')).toBe(false);
    expect(setWeekKindIn(t, 'nope', 1, 'deload')).toBe(false);
  });
  it('takes one set off Main work and Accessories for that week only, never below one', () => {
    const t = tools(db2());
    expect(lightenWeekIn(t, 'b', 4)).toBe(2);
    expect(rowOf(t.db, 'r1').weeks).toEqual({ 4: { sets: 2 } });
    expect(rowOf(t.db, 'a1').weeks).toEqual({ 4: { sets: 1 } });
    expect(rowOf(t.db, 'r2').weeks).toEqual({});     // already one set
    expect(rowOf(t.db, 'w1').weeks).toEqual({});     // warm-up is left alone
    expect(rowOf(t.db, 'r1').sets).toBe(3);
  });
  it('lightening builds on a week\'s existing changes', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 2; r.notes = 'easy'; });
    lightenWeekIn(t, 'b', 4);
    expect(rowOf(t.db, 'r1').weeks[4]).toEqual({ sets: 1, notes: 'easy' });
  });
  it('lightening that lands on the every-week value leaves no week entry', () => {
    const t = tools(db2());
    editRowIn(t, 's1', 'r1', 4, r => { r.sets = 4; });
    expect(lightenWeekIn(t, 'b', 4)).toBe(2);
    expect(rowOf(t.db, 'r1').weeks).toEqual({});
    expect(rowOf(t.db, 'r1').sets).toBe(3);
  });
});
