/* Peel, step 1 (run once): take the app out of its one big startApp() closure.
   After this, src/legacy/app.js has its functions and constants at module level again, and:
     - every variable that is reassigned anywhere lives on S (src/app/context.js), because an ES module cannot
       assign to another module's variable;
     - LS, store, deps and reload live on ctx;
     - everything that has a side effect at load (reading storage, adding listeners, the first render) is inside
       startApp(), in its original order, so nothing runs before storage is ready.
   It works on the syntax tree, so the word "current" inside a string such as 'aria-current' is left alone. */
import fs from 'node:fs';
import { parse } from 'acorn';
import { analyze } from 'periscopic';
import { walk } from 'estree-walker';

const FILE = 'src/legacy/app.js';
const STATE = ['PLAN', 'current', 'gateOpen', 'gateMode', 'stampQueue', 'lastIntakeSkipped', 'sessionBackCached', 'sheetAnim', 'undoStack',
  'testFull', 'tRun', 'tSafetyOpen', 'tSafetyThen', 'actx', 'startMode', 'qState', 'dataOpen', 'restoreArmed', 'loggedSets', 'wakeSentinel'];
const CTX = ['LS', 'store', 'deps', 'reload'];

const src = fs.readFileSync(FILE, 'utf8');
const open = /export function startApp\(([^)]*)\)\{\n/.exec(src);
if (!open) throw new Error('startApp wrapper not found: run scripts/wire-storage.mjs first');
const params = open[1].split(',').map(s => s.trim()).filter(Boolean);
const head = src.slice(0, open.index);
const bodyStart = open.index + open[0].length, bodyEnd = src.lastIndexOf('}');
const body = src.slice(bodyStart, bodyEnd);

const ast = parse(body, { ecmaVersion: 2022, sourceType: 'script', allowReturnOutsideFunction: true });
const { map, scope: root } = analyze(ast);
const declared = new Set(root.declarations.keys());
for (const n of STATE) if (!declared.has(n)) throw new Error('state name is not declared at the top level: ' + n);

/* 1. rewrite references: PLAN -> S.PLAN, LS -> ctx.LS (only where the name means the top-level one) */
const edits = [];   // {start, end, text}
const prefix = name => (STATE.includes(name) ? 'S.' + name : (CTX.includes(name) ? 'ctx.' + name : null));
let scope = root;
walk(ast, {
  enter(node, parent, key) {
    if (map.has(node)) scope = map.get(node);
    if (node.type !== 'Identifier') return;
    const p = prefix(node.name); if (!p) return;
    if (parent.type === 'MemberExpression' && parent.property === node && !parent.computed) return;         // x.current
    if (parent.type === 'Property' && parent.key === node && !parent.computed && !parent.shorthand) return;   // { current: 1 }
    if (parent.type === 'VariableDeclarator' && parent.id === node) return;                                   // handled below
    if ((parent.type === 'FunctionDeclaration' || parent.type === 'FunctionExpression') && parent.id === node) return;
    const owner = scope.find_owner(node.name);
    if (owner && owner !== root) return;                                                                      // a local with the same name
    if (CTX.includes(node.name) && owner === root) return;                                                    // (not declared in the body: they are parameters)
    if (parent.type === 'Property' && parent.shorthand) {                                                      // { store } -> { store: ctx.store }
      if (!edits.some(e => e.start === parent.start)) edits.push({ start: parent.start, end: parent.end, text: node.name + ': ' + p });
      return;
    }
    edits.push({ start: node.start, end: node.end, text: p });
  },
  leave(node) { if (map.has(node)) scope = scope.parent || root; }
});

/* 2. split the top level: declarations stay at module level, everything with a side effect goes into startApp */
const text = (start, end) => {      // source of [start, end) with the reference edits applied
  const inside = edits.filter(e => e.start >= start && e.end <= end).sort((a, b) => a.start - b.start);
  let out = '', at = start;
  for (const e of inside) { if (e.start < at) continue; out += body.slice(at, e.start) + e.text; at = e.end; }
  return out + body.slice(at, end);
};
const top = [], startup = [];
let cursor = 0;
for (const node of ast.body) {
  const lead = body.slice(cursor, node.start);          // comments and blank lines before the statement stay with it
  cursor = node.end;
  if (node.type === 'FunctionDeclaration') { top.push(lead + text(node.start, node.end)); continue; }
  if (node.type === 'VariableDeclaration') {
    const keep = [], init = [];
    for (const d of node.declarations) {
      if (d.id.type === 'Identifier' && STATE.includes(d.id.name)) init.push('S.' + d.id.name + '=' + (d.init ? text(d.init.start, d.init.end) : 'undefined') + ';');
      else keep.push(text(d.start, d.end));
    }
    if (keep.length) top.push(lead + node.kind + ' ' + keep.join(', ') + ';');
    else if (lead.trim()) top.push(lead.replace(/\s+$/, ''));
    if (init.length) startup.push(' ' + init.join(' '));
    continue;
  }
  startup.push(lead.replace(/^\n+/, '\n') + ' ' + text(node.start, node.end).replace(/\n/g, '\n '));
}

const out = head + "import { ctx, S } from '../app/context.js';\n" + top.join('') + '\n\n' +
  '/* Everything that happens once, at start, in the order the original file ran it. */\n' +
  'export function startApp(' + params.join(', ') + '){\n' +
  params.map(p => ' ctx.' + p + '=' + p + ';').join('') + '\n' + startup.join('\n') + '\n}\n';
fs.mkdirSync('src/app', { recursive: true });
fs.writeFileSync('src/app/context.js', `/* Shared by every app module.
   ctx: what the app was started with. S: every variable that some function reassigns. */
export const ctx = { ${CTX.map(n => n + ': null').join(', ')} };
export const S = {};
`);
fs.writeFileSync(FILE, out);
console.log('peeled state: ' + edits.length + ' references rewritten, ' + top.length + ' declarations at module level, ' + startup.length + ' startup statements');
