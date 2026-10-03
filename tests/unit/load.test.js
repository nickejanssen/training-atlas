import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { planLoad, blockLoad, doneLoad, exerciseOf, WORK_SECTIONS, HELPER_WEIGHT } from '../../src/engine/load.js';
import { parseTarget, parseEffort } from '../../src/engine/prescription-text.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/library.json', 'utf8'));
const byId = {}; LIB.forEach(x => { byId[x.id] = x; });
let n = 0;
const row = (exerciseId, sets, extra) => Object.assign({ id: 'r' + (++n), exerciseId, customExerciseId: null, name: byId[exerciseId] ? byId[exerciseId].name : String(exerciseId),
  sets, target: null, targetRaw: null, effort: null, rest: null, restRaw: null, load: null, notes: '', weeks: {} }, extra || {});
const session = (id, name, type, parts, extra) => Object.assign({ id, name, type, int: 'moderate', min: 40,
  sections: Object.assign({ warmup: [], skill: [], main: [], acc: [], cond: [], cool: [] }, parts) }, extra || {});
const sets = (load, m) => (load.muscles[m] ? load.muscles[m].sets : 0);
const opts = extra => Object.assign({ byId, custom: {} }, extra || {});

/* The hand-counted plan. A: goblet 3, push-up 3, one-arm row 3, plank 3, curl 2. B: RDL 3, overhead press 3, pull-up 3, calf raise 3.
   Main muscle = 1 per set, helper = 0.5 per set, from data/exercises/library.json. */
const rdlRow = row('rdl', 3);
const A = session('A', 'Strength A', 'strength', { warmup: [row('jrope', 2)], main: [row('goblet', 3), row('pushup', 3), row('dbrow', 3)], acc: [row('plank', 3), row('curl', 2)], cool: [row('hamstretch', 1)] });
const B = session('B', 'Strength B', 'strength', { main: [rdlRow, row('ohp', 3), row('pullup', 3)], acc: [row('calf', 3)] });
const WEEK = [{ session: A, weight: 1, day: 0 }, { session: B, weight: 1, day: 3 }];
const HAND = { quads: 3, calves: 6, glutes: 3, hamstrings: 4.5, shoulders: 7.5, chest: 4.5, triceps: 3, 'upper-back': 4.5, biceps: 5, lats: 4.5, abs: 3, forearms: 1, 'lower-back': 1.5 };

describe('the counting rules', () => {
  it('counts Main work and Accessories, and a helper muscle as half', () => {
    expect(WORK_SECTIONS).toEqual(['main', 'acc']);
    expect(HELPER_WEIGHT).toBe(0.5);
  });
});

describe('sets per muscle for a week, from the plan', () => {
  const load = planLoad(WEEK, opts());
  it('matches the hand count for every muscle', () => {
    for (const m of Object.keys(HAND)) expect(sets(load, m), m).toBe(HAND[m]);
    expect(Object.keys(load.muscles).sort()).toEqual(Object.keys(HAND).sort());
  });
  it('counts 26 sets in all, and leaves the warm-up and the cooldown out', () => {
    expect(load.sets).toBe(26);
    expect(load.uncounted).toEqual([]);
  });
  it('splits each muscle into main and helper sets', () => {
    expect(load.muscles.shoulders.direct).toBe(3); expect(load.muscles.shoulders.helper).toBe(4.5);
    expect(load.muscles.abs.direct).toBe(3); expect(load.muscles.abs.helper).toBe(0);
  });
  it('says which exercises feed a muscle, biggest first', () => {
    expect(load.muscles.shoulders.rows.map(r => r.name + '|' + r.session + '|' + r.sets + '|' + r.part)).toEqual([
      'Overhead press|Strength B|3|main', 'Goblet squat|Strength A|1.5|helper', 'Push-up|Strength A|1.5|helper', 'One-arm dumbbell row|Strength A|1.5|helper']);
  });
  it('counts how many sessions train each muscle as a main muscle', () => {
    expect(load.muscles.shoulders.sessions).toBe(1);
    expect(load.muscles.calves.sessions).toBe(1);
    expect(load.muscles.glutes.sessions).toBe(0);
    const twice = planLoad([{ session: A, weight: 1, day: 0 }, { session: A, weight: 1, day: 4 }], opts());
    expect(twice.muscles.chest.sessions).toBe(2); expect(twice.muscles.chest.sets).toBe(6);
    expect(twice.muscles.chest.rows.length).toBe(1); expect(twice.muscles.chest.rows[0].sets).toBe(6);
  });
  it('counts sets per movement', () => {
    expect(load.patterns).toEqual({ squat: 3, push: 6, pull: 6, core: 3, arms: 2, hinge: 3, single: 3 });
  });
});

