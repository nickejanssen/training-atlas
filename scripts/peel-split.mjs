/* Peel, step 2 (run once): split src/legacy/app.js into modules, following scripts/peel-map.json.
   The map says which top-level names go to which file. This script moves each declaration's text unchanged,
   adds `export`, and works out every import from what each piece actually references.
   Anything not named in the map is an error, so nothing is left behind by accident.
   startApp() goes to src/app/start.js. Run: node scripts/peel-split.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';
import { analyze } from 'periscopic';

const FILE = 'src/legacy/app.js';
const MAP = JSON.parse(fs.readFileSync('scripts/peel-map.json', 'utf8'));
const START = 'src/app/start.js';
const src = fs.readFileSync(FILE, 'utf8');
const ast = parse(src, { ecmaVersion: 2022, sourceType: 'module' });

/* 0. two functions were wrapped by reassignment (baseline personalisation). A module cannot reassign another
      module's function, so make the wrapping explicit before anything moves. */
// (done by scripts/peel-wrappers.mjs, which must run first)
if (src.includes('_buildStrength0')) throw new Error('run scripts/peel-wrappers.mjs first');

const owner = {};                                    // top-level name -> file
for (const file of Object.keys(MAP)) for (const name of MAP[file]) { if (owner[name]) throw new Error(name + ' is mapped twice'); owner[name] = file; }

const imports = {};                                  // imported name -> { source (absolute from repo root), text }
const pieces = {};                                   // file -> [{ text, names, free }]
const push = (file, piece) => { (pieces[file] = pieces[file] || []).push(piece); };
const freeNames = code => {                          // names a piece uses but does not declare
  const a = parse(code, { ecmaVersion: 2022, sourceType: 'module', allowReturnOutsideFunction: true });
  return Array.from(analyze(a).globals.keys());
};
const fromHere = p => path.posix.normalize(path.posix.join(path.posix.dirname(FILE), p));

let cursor = 0;
for (const node of ast.body) {
  const lead = src.slice(cursor, node.start); cursor = node.end;
  if (node.type === 'ImportDeclaration') {
    for (const s of node.specifiers) imports[s.local.name] = { source: fromHere(node.source.value), spec: s, side: false };
    continue;
  }
  if (node.type === 'ExportNamedDeclaration' && node.declaration && node.declaration.id && node.declaration.id.name === 'startApp') {
    const code = src.slice(node.start, node.end);
    push(START, { text: lead + code, names: ['startApp'], free: freeNames(code.replace(/^export /, '')), exported: true });
    continue;
  }
  if (node.type === 'FunctionDeclaration') {
    const name = node.id.name, file = owner[name];
    if (!file) throw new Error('not in the map: function ' + name);
    const code = src.slice(node.start, node.end);
    push(file, { text: lead + 'export ' + code, names: [name], free: freeNames(code) });
    continue;
  }
  if (node.type === 'VariableDeclaration') {
    const groups = {};                               // one declaration can hold names bound for different files
    for (const d of node.declarations) {
      const name = d.id.name, file = owner[name];
      if (!file) throw new Error('not in the map: ' + node.kind + ' ' + name);
      (groups[file] = groups[file] || []).push(d);
    }
    let first = true;
    for (const file of Object.keys(groups)) {
      const code = node.kind + ' ' + groups[file].map(d => src.slice(d.start, d.end)).join(', ') + ';';
      push(file, { text: (first ? lead : '\n') + 'export ' + code, names: groups[file].map(d => d.id.name), free: freeNames(code) });
      first = false;
    }
    continue;
  }
  throw new Error('unexpected top-level statement (' + node.type + ') at ' + node.start + ': run scripts/peel-state.mjs first');
}

const rel = (from, to) => { let r = path.posix.relative(path.posix.dirname(from), to); if (!r.startsWith('.')) r = './' + r; return r; };
let written = 0;
for (const file of Object.keys(pieces)) {
  const mine = new Set(pieces[file].flatMap(p => p.names));
  const needModule = {}, needImport = {};
  for (const p of pieces[file]) for (const name of p.free) {
    if (mine.has(name)) continue;
    if (owner[name] && owner[name] !== file) (needModule[owner[name]] = needModule[owner[name]] || new Set()).add(name);
    else if (name === 'startApp') continue;
    else if (imports[name]) needImport[name] = imports[name];
  }
  const lines = [];
  const bySource = {};
  for (const name of Object.keys(needImport)) { const i = needImport[name]; (bySource[i.source] = bySource[i.source] || []).push(i.spec); }
  for (const source of Object.keys(bySource).sort()) {
    const def = bySource[source].find(s => s.type === 'ImportDefaultSpecifier');
    const named = bySource[source].filter(s => s.type === 'ImportSpecifier').map(s => (s.imported.name === s.local.name ? s.local.name : s.imported.name + ' as ' + s.local.name));
    lines.push('import ' + [def ? def.local.name : null, named.length ? '{ ' + named.join(', ') + ' }' : null].filter(Boolean).join(', ') + " from '" + rel(file, source) + "';");
  }
  for (const other of Object.keys(needModule).sort()) lines.push('import { ' + Array.from(needModule[other]).sort().join(', ') + " } from '" + rel(file, other) + "';");
  const body = pieces[file].map(p => p.text).join('').replace(/^\n+/, '');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, (lines.length ? lines.join('\n') + '\n\n' : '') + body + '\n');
  written++;
}
fs.rmSync(FILE);
fs.writeFileSync('src/main.js', fs.readFileSync('src/main.js', 'utf8').replace("from './legacy/app.js'", "from './app/start.js'"));
console.log('split into ' + written + ' modules; src/legacy/app.js removed; src/main.js now imports ./app/start.js');
