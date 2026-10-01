/* Adds the imports a module is missing, by finding which module in src/ exports each name it uses but does not have.
   Usage: node scripts/fix-imports.mjs <file> [<file> ...]   Run scripts/prune-imports.mjs afterwards to drop unused ones.
   A name exported by two modules is reported, not guessed. */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';
import { analyze } from 'periscopic';

const exportsOf = {};
(function scan(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.posix.join(dir, f.name);
    if (f.isDirectory()) scan(p);
    else if (p.endsWith('.js')) for (const n of parse(fs.readFileSync(p, 'utf8'), { ecmaVersion: 2022, sourceType: 'module' }).body) {
      if (n.type !== 'ExportNamedDeclaration' || !n.declaration) continue;
      const names = n.declaration.id ? [n.declaration.id.name] : (n.declaration.declarations || []).map(d => d.id.name);
      for (const name of names) (exportsOf[name] = exportsOf[name] || []).push(p);
    }
  }
})('src');

const rel = (from, to) => { let r = path.posix.relative(path.posix.dirname(from), to); if (!r.startsWith('.')) r = './' + r; return r; };
for (const arg of process.argv.slice(2)) {
  const file = arg.split(path.sep).join('/');
  const src = fs.readFileSync(file, 'utf8');
  const missing = Array.from(analyze(parse(src, { ecmaVersion: 2022, sourceType: 'module' })).globals.keys()).filter(n => exportsOf[n] && !exportsOf[n].includes(file));
  const need = {}; const unsure = [];
  for (const name of missing) { if (exportsOf[name].length > 1) { unsure.push(name + ' (' + exportsOf[name].join(' or ') + ')'); continue; } (need[exportsOf[name][0]] = need[exportsOf[name][0]] || []).push(name); }
  const lines = Object.keys(need).sort().map(m => 'import { ' + need[m].sort().join(', ') + " } from '" + rel(file, m) + "';");
  if (lines.length) fs.writeFileSync(file, lines.join('\n') + '\n' + src);
  if (lines.length || unsure.length) console.log(file + ': added ' + Object.values(need).flat().join(', ') + (unsure.length ? ' | NOT added, ambiguous: ' + unsure.join(', ') : ''));
}
