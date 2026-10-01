/* One-time extraction: splits training-atlas-redesign.html into the files the build uses.
   It moves text, it does not rewrite logic. Run once: node scripts/extract-legacy.mjs
   Output:
     index.html                  the page shell and the Vite entry
     src/styles/app.css          the <style> block, verbatim
     data/atlas/plates.json      the 100 Atlas entries
     data/atlas/goal-focus.json  goal -> qualities
     data/atlas/goal-how.json    goal -> methods
     src/legacy/app.js           the whole app script, verbatim except for the three data lines and a test-hook footer */
import fs from 'node:fs';
const SRC = 'legacy/training-atlas-redesign.html';
const html = fs.readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n');
const between = (a, b, from = 0) => { const i = html.indexOf(a, from); if (i < 0) throw new Error('marker not found: ' + a); const j = html.indexOf(b, i + a.length); if (j < 0) throw new Error('end marker not found: ' + b); return html.slice(i + a.length, j); };
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

const css = between('<style>\n', '</style>');
const plates = between('<script id="ta-data" type="application/json">', '</script>');
const focus = between('<script id="ta-goalfocus" type="application/json">', '</script>');
const how = between('<script id="ta-goalhow" type="application/json">', '</script>');
const themeBoot = between('<script>\n', '</script>');                       // the first script: sets the theme before first paint
const mainStart = html.indexOf('<script>\n/* ===== Motifs');
must(mainStart > 0, 'main script not found');
let js = html.slice(mainStart + '<script>\n'.length, html.indexOf('</script>', mainStart));

JSON.parse(plates); JSON.parse(focus); JSON.parse(how);                      // fail loudly if a block is not valid JSON
must(JSON.parse(plates).length === 100, 'expected 100 Atlas entries');

const DATA_LINES = [
  ["var PLATES=JSON.parse(document.getElementById('ta-data').textContent);", 'var PLATES=PLATES_DATA;'],
  ["var GOAL_FOCUS=JSON.parse(document.getElementById('ta-goalfocus').textContent);", 'var GOAL_FOCUS=GOAL_FOCUS_DATA;'],
  ["var GOAL_HOW=JSON.parse(document.getElementById('ta-goalhow').textContent);", 'var GOAL_HOW=GOAL_HOW_DATA;']
];
for (const [find, put] of DATA_LINES) { must(js.split(find).length === 2, 'data line not found exactly once: ' + find); js = js.replace(find, put); }

const header = `/* The whole app, moved here unchanged from training-atlas-redesign.html.
   It is peeled apart into src/engine, src/storage, src/app and src/atlas one piece at a time. */
import PLATES_DATA from '../../data/atlas/plates.json';
import GOAL_FOCUS_DATA from '../../data/atlas/goal-focus.json';
import GOAL_HOW_DATA from '../../data/atlas/goal-how.json';
`;
/* Names the legacy-style suites reach into with window.eval. In the test build they are exposed on window
   as live accessors, so reassignment inside the app (tRun = {...}) and from a test (PLAN = [...]) both work. */
const footer = `
/* ===== Test hooks (test build only; removed from the real build) ===== */
if (typeof __TA_TEST__ !== 'undefined' && __TA_TEST__) {
  const hooks = {
    render: [() => render], tTick: [() => tTick], gymTick: [() => gymTick], gymSession: [() => gymSession],
    keyTests: [() => keyTests], savePlan: [() => savePlan], reviewCompute: [() => reviewCompute], ppLoad: [() => ppLoad],
    parseFreeText: [() => parseFreeText],
    tRun: [() => tRun], mSheet: [() => mSheet], gym: [() => gym],
    LIB: [() => LIB], LIBMAP: [() => LIBMAP], PLATES: [() => PLATES], byNo: [() => byNo], byName: [() => byName],
    PLAN: [() => PLAN, v => { PLAN = v; }], dataOpen: [() => dataOpen, v => { dataOpen = v; }]
  };
  for (const name of Object.keys(hooks)) {
    const [get, set] = hooks[name];
    Object.defineProperty(window, name, { configurable: true, get, set: set || (() => { throw new Error(name + ' is read-only from tests'); }) });
  }
}
`;
const shell = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Training Atlas</title>
<script>
${themeBoot}</script>
</head>
<body>
<div id="app" class="ta-root"></div>
<div id="sheet-root"></div>
<div id="toast-root" aria-live="polite"></div>
<script type="module" src="/src/main.js"></script>
</body>
</html>
`;
fs.mkdirSync('src/legacy', { recursive: true }); fs.mkdirSync('src/styles', { recursive: true }); fs.mkdirSync('data/atlas', { recursive: true });
fs.writeFileSync('src/styles/app.css', css);
fs.writeFileSync('data/atlas/plates.json', JSON.stringify(JSON.parse(plates), null, 1) + '\n');
fs.writeFileSync('data/atlas/goal-focus.json', JSON.stringify(JSON.parse(focus), null, 1) + '\n');
fs.writeFileSync('data/atlas/goal-how.json', JSON.stringify(JSON.parse(how), null, 1) + '\n');
fs.writeFileSync('src/legacy/app.js', header + js + footer);
fs.writeFileSync('src/main.js', "import './styles/app.css';\nimport './legacy/app.js';\n");
fs.writeFileSync('index.html', shell);
console.log('extracted: css ' + css.length + ' chars, app.js ' + js.split('\n').length + ' lines, 3 data files, index.html');
