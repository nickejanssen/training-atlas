import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { readLegacy, writeLegacy, migrateLegacy, LEGACY_KEYS } from '../../src/storage/legacy-keys.js';
import { buildExerciseIndex } from '../../src/engine/resolve-exercise.js';
import { emptyDb, live } from '../../src/storage/records.js';
import { startSeasonIn } from '../../src/storage/seasons.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));
const PLATES = JSON.parse(fs.readFileSync('data/atlas/plates.json', 'utf8'));
const WHY = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const NICO = JSON.parse(fs.readFileSync('tests/fixtures/nico-backup-2026-09-30.json', 'utf8')).data;

function makeCtx(extra) {
  let n = 0; const touched = [];
  return Object.assign({ now: () => '2026-10-01T10:00:00.000Z', newId: p => p + '-' + (++n), exerciseIndex: buildExerciseIndex(LIB),
    isGoalPlate: no => WHY.has(no), touch: (c, id) => touched.push(c + ':' + id), touched, relink: false }, extra || {});
}
const readAll = db => { const out = {}; for (const k of LEGACY_KEYS) { const v = readLegacy(db, k); if (v !== null) out[k] = v; } return out; };
const rows = db => live(db.sessions).flatMap(s => Object.values(s.sections).flat().map(p => Object.assign({ session: s.name }, p)));
const item = (id, ex, name, sets, reps, eff, rest) => ({ id, ex, name, sets, reps, eff, rest, act: '' });
function legacyPlan(sessions, extra) {
  const map = {}; sessions.forEach(s => { map[s.id] = s; });
  return Object.assign({ createdAt: '2026-09-28T13:00:00.000Z', weeks: 8, days: { 0: sessions.map(s => s.id), 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, sessions: map, log: [] }, extra || {});
}
const session = (id, name, main) => ({ id, name, type: 'strength', int: 'moderate', min: 40, format: 'Straight sets', rx: '', notes: '',
  items: { warmup: [], skill: [], main, acc: [], cond: [], cool: [] }, plates: ['204'] });

describe('migrating a real backup (Nico, 2026-09-30)', () => {
  const { db, report } = migrateLegacy(NICO, makeCtx());
  const plan = live(db.plans)[0], block = db.blocks[plan.blockId], athlete = live(db.athletes)[0];

  it('keeps every session and every exercise row', () => {
    expect(live(db.sessions).length).toBe(6);
    expect(rows(db).length).toBe(35);
    const oldIds = Object.values(JSON.parse(NICO['ta2-practice-plan']).sessions).flatMap(s => Object.values(s.items).flat().map(i => i.id)).sort();
    expect(rows(db).map(r => r.id).sort()).toEqual(oldIds);
  });
  it('builds the plan, one season, one block, and the athlete', () => {
    expect(plan.plates).toEqual(['203', '209', '204', '205', '212', '115', '122', '119', '120']);
    expect(plan.committed).toBe(true);
    expect(plan.mode).toBe('rotation');
    expect(plan.perWeek).toBe(4);
    expect(live(db.seasons).length).toBe(1);
    expect(block.number).toBe(1);
    expect(block.weeks).toBe(8);
    expect(block.cycle.length).toBe(5);
    expect(block.tray.length).toBe(2);
    expect(block.startedAt).toBe('2026-09-28T13:06:37.985Z');
    expect(athlete.schedule).toEqual({ days: 4, minutes: 15 });
  });
  it('turns the goal plates into ranked goals on the season', () => {
    const goals = live(db.goals).sort((a, b) => a.rank - b.rank);
    expect(goals.map(g => g.plate)).toEqual(['203', '209', '204', '205', '212']);
    expect(goals.map(g => g.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(goals.every(g => g.seasonId === plan.seasonId)).toBe(true);
  });
  it('re-links a renamed row to the exercise its name says it is', () => {
    const goblet = rows(db).find(r => r.name === 'Goblet Squat');
    expect(goblet.exerciseId).toBe('goblet');                    // was stored as dumbbell shoulder press
    const rdl = rows(db).find(r => r.name === 'Romanian Deadlift');
    expect(rdl.exerciseId).toBe('rdl');                          // was stored as split squat
    expect(report.relinked.map(r => r.name + ': ' + r.was + ' -> ' + r.now).sort()).toEqual(['Goblet Squat: dbohp -> goblet', 'Romanian Deadlift: split -> rdl']);
  });
  it('makes a custom exercise when the name matches nothing, and never keeps the wrong identity', () => {
    const thrust = rows(db).find(r => r.name === 'Lying Hip Thrust');
    expect(thrust.exerciseId).toBeNull();                        // was stored as pull-up
    expect(thrust.customExerciseId).toBeTruthy();
    expect(live(db.customExercises).map(c => c.name).sort()).toEqual(['Banded Bicep Curl', 'Banded Face Pull', 'Decline Bench Crunch',
      'Dumbbell deadlift', 'Hammer Curl', 'Lying Hip Thrust', 'Side Bend', 'Walk']);
  });
  it('uses one custom exercise for the same name in two sessions', () => {
    const crunches = rows(db).filter(r => r.name === 'Decline Bench Crunch');
    expect(crunches.length).toBe(2);
    expect(crunches[0].customExerciseId).toBe(crunches[1].customExerciseId);
  });
  it('leaves custom exercises without muscles or a pattern, to be filled in by the person', () => {
    expect(live(db.customExercises).every(c => c.muscles === null && c.pattern === null)).toBe(true);
  });
  it('turns typed text into numbers', () => {
    const press = rows(db).find(r => r.id === '6cejkus4');       // "5", "5 reps", "1 reps left", "30 s"
    expect(press.sets).toBe(5);
    expect(press.target).toEqual({ measure: 'reps', lo: 5, hi: 5, unit: null, side: null });
    expect(press.effort).toEqual({ kind: 'rir', rir: 1 });
    expect(press.rest).toEqual({ sec: 30, unit: 's', note: '' });
    const raise = rows(db).find(r => r.id === 'trp7a0j8');       // "15 - 25"
    expect(raise.target.lo).toBe(15); expect(raise.target.hi).toBe(25);
    const curl = rows(db).find(r => r.id === 'jkym17u3');        // rest "30s"
    expect(curl.rest.sec).toBe(30);
  });
  it('keeps text it cannot read exactly as written, and lists it', () => {
    const squat = rows(db).find(r => r.id === 'j8bgip3n');       // reps typed as "1O" with a letter O
    expect(squat.target).toBeNull();
    expect(squat.targetRaw).toBe('1O');
    const circles = rows(db).find(r => r.id === 'zv4m0v4w');     // rest typed as "5" with no unit
    expect(circles.rest).toBeNull();
    expect(circles.restRaw).toBe('5');
    expect(report.unparsed.map(u => u.field + ':' + u.text).sort()).toEqual(['reps:1O', 'rest:5', 'rest:5', 'rest:5']);
  });
  it('keeps the same exercise twice in one session as two rows', () => {
    const a = live(db.sessions).find(s => s.name === 'Strength A - Shoulders and Abs');
    expect(a.sections.main.filter(p => p.exerciseId === 'dbohp').length).toBe(2);
  });
  it('keeps an untouched copy of the old data', () => {
    expect(db.kv.legacySnapshot).toEqual(NICO);
    expect(db.kv.schemaVersion).toBe(1);
  });
  it('shows the old app the same plan afterwards, apart from tidied text and re-linked rows', () => {
    const before = JSON.parse(NICO['ta2-practice-plan']), after = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect(Object.keys(after.sessions)).toEqual(Object.keys(before.sessions));
    expect(after.days).toEqual(before.days); expect(after.tray).toEqual(before.tray); expect(after.cycle).toEqual(before.cycle);
    expect(after.mode).toBe('rotation'); expect(after.perWeek).toBe(4); expect(after.createdAt).toBe(before.createdAt);
    const s0 = before.sessions.guoiwxsy, s1 = after.sessions.guoiwxsy;
    expect(s1.name).toBe(s0.name); expect(s1.plates).toEqual(s0.plates);
    expect(s1.items.main.map(i => i.name)).toEqual(s0.items.main.map(i => i.name));
    expect(s1.items.warmup[3].reps).toBe('1O');                  // unreadable text shown as written
    expect(s1.items.main[1].reps).toBe('15-25');                 // "15 - 25" tidied
    expect(s1.items.main[0].eff).toBe('1 rep left');             // "1 reps left" tidied
    expect(readLegacy(db, 'ta2-draft-plan')).toBe(NICO['ta2-draft-plan']);
    expect(readLegacy(db, 'ta2-plan-prefs')).toBe(NICO['ta2-plan-prefs']);
    expect(readLegacy(db, 'ta2-committed')).toBe('1');
  });
  it('is stable: migrating what it shows gives the same result again', () => {
    const once = readAll(db);
    const twice = readAll(migrateLegacy(once, makeCtx()).db);
    expect(twice).toEqual(once);
  });
});

describe('text survives when it was already clean', () => {
  it('every library default comes back exactly as it was', () => {
    const main = LIB.map((ex, i) => item('i' + i, ex.id, ex.name, String(ex.defaults.sets), ex.defaults.reps, ex.defaults.effort, ex.defaults.rest));
    const pp = legacyPlan([session('s1', 'Everything', main)]);
    const { db, report } = migrateLegacy({ 'ta2-practice-plan': JSON.stringify(pp) }, makeCtx());
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect(back.sessions.s1.items.main).toEqual(main);
    expect(report.unparsed).toEqual([]); expect(report.relinked).toEqual([]); expect(report.custom).toEqual([]);
  });
  it('keeps the push-up level names the app itself assigns', () => {
    const pp = legacyPlan([session('s1', 'A', [item('a', 'pushup', 'Knee push-up', '2', '7', '3 reps left', '90 s'), item('b', 'pushup', 'Incline push-up (hands on a counter or bench)', '2', '8-12', '3 reps left', '90 s')])]);
    const { db, report } = migrateLegacy({ 'ta2-practice-plan': JSON.stringify(pp) }, makeCtx());
    expect(rows(db).map(r => r.exerciseId)).toEqual(['pushup', 'pushup']);
    expect(report.relinked).toEqual([]);
  });
});

describe('logs', () => {
  const set = (ex, name, load, reps, n) => ({ key: ex ? 'ex:' + ex : 'nm:' + name.toLowerCase(), name, ex, i: 0, set: n, kind: 'reps', load, reps, unit: 'lb', t: 1 });
  const pp = legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '2', '15-20', '2 reps left', '60 s')])], {
    log: [
      { sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 1200, sets: [set('bwsquat', 'Bodyweight squat', 45, 12, 1), { key: 'ex:plank', name: 'Plank', ex: 'plank', i: 1, set: 1, kind: 'time', target: '30-45 s', t: 2 }] },
      { sessionId: 's1', dayIdx: 0, date: '2026-09-22T10:00:00.000Z', week: 1, name: 'A', dur: 900, sets: [set('dbohp', 'Goblet Squat', 30, 10, 1), set(null, 'Hammer Curl', 25, 10, 1)] }
    ] });
  const { db } = migrateLegacy({ 'ta2-practice-plan': JSON.stringify(pp) }, makeCtx());
  it('move into their own store, newest first when read back', () => {
    expect(live(db.logs).length).toBe(2);
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan')).log;
    expect(back.map(l => l.date)).toEqual(['2026-09-29T10:00:00.000Z', '2026-09-22T10:00:00.000Z']);
    expect(back[0].sets[0]).toEqual(set('bwsquat', 'Bodyweight squat', 45, 12, 1));
    expect(back[0].sets[1]).toEqual({ key: 'ex:plank', name: 'Plank', ex: 'plank', i: 1, set: 1, kind: 'time', target: '30-45 s', t: 2 });
  });
  it('count an entry with no block number as block 1', () => {
    expect(live(db.logs).every(l => l.blockNumber === 1)).toBe(true);
  });
  it('re-link logged sets the same way as plan rows, so history follows the exercise', () => {
    const old = live(db.logs).find(l => l.date.startsWith('2026-09-22'));
    expect(old.sets[0].exerciseId).toBe('goblet');
    expect(old.sets[1].exerciseId).toBeNull();
    expect(old.sets[1].customExerciseId).toBeTruthy();
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan')).log[1];
    expect(back.sets[0].key).toBe('ex:goblet');
    expect(back.sets[1].key).toBe('nm:hammer curl');
  });
  it('leave room for what later phases record: what was prescribed, effort, duration, status', () => {
    const s = live(db.logs)[0].sets[0];
    expect(s.prescribed).toBeNull(); expect(s.effort).toBeNull(); expect(s.durationSec).toBeNull();
    expect(live(db.logs)[0].status).toBeNull();
  });
});

