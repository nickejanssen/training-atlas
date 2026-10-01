/* One-time: writes data/exercises/core.json from the LIB_RAW table in src/legacy/app.js. */
import fs from 'node:fs';
const src = fs.readFileSync('src/legacy/app.js', 'utf8');
const a = src.indexOf('const LIB_RAW=['), b = src.indexOf('\n];', a);
if (a < 0 || b < 0) throw new Error('LIB_RAW not found');
const rows = Function('return ' + src.slice(a + 'const LIB_RAW='.length, b + 2))();
const out = rows.map(r => ({ id: r[0], name: r[1], pattern: r[2], equipment: r[3], qualities: r[4], section: r[5], defaults: { sets: r[6], reps: r[7], effort: r[8], rest: r[9] } }));
if (out.length !== 70) throw new Error('expected 70 exercises, got ' + out.length);
fs.writeFileSync('data/exercises/core.json', JSON.stringify(out, null, 1) + '\n');
console.log('data/exercises/core.json: ' + out.length + ' exercises');
