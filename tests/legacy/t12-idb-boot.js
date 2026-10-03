/* The same app on IndexedDB. jsdom has no IndexedDB, so the other suites run on the localStorage fallback;
   this one plugs in a stand-in (fake-indexeddb) and checks startup, first-run conversion, and saving. */
const {boot,ready,ok,$,has,click,txt,go,PP,KV,makePlan,finish}=require('./harness.js');
const {IDBFactory}=require('fake-indexeddb');
const fs=require('fs');const path=require('path');
const NICO=JSON.parse(fs.readFileSync(path.join(__dirname,'..','fixtures','nico-backup-2026-09-30.json'),'utf8')).data;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const factory=new IDBFactory();
 let w=boot(null,'',{idb:factory});
 ok('with IndexedDB the page waits for the data before it draws',$(w,'#app').innerHTML==='');
 await ready(w);
 ok('then it starts, on IndexedDB',w.__ta.store.kind==='idb'&&/What do you want from training\?/.test(txt(w)));
 makePlan(w);await w.__ta.store.flush();
 ok('a saved plan is written to IndexedDB, not to localStorage',w.__ta.store.status().saved&&w.__raw.getItem('ta3-db')===null&&w.__raw.getItem('ta2-practice-plan')===null);
 const before=JSON.stringify(PP(w));
 let r=boot(null,'',{idb:factory});await ready(r);
 ok('a reload finds the plan again and opens on Today',JSON.stringify(PP(r))===before&&has(r,'[data-act="startsession"]'));
 // a set logged in gym mode is on disk without waiting for the batch timer
 // the write is a flush the app starts on its own, not the 300 ms batch: look again every 40 ms, up to four times (160 ms, well inside the batch), so a slow machine does not fail it
 click(r,'[data-act="startsession"]');click(r,'[data-act="gymdone"]');
 let r2;
 for(let tries=0;tries<4;tries++){await wait(40);r2=boot(null,'',{idb:factory});await ready(r2);if(has(r2,'.ta-gym'))break;}
 ok('a session in progress survives a reload straight away',has(r2,'.ta-gym')&&r2.eval('gym.done.length')===1);
 // first run on a device that has the old data
 const f2=new IDBFactory();
 let n=boot(NICO,'week',{idb:f2});await ready(n);
 ok('old localStorage data is converted on first run',/Your rotation/.test(txt(n))&&/Strength A - Shoulders and Abs/.test(txt(n))&&Object.keys(PP(n).sessions).length===6);
 ok('the old data is left in place',n.__raw.getItem('ta2-practice-plan')===NICO['ta2-practice-plan']);
 ok('and an untouched copy is kept inside the new store',n.__ta.store.db.kv.legacySnapshot['ta2-practice-plan']===NICO['ta2-practice-plan']);
 ok('renamed rows are re-linked by name: Goblet Squat is a squat again',Object.values(PP(n).sessions).some(s=>s.items.main.some(i=>i.name==='Goblet Squat'&&i.ex==='goblet')));
 await n.__ta.store.flush();
 n.localStorage.clear();
 let n2=boot(null,'week',{idb:f2});await ready(n2);
 ok('after that the plan no longer depends on localStorage',Object.keys(PP(n2).sessions).length===6);
 finish([w,r,r2,n,n2]);
})().catch(e=>{console.log('FAIL: '+e.stack);process.exit(1);});