describe('writing one value at a time, as the screens do', () => {
  it('reads nothing from an empty store', () => {
    const db = emptyDb();
    for (const k of LEGACY_KEYS) expect(readLegacy(db, k), k).toBeNull();
  });
  it('keeps simple values exactly, and reads null once removed', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-plan-prefs', '{"days":4,"minutes":30}', ctx);
    writeLegacy(db, 'ta2-units', 'kg', ctx);
    writeLegacy(db, 'ta2-dismissed', '["add-cardio"]', ctx);
    writeLegacy(db, 'ta2-lens-chosen', '1', ctx);
    writeLegacy(db, 'ta2-last-visit', '1790730087416', ctx);
    writeLegacy(db, 'ta2-gym-state', '{"sid":"s1"}', ctx);
    expect(readLegacy(db, 'ta2-plan-prefs')).toBe('{"days":4,"minutes":30}');
    expect(readLegacy(db, 'ta2-units')).toBe('kg');
    expect(readLegacy(db, 'ta2-dismissed')).toBe('["add-cardio"]');
    expect(readLegacy(db, 'ta2-lens-chosen')).toBe('1');
    expect(readLegacy(db, 'ta2-last-visit')).toBe('1790730087416');
    expect(readLegacy(db, 'ta2-gym-state')).toBe('{"sid":"s1"}');
    writeLegacy(db, 'ta2-units', null, ctx); writeLegacy(db, 'ta2-dismissed', null, ctx); writeLegacy(db, 'ta2-gym-state', null, ctx);
    expect(readLegacy(db, 'ta2-units')).toBeNull();
    expect(readLegacy(db, 'ta2-dismissed')).toBeNull();
    expect(readLegacy(db, 'ta2-gym-state')).toBeNull();
    expect(live(db.athletes).length).toBe(1);
  });
  it('keeps goals in step with the plates: order is rank, and a goal keeps its record when re-ranked', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-draft-plan', '["204","119","211"]', ctx);
    const first = live(db.goals).sort((a, b) => a.rank - b.rank);
    expect(first.map(g => g.plate)).toEqual(['204', '211']);
    writeLegacy(db, 'ta2-draft-plan', '["211","119","204"]', ctx);
    const second = live(db.goals).sort((a, b) => a.rank - b.rank);
    expect(second.map(g => g.plate)).toEqual(['211', '204']);
    expect(second.find(g => g.plate === '204').id).toBe(first.find(g => g.plate === '204').id);
    writeLegacy(db, 'ta2-draft-plan', '["119","204"]', ctx);
    expect(live(db.goals).map(g => g.plate)).toEqual(['204']);
    expect(Object.values(db.goals).filter(g => g.deleted).length).toBe(1);
    expect(readLegacy(db, 'ta2-draft-plan')).toBe('["119","204"]');
  });
  it('does not create a plan just to store an empty plate list', () => {
    const db = emptyDb();
    writeLegacy(db, 'ta2-draft-plan', '[]', makeCtx());
    expect(live(db.plans).length).toBe(0);
  });
  it('touches nothing when the same plan is written twice', () => {
    const db = emptyDb(), ctx = makeCtx();
    const text = JSON.stringify(legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '2', '15-20', '2 reps left', '60 s')])]));
    writeLegacy(db, 'ta2-practice-plan', text, ctx);
    const n = ctx.touched.length;
    writeLegacy(db, 'ta2-practice-plan', text, ctx);
    expect(ctx.touched.length).toBe(n);
  });
  it('touches only the session that changed', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', []), session('s2', 'B', [])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    ctx.touched.length = 0;
    pp.sessions.s2.name = 'B renamed';
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    expect(ctx.touched).toEqual(['sessions:s2']);
    expect(db.sessions.s2.updatedAt >= db.sessions.s2.createdAt).toBe(true);
  });
  it('marks a removed session deleted instead of erasing it, and brings it back on undo', () => {
    const db = emptyDb(), ctx = makeCtx();
    const both = legacyPlan([session('s1', 'A', []), session('s2', 'B', [])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(both), ctx);
    const one = JSON.parse(JSON.stringify(both)); delete one.sessions.s2; one.days[0] = ['s1'];
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(one), ctx);
    expect(db.sessions.s2.deleted).toBe(true);
    expect(Object.keys(JSON.parse(readLegacy(db, 'ta2-practice-plan')).sessions)).toEqual(['s1']);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(both), ctx);
    expect(db.sessions.s2.deleted).toBe(false);
    expect(Object.keys(JSON.parse(readLegacy(db, 'ta2-practice-plan')).sessions)).toEqual(['s1', 's2']);
  });
  it('trusts the stored exercise on ordinary edits: only migration re-links by name', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(legacyPlan([session('s1', 'A', [item('a', 'dbohp', 'Goblet Squat', '3', '8', '', '')])])), ctx);
    expect(rows(db)[0].exerciseId).toBe('dbohp');
  });
  it('starts a new block record when the block number goes up, and carries sessions and history across', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [])], { log: [{ sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 60, sets: [] }] });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const b1 = live(db.plans)[0].blockId;
    pp.block = 2; pp.createdAt = '2026-11-23T10:00:00.000Z';
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const plan = live(db.plans)[0];
    expect(plan.blockId).not.toBe(b1);
    expect(live(db.blocks).map(b => b.number).sort()).toEqual([1, 2]);
    expect(db.sessions.s1.blockId).toBe(plan.blockId);
    expect(live(db.logs).length).toBe(1);
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect(back.block).toBe(2); expect(back.log.length).toBe(1); expect(back.log[0].block).toBe(1);
  });
  it('removing and rewriting the plan (a restore) keeps the same block and history', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [])], { log: [{ sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 60, sets: [] }] });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const first = readLegacy(db, 'ta2-practice-plan');
    writeLegacy(db, 'ta2-practice-plan', null, ctx);
    expect(readLegacy(db, 'ta2-practice-plan')).toBeNull();
    writeLegacy(db, 'ta2-practice-plan', first, ctx);
    expect(readLegacy(db, 'ta2-practice-plan')).toBe(first);
    expect(Object.keys(db.blocks).length).toBe(1);
    expect(Object.keys(db.logs).length).toBe(1);
  });
  it('keeps test results in the order they were added, apart from the plan', () => {
    const db = emptyDb(), ctx = makeCtx();
    const t = { custom: [{ id: 'c-1', name: 'Box jump', unit: 'in' }], entries: [
      { id: 'b', test: 'plank', date: '2026-09-01', value: 60, unit: 'seconds', note: '' },
      { id: 'a', test: 'pushups', date: '2026-08-01', value: 20, unit: 'reps', note: '', variant: 'full' }] };
    writeLegacy(db, 'ta2-tests', JSON.stringify(t), ctx);
    expect(JSON.parse(readLegacy(db, 'ta2-tests'))).toEqual(t);
    t.entries.shift();
    writeLegacy(db, 'ta2-tests', JSON.stringify(t), ctx);
    expect(JSON.parse(readLegacy(db, 'ta2-tests')).entries.map(e => e.id)).toEqual(['a']);
    expect(db.testEntries.b.deleted).toBe(true);
    writeLegacy(db, 'ta2-tests', JSON.stringify({ custom: [], entries: [] }), ctx);
    expect(readLegacy(db, 'ta2-tests')).toBeNull();
  });
  it('ignores text that is not valid, without throwing or changing anything', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', '{not json', ctx);
    writeLegacy(db, 'ta2-practice-plan', '{"days":{}}', ctx);
    writeLegacy(db, 'ta2-tests', 'nope', ctx);
    writeLegacy(db, 'ta2-draft-plan', '{"a":1}', ctx);
    expect(live(db.plans).length).toBe(0);
    expect(live(db.sessions).length).toBe(0);
  });
});

