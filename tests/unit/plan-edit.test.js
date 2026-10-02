import { describe, it, expect } from 'vitest';
import { snapshotPlan, restorePlan, editSessionIn, findRow, setSessionPlateIn } from '../../src/app/plan-edit.js';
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
    expect(Object.keys(snap).sort()).toEqual(['blocks', 'plans', 'sessions']);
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
