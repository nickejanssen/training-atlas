import { popUndo, pushUndo } from './plan-edit.js';
import { baselineProfile } from '../engine/baseline.js';
import { ctx, S } from './context.js';
import { sheet } from './session-sheet.js';
import { byNo } from '../data/atlas.js';
import { BASE_TESTS } from '../engine/baseline.js';
import { entryVariant } from '../engine/progress.js';
import { SECTIONS } from '../engine/constants.js';
import { weekNumber } from '../engine/schedule.js';
import { rowForWeek } from '../engine/week-view.js';
import { prescriptionToItem } from '../storage/legacy-keys.js';

/* ===== Storage layer: real localStorage when it works, in-memory fallback when it does not ===== */

export function storageOK(){ return !ctx.LS.usingMemory && !ctx.LS.failed; }

/* ===== Draft plan (localStorage, new key: this is a new product model, not the old planner's data) ===== */
export var PLAN_KEY='ta2-draft-plan';
export function loadPlan(){ try{ var s=ctx.LS.getItem(PLAN_KEY); return s?JSON.parse(s):[]; }catch(e){ return []; } }
export function savePlan(arr){ try{ ctx.LS.setItem(PLAN_KEY,JSON.stringify(arr)); }catch(e){} }
export function isPlanned(no){ return S.PLAN.indexOf(no)>-1; }
export function toggleFocused(no,stampEl){
 var i=S.PLAN.indexOf(no);
 if(i>-1){ S.PLAN.splice(i,1); }
 else{ S.PLAN.push(no); }
 savePlan(S.PLAN);
 return i===-1;
}
export function goalPlates(){ return S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='why';}); }

/* ===== Front door: which screen opens, given the URL and saved state =====
   Implemented so far: link arrival (a plate hash) -> Entry; no plan -> Atlas with the goal
   question; a plan exists -> the draft-plan holding screen above (Today, scheduled sessions,
   and gym mode need the session-building bridge and are the next build pass, not yet wired here). */
export function isCommitted(){ try{ return ctx.LS.getItem(COMMIT_KEY)==='1'; }catch(e){ return false; } }
export function hasChosenLens(){ try{ return !!ctx.LS.getItem('ta2-lens-chosen'); }catch(e){ return false; } }
export function markLensChosen(){ try{ ctx.LS.setItem('ta2-lens-chosen','1'); }catch(e){} }
/* =========================================================================
   PRACTICE PLAN BRIDGE
   Nothing in the design artifact specifies how an added plate becomes a
   concrete scheduled session with sets and reps. This bridge is my own
   connecting logic, not part of the spec, and reuses the existing exercise
   engine (LIB, buildStrength, buildCardio, buildMobility, buildSkill,
   blendGoalW, counts, sequence) exactly as it already worked, seeded by
   whichever plates are in the draft plan. Days and minutes come from the
   brought-back describe/questions flow when available (ta2-plan-prefs),
   falling back to 3 days and 40 minutes for a plan built by hand with no
   intake at all.
   ========================================================================= */
export var PRACTICE_KEY='ta2-practice-plan';
export var VISIT_KEY='ta2-last-visit';
export var COMMIT_KEY='ta2-committed';

export function loadPractice(){ try{ var s=ctx.LS.getItem(PRACTICE_KEY); return s?JSON.parse(s):null; }catch(e){ return null; } }
export function savePractice(pp){ try{ ctx.LS.setItem(PRACTICE_KEY,JSON.stringify(pp)); }catch(e){} }
export function isReturning(){ try{ var v=ctx.LS.getItem(VISIT_KEY); if(!v) return false; var days=(Date.now()-(+v))/86400000; return days>=14; }catch(e){ return false; } }
export function markVisit(){ try{ ctx.LS.setItem(VISIT_KEY,String(Date.now())); }catch(e){} }
export function ppLoad(){ var pp=loadPractice(); if(pp&&!Array.isArray(pp.tray)) pp.tray=[]; return pp; }
export function mutate(fn){ var pp=ppLoad(); if(!pp) return null; pushUndo(); fn(pp); savePractice(pp); return pp; }
export function undoLast(){ if(!popUndo()) return false; S.PLAN=loadPlan(); savePlan(S.PLAN);   // writing the plates again brings the goal records in line with the restored plan
 var pp=ppLoad(); if(sheet.open&&sheet.mode==='edit'&&!(pp&&pp.sessions[sheet.id])) sheet.open=false; return true; }
export function planEquipSet(){
 var names=S.PLAN.map(function(no){return byNo[no];}).filter(function(p){return p&&p.group==='how'&&p.cat==='modality';}).map(function(p){return p.name;});
 var set=new Set(names); set.add('Bodyweight'); return set;
}
export function hasPrefs(){ return ctx.LS.getItem(PREFS_KEY)!==null; }