describe('the bridge keeps what the old interface does not show', () => {
  it('load, notes, tempo, progression and per-week overrides survive a write through the old interface', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '3', '8-12', '2 reps left', '90 s')])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const row = db.sessions.s1.sections.main[0];
    row.load = { value: 60, unit: 'kg' }; row.notes = 'pause at the bottom'; row.tempo = '3-1-1'; row.progression = { rule: 'double' }; row.weeks = { 4: { sets: 2 } };
    pp.sessions.s1.name = 'A renamed';
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const after = db.sessions.s1.sections.main[0];
    expect(db.sessions.s1.name).toBe('A renamed');
    expect(after.load).toEqual({ value: 60, unit: 'kg' });
    expect(after.notes).toBe('pause at the bottom');
    expect(after.tempo).toBe('3-1-1');
    expect(after.progression).toEqual({ rule: 'double' });
    expect(after.weeks).toEqual({ 4: { sets: 2 } });
  });
  it('a level effort is kept as a level', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '3', '8-12', 'Hard', '90 s')])])), ctx);
    expect(db.sessions.s1.sections.main[0].effort).toEqual({ kind: 'level', level: 'hard' });
    expect(JSON.parse(readLegacy(db, 'ta2-practice-plan')).sessions.s1.items.main[0].eff).toBe('Hard');
  });
  it('a logged set keeps effort, what was prescribed, and duration; a log keeps its status', () => {
    const db = emptyDb(), ctx = makeCtx();
    const set = { key: 'ex:bwsquat', name: 'Bodyweight squat', ex: 'bwsquat', i: 0, set: 1, kind: 'reps', load: 45, reps: 12, unit: 'lb', t: 1,
      effort: 'hard', prescribed: { sets: 3, target: '8-12', load: null, effort: 'hard' }, durationSec: null };
    const timed = { key: 'ex:plank', name: 'Plank', ex: 'plank', i: 1, set: 1, kind: 'time', target: '30-45 s', t: 2, effort: null, prescribed: null, durationSec: 41 };
    const pp = legacyPlan([session('s1', 'A', [])], { log: [{ sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 600, status: 'partial', sets: [set, timed] }] });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const rec = live(db.logs)[0];
    expect(rec.status).toBe('partial');
    expect(rec.sets[0].effort).toBe('hard');
    expect(rec.sets[0].prescribed).toEqual({ sets: 3, target: '8-12', load: null, effort: 'hard' });
    expect(rec.sets[1].durationSec).toBe(41);
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan')).log[0];
    expect(back.status).toBe('partial');
    expect(back.sets[0].effort).toBe('hard');
    expect(back.sets[1].durationSec).toBe(41);
  });
});

