/* Maps exercises from the free-exercise-db dataset onto our library shape, and merges them with the core library.
   Only facts are taken (name, muscles, equipment, force, mechanic, category). Instruction text and images are not imported.
   Pure: no DOM, no storage, no network. */
import { normName } from './resolve-exercise.js';

/* dataset muscle name -> our muscle id (see data/muscles.json) */
export const MUSCLE_ID = { 'abdominals': 'abs', 'abductors': 'abductors', 'adductors': 'adductors', 'biceps': 'biceps', 'calves': 'calves',
  'chest': 'chest', 'forearms': 'forearms', 'glutes': 'glutes', 'hamstrings': 'hamstrings', 'lats': 'lats', 'lower back': 'lower-back',
  'middle back': 'upper-back', 'neck': 'neck', 'quadriceps': 'quads', 'shoulders': 'shoulders', 'traps': 'traps', 'triceps': 'triceps' };

/* dataset equipment -> the equipment names the app already uses, plus a few it did not have */
export const EQUIPMENT_NAME = { 'barbell': 'Barbell', 'dumbbell': 'Dumbbells', 'kettlebells': 'Kettlebell', 'machine': 'Machines', 'cable': 'Cables',
  'body only': 'Bodyweight', 'bands': 'Resistance bands', 'medicine ball': 'Medicine ball', 'exercise ball': 'Exercise ball',
  'foam roll': 'Foam roller', 'e-z curl bar': 'EZ curl bar', 'other': 'Other' };

/* The old review groups sets by movement pattern, so an imported exercise needs one until the muscle-based load engine
   replaces it (Phase 2). This is derived from the dataset's category, mechanic and primary muscle. It is a convention,
   marked patternDerived, not a fact from the dataset. */
function derivePattern(src, primary) {
  if (src.category === 'stretching') return 'mob';
  if (src.category === 'cardio') return 'cardio';
  if (src.category === 'plyometrics') return 'power';
  const compound = src.mechanic === 'compound';
  if (primary === 'quads') return compound ? 'squat' : 'legs';
  if (primary === 'hamstrings' || primary === 'glutes' || primary === 'lower-back') return compound ? 'hinge' : 'legs';
  if (primary === 'calves' || primary === 'adductors' || primary === 'abductors') return 'legs';
  if (primary === 'chest') return 'push';
  if (primary === 'shoulders' || primary === 'triceps') return compound ? 'push' : 'arms';
  if (primary === 'lats' || primary === 'upper-back' || primary === 'traps') return 'pull';
  if (primary === 'biceps' || primary === 'forearms') return 'arms';
  if (primary === 'abs') return 'core';
  return null;
}
function deriveSection(src) {
  if (src.category === 'stretching') return 'cool';
  if (src.category === 'cardio') return 'cond';
  if (src.category === 'plyometrics') return 'skill';
  return src.mechanic === 'isolation' ? 'acc' : 'main';
}

/* Our ids are permanent and our own. "fx-" marks an exercise that came from this dataset. */
export function importedId(datasetId) {
  return 'fx-' + String(datasetId).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/* One dataset entry -> one library entry, or null when it has no usable name or primary muscle. */
export function mapExercise(src) {
  if (!src || typeof src.name !== 'string' || !src.name.trim() || !src.id) return null;
  const muscles = list => (Array.isArray(list) ? list : []).map(m => MUSCLE_ID[m]).filter(Boolean);
  const primary = muscles(src.primaryMuscles), secondary = muscles(src.secondaryMuscles).filter(m => primary.indexOf(m) < 0);
  if (!primary.length) return null;
  const timed = src.category === 'stretching' || src.category === 'cardio';
  return {
    id: importedId(src.id), name: src.name.trim(), aliases: [],
    pattern: derivePattern(src, primary[0]), patternDerived: true,
    equipment: src.equipment && EQUIPMENT_NAME[src.equipment] ? [EQUIPMENT_NAME[src.equipment]] : [],
    qualities: [], section: deriveSection(src),
    /* No default prescription is invented. A new row starts like a custom exercise: 3 sets and blank targets. */
    defaults: { sets: 3, reps: '', effort: '', rest: '' },
    primaryMuscles: primary, secondaryMuscles: secondary, measure: timed ? 'time' : 'reps',
    source: { dataset: 'free-exercise-db', id: src.id, license: 'Unlicense' }
  };
}

/* core: our 70 exercises. imported: mapped dataset entries. aliases: { coreId: [dataset names that mean the same exercise] }.
   A dataset entry that matches a core exercise by name or alias is not added; the core exercise takes its muscle data. */
export function mergeLibraries(core, imported, aliases) {
  const byName = {};
  for (const ex of core) {
    byName[normName(ex.name)] = ex.id;
    for (const a of (aliases && aliases[ex.id]) || []) byName[normName(a)] = ex.id;
  }
  const muscleFor = {}, merged = [], added = [], seen = {};
  for (const ex of imported) {
    const coreId = byName[normName(ex.name)];
    if (coreId) { if (!muscleFor[coreId]) muscleFor[coreId] = ex; merged.push({ coreId, from: ex.name }); continue; }
    if (seen[ex.id]) continue;
    seen[ex.id] = 1; added.push(ex);
  }
  const coreOut = core.map(ex => {
    const m = muscleFor[ex.id];
    return Object.assign({}, ex, {
      aliases: ((aliases && aliases[ex.id]) || []).slice(),
      primaryMuscles: m ? m.primaryMuscles : null, secondaryMuscles: m ? m.secondaryMuscles : null,
      source: m ? { dataset: 'training-atlas', musclesFrom: m.source } : { dataset: 'training-atlas' }
    });
  });
  return {
    library: coreOut.concat(added),
    report: { added: added.length, merged, coreWithoutMuscles: coreOut.filter(ex => !ex.primaryMuscles).map(ex => ex.id) }
  };
}
