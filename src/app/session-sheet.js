import { PATTERNS } from './actions/custom.js';
import { ctx } from './context.js';
import { unitPref } from './data-access.js';
import { sheetRow } from './plan-edit.js';
import { groupEditorHTML, pickGroupHTML, selectRowsHTML } from './groups-page.js';
import { effortLevel, formatRest, rpeLabel } from '../engine/prescription-text.js';
import { reviewContext } from './data-access.js';
import { S } from './context.js';
import { planEquipSet, ppLoad } from './data-access.js';
import { chipRow, esc, fieldHTML } from './html.js';
import { LIB } from '../data/library.js';
import MUSCLES from '../../data/muscles.json';
import { DAYS, SECMAP, SECTIONS, TYPES, TYPE_ORDER } from '../engine/constants.js';
import { sessionNotes } from '../engine/review.js';
import { isRot, whereIs } from '../engine/schedule.js';
import { loadPanelHTML, sessionPlanLoad } from './load-panel.js';
import { boardWeek } from './week-board.js';
import { hasOverride } from '../engine/week-view.js';

/* ===== Planner workspace: week board, Unscheduled tray, session sheet ===== */
export var sheet={open:false,mode:'edit',id:null,sec:null,q:'',all:false,mine:true,muscle:null,confirmDelete:false,loadOpen:false,scope:'all',week:null,gid:null,sel:null,selName:''};
var MEASURES=[['reps','Reps'],['time','Time'],['distance','Distance']];
var LEVELS=[['easy','Easy'],['hard','Hard'],['max','Max']];
function shown(target,which){ if(!target) return ''; var v=target[which]; if(target.measure==='time'&&target.unit==='min') v=v/60; return which==='hi'&&target.hi===target.lo?'':String(Math.round(v*100)/100); }
function stepHTML(rid,key,text,decAct,incAct,decOff,incOff,label){
 return '<div class="ta-rx-step"><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="'+decAct+'" data-row="'+esc(rid)+'" aria-label="Less '+label+'"'+(decOff?' disabled':'')+'>−</button><span class="ta-data" data-rxv="'+key+'" aria-live="polite">'+esc(text)+'</span><button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="'+incAct+'" data-row="'+esc(rid)+'" aria-label="More '+label+'"'+(incOff?' disabled':'')+'>+</button></div>';
}
/* Where the sheet's edits go: a group being edited (Task D4), one week of a session, or the session itself. */
export function sheetTarget(){ return {gid:sheet.gid||null,sessionId:sheet.id,week:sheet.scope==='week'?sheet.week:null}; }
function weekNoteHTML(base,target){
 if(target.gid) return '';
 var all=Object.keys(base.weeks||{}).filter(function(k){return hasOverride(base,+k);}).map(Number).sort(function(a,b){return a-b;});
 if(target.week) return hasOverride(base,target.week)?'<div class="ta-body-sm" style="margin-top:4px">Changed for week '+target.week+'. <button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="rx-week-clear" data-row="'+esc(base.id)+'">Use the every-week version</button></div>':'';
 if(!all.length) return '';
 return '<div class="ta-muted ta-body-sm" style="margin-top:4px">'+(all.length===1?'Week '+all[0]+' differs.':'Weeks '+all.slice(0,-1).join(', ')+' and '+all[all.length-1]+' differ.')+'</div>';
}
export function itemRowHTML(sec,it,idx,len){
 var tg=sheetTarget(), at=sheetRow(tg,it.id);
 if(!at) return '';
 var base=at.base, p=at.row, inGroup=!!tg.gid;
 var up=inGroup?'g-rowup':'itemup', down=inGroup?'g-rowdown':'itemdown', rm=inGroup?'g-rowrm':'itemrm';
 var linkNote=at.group?'<div class="ta-muted ta-body-sm" style="margin-top:4px">Part of '+esc(at.group.name)+'. '+(tg.week?'A change for this week stays in this session.':'A change here changes every session that uses it.')+' <button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="g-edit" data-id="'+esc(at.group.id)+'">Open the group</button> <button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="g-detach" data-inst="'+esc(base.group.inst)+'">Detach</button></div>':'';
 var t=p.target, measure=t?t.measure:((sheet.measure||{})[p.id]||'reps'), level=effortLevel(p.effort), rpe=ctx.LS.getItem('ta2-effort-display')==='rpe';
 var unit=p.load?p.load.unit:unitPref();
 var oldEffort=p.effort&&p.effort.kind!=='level'?'<div class="ta-muted ta-body-sm">From your plan: '+esc(p.effort.kind==='rir'?(p.effort.rir===1?'1 rep left':p.effort.rir+' reps left'):p.effort.text)+'</div>':'';
 var cxr=p.customExerciseId&&ctx.store.db.customExercises[p.customExerciseId];
 var cxNote=cxr&&!cxr.pattern?'<div class="ta-muted ta-body-sm" style="margin-top:4px">Not counted yet. <button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="cx-open" data-row="'+esc(p.id)+'">Add details</button></div>':(cxr?'<div style="margin-top:4px"><button class="ta-btn ta-btn--text" style="padding:0;min-height:44px" data-act="cx-open" data-row="'+esc(p.id)+'">Edit details</button></div>':'');
 return '<div class="ta-panel ta-rx" data-row="'+esc(p.id)+'">'+
  '<div class="ta-rx-head"><span style="font-weight:500;min-width:0">'+esc(p.name)+'</span><span style="display:flex;gap:4px">'+
   '<button class="ta-btn ta-btn--text" data-act="rx-swap" data-row="'+esc(p.id)+'">Swap</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="'+up+'" data-item="'+esc(p.id)+'" aria-label="Move up"'+(idx===0?' disabled':'')+'>↑</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="'+down+'" data-item="'+esc(p.id)+'" aria-label="Move down"'+(idx===len-1?' disabled':'')+'>↓</button>'+
   '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="'+rm+'" data-item="'+esc(p.id)+'" aria-label="Remove exercise">×</button></span></div>'+(inGroup?'':cxNote)+linkNote+weekNoteHTML(base,tg)+
  '<div class="ta-rx-grid">'+
   '<div class="ta-rx-field"><div class="ta-body-sm ta-muted">Sets</div>'+stepHTML(p.id,'sets',String(p.sets),'rx-sets-dec','rx-sets-inc',p.sets<=1,p.sets>=20,'sets')+'</div>'+
   '<div class="ta-rx-field ta-rx-field--wide"><div class="ta-body-sm ta-muted">Target</div>'+
    '<div class="ta-lenses">'+MEASURES.map(function(m){return '<button class="ta-lens" data-act="rx-measure" data-row="'+esc(p.id)+'" data-v="'+m[0]+'" aria-pressed="'+(measure===m[0])+'">'+m[1]+'</button>';}).join('')+'</div>'+
    '<div class="ta-rx-range"><input class="ta-in" inputmode="decimal" data-rx="lo" data-row="'+esc(p.id)+'" value="'+esc(shown(t,'lo'))+'" aria-label="Low end"><span class="ta-muted">to</span><input class="ta-in" inputmode="decimal" data-rx="hi" data-row="'+esc(p.id)+'" value="'+esc(shown(t,'hi'))+'" aria-label="High end, optional">'+
     (measure==='time'?'<button class="ta-btn ta-btn--quiet" data-act="rx-timeunit" data-row="'+esc(p.id)+'" aria-label="Switch between seconds and minutes">'+(t&&t.unit==='min'?'min':'s')+'</button>':'')+
     (measure==='distance'?'<span class="ta-data ta-muted">'+esc(t?t.unit:'m')+'</span>':'')+
     '<button class="ta-lens" data-act="rx-side" data-row="'+esc(p.id)+'" aria-pressed="'+!!(t&&t.side)+'">Each side</button></div>'+
    (p.targetRaw?'<div class="ta-muted ta-body-sm">Written as "'+esc(p.targetRaw)+'". Set a number to replace it.</div>':'')+'</div>'+
   '<div class="ta-rx-field"><div class="ta-body-sm ta-muted">Load</div><div class="ta-rx-range"><input class="ta-in" inputmode="decimal" data-rx="load" data-row="'+esc(p.id)+'" value="'+esc(p.load?String(p.load.value):'')+'" aria-label="Load, optional"><button class="ta-btn ta-btn--quiet" data-act="rx-loadunit" data-row="'+esc(p.id)+'" aria-label="Switch between pounds and kilograms">'+unit+'</button></div></div>'+
   '<div class="ta-rx-field"><div class="ta-body-sm ta-muted">Effort</div><div class="ta-lenses">'+LEVELS.map(function(l){return '<button class="ta-lens" data-act="rx-effort" data-row="'+esc(p.id)+'" data-v="'+l[0]+'" aria-pressed="'+(level===l[0])+'"'+(rpe?' title="'+rpeLabel(l[0])+'"':'')+'>'+(rpe?rpeLabel(l[0]):l[1])+'</button>';}).join('')+'</div>'+oldEffort+'</div>'+
   '<div class="ta-rx-field"><div class="ta-body-sm ta-muted">Rest</div>'+stepHTML(p.id,'rest',p.rest?formatRest(p.rest):'No rest','rx-rest-dec','rx-rest-inc',!p.rest,!!(p.rest&&p.rest.sec>=600),'rest')+
    (p.restRaw?'<div class="ta-muted ta-body-sm">Rest written as "'+esc(p.restRaw)+'". Use the stepper to set it.</div>':'')+'</div>'+
  '</div>'+
  '<label class="ta-body-sm ta-muted" style="display:block;margin-top:8px">Notes<input class="ta-in" data-rx="notes" data-row="'+esc(p.id)+'" value="'+esc(p.notes||'')+'"></label></div>';
}
function customHTML(){
 var d=sheet.cx;
 return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">'+esc(d.name)+'</h2><button class="ta-btn ta-btn--text" data-act="cx-back">Back</button></div>'+
  '<p class="ta-muted ta-body-sm" style="margin:6px 0 12px">Say what this exercise works, so it counts in your review. You can change it later.</p>'+
  '<div class="ta-body-sm ta-muted" style="margin-bottom:6px">Muscles. Tap once for a main muscle, twice for a helper.</div>'+
  '<div class="ta-lenses" style="flex-wrap:wrap;margin-bottom:14px">'+MUSCLES.map(function(m){var st=d.primary.indexOf(m.id)>-1?'main':(d.secondary.indexOf(m.id)>-1?'helper':'');return '<button class="ta-lens" data-act="cx-muscle" data-v="'+m.id+'" aria-pressed="'+(st!=='')+'">'+esc(m.name)+(st?' ('+st+')':'')+'</button>';}).join('')+'</div>'+
  '<div class="ta-body-sm ta-muted" style="margin-bottom:6px">Movement</div>'+
  '<div class="ta-lenses" style="flex-wrap:wrap;margin-bottom:16px">'+PATTERNS.map(function(p){return '<button class="ta-lens" data-act="cx-pattern" data-v="'+p[0]+'" aria-pressed="'+(d.pattern===p[0])+'">'+p[1]+'</button>';}).join('')+'</div>'+
  '<button class="ta-btn ta-btn--block" data-act="cx-save">Save details</button>';
}
export function newSessionHTML(){
 var rows=TYPE_ORDER.map(function(k){
  var can=k!=='recovery';
  return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--rule)"><span class="ta-display" style="font-size:18px">'+TYPES[k].label+'</span><span style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="newsess" data-type="'+k+'" data-how="empty">Empty</button>'+(can?'<button class="ta-btn ta-btn--quiet" data-act="newsess" data-type="'+k+'" data-how="suggest">Suggested</button>':'')+'</span></div>';
 }).join('');
 return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">Add a session</h2><button class="ta-btn ta-btn--text" data-act="closesession">Cancel</button></div>'+
  '<p class="ta-muted ta-body-sm" style="margin:6px 0 8px">Start empty and pick your own exercises, or start from a suggestion and change anything. It lands in Not scheduled until you give it a day.</p>'+rows;
}
var MUSCLE_NAME={}; MUSCLES.forEach(function(m){MUSCLE_NAME[m.id]=m.name;});
function pickMatches(){
 var A=planEquipSet(), words=(sheet.q||'').toLowerCase().split(/\s+/).filter(Boolean);
 return LIB.filter(function(x){
  if(!sheet.all&&!words.length&&!sheet.muscle&&x.sec!==sheet.sec) return false;
  if(sheet.mine&&!x.eq.some(function(e){return A.has(e);})) return false;
  if(sheet.muscle&&!(x.pm&&x.pm.indexOf(sheet.muscle)>-1)) return false;
  if(words.length){ var hay=(x.n+' '+x.aliases.join(' ')).toLowerCase(); if(!words.every(function(w){return hay.indexOf(w)>-1;})) return false; }
  return true;
 });
}
export function pickListHTML(){
 var all=pickMatches(), list=all.slice(0,60);
 if(!list.length) return '<p class="ta-muted ta-body-sm">Nothing matches. Turn off a filter, or add your own below.</p>';
 return list.map(function(x){
  var muscles=x.pm?x.pm.map(function(m){return MUSCLE_NAME[m]||m;}).join(', '):'Not counted yet';
  return '<button class="ta-panel" style="display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin-bottom:8px;padding:10px 12px;border-radius:8px" data-act="pick-add" data-ex="'+x.id+'"><span style="font-weight:500">'+esc(x.n)+'</span><span class="ta-muted ta-body-sm" style="display:block;margin-top:2px">'+esc(muscles)+' · '+esc(x.eq.join(', '))+(x.reps?' · '+x.sets+' × '+esc(x.reps):'')+'</span></button>';
 }).join('')+(all.length>60?'<p class="ta-muted ta-body-sm">Showing 60 of '+all.length+'. Search or pick a muscle to narrow it.</p>':'');
}
export function pickerHTML(){
 var sec=SECMAP[sheet.sec];
 return '<div style="display:flex;justify-content:space-between;align-items:center"><h2 class="ta-title" style="margin:0">Add to '+esc(sec.label.toLowerCase())+'</h2><button class="ta-btn ta-btn--text" data-act="pickback">Back</button></div>'+
  '<label class="ta-search" style="margin:12px 0 10px"><span aria-hidden="true">⌕</span><input id="pick-q" placeholder="Search exercises" aria-label="Search exercises" value="'+esc(sheet.q)+'"></label>'+
  '<div class="ta-lenses" style="margin-bottom:8px;flex-wrap:wrap"><button class="ta-lens" data-act="pick-all" aria-pressed="'+(!sheet.all)+'">Fits '+esc(sec.label.toLowerCase())+'</button><button class="ta-lens" data-act="pick-mine" aria-pressed="'+sheet.mine+'">My equipment</button></div>'+
  '<div class="ta-lenses" style="margin-bottom:12px;flex-wrap:wrap" aria-label="Filter by muscle">'+MUSCLES.map(function(m){return '<button class="ta-lens" data-act="pick-muscle" data-v="'+m.id+'" aria-pressed="'+(sheet.muscle===m.id)+'">'+esc(m.name)+'</button>';}).join('')+'</div>'+
  '<div id="pick-list">'+pickListHTML()+'</div>'+
  '<div style="border-top:1px solid var(--rule);margin-top:14px;padding-top:14px"><div class="ta-body-sm ta-muted" style="margin-bottom:6px">Not in the list?</div><div style="display:flex;gap:8px"><input id="pick-free" class="ta-in" placeholder="Name your own exercise" aria-label="Your own exercise"><button class="ta-btn ta-btn--quiet" data-act="pick-free">Add</button></div></div>';
}
export function sessionSheetHTML(){
 var pp=ppLoad(); if(!pp){ sheet.open=false; return ''; }
 var wrap0='<div class="ta-scrim" data-act="closesession"></div><div class="ta-sheetwrap" style="max-width:640px"><div class="ta-sheet'+(S.sheetAnim?' ta-enter':'')+'" style="max-height:90vh;overflow:auto" role="dialog" aria-modal="true" aria-label="'+(sheet.gid?'Group':'Session')+'">', wrap1='</div></div>';
 if(sheet.mode==='new') return wrap0+newSessionHTML()+wrap1;
 if(sheet.gid){
  if(sheet.mode==='pick') return wrap0+pickerHTML()+wrap1;
  return wrap0+groupEditorHTML()+wrap1;
 }
 var s=pp.sessions[sheet.id]; if(!s){ sheet.open=false; return ''; }
 sheet.week=boardWeek(pp);
 if(sheet.mode==='pick') return wrap0+pickerHTML()+wrap1;
 if(sheet.mode==='custom'&&sheet.cx) return wrap0+customHTML()+wrap1;
 if(sheet.mode==='pickgroup') return wrap0+pickGroupHTML()+wrap1;
 if(sheet.mode==='select') return wrap0+selectRowsHTML()+wrap1;
 var d=whereIs(pp,s.id);
 var notes=sessionNotes(pp,s,reviewContext());
 var secs=SECTIONS.map(function(sec){
  var items=s.items[sec.k]||[];
  return '<div style="margin:18px 0 0"><div style="display:flex;justify-content:space-between;align-items:baseline"><div><span style="font-weight:500">'+esc(sec.label)+'</span> <span class="ta-muted ta-body-sm">'+esc(sec.hint)+'</span></div></div><div style="margin-top:8px">'+
   items.map(function(it,i){return itemRowHTML(sec.k,it,i,items.length);}).join('')+
   '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ta-btn ta-btn--quiet" data-act="pickex" data-sec="'+sec.k+'">Add exercise</button><button class="ta-btn ta-btn--text" data-act="pickgroup" data-sec="'+sec.k+'">Add a group</button></div></div></div>';
 }).join('');
 return wrap0+
  '<div style="display:flex;gap:10px;align-items:center"><input class="ta-in" style="height:44px;font:500 20px/1.2 var(--f-display)" data-f="name" value="'+esc(s.name)+'" aria-label="Session name"><button class="ta-btn" data-act="closesession">Done</button></div>'+
  '<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Type</div><div class="ta-lenses" style="flex-wrap:wrap">'+chipRow(TYPE_ORDER.map(function(k){return [k,TYPES[k].label];}),'s-type',s.type)+'</div>'+
  '<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">How hard</div><div class="ta-lenses">'+chipRow([['easy','Easy'],['moderate','Moderate'],['hard','Hard']],'s-int',s.int)+'</div>'+
  '<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Changes apply to</div><div class="ta-lenses" style="flex-wrap:wrap" role="group" aria-label="Changes apply to">'+chipRow([['all','Every week'],['week','Week '+sheet.week+' only']],'sheet-scope',sheet.scope)+'</div>'+
  (sheet.scope==='week'?'<p class="ta-muted ta-body-sm" style="margin:6px 0 0">Sets, target, load, effort, rest and notes can differ for this week. Adding, removing, swapping and reordering always apply to every week.</p>':'')+
  (isRot(pp)?'<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Rotation</div><div class="ta-lenses">'+chipRow([[1,'In the rotation'],[0,'Not in the rotation']],'s-rot',(pp.cycle||[]).indexOf(s.id)>-1?1:0)+'</div>':'<div style="margin:14px 0 6px" class="ta-body-sm ta-muted">Day</div><div class="ta-lenses" style="flex-wrap:wrap">'+chipRow(DAYS.map(function(x,i){return [i,x];}).concat([[-1,'Not scheduled']]),'s-day',d)+'</div>')+
  '<div style="display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:14px">'+fieldHTML('Minutes','data-f="min" inputmode="numeric"',s.min||'')+fieldHTML('Notes','data-f="notes"',s.notes||'')+'</div>'+
  (notes.length?'<div class="ta-panel" style="margin-top:16px;padding:10px 12px;border-radius:8px" role="status">'+notes.map(function(t){return '<div class="ta-body-sm" style="margin:2px 0">'+esc(t)+'</div>';}).join('')+'</div>':'')+
  '<div style="margin-top:14px"><button class="ta-btn ta-btn--quiet" data-act="sheet-load" aria-expanded="'+!!sheet.loadOpen+'">'+(sheet.loadOpen?'Hide what this works':'What this works')+'</button>'+(sheet.loadOpen?'<div style="margin-top:12px">'+loadPanelHTML(sessionPlanLoad(s.id,sheet.week),{})+'</div>':'')+'</div>'+
  secs+
  '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:22px;border-top:1px solid var(--rule);padding-top:14px"><button class="ta-btn ta-btn--quiet" data-act="s-dup">Duplicate</button><button class="ta-btn ta-btn--quiet" data-act="s-select">Save exercises as a group</button><button class="ta-btn ta-btn--text" style="color:var(--danger)" data-act="s-del">'+(sheet.confirmDelete?'Tap again to delete':'Delete session')+'</button></div>'+
  wrap1;
}
export function openSheet(mode){ sheet.open=true; sheet.mode=mode; sheet.confirmDelete=false; S.sheetAnim=true; }