describe('a logged set remembers its section', () => {
  it('keeps sec through a write and a read', () => {
    const db = emptyDb(), ctx = makeCtx();
    const done = { key: 'ex:bwsquat', name: 'Bodyweight squat', ex: 'bwsquat', i: 0, set: 1, kind: 'reps', load: null, reps: 12, unit: 'lb', t: 1, sec: 'main' };
    const old = { key: 'ex:plank', name: 'Plank', ex: 'plank', i: 1, set: 1, kind: 'time', target: '30-45 s', t: 2 };
    const pp = legacyPlan([session('s1', 'A', [])], { log: [{ sessionId: 's1', dayIdx: 0, date: '2026-09-29T10:00:00.000Z', week: 1, block: 1, name: 'A', dur: 600, sets: [done, old] }] });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const rec = live(db.logs)[0];
    expect(rec.sets[0].sec).toBe('main'); expect(rec.sets[1].sec).toBeNull();
    const back = JSON.parse(readLegacy(db, 'ta2-practice-plan')).log[0];
    expect(back.sets[0].sec).toBe('main'); expect('sec' in back.sets[1]).toBe(false);
  });
});

describe('the bridge keeps a row\'s group link', () => {
  it('through a read and a write, and lets a record drop it', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '3', '8-12', 'Hard', '90 s')])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    db.sessions.s1.sections.main[0].group = { id: 'g1', rowId: 'gr1', inst: 'i1' };
    const read = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect(read.sessions.s1.items.main[0].g).toEqual({ id: 'g1', rowId: 'gr1', inst: 'i1' });
    read.sessions.s1.name = 'Renamed';
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(read), ctx);
    expect(db.sessions.s1.sections.main[0].group).toEqual({ id: 'g1', rowId: 'gr1', inst: 'i1' });
    db.sessions.s1.sections.main[0].group = null;
    const again = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    expect('g' in again.sessions.s1.items.main[0]).toBe(false);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(again), ctx);
    expect(db.sessions.s1.sections.main[0].group).toBeNull();
  });
});

