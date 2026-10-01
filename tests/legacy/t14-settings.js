/* Settings: units, theme, effort wording, and your data. */
const {boot,ok,$,$$,has,click,txt,sheetT,go,KV,PP,makePlan,finish}=require('./harness.js');
const fs=require('fs');const path=require('path');
const NICO=JSON.parse(fs.readFileSync(path.join(__dirname,'..','fixtures','nico-backup-2026-09-30.json'),'utf8')).data;

let w=boot();makePlan(w);
ok('the saved line on a main screen links to Settings',has(w,'[data-nav="settings"]'));
go(w,'settings');let T=txt(w);
ok('Settings has four sections',/Settings/.test(T)&&/Units/.test(T)&&/Theme/.test(T)&&/Effort/.test(T)&&/Your data/.test(T));
ok('pounds is the starting unit',$(w,'[data-act="set-units"][aria-pressed="true"]').dataset.v==='lb');
click(w,'[data-act="set-units"][data-v="kg"]');
ok('choosing kilograms is remembered',KV(w,'ta2-units')==='kg'&&$(w,'[data-act="set-units"][aria-pressed="true"]').dataset.v==='kg');
ok('theme offers light, dark, and match my device',$$(w,'[data-act="set-theme"]').map(b=>b.dataset.v).join()==='light,dark,auto');
click(w,'[data-act="set-theme"][data-v="dark"]');
ok('dark applies at once and is remembered',w.document.documentElement.getAttribute('data-theme')==='dark'&&KV(w,'ta2-theme')==='dark');
click(w,'[data-act="set-theme"][data-v="auto"]');
ok('match my device forgets the choice',KV(w,'ta2-theme')===null);
ok('effort starts as the three words',$(w,'[data-act="set-effort"][aria-pressed="true"]').dataset.v==='chips');
click(w,'[data-act="set-effort"][data-v="rpe"]');
ok('RPE wording is remembered',KV(w,'ta2-effort-display')==='rpe');
go(w,'today');click(w,'[data-act="startsession"]');click(w,'[data-act="gymdone"]');
ok('gym mode then shows the chips in RPE words',/RPE 8 to 9/.test(txt(w)));
click(w,'[data-act="gymleave"]');click(w,'[data-act="gymdiscard"]');go(w,'settings');T=txt(w);
ok('Your data says where it is kept and what protects it',/kept in this browser, on this device/.test(T)&&/Nothing is sent anywhere/.test(T)&&/home screen/.test(T));
ok('it names the kind of storage in plain words',/simple storage/.test(T)||/browser’s database/.test(T));
click(w,'[data-act="opendata"]');ok('and opens the backup sheet',/Download backup/.test(sheetT(w)));
click(w,'[data-act="closedata"]');
ok('with nothing converted there is no moved-data section',!/What changed when your data moved/.test(T));
// a person whose data was converted
let n=boot(NICO,'settings');T=txt(n);
ok('after a conversion Settings says what changed',/What changed when your data moved/.test(T));
ok('it lists rows re-linked by name',/Goblet Squat/.test(T)&&/Romanian Deadlift/.test(T)&&/2 exercises were linked to the exercise their name says/.test(T));
ok('it lists exercises that need details before they count',/8 exercises are your own/.test(T)&&/Hammer Curl/.test(T));
ok('it lists text it kept as written',/4 entries were kept as you wrote them/.test(T)&&/1O/.test(T));
ok('it says nothing was deleted',/Nothing was deleted\. Your old data is kept untouched/.test(T));
click(n,'[data-act="moved-dismiss"]');
ok('the section can be dismissed',!/What changed when your data moved/.test(txt(n)));
ok('no em dashes in Settings',!/\u2014/.test(T+txt(w)));
finish([w,n]);
