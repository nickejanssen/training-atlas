/* One-time edit: lookup tables are filled by the data module that owns them, not at app start,
   so the engine and its tests can use them without starting the app. */
import fs from 'node:fs';
const once = (s, find, put, label) => { if (s.split(find).length !== 2) throw new Error('expected exactly one match for: ' + label); return s.replace(find, () => put); };
let start = fs.readFileSync('src/app/start.js', 'utf8');
const moves = [
  ['  PLATES.forEach(function(p){byNo[p.no]=p;});\n', 'src/data/atlas.js', 'PLATES.forEach(function(p){byNo[p.no]=p;});\n'],
  ['  PLATES.forEach(function(p){byName[p.name]=p;});\n', 'src/data/atlas.js', 'PLATES.forEach(function(p){byName[p.name]=p;});\n'],
  ['  LIB.forEach(x=>{LIBMAP[x.id]=x;});\n', 'src/data/library.js', 'LIB.forEach(x=>{LIBMAP[x.id]=x;});\n'],
  ['  SECTIONS.forEach(s=>{SECMAP[s.k]=s;});\n', 'src/engine/constants.js', 'SECTIONS.forEach(s=>{SECMAP[s.k]=s;});\n']
];
for (const [find, file, line] of moves) {
  start = once(start, find, '', find.trim());
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\n*$/, '\n') + line);
}
fs.writeFileSync('src/app/start.js', start);
console.log('moved ' + moves.length + ' initialisers into their data modules');
