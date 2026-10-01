/* Builds dist-test/index.html: the whole app as ONE html file with a classic inline script.
   This file exists for the legacy-style jsdom suites, which load one page and reach into it.
   jsdom does not run <script type="module">, so the bundle is an IIFE in a plain <script>.
   It is never deployed. The real build is `vite build`. */
import { build } from 'esbuild';
import fs from 'node:fs';

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2019',
  write: false,
  outdir: 'dist-test',
  minify: false,
  legalComments: 'none',
  loader: { '.json': 'json', '.css': 'css', '.woff2': 'empty', '.woff': 'empty' },
  define: { __TA_TEST__: 'true' },
  logLevel: 'warning'
});
const js = result.outputFiles.find(f => f.path.endsWith('.js')).text;
const cssFile = result.outputFiles.find(f => f.path.endsWith('.css'));
const css = cssFile ? cssFile.text : '';

let shell = fs.readFileSync('index.html', 'utf8');
const entryTag = '<script type="module" src="/src/main.js"></script>';
if (shell.split(entryTag).length !== 2) throw new Error('index.html must contain the entry tag exactly once: ' + entryTag);
const safe = s => s.replace(/<\/(script|style)/gi, '<\\/$1');
shell = shell.replace('</head>', () => '<style>\n' + css.replace(/<\/style/gi, '<\\/style') + '</style>\n</head>');
shell = shell.replace(entryTag, () => '<script>\n' + safe(js) + '</script>');
fs.mkdirSync('dist-test', { recursive: true });
fs.writeFileSync('dist-test/index.html', shell);
console.log('dist-test/index.html ' + Math.round(shell.length / 1024) + ' KB');
