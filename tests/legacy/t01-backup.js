/* Backup and restore, and what happens when the browser will not store anything. */
const {boot,ok,$,$$,has,click,input,txt,sheetT,toastT,go,dump,PP,TS,PLANNOS,KV,makePlan,finish}=require('./harness.js');
const status=w=>$(w,'#backup-status').textContent;

// ===== the data link and sheet =====
let w=boot();makePlan(w);
ok('main screens carry the quiet saved line',/Saved on this device\./.test(txt(w))&&has(w,'[data-act="opendata"]'));
click(w,'[data-act="opendata"]');
ok('the sheet explains where data lives, what can remove it, and that no backup exists yet',/kept in this browser, on this device/.test(sheetT(w))&&/Clearing site data removes it/.test(sheetT(w))&&/You have not backed up yet/.test(sheetT(w)));
w.eval('__ta.store.flush()');w.eval('render()');
ok('once something is written the line says when',/Saved on this device\. Last saved \d/.test(txt(w)));
click(w,'[data-act="opendata"]');
ok('it offers download, copy, restore from text, restore from file',has(w,'[data-act="export-file"]')&&has(w,'[data-act="export-copy"]')&&has(w,'[data-act="restore-text"]')&&has(w,'#backup-file'));
// ===== export =====
click(w,'[data-act="export-copy"]');
const pay=$(w,'#backup-text').value;const P=JSON.parse(pay);
ok('the backup is labelled as a version 2 Training Atlas backup with a timestamp',P.app==='training-atlas'&&P.version===2&&P.schemaVersion===1&&!isNaN(new Date(P.exportedAt).getTime()));
const one=c=>Object.values(P.db[c]).filter(r=>!r.deleted);
ok('it carries the plan, the plates, the prefs and the saved flag as records',one('plans').length===1&&one('plans')[0].committed===true&&one('plans')[0].plates.length===3&&JSON.stringify(one('athletes')[0].schedule)==='{"days":3,"minutes":45}'&&one('blocks').length===1&&one('seasons').length===1&&one('goals').length===2);
ok('the sessions inside match what is stored',Object.keys(P.db.sessions).sort().join()===Object.keys(PP(w).sessions).sort().join());
ok('what only describes this device is left out of the backup',!('gymState' in P.db.kv)&&!('lastBackupAt' in P.db.kv)&&!('legacySnapshot' in P.db.kv));
ok('copy goes to the clipboard',w.__clip.length===1&&w.__clip[0]===pay);
click(w,'[data-act="export-file"]');
ok('download saves a dated file, records the backup time and says so',/^training-atlas-backup-\d{4}-\d{2}-\d{2}\.json$/.test(w.__downloads[0]||'')&&!!KV(w,'ta2-last-backup')&&/Download started/.test(status(w)));
click(w,'[data-act="closedata"]');click(w,'[data-act="opendata"]');
ok('the sheet then shows the last backup date',/Last backup: /.test(sheetT(w)));
click(w,'[data-act="closedata"]');ok('close hides the sheet',!has(w,'#backup-text'));

// ===== restore: validation, nothing changes on a bad file =====
let y=boot();click(y,'[data-act="opendata"]');
click(y,'[data-act="restore-text"]');ok('an empty box is refused',/Paste a backup into the box first/.test(status(y)));
const tryRestore=(z,text)=>{input(z,'#backup-text',text);click(z,'[data-act="restore-text"]');return status(z);};
ok('text that is not JSON is refused plainly',/not a readable backup/.test(tryRestore(y,'hello')));
ok('JSON from another app is refused',/not a Training Atlas backup/.test(tryRestore(y,JSON.stringify({app:'other',version:1,data:{}}))));
ok('a wrong version is refused',/not a Training Atlas backup/.test(tryRestore(y,JSON.stringify({app:'training-atlas',version:3,db:{}}))));
ok('a backup with no known keys is refused as empty',/That backup is empty/.test(tryRestore(y,JSON.stringify({app:'training-atlas',version:1,data:{'something-else':'1'}}))));
/* an old-format (version 1) backup of the same plan, as the old app would have written it */
const V1KEYS=['ta2-draft-plan','ta2-committed','ta2-plan-prefs','ta2-practice-plan'];
const v1data=()=>{const d={};V1KEYS.forEach(k=>{d[k]=KV(w,k);});return d;};
const pay1=JSON.stringify({app:'training-atlas',version:1,exportedAt:new Date().toISOString(),data:v1data()});
const withKey=(k,v)=>{const b=JSON.parse(pay1);b.data[k]=JSON.stringify(v);return JSON.stringify(b);};
ok('a plan with the wrong shape is refused and named',/looks damaged \(ta2-practice-plan\)/.test(tryRestore(y,withKey('ta2-practice-plan',{sessions:{},days:{}}))));
ok('a plate list with the wrong shape is refused',/looks damaged \(ta2-draft-plan\)/.test(tryRestore(y,withKey('ta2-draft-plan',[1,2]))));
ok('test results with the wrong shape are refused',/looks damaged \(ta2-tests\)/.test(tryRestore(y,withKey('ta2-tests',{entries:[{test:'x'}]}))));
ok('an unknown schedule mode is refused',/looks damaged \(ta2-practice-plan\)/.test(tryRestore(y,withKey('ta2-practice-plan',Object.assign(PP(w),{mode:'sideways'})))));
ok('after every refusal nothing was written',Object.keys(dump(y)).length===0);

