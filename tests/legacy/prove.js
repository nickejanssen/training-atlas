/* Proves each suite can fail: breaks one thing in a copy of the app and expects the matching suite to go red.
   A suite that stays green against its broken copy is not testing what it claims.
   Usage: node tests/legacy/prove.js [path-to-app.html]
   Only meaningful against the original single file: the find strings are lines from training-atlas-redesign.html. */
const {spawnSync}=require('child_process');const fs=require('fs');const path=require('path');const os=require('os');
const app=process.argv[2]||path.join(__dirname,'..','..','legacy','training-atlas-redesign.html');
const src=fs.readFileSync(app,'utf8');
const MUTANTS=[
 {suite:'t01-backup.js',what:'restore accepts a backup from any app',find:"o.app!=='training-atlas'",put:"false"},
 {suite:'t01-backup.js',what:'restore skips the confirmation tap',find:"if(!restoreArmed){ restoreArmed=true;",put:"if(false){ restoreArmed=true;"},
 {suite:'t02-gym.js',what:'Undo last set does nothing',find:"if(a==='gymundo'){",put:"if(a==='gymundo-off'){"},
 {suite:'t02-gym.js',what:'pounds step by 10',find:"step=isLoad?(unitPref()==='kg'?2.5:5):1",put:"step=isLoad?(unitPref()==='kg'?2.5:10):1"},
 {suite:'t02-gym.js',what:'a stale session is kept for a week',find:"(Date.now()-g.savedAt)<8*3600*1000",put:"(Date.now()-g.savedAt)<168*3600*1000"},
 {suite:'t03-week-board.js',what:'undo keeps only 5 steps',find:"if(undoStack.length>30) undoStack.shift();",put:"if(undoStack.length>5) undoStack.shift();"},
 {suite:'t03-week-board.js',what:'sets up to 200 are accepted',find:"if(isNaN(m)||m<1||m>20)",put:"if(isNaN(m)||m<1||m>200)"},
 {suite:'t04-review.js',what:'score weights changed',find:"var PART_W={coverage:.35,dose:.25,balance:.20,fit:.20};",put:"var PART_W={coverage:.45,dose:.15,balance:.20,fit:.20};"},
 {suite:'t04-review.js',what:'dismissals are not remembered',find:"if(dis.indexOf(sg.key)>-1) return;",put:""},
 {suite:'t05-intake-goals.js',what:'goal rank weights changed',find:"const RANK_W=[0.40,0.25,0.17,0.11,0.07];",put:"const RANK_W=[0.30,0.25,0.20,0.15,0.10];"},
 {suite:'t05-intake-goals.js',what:'a sixth goal is allowed in the questions',find:"else if(qState.goals.length<5) qState.goals.push(n);",put:"else if(qState.goals.length<6) qState.goals.push(n);"},
 {suite:'t06-atlas-front-door.js',what:'categories show eight plates',find:"var visible=showAll?cat.plates:cat.plates.slice(0,6);",put:"var visible=showAll?cat.plates:cat.plates.slice(0,8);"},
 {suite:'t06-atlas-front-door.js',what:'a saved plan opens the Atlas',find:"if(!hash && isCommitted()) return {view:'today'};",put:""},
 {suite:'t07-rotation.js',what:'hard neighbors flagged at any frequency',find:"if(L>1&&nn>=4){",put:"if(L>1&&nn>=2){"},
 {suite:'t07-rotation.js',what:'finishing does not advance the rotation',find:"if(ix>-1) pp.cursor=(ix+1)%ri.length;",put:""},
 {suite:'t08-block-review.js',what:'rebuild drops the history',find:"np.log=old.log||[]; np.block=(old.block||1)+1;",put:"np.log=[]; np.block=(old.block||1)+1;"},
 {suite:'t08-block-review.js',what:'old-block logs mark days done',find:"return l.dayIdx===dayIdx && l.week===wk && (l.block||1)===(pp.block||1);",put:"return l.dayIdx===dayIdx && l.week===wk;"},
 {suite:'t09-progress.js',what:'top set is just the first set',find:"if(!best||v[0]>best.v[0]||(v[0]===best.v[0]&&v[1]>best.v[1])) best={x:x,v:v};",put:"if(!best) best={x:x,v:v};"},
 {suite:'t09-progress.js',what:'future dates are accepted',find:"else if(dd>todayStr()) err='The date cannot be in the future.';",put:""},
 {suite:'t11.js',what:'weak push-up result no longer starts on incline push-ups',find:"if(v==='full'&&n<5) p.push={level:'incline',reps:'8-12'};",put:""},
 {suite:'t11.js',what:'push-up pace changed',find:"var reps=Math.min(t.cap,Math.floor(el/1500));",put:"var reps=Math.min(t.cap,Math.floor(el/1000));"}
];
let bad=0;const tmp=path.join(os.tmpdir(),'ta-mutant-'+process.pid+'.html');
for(const m of MUTANTS){
 const n=src.split(m.find).length-1;
 if(n!==1){ console.log('SKIP '+m.suite+': "'+m.what+'" (find string appears '+n+' times, expected 1)'); bad++; continue; }
 fs.writeFileSync(tmp,src.replace(m.find,m.put));
 const r=spawnSync(process.execPath,[path.join(__dirname,m.suite),tmp],{encoding:'utf8',timeout:300000});
 const failed=((r.stdout||'').match(/^FAIL: /gm)||[]).length;
 const caught=r.status!==0;
 console.log((caught?'caught ':'MISSED ')+m.suite+': '+m.what+(caught?' ('+(failed||'crash')+' failing)':''));
 if(!caught) bad++;
}
try{ fs.unlinkSync(tmp); }catch(e){}
console.log(bad?bad+' MUTANTS NOT CAUGHT':'EVERY MUTANT CAUGHT ('+MUTANTS.length+')');
process.exit(bad?1:0);