describe('the bridge unlinks a group copy it changes', () => {
  const linkedPlan = () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(legacyPlan([session('s1', 'A', [item('a', 'bwsquat', 'Bodyweight squat', '3', '8-12', 'Hard', '90 s'), item('b', 'pushup', 'Push-up', '3', '8-12', 'Hard', '90 s')])])), ctx);
    db.sessions.s1.sections.main.forEach((r, i) => { r.group = { id: 'g1', rowId: 'gr' + i, inst: 'i1' }; });
    return { db, ctx, read: JSON.parse(readLegacy(db, 'ta2-practice-plan')) };
  };
  it('a replaced or renamed linked row stops the copy following its group', () => {
    const { db, ctx, read } = linkedPlan();
    read.sessions.s1.items.main[0] = item('c', null, 'Chair sit-to-stand', '3', '8-10', 'Hard', '');
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(read), ctx);
    expect(db.sessions.s1.sections.main.every(r => !r.group)).toBe(true);
    const again = linkedPlan();
    again.read.sessions.s1.items.main[1].name = 'Knee push-up'; again.read.sessions.s1.items.main[1].ex = null;
    writeLegacy(again.db, 'ta2-practice-plan', JSON.stringify(again.read), again.ctx);
    expect(again.db.sessions.s1.sections.main.every(r => !r.group)).toBe(true);
  });
  it('a copy that loses a row stops following its group', () => {
    const { db, ctx, read } = linkedPlan();
    read.sessions.s1.items.main.splice(0, 1);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(read), ctx);
    expect(db.sessions.s1.sections.main.map(r => r.group)).toEqual([null]);
  });
  it('a custom row named like a library exercise keeps its link through a write that changes nothing', () => {
    const { db, ctx } = linkedPlan();
    Object.assign(db.sessions.s1.sections.main[0], { exerciseId: null, customExerciseId: 'cx-1', name: 'Bodyweight squat' });
    const read = JSON.parse(readLegacy(db, 'ta2-practice-plan'));
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(read), ctx);
    expect(db.sessions.s1.sections.main.map(r => r.group && r.group.inst)).toEqual(['i1', 'i1']);
  });
  it('a write that changes no exercise keeps the link, even with new sets or a new order', () => {
    const { db, ctx, read } = linkedPlan();
    read.sessions.s1.name = 'Renamed';
    read.sessions.s1.items.main[0].sets = '4';
    read.sessions.s1.items.main.reverse();
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(read), ctx);
    expect(db.sessions.s1.sections.main.map(r => r.group && r.group.inst)).toEqual(['i1', 'i1']);
    expect(db.sessions.s1.sections.main[1].sets).toBe(4);
  });
});