describe('what is not counted', () => {
  it('lists an exercise with no muscle data, and still counts its movement', () => {
    const s = session('S', 'Push day', 'strength', { main: [row('dip', 3), row('pushup', 2)] });
    const load = planLoad([{ session: s, weight: 1, day: 0 }], opts());
    expect(load.uncounted).toEqual([{ sessionId: 'S', session: 'Push day', rowId: s.sections.main[0].id, name: 'Dip', sets: 3, why: 'no-muscles' }]);
    expect(load.patterns.push).toBe(5);
    expect(sets(load, 'chest')).toBe(2); expect(load.sets).toBe(2);
  });
  it('counts your own exercise once it has muscles, and lists it until then', () => {
    const custom = { cx1: { id: 'cx1', name: 'Landmine press', deleted: false, primaryMuscles: ['shoulders'], secondaryMuscles: ['triceps'], pattern: 'push' },
      cx2: { id: 'cx2', name: 'Mystery move', deleted: false, primaryMuscles: null, secondaryMuscles: null, pattern: null } };
    const s = session('S', 'Mine', 'strength', { main: [row(null, 4, { customExerciseId: 'cx1', name: 'Landmine press' }), row(null, 2, { customExerciseId: 'cx2', name: 'Mystery move' }), row(null, 1, { name: 'Typed in' })] });
    const load = planLoad([{ session: s, weight: 1, day: 0 }], opts({ custom }));
    expect(sets(load, 'shoulders')).toBe(4); expect(sets(load, 'triceps')).toBe(2); expect(load.patterns).toEqual({ push: 4 });
    expect(load.uncounted.map(u => u.name + ':' + u.why)).toEqual(['Mystery move:no-muscles', 'Typed in:unknown']);
  });
  it('reads an exercise from the library or from your own', () => {
    expect(exerciseOf({ exerciseId: 'pushup' }, byId, {})).toEqual({ primary: ['chest'], secondary: ['shoulders', 'triceps'], pattern: 'push' });
    expect(exerciseOf({ exerciseId: null, customExerciseId: null }, byId, {})).toBeNull();
  });
});

describe('rotations and single weeks', () => {
  it('weights each session by how often it comes round', () => {
    const load = planLoad([{ session: A, weight: 1.5, day: -1 }, { session: B, weight: 1.5, day: -1 }], opts());
    expect(sets(load, 'quads')).toBe(4.5); expect(sets(load, 'shoulders')).toBe(11.25); expect(load.sets).toBe(39);
    expect(load.muscles.shoulders.sessions).toBe(1.5);
  });
  it('uses a week\'s changes when a week is given', () => {
    rdlRow.weeks = { 4: { sets: 1 } };
    expect(sets(planLoad(WEEK, opts({ week: 4 })), 'hamstrings')).toBe(2.5);
    expect(sets(planLoad(WEEK, opts({ week: 3 })), 'hamstrings')).toBe(4.5);
    expect(sets(planLoad(WEEK, opts()), 'hamstrings')).toBe(4.5);
  });
  it('sums a block week by week', () => {
    rdlRow.weeks = { 4: { sets: 1 } };
    const block = blockLoad(WEEK, 8, opts());
    expect(block.perWeek.length).toBe(8);
    expect(block.sets).toBe(206);
    expect(sets(block, 'hamstrings')).toBe(34);
    expect(sets(block, 'shoulders')).toBe(60);
    rdlRow.weeks = {};
  });
});

describe('endurance', () => {
  const t = text => parseTarget(text), e = text => parseEffort(text);
  const C = session('C', 'Cardio', 'cardio', { warmup: [row('bike-wu', 1, { target: t('5 min') })], cond: [row('z2bike', 1, { target: t('30-45 min'), effort: e('Talk pace') }), row('rowint', 6, { target: t('1 min'), effort: e('Hard') })] }, { int: 'easy', min: 50 });
  const K = session('K', 'Climbing', 'skill', { main: [row(null, 1, { name: 'Climbing session' })] }, { int: 'moderate', min: 45 });
  const R = session('R', 'Run', 'cardio', { cond: [row('run', 1, { target: t('5 km') }), row('sprint', 4, { target: t('20 m'), effort: e('Max') })] }, { int: 'moderate', min: 30 });
  it('counts timed rows at the low end of a range, by intensity', () => {
    const load = planLoad([{ session: C, weight: 1, day: 1 }], opts());
    expect(load.endurance).toEqual({ easy: 30, moderate: 0, hard: 6, minutes: 36, km: 0 });
  });
  it('uses the session\'s minutes when a cardio or skill session has no timed row', () => {
    expect(planLoad([{ session: K, weight: 1, day: 2 }], opts()).endurance).toEqual({ easy: 0, moderate: 45, hard: 0, minutes: 45, km: 0 });
  });
  it('counts distance rows in kilometres', () => {
    expect(planLoad([{ session: R, weight: 1, day: 2 }], opts()).endurance).toEqual({ easy: 0, moderate: 0, hard: 0, minutes: 0, km: 5.08 });
  });
  it('a strength session adds nothing unless it has conditioning', () => {
    expect(planLoad(WEEK, opts()).endurance.minutes).toBe(0);
    const withFinisher = session('F', 'Strength', 'strength', { main: [row('pushup', 3)], cond: [row('rowint', 4, { target: t('1 min'), effort: e('Hard') })] });
    expect(planLoad([{ session: withFinisher, weight: 1, day: 0 }], opts()).endurance.hard).toBe(4);
  });
});

