/* One-time edit: puts the app on the record store.
   Before: src/legacy/app.js runs at import time and reads localStorage through its own small wrapper (LS).
   After:  it exports startApp(LS, store, deps), called by src/main.js once storage has loaded,
           and LS is the bridge from src/storage/boot.js. Backup export and restore use src/storage/backup.js.
   Every edit must match exactly once, or the script stops without writing. Run once: node scripts/wire-storage.mjs */
import fs from 'node:fs';
const once = (s, find, put, label) => { if (s.split(find).length !== 2) throw new Error('expected exactly one match for: ' + label); return s.replace(find, () => put); };

let s = fs.readFileSync('src/legacy/app.js', 'utf8');
if (s.includes('export function startApp(')) throw new Error('already wired');

// 1. imports
s = once(s, "import GOAL_HOW_DATA from '../../data/atlas/goal-how.json';\n",
  "import GOAL_HOW_DATA from '../../data/atlas/goal-how.json';\nimport { exportBackup, parseBackup as readBackup } from '../storage/backup.js';\nimport { newId } from '../storage/records.js';\n", 'data imports');

// 2. remove the old localStorage wrapper; LS now arrives as an argument
const a = s.indexOf('var LS=(function(){'), b = s.indexOf('})();', a);
if (a < 0 || b < 0) throw new Error('old LS wrapper not found');
s = s.slice(0, a) + s.slice(b + '})();'.length);

// 3. the whole app becomes one function, so nothing runs before storage is ready
const first = s.indexOf('/* ===== Motifs');
if (first < 0) throw new Error('start of app code not found');
s = s.slice(0, first) + 'export function startApp(LS, store, deps){\n' + s.slice(first) + '}\n';

// 4. backup: write version 2, read versions 1 and 2
const e0 = s.indexOf('function exportPayload(){'), e1 = s.indexOf('function fmtBackup(){');
if (e0 < 0 || e1 < 0 || e1 < e0) throw new Error('backup functions not found');
s = s.slice(0, e0) + `function exportPayload(){
 return exportBackup(store.db,{now:new Date().toISOString(),theme:LS.getItem('ta2-theme')});
}
function parseBackup(text){
 return readBackup(text,{now:function(){return new Date().toISOString();},newId:newId,exerciseIndex:deps.exerciseIndex,isGoalPlate:deps.isGoalPlate});
}
function applyBackup(b){
 store.setDb(b.db,{persist:true}); LS.invalidate();
 if(b.theme) LS.setItem('ta2-theme',b.theme);
 stopGymTimers(); gym.sid=null; gym.leaving=false; gym.resting=false;
 PLAN=loadPlan(); sessionBackCached=null; startMode=null;
 try{ var t=LS.getItem('ta2-theme'); if(t) document.documentElement.setAttribute('data-theme',t); }catch(e){}
}
` + s.slice(e1);
s = once(s, 'applyBackup(pr.data); restoreArmed=false; dataOpen=false;', 'applyBackup(pr); restoreArmed=false; dataOpen=false;', 'restore handler');

// 5. test hooks: let the suites reach the storage bridge and the store
s = once(s, "if (typeof __TA_TEST__ !== 'undefined' && __TA_TEST__) {", "if (typeof __TA_TEST__ !== 'undefined' && __TA_TEST__) {\n  window.__ta = { legacy: LS, store };", 'test hooks');

fs.writeFileSync('src/legacy/app.js', s);
fs.writeFileSync('src/main.js', `import './styles/app.css';
import PLATES from '../data/atlas/plates.json';
import LIBRARY from '../data/exercises/core.json';
import { buildExerciseIndex } from './engine/resolve-exercise.js';
import { bootStorage } from './storage/boot.js';
import { startApp } from './legacy/app.js';

const goalPlates = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const deps = { exerciseIndex: buildExerciseIndex(LIBRARY), isGoalPlate: no => goalPlates.has(no) };
bootStorage(window, deps, (store, ls) => startApp(ls, store, deps));
`);
console.log('wired: src/legacy/app.js now exports startApp(LS, store, deps); src/main.js boots storage first');
