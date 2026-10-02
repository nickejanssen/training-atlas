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
