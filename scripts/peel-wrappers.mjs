/* Peel, between steps 1 and 2 (run once): two functions were wrapped by reassigning them at startup, so that
   plans built after a baseline test use its results. A module cannot reassign another module's function, so the
   wrapping becomes two ordinary functions with the same names and the same behavior. */
import fs from 'node:fs';
const FILE = 'src/legacy/app.js';
const once = (s, find, put, label) => { if (s.split(find).length !== 2) throw new Error('expected exactly one match for: ' + label); return s.replace(find, () => put); };
let s = fs.readFileSync(FILE, 'utf8');
s = once(s, 'function buildStrength(d,goal,mins,alt){', 'function buildStrengthPlain(d,goal,mins,alt){', 'buildStrength declaration');
s = once(s, 'function buildCardio(d,mins,hard){', 'function buildCardioPlain(d,mins,hard){', 'buildCardio declaration');
s = once(s, 'var _buildStrength0=buildStrength;\n', `function buildStrength(d,goal,mins,alt){ return applyBaselineStrength(buildStrengthPlain(d,goal,mins,alt),baselineProfile()); }\n`, 'strength wrapper holder');
s = once(s, 'var _buildCardio0=buildCardio;\n', `function buildCardio(d,mins,hard){ var p=baselineProfile(); if(p.cardio&&!hard&&(!d||!(d.likes||[]).length)){ d=Object.assign({},d||{},{likes:[p.cardio==='run'?'Running':'Walking or hiking']}); } return buildCardioPlain(d,mins,hard); }\n`, 'cardio wrapper holder');
s = once(s, " buildStrength=function(d,goal,mins,alt){ return applyBaselineStrength(_buildStrength0(d,goal,mins,alt),baselineProfile()); };\n", '', 'strength reassignment');
const c0 = s.indexOf(' buildCardio=function(d,mins,hard){'), c1 = s.indexOf('\n', c0);
if (c0 < 0) throw new Error('cardio reassignment not found');
s = s.slice(0, c0) + s.slice(c1 + 1);
fs.writeFileSync(FILE, s);
console.log('wrappers made explicit: buildStrength, buildCardio');
