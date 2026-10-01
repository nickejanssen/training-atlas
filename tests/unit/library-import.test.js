import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { mapExercise, mergeLibraries, importedId, MUSCLE_ID, EQUIPMENT_NAME } from '../../src/engine/library-import.js';

const CORE = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));
/* Entries in the dataset's own shape (see its schema.json). The first is the example from its README. */
const SAMPLE = [
  { id: 'Alternate_Incline_Dumbbell_Curl', name: 'Alternate Incline Dumbbell Curl', force: 'pull', level: 'beginner', mechanic: 'isolation', equipment: 'dumbbell',
    primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'], instructions: ['Sit down on an incline bench...'], category: 'strength', images: ['Alternate_Incline_Dumbbell_Curl/0.jpg'] },
  { id: 'Barbell_Squat', name: 'Barbell Squat', force: 'push', level: 'beginner', mechanic: 'compound', equipment: 'barbell',
    primaryMuscles: ['quadriceps'], secondaryMuscles: ['calves', 'glutes', 'hamstrings', 'lower back'], instructions: [], category: 'strength', images: [] },
  { id: 'Pushups', name: 'Push-up', force: 'push', level: 'beginner', mechanic: 'compound', equipment: 'body only',
    primaryMuscles: ['chest'], secondaryMuscles: ['shoulders', 'triceps'], instructions: [], category: 'strength', images: [] },
  { id: 'Hamstring_Stretch', name: 'Hamstring Stretch', force: 'static', level: 'beginner', mechanic: null, equipment: null,
    primaryMuscles: ['hamstrings'], secondaryMuscles: [], instructions: [], category: 'stretching', images: [] },
  { id: 'Box_Jump_Multiple_Response', name: 'Box Jump (Multiple Response)', force: null, level: 'beginner', mechanic: 'compound', equipment: 'other',
    primaryMuscles: ['hamstrings'], secondaryMuscles: ['abductors', 'adductors', 'calves', 'glutes', 'quadriceps'], instructions: [], category: 'plyometrics', images: [] },
  { id: 'Leg_Extensions', name: 'Leg Extensions', force: 'push', level: 'beginner', mechanic: 'isolation', equipment: 'machine',
    primaryMuscles: ['quadriceps'], secondaryMuscles: [], instructions: [], category: 'strength', images: [] },
  { id: 'Nameless', name: '  ', primaryMuscles: ['chest'], secondaryMuscles: [], category: 'strength' },
  { id: 'No_Muscles', name: 'Mystery Move', primaryMuscles: [], secondaryMuscles: [], category: 'strength' }
];

describe('mapExercise', () => {
  it('takes the facts and gives the exercise our own permanent id', () => {
    const ex = mapExercise(SAMPLE[0]);
    expect(ex.id).toBe('fx-alternate-incline-dumbbell-curl');
    expect(ex.name).toBe('Alternate Incline Dumbbell Curl');
    expect(ex.primaryMuscles).toEqual(['biceps']);
    expect(ex.secondaryMuscles).toEqual(['forearms']);
    expect(ex.equipment).toEqual(['Dumbbells']);
    expect(ex.measure).toBe('reps');
    expect(ex.source).toEqual({ dataset: 'free-exercise-db', id: 'Alternate_Incline_Dumbbell_Curl', license: 'Unlicense' });
  });
  it('does not import instruction text or images', () => {
    const ex = mapExercise(SAMPLE[0]);
    expect('instructions' in ex).toBe(false);
    expect('images' in ex).toBe(false);
  });
  it('maps every dataset muscle onto our list of 17', () => {
    expect(Object.keys(MUSCLE_ID).length).toBe(17);
    expect(new Set(Object.values(MUSCLE_ID)).size).toBe(17);
    expect(mapExercise(SAMPLE[1]).secondaryMuscles).toEqual(['calves', 'glutes', 'hamstrings', 'lower-back']);
    expect(mapExercise(SAMPLE[1]).primaryMuscles).toEqual(['quads']);
  });
  it('maps every dataset equipment name', () => {
    expect(Object.keys(EQUIPMENT_NAME).length).toBe(12);
    expect(mapExercise(SAMPLE[3]).equipment).toEqual([]);           // null equipment
    expect(mapExercise(SAMPLE[5]).equipment).toEqual(['Machines']);
  });
  it('derives a pattern and a section, and marks the pattern as derived', () => {
    expect(mapExercise(SAMPLE[1]).pattern).toBe('squat');           // compound, quads
    expect(mapExercise(SAMPLE[5]).pattern).toBe('legs');            // isolation, quads
    expect(mapExercise(SAMPLE[0]).pattern).toBe('arms');
    expect(mapExercise(SAMPLE[3]).pattern).toBe('mob');
    expect(mapExercise(SAMPLE[4]).pattern).toBe('power');
    expect(SAMPLE.slice(0, 6).every(s => mapExercise(s).patternDerived === true)).toBe(true);
    expect(mapExercise(SAMPLE[1]).section).toBe('main');
    expect(mapExercise(SAMPLE[0]).section).toBe('acc');
    expect(mapExercise(SAMPLE[3]).section).toBe('cool');
    expect(mapExercise(SAMPLE[4]).section).toBe('skill');
  });
  it('treats stretching and cardio as timed', () => {
    expect(mapExercise(SAMPLE[3]).measure).toBe('time');
  });
  it('invents no default prescription and no qualities', () => {
    expect(mapExercise(SAMPLE[1]).defaults).toEqual({ sets: 3, reps: '', effort: '', rest: '' });
    expect(mapExercise(SAMPLE[1]).qualities).toEqual([]);
  });
  it('skips entries with no name or no primary muscle', () => {
    expect(mapExercise(SAMPLE[6])).toBeNull();
    expect(mapExercise(SAMPLE[7])).toBeNull();
    expect(mapExercise(null)).toBeNull();
  });
  it('makes ids from the dataset id, not the display name', () => {
    expect(importedId('Box_Jump_Multiple_Response')).toBe('fx-box-jump-multiple-response');
    expect(importedId('3_4_Sit-Up')).toBe('fx-3-4-sit-up');
  });
});

describe('mergeLibraries', () => {
  const imported = SAMPLE.map(mapExercise).filter(Boolean);
  const { library, report } = mergeLibraries(CORE, imported, { backsquat: ['Barbell Squat'] });
  const byId = Object.fromEntries(library.map(x => [x.id, x]));

  it('keeps all 70 core exercises with their ids, first', () => {
    expect(library.slice(0, 70).map(x => x.id)).toEqual(CORE.map(x => x.id));
  });
  it('does not add a dataset entry that is a core exercise under the same name', () => {
    expect(library.some(x => x.id === 'fx-pushups')).toBe(false);
    expect(byId.pushup.primaryMuscles).toEqual(['chest']);
    expect(byId.pushup.secondaryMuscles).toEqual(['shoulders', 'triceps']);
  });
  it('uses the alias list when the names differ', () => {
    expect(library.some(x => x.id === 'fx-barbell-squat')).toBe(false);
    expect(byId.backsquat.primaryMuscles).toEqual(['quads']);
    expect(byId.backsquat.aliases).toEqual(['Barbell Squat']);
  });
  it('records where a core exercise got its muscles from', () => {
    expect(byId.pushup.source).toEqual({ dataset: 'training-atlas', musclesFrom: { dataset: 'free-exercise-db', id: 'Pushups', license: 'Unlicense' } });
  });
  it('adds the rest', () => {
    expect(report.added).toBe(3);                                    // the curl, the box jump variation, leg extensions
    expect(byId['fx-leg-extensions'].name).toBe('Leg Extensions');
  });
  it('matches names loosely: case and hyphens do not matter', () => {
    expect(byId.hamstretch.primaryMuscles).toEqual(['hamstrings']);  // "Hamstring Stretch" vs our "Hamstring stretch"
  });
  it('leaves core exercises with no match without muscles, and lists them, instead of guessing', () => {
    expect(byId.cars.primaryMuscles).toBeNull();
    expect(report.coreWithoutMuscles).toContain('cars');
    expect(report.coreWithoutMuscles).not.toContain('pushup');
    expect(report.coreWithoutMuscles.length).toBe(70 - 3);
  });
});