/* ----- suggestions: ranked by how much they would move the score ----- */
export function loadDismissed(){ try{ var v=JSON.parse(ctx.LS.getItem('ta2-dismissed')||'[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } }

/* ===== Progress: baseline tests, logged-lift trends, block evidence ===== */
export var TESTS_KEY='ta2-tests';
export function loadTests(){ try{ var t=JSON.parse(ctx.LS.getItem(TESTS_KEY)||'null'); if(t&&Array.isArray(t.entries)){ t.custom=Array.isArray(t.custom)?t.custom:[]; return t; } }catch(e){} return {custom:[],entries:[]}; }
export function saveTests(t){ ctx.LS.setItem(TESTS_KEY,JSON.stringify(t)); }
export function allTests(){ return BASE_TESTS.concat(loadTests().custom.map(function(c){return {id:c.id,name:c.name,unit:c.unit,custom:true,how:'Your own test. Measure it the same way each time.'};})); }
export function testById(id){ return allTests().filter(function(t){return t.id===id;})[0]||null; }
export function testUnit(t){ return (t&&t.unit&&typeof t.unit==='object')?t.unit[unitPref()]:(t?t.unit:''); }
function entriesIn(t,tid){ return t.entries.filter(function(e){return e.test===tid;}).sort(function(a,b){return a.date<b.date?-1:(a.date>b.date?1:0);}); }
export function testEntries(tid){ return entriesIn(loadTests(),tid); }
export function latestEntry(tid){ var es=testEntries(tid); return es.length?es[es.length-1]:null; }
/* The latest entry of each test named, from one read of the saved results. */
export function latestEntries(ids){ var t=loadTests(), out={}; ids.forEach(function(id){ var es=entriesIn(t,id); out[id]=es.length?es[es.length-1]:null; }); return out; }
export function prevEntry(tid,e){ var es=testEntries(tid).filter(function(x){return x.id!==e.id&&entryVariant(x)===entryVariant(e)&&x.unit===e.unit;}); return es.length?es[es.length-1]:null; }
export function unitPref(){ return ctx.LS.getItem('ta2-units')==='kg'?'kg':'lb'; }

/* =========================================================================
   START CHOICE: brought back at the user's explicit request after the
   redesign shipped without it. Three ways in: a free-text parser, a short
   guided form, and starting blank in the Atlas (the artifact's own default
   path, unchanged). Whichever path adds plates, it adds them through the
   same toggleFocused() mechanism the Atlas itself uses, so a describe- or
   questions-built plan is not a different kind of thing, just a faster way
   to reach the same draft plan you could have built by hand.
   ========================================================================= */
export var PREFS_KEY='ta2-plan-prefs';
export var STARTCHOICE_KEY='ta2-start-choice';
export function loadPrefs(){ try{ var s=ctx.LS.getItem(PREFS_KEY); return s?JSON.parse(s):{days:3,minutes:40}; }catch(e){ return {days:3,minutes:40}; } }
export function savePrefs(p){ try{ ctx.LS.setItem(PREFS_KEY,JSON.stringify(p)); }catch(e){} }
export function hasStartChoice(){ try{ return !!ctx.LS.getItem(STARTCHOICE_KEY); }catch(e){ return false; } }
export function markStartChoice(){ try{ ctx.LS.setItem(STARTCHOICE_KEY,'1'); }catch(e){} }

/* What the engine needs to know about the person and their plan, gathered in one place. */
export function latestTests(){
 var l=latestEntries(['pushups','sit-stand','single-leg','walk12']);
 return {pushups:l.pushups,'sit-stand':l['sit-stand'],'single-leg':l['single-leg'],walk12:l.walk12};
}
export function currentProfile(){ return baselineProfile(latestTests()); }
export function goalNames(){ return goalPlates().map(function(p){return p.name;}); }
export function reviewContext(){
 var plates=S.PLAN.map(function(no){return byNo[no];}).filter(Boolean);
 return {goalNames:plates.filter(function(p){return p.group==='why';}).map(function(p){return p.name;}),plates:plates,
  prefs:hasPrefs()?loadPrefs():null,dismissed:loadDismissed(),equipment:Array.from(planEquipSet()),profile:currentProfile(),custom:ctx.store?ctx.store.db.customExercises:{}};
}

/* A session in the old shape, as it is in the plan's current week: each row with this week's changes applied. */
export function sessionThisWeek(pp, id) {
  var s = pp && pp.sessions[id], rec = ctx.store.db.sessions[id];
  if (!s || !rec || rec.deleted) return s || null;
  var wk = weekNumber(pp), out = Object.assign({}, s, { items: {} });
  SECTIONS.forEach(function (sec) { out.items[sec.k] = (rec.sections[sec.k] || []).map(function (r) { return prescriptionToItem(rowForWeek(r, wk)); }); });
  return out;
}
