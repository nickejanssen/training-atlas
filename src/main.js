import '@fontsource/shippori-mincho/latin-500.css';
import '@fontsource/shippori-mincho/latin-ext-500.css';
import '@fontsource/hanken-grotesk/latin-400.css';
import '@fontsource/hanken-grotesk/latin-ext-400.css';
import '@fontsource/hanken-grotesk/latin-500.css';
import '@fontsource/hanken-grotesk/latin-ext-500.css';
import '@fontsource/dm-mono/latin-400.css';
import '@fontsource/dm-mono/latin-ext-400.css';
import './styles/app.css';
import PLATES from '../data/atlas/plates.json';
import LIBRARY from '../data/exercises/library.json';
import { buildExerciseIndex } from './engine/resolve-exercise.js';
import { bootStorage } from './storage/boot.js';
import { startApp } from './app/start.js';

const goalPlates = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const deps = { exerciseIndex: buildExerciseIndex(LIBRARY), isGoalPlate: no => goalPlates.has(no) };
bootStorage(window, deps, (store, ls, reload) => startApp(ls, store, deps, reload));

if (!__TA_TEST__ && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
