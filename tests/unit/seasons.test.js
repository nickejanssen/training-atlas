import { describe, it, expect } from 'vitest';
import { emptyDb, live } from '../../src/storage/records.js';
import { updateSeasonIn, updateGoalIn, isDay, startSeasonIn } from '../../src/storage/seasons.js';
import { currentBlock, currentPlan, currentSeason, seasonGoals, pastSeasons, seasonBlocks } from '../../src/storage/plan-queries.js';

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

function planDb() {
  const db = db1();
  db.athletes.a = rec('a', {});
  db.plans.p = rec('p', { athleteId: 'a', plates: ['204', '115', '203'], committed: true, mode: 'week', perWeek: null, seasonId: 's', blockId: 'b' });
  db.goals.g.plate = '204';
  db.goals.g2 = rec('g2', { seasonId: 's', plate: '203', rank: 2, target: 'Touch my toes', date: null });
  db.blocks.b = rec('b', { seasonId: 's', number: 1, weeks: 8, startedAt: '2026-09-28T10:00:00.000Z', days: { 0: ['s1'], 3: ['s2'] }, tray: ['s3'], cycle: [], cursor: 0, weekKinds: { 4: 'deload' } });
  for (const id of ['s1', 's2', 's3']) db.sessions[id] = rec(id, { blockId: 'b', order: 0, name: id, sections: {} });
  db.logs.l1 = rec('l1', { blockNumber: 1, sets: [] });
  return db;
}
const WHY = no => ['203', '204', '209', '212'].indexOf(no) > -1;
const opts = extra => Object.assign({ name: 'Spring', goals: ['209', '204'], targetDate: '2027-03-01', weeks: 6, isGoalPlate: WHY }, extra || {});

describe('starting a new season', () => {
  it('ends the old season and block, and starts a new season with a fresh block', () => {
    const t = tools(planDb());
    const r = startSeasonIn(t, opts());
    expect(r.ok).toBe(true);
    expect(t.db.seasons.s.endedAt).toBe('later'); expect(t.db.blocks.b.endedAt).toBe('later');
    const season = currentSeason(t.db), block = currentBlock(t.db);
    expect(season).toMatchObject({ name: 'Spring', targetDate: '2027-03-01', startedAt: 'later', endedAt: null, planId: 'p' });
    expect(block).toMatchObject({ seasonId: season.id, number: 2, weeks: 6, startedAt: 'later', days: { 0: ['s1'], 3: ['s2'] }, tray: ['s3'], cursor: 0, weekKinds: { 4: 'deload' } });
  });
  it('moves the sessions to the new block and keeps every log', () => {
    const t = tools(planDb()); startSeasonIn(t, opts());
    const block = currentBlock(t.db);
    expect(live(t.db.sessions).every(s => s.blockId === block.id)).toBe(true);
    expect(live(t.db.logs).map(l => l.id)).toEqual(['l1']); expect(t.db.logs.l1.updatedAt).toBe('a');
  });
  it('gives the new season its ranked goals and leaves the old season\'s goals as they were', () => {
    const t = tools(planDb()); startSeasonIn(t, opts());
    const season = currentSeason(t.db);
    expect(seasonGoals(t.db, season.id).map(g => g.plate + ':' + g.rank)).toEqual(['209:1', '204:2']);
    expect(seasonGoals(t.db, 's').map(g => g.plate)).toEqual(['204', '203']);
    expect(t.db.goals.g2.target).toBe('Touch my toes');
  });
  it('puts the new goals first in the plan, in order, and keeps the plates that are not goals', () => {
    const t = tools(planDb()); startSeasonIn(t, opts());
    expect(currentPlan(t.db).plates).toEqual(['209', '204', '115']);
  });
  it('the old season and its block are still there to look back on', () => {
    const t = tools(planDb()); startSeasonIn(t, opts());
    expect(pastSeasons(t.db).map(s => s.id)).toEqual(['s']);
    expect(seasonBlocks(t.db, 's').map(b => b.number)).toEqual([1]);
  });
  it('drops goals that are not goal plates or are listed twice, and allows none', () => {
    const t = tools(planDb());
    startSeasonIn(t, opts({ goals: ['209', '115', '209'] }));
    expect(seasonGoals(t.db, currentSeason(t.db).id).map(g => g.plate)).toEqual(['209']);
    const t2 = tools(planDb());
    expect(startSeasonIn(t2, opts({ goals: [] })).ok).toBe(true);
    expect(currentPlan(t2.db).plates).toEqual(['115']);
  });
  it('refuses an empty name, a date that is not a real day, and a block outside 1 to 26 weeks', () => {
    const t = tools(planDb());
    expect(startSeasonIn(t, opts({ name: ' ' }))).toEqual({ ok: false, error: 'A season needs a name.' });
    expect(startSeasonIn(t, opts({ targetDate: 'spring' })).error).toBe('That date is not a real day.');
    expect(startSeasonIn(t, opts({ weeks: 0 })).error).toBe('A block is between 1 and 26 weeks.');
    expect(startSeasonIn(t, opts({ weeks: 27 })).ok).toBe(false);
    expect(t.touched).toEqual([]); expect(live(t.db.seasons).length).toBe(1);
  });
  it('keeps only the deload marks that fit the new block length', () => {
    const db = planDb(); db.blocks.b.weekKinds = { 4: 'deload', 8: 'deload' };
    const t = tools(db); startSeasonIn(t, opts({ weeks: 6 }));
    expect(currentBlock(t.db).weekKinds).toEqual({ 4: 'deload' });
    expect(t.db.blocks.b.weekKinds).toEqual({ 4: 'deload', 8: 'deload' });
  });
  it('gives the new block its own copies, not the objects of the old block', () => {
    const t = tools(planDb()); startSeasonIn(t, opts());
    const block = currentBlock(t.db);
    block.days[0].push('x'); block.days[5] = ['y']; block.tray.push('z'); block.cycle.push('c'); block.weekKinds[2] = 'deload';
    expect(t.db.blocks.b.days).toEqual({ 0: ['s1'], 3: ['s2'] });
    expect(t.db.blocks.b.tray).toEqual(['s3']); expect(t.db.blocks.b.cycle).toEqual([]);
    expect(t.db.blocks.b.weekKinds).toEqual({ 4: 'deload' });
  });
  it('needs a saved plan', () => {
    expect(startSeasonIn(tools(db1()), opts())).toEqual({ ok: false, error: 'Save a plan first.' });
  });
});