// ===== restore: two taps, then everything comes back =====
input(y,'#backup-text',pay);click(y,'[data-act="restore-text"]');
ok('the first tap only warns that it replaces what is here',/replaces the plan on this device/.test(status(y))&&!KV(y,'ta2-practice-plan'));
input(y,'#backup-text',pay);click(y,'[data-act="restore-text"]');
ok('editing the text disarms the confirmation',/replaces the plan on this device/.test(status(y))&&!KV(y,'ta2-practice-plan'));
click(y,'[data-act="restore-text"]');
ok('the second tap restores the plan, plates and prefs',JSON.stringify(PP(y))===JSON.stringify(PP(w))&&JSON.stringify(PLANNOS(y))===JSON.stringify(PLANNOS(w))&&KV(y,'ta2-plan-prefs')===KV(w,'ta2-plan-prefs'));
ok('a restored saved plan opens on Today and says so',y.location.hash==='#today'&&/Backup restored/.test(toastT(y))&&!has(y,'#backup-text'));
// restore replaces, it does not merge
let z=boot({'ta2-tests':JSON.stringify({custom:[],entries:[{id:'a',test:'plank',date:'2026-08-01',value:60,unit:'seconds',note:''}]}),'ta2-units':'kg'});
click(z,'[data-act="opendata"]');input(z,'#backup-text',pay);click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('restore replaces what was there: keys missing from the backup are removed',KV(z,'ta2-tests')===null&&KV(z,'ta2-units')===null);
// unknown keys ignored
const extra=JSON.parse(pay);extra.db.evil={x:{id:'x'}};extra.db.kv.gymState='x';
z=boot();click(z,'[data-act="opendata"]');input(z,'#backup-text',JSON.stringify(extra));click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('parts the app does not know are never written',!('evil' in z.__ta.store.db)&&KV(z,'ta2-gym-state')===null&&!!KV(z,'ta2-practice-plan'));
z=boot();click(z,'[data-act="opendata"]');input(z,'#backup-text',pay1);click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('a backup made by the old app still restores',JSON.stringify(PP(z).days)===JSON.stringify(PP(w).days)&&Object.keys(PP(z).sessions).join()===Object.keys(PP(w).sessions).join()&&JSON.stringify(PLANNOS(z))===JSON.stringify(PLANNOS(w))&&z.location.hash==='#today');
ok('and the old data is kept untouched inside the new store',z.__ta.store.db.kv.legacySnapshot['ta2-practice-plan']===KV(w,'ta2-practice-plan'));
// a draft-only backup lands on the plan screen
z=boot();click(z,'[data-act="opendata"]');input(z,'#backup-text',JSON.stringify({app:'training-atlas',version:1,data:{'ta2-draft-plan':'["204"]'}}));click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('a backup with only a draft opens the plan screen',z.location.hash==='#plan'&&/Your draft plan/.test(txt(z)));
// restore ends a session in progress
z=boot(dump(w),'today');click(z,'[data-act="startsession"]');
ok('(a session is in progress before the restore)',!!KV(z,'ta2-gym-state')&&has(z,'.ta-gym'));
z=boot(dump(z));
ok('(and it resumes on reload)',has(z,'.ta-gym'));
z.eval('dataOpen=true;render()');input(z,'#backup-text',pay);click(z,'[data-act="restore-text"]');click(z,'[data-act="restore-text"]');
ok('restoring ends a session in progress',KV(z,'ta2-gym-state')===null&&z.eval('gym.sid')===null&&!has(z,'.ta-gym'));
// restore clears undo: an Undo after a restore must not apply a snapshot of the replaced plan
const u=boot();makePlan(u);go(u,'week');click(u,'[data-act="board-week"][data-v="4"]');click(u,'[data-act="week-deload"]');
ok('(a plan edit on the week board is undoable before the restore)',!$(u,'[data-act="undo"]').disabled);
click(u,'[data-act="opendata"]');input(u,'#backup-text',pay);click(u,'[data-act="restore-text"]');click(u,'[data-act="restore-text"]');
go(u,'week');
ok('after a restore the board has nothing to undo',$(u,'[data-act="undo"]').disabled);
// a backup with a damaged group is refused, and the groups view copes with a group it does not expect
{
 const restore=(q,text)=>{click(q,'[data-act="opendata"]');input(q,'#backup-text',text);click(q,'[data-act="restore-text"]');click(q,'[data-act="restore-text"]');};
 const B2=JSON.parse(pay),gnow=new Date().toISOString();
 B2.db.groups={g1:{id:'g1',createdAt:gnow,updatedAt:gnow,deleted:false,name:'Bad',section:'nope'}};
 const a3=boot();makePlan(a3);restore(a3,JSON.stringify(B2));
 ok('a backup with a damaged group is refused',/looks damaged \(groups\)/.test($(a3,'#sheet-root').textContent)&&!Object.values(a3.__ta.store.db.groups).length);
 let opened=false;try{click(a3,'[data-act="closedata"]');go(a3,'groups');opened=/Your groups/.test(txt(a3));}catch(err){}
 ok('and the groups view still opens',opened);
 const db3=a3.__ta.store.db;db3.groups.g2={id:'g2',createdAt:gnow,updatedAt:gnow,deleted:false,athleteId:null,name:'Odd',section:'nope'};
 let coped=false;try{go(a3,'groups');const card=/Odd/.test(txt(a3));click(a3,'[data-act="group-open"][data-id="g2"]');const ed=/Odd/.test(a3.document.querySelector('#sheet-root [data-g="name"]').value);
  click(a3,'[data-act="closesession"]');go(a3,'week');click(a3,'[data-act="opensession"]');click(a3,'#sheet-root [data-act="pickgroup"][data-sec="main"]');coped=card&&ed&&/Odd/.test(sheetT(a3));}catch(err){}
 ok('a group with an unknown section and no exercises does not break the groups view, the editor or the group list',coped&&a3.__errs.length===0);
}
// file restore path
const f=boot();click(f,'[data-act="opendata"]');
const fi=$(f,'#backup-file');Object.defineProperty(fi,'files',{value:[new f.File([pay],'b.json',{type:'application/json'})]});
fi.dispatchEvent(new f.Event('change',{bubbles:true}));
const afterFileRead=()=>{
 ok('choosing a file loads it into the box and waits for the restore tap',$(f,'#backup-text').value===pay&&/Backup loaded/.test(status(f))&&!KV(f,'ta2-practice-plan'));

 // ===== a browser that will not store anything =====
 const n=boot(null,'',{noStorage:true});
 ok('with storage blocked the app still starts and says nothing will be saved',/will not save your plan/.test(txt(n))&&/Not saved on this device/.test(txt(n))&&n.__errs.length===0);
 makePlan(n);
 ok('a plan can still be built and run from memory for this visit',n.location.hash==='#today'&&has(n,'[data-act="startsession"]'));
 click(n,'[data-act="opendata"]');
 ok('the sheet says to copy a backup before closing',/not saving anything right now/.test(sheetT(n)));
 click(n,'[data-act="export-copy"]');
 const np=JSON.parse($(n,'#backup-text').value);
 ok('and the backup still contains the in-memory plan',Object.keys(np.db.sessions).length===3&&Object.values(np.db.plans)[0].committed===true);
 click(n,'[data-act="closedata"]');click(n,'[data-act="startsession"]');
 ok('gym mode warns that sets will not be remembered',/Not saving on this device/.test(txt(n)));
 ok('no em dashes in the data sheet or banners',!/\u2014/.test(sheetT(y)+txt(n)));
 finish([w,y,z,u,f,n]);
};
// the file is read in the background: wait until the box is filled, checking every 50 ms, and run the checks after at most about 5 seconds either way
(function waitForFile(t0){ if($(f,'#backup-text').value||Date.now()-t0>5000) afterFileRead(); else setTimeout(()=>waitForFile(t0),50); })(Date.now());
