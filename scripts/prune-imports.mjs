/* Removes imported names a module no longer uses. Usage: node scripts/prune-imports.mjs <file> [<file> ...] */
import fs from 'node:fs';
import { parse } from 'acorn';
import { analyze } from 'periscopic';
for (const file of process.argv.slice(2)) {
  const src = fs.readFileSync(file, 'utf8');
  const ast = parse(src, { ecmaVersion: 2022, sourceType: 'module' });
  const imports = ast.body.filter(n => n.type === 'ImportDeclaration');
  if (!imports.length) continue;
  const end = imports[imports.length - 1].end;
  const used = new Set(analyze(parse(src.slice(end), { ecmaVersion: 2022, sourceType: 'module' })).globals.keys());
  let out = '', removed = 0;
  for (const n of imports) {
    if (!n.specifiers.length) { out += src.slice(n.start, n.end) + '\n'; continue; }
    const keep = n.specifiers.filter(s => used.has(s.local.name));
    removed += n.specifiers.length - keep.length;
    if (!keep.length) continue;
    const def = keep.find(s => s.type === 'ImportDefaultSpecifier');
    const named = keep.filter(s => s.type === 'ImportSpecifier').map(s => (s.imported.name === s.local.name ? s.local.name : s.imported.name + ' as ' + s.local.name));
    out += 'import ' + [def ? def.local.name : null, named.length ? '{ ' + named.join(', ') + ' }' : null].filter(Boolean).join(', ') + " from '" + n.source.value + "';\n";
  }
  fs.writeFileSync(file, src.slice(0, imports[0].start) + out.replace(/\n$/, '') + src.slice(end));
  console.log(file + ': removed ' + removed + ' unused imports');
}
