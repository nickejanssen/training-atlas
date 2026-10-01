/* One-time edit (Task C5): the engine stops reaching into app state. What it needs arrives as arguments.
   rc = { goalNames, plates, prefs, dismissed, equipment, profile, custom }
   Each replacement states how many matches it expects, and the script stops without writing if a count is off. */
import fs from 'node:fs';
const files = {};
const load = f => (files[f] = files[f] || fs.readFileSync(f, 'utf8'));
function rep(file, find, put, count = 1) {
  const s = load(file), n = s.split(find).length - 1;
  if (n !== count) throw new Error(file + ': expected ' + count + ' match(es), found ' + n + ', for: ' + find.slice(0, 70));
  files[file] = s.split(find).join(put);
}
const R = 'src/engine/review.js', P = 'src/engine/plan-builder.js', B = 'src/engine/baseline.js', D = 'src/app/data-access.js';

/* ---- review.js ---- */
rep(R, "import { S } from '../app/context.js';\n", '');
rep(R, "import { hasPrefs, loadDismissed, loadPrefs, planEquipSet } from '../app/data-access.js';\n", '');
rep(R, 'export function sessionNotes(pp,s){', 'export function sessionNotes(pp,s,rc){');
rep(R, ' var A=planEquipSet(), need={};', ' var A=new Set(rc.equipment), need={};');
rep(R, 'export function reviewGoals(){', 'export function reviewGoals(rc){');
rep(R, " var names=S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='why';}).map(function(p){return p.name;});", ' var names=rc.goalNames.slice();');
rep(R, 'export function reviewCompute(pp){', 'export function reviewCompute(pp,rc){');
rep(R, ' var m=reviewMetrics(pp), gl=reviewGoals(), n=gl.names.length;', ' var m=reviewMetrics(pp), gl=reviewGoals(rc), n=gl.names.length;');
rep(R, ' if(hasPrefs()){\n  pf=loadPrefs();', ' if(rc.prefs){\n  pf=rc.prefs;');
rep(R, 'export function exForGroup(pp,group){', 'export function exForGroup(pp,group,rc){');
rep(R, "[group], A=planEquipSet(), used={};", "[group], A=new Set(rc.equipment), used={};");
rep(R, 'export function buildSuggestions(pp){', 'export function buildSuggestions(pp,rc){');
rep(R, ' var rv=reviewCompute(pp), m=rv.m, G=rv.gaugeMap, out=[], dis=loadDismissed(), idx=0;', ' var rv=reviewCompute(pp,rc), m=rv.m, G=rv.gaugeMap, out=[], dis=rc.dismissed||[], idx=0;');
rep(R, 'sg.delta=reviewCompute(c).score-rv.score;', 'sg.delta=reviewCompute(c,rc).score-rv.score;');
rep(R, "var x=suggestSession('strength',p);", "var x=suggestSession('strength',p,rc);");
rep(R, "var x=suggestSession('cardio',p);", "var x=suggestSession('cardio',p,rc);");
rep(R, 'ex=exForGroup(pp,g[0]);', 'ex=exForGroup(pp,g[0],rc);');
rep(R, 'e=exForGroup(p,g[0]);', 'e=exForGroup(p,g[0],rc);');
rep(R, 'export function reviewConfidence(){', 'export function reviewConfidence(rc){');
rep(R, ' var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);', ' var plates=rc.plates;');
rep(R, "import { GOAL_FOCUS, byNo } from '../data/atlas.js';", "import { GOAL_FOCUS } from '../data/atlas.js';");

/* ---- plan-builder.js ---- */
rep(P, "import { S } from '../app/context.js';\n", '');
rep(P, "import { loadPrefs } from '../app/data-access.js';\n", '');
rep(P, "import { applyBaselineStrength, baselineProfile } from './baseline.js';", "import { applyBaselineStrength } from './baseline.js';");
rep(P, 'export function buildPracticePlan(planNos){', 'export function buildPracticePlan(planNos,rc){');
rep(P, ' var prefs=loadPrefs();', ' var prefs=(rc&&rc.prefs)||{}, profile=(rc&&rc.profile)||{};');
rep(P, "s=buildStrength(d,goals[0],mins,sA%2===1);", "s=buildStrength(d,goals[0],mins,sA%2===1,profile);");
rep(P, "s=buildCardio(d,mins,hard);", "s=buildCardio(d,mins,hard,profile);");
rep(P, 'export function suggestSession(type,pp){', 'export function suggestSession(type,pp,rc){');
rep(P, ' var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);', ' var plates=rc.plates, profile=rc.profile||{};');
rep(P, "mins=+loadPrefs().minutes||40, s;", "mins=rc.prefs?(+rc.prefs.minutes||40):40, s;");
rep(P, "s=buildStrength(d,goals[0],mins,nStrength%2===1);", "s=buildStrength(d,goals[0],mins,nStrength%2===1,profile);");
rep(P, "s=buildCardio(d,mins,false);", "s=buildCardio(d,mins,false,profile);");
rep(P, 'export function buildStrength(d,goal,mins,alt){ return applyBaselineStrength(buildStrengthPlain(d,goal,mins,alt),baselineProfile()); }',
  'export function buildStrength(d,goal,mins,alt,profile){ return applyBaselineStrength(buildStrengthPlain(d,goal,mins,alt),profile||{}); }');
