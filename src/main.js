import './styles/app.css';
import PLATES from '../data/atlas/plates.json';
import LIBRARY from '../data/exercises/library.json';
import { buildExerciseIndex } from './engine/resolve-exercise.js';
import { bootStorage } from './storage/boot.js';
import { startApp } from './app/start.js';

const goalPlates = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const deps = { exerciseIndex: buildExerciseIndex(LIBRARY), isGoalPlate: no => goalPlates.has(no) };
bootStorage(window, deps, (store, ls, reload) => startApp(ls, store, deps, reload));