describe('a new block started through the old interface', () => {
  it('ends the old block and carries its deload marks', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [])]);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    const first = live(db.blocks)[0];
    db.blocks[first.id] = Object.assign({}, first, { weekKinds: { 4: 'deload' } });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(Object.assign({}, pp, { block: 2, createdAt: '2026-11-23T13:00:00.000Z' })), ctx);
    const blocks = live(db.blocks).sort((a, b) => a.number - b.number);
    expect(blocks.map(b => b.number)).toEqual([1, 2]);
    expect(blocks[0].endedAt).toBe('2026-10-01T10:00:00.000Z');
    expect(blocks[1].weekKinds).toEqual({ 4: 'deload' });
    expect(blocks[1].endedAt === undefined || blocks[1].endedAt === null).toBe(true);
  });
});

describe('the season starts when its first block started', () => {
  it('a migrated plan starts its season on the first block\'s start, not on the migration day', () => {
    const { db } = migrateLegacy(NICO, makeCtx());
    const season = live(db.seasons)[0], block = db.blocks[live(db.plans)[0].blockId];
    expect(block.startedAt).toBe('2026-09-28T13:06:37.985Z');
    expect(season.startedAt).toBe(block.startedAt);
  });
  it('a plan written later with an earlier createdAt gets a season that starts at createdAt', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(legacyPlan([session('s1', 'A', [])], { createdAt: '2026-09-28T10:00:00.000Z' })), ctx);
    expect(live(db.seasons)[0].startedAt).toBe('2026-09-28T10:00:00.000Z');
    expect(live(db.seasons)[0].updatedAt).toBe(ctx.now());
    expect(ctx.touched).toContain('seasons:' + live(db.seasons)[0].id);
  });
  it('never moves a season start later', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(legacyPlan([session('s1', 'A', [])], { createdAt: '2026-11-01T10:00:00.000Z' })), ctx);
    expect(live(db.seasons)[0].startedAt).toBe('2026-10-01T10:00:00.000Z');
  });
  it('a second block written later does not change the season start', () => {
    const db = emptyDb(), ctx = makeCtx();
    const pp = legacyPlan([session('s1', 'A', [])], { createdAt: '2026-09-28T10:00:00.000Z' });
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(pp), ctx);
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(Object.assign({}, pp, { block: 2, createdAt: '2026-11-23T13:00:00.000Z' })), ctx);
    expect(live(db.seasons)[0].startedAt).toBe('2026-09-28T10:00:00.000Z');
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(Object.assign({}, pp, { block: 2, createdAt: '2026-01-01T00:00:00.000Z' })), ctx);
    expect(live(db.seasons)[0].startedAt).toBe('2026-09-28T10:00:00.000Z');
  });
  it('a season started through startSeasonIn keeps its start through a bridge write', () => {
    const db = emptyDb(), ctx = makeCtx();
    writeLegacy(db, 'ta2-practice-plan', JSON.stringify(legacyPlan([session('s1', 'A', [])], { createdAt: '2026-09-28T10:00:00.000Z' })), ctx);
    const t = { db, touch: () => {}, now: () => '2026-10-20T08:00:00.000Z', newId: p => p + '-n' };
    const r = startSeasonIn(t, { name: 'Spring', goals: [], targetDate: '', weeks: 6, isGoalPlate: no => WHY.has(no) });
    expect(r.ok).toBe(true);
    writeLegacy(db, 'ta2-practice-plan', readLegacy(db, 'ta2-practice-plan'), ctx);
    const cur = db.seasons[live(db.plans)[0].seasonId];
    expect(cur.startedAt).toBe('2026-10-20T08:00:00.000Z');
    expect(live(db.seasons).find(s => s.id !== cur.id).startedAt).toBe('2026-09-28T10:00:00.000Z');
  });
});
