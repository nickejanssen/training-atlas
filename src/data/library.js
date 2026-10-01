/* The exercise library in the short shape the app's screens use.
   n name, p pattern, eq equipment, q qualities, sec default section, sets/reps/eff/rest default prescription,
   pm primary muscles, sm secondary muscles (null when the data has none: the app then says it is not counted). */
import LIBRARY from '../../data/exercises/library.json';
import CORE from '../../data/exercises/core.json';

export const CORE_IDS = new Set(CORE.map(x => x.id));
export const LIB = LIBRARY.map(x => ({ id: x.id, n: x.name, p: x.pattern, eq: x.equipment && x.equipment.length ? x.equipment : ['Bodyweight'], q: x.qualities || [],
  sec: x.section, sets: x.defaults.sets, reps: x.defaults.reps, eff: x.defaults.effort, rest: x.defaults.rest,
  pm: x.primaryMuscles || null, sm: x.secondaryMuscles || null, aliases: x.aliases || [], core: CORE_IDS.has(x.id) }));
export const LIBMAP = {};
LIB.forEach(x => { LIBMAP[x.id] = x; });