describe('load from what was logged', () => {
  const set = (exerciseId, extra) => Object.assign({ exerciseId, customExerciseId: null, name: byId[exerciseId].name, kind: 'reps', i: 0, set: 1, t: 1 }, extra || {});
  const sessions = { A: A, C: session('C', 'Cardio', 'cardio', { cond: [row('z2bike', 1)] }, { int: 'easy' }) };
  it('counts one set per logged set in Main work or Accessories', () => {
    const log = { sessionId: 'A', name: 'Strength A', date: '2026-10-01T10:00:00.000Z',
      sets: [set('jrope', { sec: 'warmup' }), set('goblet', { sec: 'main' }), set('goblet', { sec: 'main' }), set('goblet', { sec: 'main' }), set('pushup', { sec: 'main' })] };
    const load = doneLoad([log], [], opts({ sessions }));
    expect(sets(load, 'quads')).toBe(3); expect(sets(load, 'chest')).toBe(1); expect(sets(load, 'shoulders')).toBe(2);
    expect(load.sets).toBe(4); expect(load.muscles.quads.sessions).toBe(1);
    expect(load.muscles.quads.rows).toEqual([{ sessionId: 'A', session: 'Strength A', name: 'Goblet squat', sets: 3, part: 'main' }]);
  });
  it('finds the section of an older set from its session, then from the library', () => {
    const log = { sessionId: 'A', name: 'Strength A', date: '2026-10-01T10:00:00.000Z', sets: [set('plank', { kind: 'time' }), set('jrope'), set('bench')] };
    const load = doneLoad([log], [], opts({ sessions }));
    expect(sets(load, 'abs')).toBe(1);        // plank is in A's accessories
    expect(sets(load, 'quads')).toBe(0);      // jump rope is in A's warm-up
    expect(sets(load, 'chest')).toBe(1);      // bench is not in A: the library says Main work
  });
  it('adds recorded minutes of timed endurance sets', () => {
    const log = { sessionId: 'C', name: 'Cardio', date: '2026-10-01T10:00:00.000Z', sets: [set('z2bike', { kind: 'time', sec: 'cond', durationSec: 1800 })] };
    expect(doneLoad([log], [], opts({ sessions })).endurance).toEqual({ easy: 30, moderate: 0, hard: 0, minutes: 30, km: 0 });
  });
  it('adds cardio and skill activities, and leaves other kinds out of endurance', () => {
    const acts = [{ type: 'cardio', minutes: 30, intensity: 'easy', distance: { value: 5, unit: 'km' } },
      { type: 'skill', minutes: 60, intensity: 'hard', distance: null }, { type: 'strength', minutes: 20, intensity: 'hard', distance: null },
      { type: 'cardio', minutes: 0, intensity: 'moderate', distance: { value: 2, unit: 'mi' } }];
    expect(doneLoad([], acts, opts({ sessions }))).toMatchObject({ sets: 0, endurance: { easy: 30, moderate: 0, hard: 60, minutes: 90, km: 8.22 } });
  });
});

describe('load from what was logged, review fixes', () => {
  const set = (exerciseId, extra) => Object.assign({ exerciseId, customExerciseId: null, name: byId[exerciseId].name, kind: 'time', i: 0, set: 1, t: 1 }, extra || {});
  const when = '2026-10-01T10:00:00.000Z';
  it('counts a timed set in Main work of a cardio session as a set and as endurance minutes', () => {
    const sessions = { C: session('C', 'Cardio', 'cardio', { main: [row('z2bike', 1)] }, { int: 'easy' }) };
    const log = { sessionId: 'C', name: 'Cardio', date: when, sets: [set('z2bike', { sec: 'main', durationSec: 1800 })] };
    const load = doneLoad([log], [], opts({ sessions }));
    expect(load.sets).toBe(1); expect(sets(load, 'quads')).toBe(1);
    expect(load.endurance).toEqual({ easy: 30, moderate: 0, hard: 0, minutes: 30, km: 0 });
  });
  it('adds no endurance for a timed set in Main work of a strength session, or in Accessories', () => {
    const sessions = { S: session('S', 'Strength', 'strength', { main: [row('z2bike', 1)], acc: [row('plank', 1)] }) };
    const log = { sessionId: 'S', name: 'Strength', date: when, sets: [set('z2bike', { sec: 'main', durationSec: 1800 }), set('plank', { sec: 'acc', durationSec: 60 })] };
    const load = doneLoad([log], [], opts({ sessions }));
    expect(load.sets).toBe(2); expect(load.endurance.minutes).toBe(0);
  });
  it('lists a set whose section cannot be found as not counted', () => {
    const log = { sessionId: 'gone', name: 'Old session', date: when, sets: [{ exerciseId: null, customExerciseId: 'cx1', name: 'Sled drag', kind: 'reps', i: 0, set: 1, t: 1 }] };
    const load = doneLoad([log], [], opts({ sessions: {} }));
    expect(load.sets).toBe(0);
    expect(load.uncounted).toEqual([{ sessionId: 'gone', session: 'Old session', rowId: null, name: 'Sled drag', sets: 1, why: 'unknown' }]);
  });
});