rep(P, 'export function buildCardio(d,mins,hard){ var p=baselineProfile();', 'export function buildCardio(d,mins,hard,profile){ var p=profile||{};');

/* ---- baseline.js ---- */
rep(B, "import { goalPlates, latestEntry, testById } from '../app/data-access.js';\n", '');
rep(B, 'export function keyTests(){', 'export function keyTests(goalNames){');
rep(B, " var gs=goalPlates().slice(0,2).map(function(p){return p.name;}), qs={}, out={};", ' var gs=(goalNames||[]).slice(0,2), qs={}, out={};');
rep(B, 'export function baselineProfile(){', 'export function baselineProfile(latest){');
rep(B, " var p={}, pu=latestEntry('pushups');", " latest=latest||{};\n var p={}, pu=latest.pushups;");
rep(B, "var cs=latestEntry('sit-stand');", "var cs=latest['sit-stand'];");
rep(B, "var ol=latestEntry('single-leg');", "var ol=latest['single-leg'];");
rep(B, "var wr=latestEntry('walk12');", "var wr=latest.walk12;");
rep(B, 'testById(ids[i+1])', 'BASE_TESTS.filter(function(t){return t.id===ids[i+1];})[0]');

/* ---- the app gathers the context ---- */
files[D] = load(D) + `
/* What the engine needs to know about the person and their plan, gathered in one place. */
export function latestTests(){
 return {pushups:latestEntry('pushups'),'sit-stand':latestEntry('sit-stand'),'single-leg':latestEntry('single-leg'),walk12:latestEntry('walk12')};
}
export function currentProfile(){ return baselineProfile(latestTests()); }
export function goalNames(){ return goalPlates().map(function(p){return p.name;}); }
export function reviewContext(){
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 return {goalNames:plates.filter(function(p){return p.group==='why';}).map(function(p){return p.name;}),plates:plates,
  prefs:hasPrefs()?loadPrefs():null,dismissed:loadDismissed(),equipment:Array.from(planEquipSet()),profile:currentProfile(),custom:ctx.store?ctx.store.db.customExercises:{}};
}
`;

/* ---- callers ---- */
rep('src/app/actions/baseline.js', 'var prof=baselineProfile(), nS=0;', 'var prof=currentProfile(), nS=0;');
rep('src/app/actions/block-review.js', 'np=buildPracticePlan(S.PLAN.slice());', 'np=buildPracticePlan(S.PLAN.slice(),reviewContext());');
rep('src/app/actions/draft.js', 'var pp=buildPracticePlan(S.PLAN.slice());', 'var pp=buildPracticePlan(S.PLAN.slice(),reviewContext());');
rep('src/app/actions/review.js', 'var sg=buildSuggestions(pp).filter(', 'var sg=buildSuggestions(pp,reviewContext()).filter(');
rep('src/app/actions/session.js', "suggestSession(ty,pp)", "suggestSession(ty,pp,reviewContext())");
rep('src/app/baseline-tests.js', 'key=keyTests()[t.id];', 'key=keyTests(goalNames())[t.id];');
rep('src/app/baseline-tests.js', 'baselineInsights(baselineProfile())', 'baselineInsights(currentProfile())', 2);
rep('src/app/baseline-tests.js', 'var keys=keyTests(),', 'var keys=keyTests(goalNames()),');
rep('src/app/review-page.js', ' var rv=reviewCompute(pp), m=rv.m, sg=buildSuggestions(pp), out=reviewOutcomes(rv), cf=reviewConfidence();', ' var rc=reviewContext(), rv=reviewCompute(pp,rc), m=rv.m, sg=buildSuggestions(pp,rc), out=reviewOutcomes(rv), cf=reviewConfidence(rc);');
rep('src/app/session-sheet.js', ' var notes=sessionNotes(pp,s);', ' var notes=sessionNotes(pp,s,reviewContext());');
rep('src/app/week-board.js', ' var rvS=reviewCompute(pp), ', ' var rvS=reviewCompute(pp,reviewContext()), ');
rep('src/app/start.js', 'reviewCompute: [() => reviewCompute]', 'reviewCompute: [() => pp => reviewCompute(pp, reviewContext())]');
rep('src/app/start.js', 'keyTests: [() => keyTests]', 'keyTests: [() => () => keyTests(goalNames())]');

for (const f of Object.keys(files)) fs.writeFileSync(f, files[f]);
console.log('engine purified: ' + Object.keys(files).length + ' files changed. Now fix imports (see the plan) and run the tests.');
