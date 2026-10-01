/* Peel, step 3 (run once): break the one large click handler into one action table per screen.
   In src/app/start.js the handler is a chain of `if(a==='name'){ ... }` blocks. Each block becomes a function
   (act, a, e) in the table of the screen it belongs to, with its text unchanged, and the handler becomes a lookup.
   Which table a name goes to is decided by GROUPS below. A name that matches no group is an error. */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';
import { analyze } from 'periscopic';
import { walk } from 'estree-walker';

const START = 'src/app/start.js';
const GROUPS = [
  ['src/app/actions/gym.js', /^gym|^startsession$/],
  ['src/app/actions/baseline.js', /^t-|^bl-apply$|^baseline-dismiss$/],
  ['src/app/actions/progress.js', /^mt-/],
  ['src/app/actions/review.js', /^rv-|^print$/],
  ['src/app/actions/session.js', /^s-|^item|^pick|^opensession$|^closesession$|^addsession$|^newsess$/],
  ['src/app/actions/board.js', /^set-mode$|^rot-|^pw-|^restore-prev$|^drop-prev$|^undo$/],
  ['src/app/actions/plan-start.js', /^start-|^describe-go$|^questions-go$|^q-/],
  ['src/app/actions/draft.js', /^goal|^opengate$|^closegate$|^commitgate$|^commitblank$/],
  ['src/app/actions/block-review.js', /^replan-|^blockreview$/],
  ['src/app/actions/data.js', /^opendata$|^closedata$|^export-|^restore-text$/],
  ['src/app/actions/atlas.js', /^theme$|^share$|^toggleplan$/]
];
const BROWSER = new Set(['window', 'document', 'navigator', 'location', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'JSON', 'Math', 'Date',
  'Object', 'Array', 'String', 'Number', 'Boolean', 'parseFloat', 'parseInt', 'isNaN', 'URL', 'Blob', 'FileReader', 'Promise', 'console', 'Set', 'Map', 'RegExp', 'Error', 'undefined']);

const src = fs.readFileSync(START, 'utf8');
const ast = parse(src, { ecmaVersion: 2022, sourceType: 'module' });

/* every exported name in src/, so imports can be worked out */
const exportsOf = {};
(function scan(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.posix.join(dir, f.name);
    if (f.isDirectory()) scan(p);
    else if (p.endsWith('.js') && !p.startsWith('src/app/actions/')) {
      for (const n of parse(fs.readFileSync(p, 'utf8'), { ecmaVersion: 2022, sourceType: 'module' }).body) {
        if (n.type !== 'ExportNamedDeclaration' || !n.declaration) continue;
        if (n.declaration.id) exportsOf[n.declaration.id.name] = p;
        else for (const d of n.declaration.declarations || []) exportsOf[d.id.name] = p;
      }
    }
  }
})('src');

/* Two modules may export the same name (the app's parseBackup and storage's). What start.js itself imports is
   the truth for the code being moved out of it, so those win. */
for (const n of ast.body) {
  if (n.type !== 'ImportDeclaration') continue;
  const from = path.posix.normalize(path.posix.join(path.posix.dirname(START), n.source.value));
  for (const s of n.specifiers) if (s.type === 'ImportSpecifier' && s.imported.name === s.local.name) exportsOf[s.local.name] = from;
}

/* find: if(act){ var a=act.dataset.act; if(a==='x'){...} ... } inside the click listener */
let chain = null;
walk(ast, { enter(node) {
  if (chain || node.type !== 'IfStatement' || node.test.type !== 'Identifier' || node.test.name !== 'act') return;
  const body = node.consequent.body, first = body[0];
  if (first && first.type === 'VariableDeclaration' && first.declarations[0].id.name === 'a') chain = node;
} });
if (!chain) throw new Error('action chain not found in ' + START);

const namesIn = test => {                     // a==='x'  or  a==='x'||a==='y'||...
  if (test.type === 'LogicalExpression' && test.operator === '||') { const l = namesIn(test.left), r = namesIn(test.right); return l && r ? l.concat(r) : null; }
  if (test.type === 'BinaryExpression' && test.operator === '===' && test.left.type === 'Identifier' && test.left.name === 'a' && test.right.type === 'Literal') return [test.right.value];
  return null;
};
const tables = {};                            // file -> [{ names, code }]
const blocks = chain.consequent.body.slice(1);
for (const node of blocks) {
  const names = node.type === 'IfStatement' && !node.alternate ? namesIn(node.test) : null;
  if (!names) throw new Error('not a plain action block at ' + node.start + ': ' + src.slice(node.start, node.start + 60));
  const group = GROUPS.find(g => g[1].test(names[0]));
  if (!group) throw new Error('no group for action: ' + names[0]);
  if (names.some(n => !group[1].test(n))) throw new Error('one block spans two groups: ' + names.join(', '));
  const c = node.consequent;
  const code = c.type === 'BlockStatement' ? src.slice(c.start + 1, c.end - 1) : ' ' + src.slice(c.start, c.end) + ' ';
  (tables[group[0]] = tables[group[0]] || []).push({ names, code });
}

const rel = (from, to) => { let r = path.posix.relative(path.posix.dirname(from), to); if (!r.startsWith('.')) r = './' + r; return r; };
const files = Object.keys(tables).sort();
for (const file of files) {
  const fns = [], reg = [];
  tables[file].forEach((b, i) => {
    const fn = 'act' + i;
    fns.push('function ' + fn + '(act, a, e){' + b.code + '}');
    b.names.forEach(n => reg.push(' ' + JSON.stringify(n) + ': ' + fn));
  });
  const body = fns.join('\n') + '\n\nexport const actions = {\n' + reg.join(',\n') + '\n};\n';
  const free = Array.from(analyze(parse(body, { ecmaVersion: 2022, sourceType: 'module' })).globals.keys());
  const need = {};
  for (const name of free) {
    if (BROWSER.has(name)) continue;
    if (!exportsOf[name]) throw new Error(file + ' uses "' + name + '", which no module exports');
    (need[exportsOf[name]] = need[exportsOf[name]] || []).push(name);
  }
  const imports = Object.keys(need).sort().map(m => 'import { ' + need[m].sort().join(', ') + " } from '" + rel(file, m) + "';");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '/* Click actions for one screen. Each function is called as fn(act, a, e): the element with data-act, the action name, the event. */\n' + imports.join('\n') + '\n\n' + body);
}

/* the handler becomes a lookup */
const from = blocks[0].start, to = blocks[blocks.length - 1].end;
let out = src.slice(0, from) + 'var fn=ACTIONS[a]; if(fn){ fn(act,a,e); return; }' + src.slice(to);
const importLines = files.map((f, i) => 'import { actions as actions' + i + " } from '" + rel(START, f) + "';").join('\n');
const table = '\n/* One table per screen, merged. A click on [data-act="name"] runs ACTIONS[name]. */\nconst ACTIONS = Object.assign({}, ' + files.map((f, i) => 'actions' + i).join(', ') + ');\n';
const marker = '/* Everything that happens once, at start';
if (out.split(marker).length !== 2) throw new Error('start marker not found');
out = out.replace(marker, importLines + '\n' + table + '\n' + marker);
fs.writeFileSync(START, out);
console.log('actions: ' + blocks.length + ' blocks moved into ' + files.length + ' tables');
