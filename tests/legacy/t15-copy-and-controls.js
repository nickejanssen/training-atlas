/* Voice and control rules across every screen: no em dashes, no hype words, every button named. */
const {boot,ok,$,$$,click,change,input,txt,sheetT,toastT,go,makePlan,handPlan,finish}=require('./harness.js');
const ROUTES=['atlas','plate:001','start','plan','week','goals','groups','season-new','seasons','today','review','progress','baseline','test:pushups','settings','summary'];
let w=boot();makePlan(w);
const pages={};
for(const r of ROUTES){go(w,r);pages[r]=txt(w)+' '+sheetT(w);}
go(w,'today');click(w,'[data-act="opendata"]');pages['data sheet']=sheetT(w);click(w,'[data-act="closedata"]');
go(w,'week');click(w,'[data-act="opensession"]');pages['session sheet']=sheetT(w);
click(w,'#sheet-root [data-act="sheet-load"]');pages['session load']=sheetT(w);
click(w,'#sheet-root [data-act="s-select"]');pages['save as group']=sheetT(w);click(w,'[data-act="pickback"]');
click(w,'#sheet-root [data-act="pickgroup"]');pages['add a group']=sheetT(w);click(w,'[data-act="closesession"]');
go(w,'today');click(w,'[data-act="ql-open"]');pages['quick log']=sheetT(w);click(w,'[data-act="ql-close"]');
go(w,'groups');click(w,'[data-act="group-new"]');pages['group editor']=sheetT(w);click(w,'[data-act="closesession"]');

// ===== the populated states, built through the real UI =====
const btnNames={};
const cap=(name,win,state)=>{pages[name]=txt(win)+' '+sheetT(win)+' '+toastT(win);ok(name+': the screen is in the state it should be',state.test(pages[name]));btnNames[name]=$$(win,'button').every(b=>b.textContent.trim()||b.getAttribute('aria-label'));};
// (1) a group with two exercises, used in a session
let p=boot(handPlan(),'groups');
click(p,'[data-act="group-new"]');change(p,'#sheet-root [data-g="name"]','Warm-up A');
const anyEquipment=()=>{const b=$(p,'[data-act="pick-mine"]');if(b.getAttribute('aria-pressed')==='true') click(p,b);};
click(p,'#sheet-root [data-act="pickex"]');anyEquipment();input(p,'#pick-q','jump rope');click(p,'[data-act="pick-add"][data-ex="jrope"]');
click(p,'#sheet-root [data-act="pickex"]');anyEquipment();input(p,'#pick-q','leg swings');click(p,'[data-act="pick-add"][data-ex="legswing"]');
click(p,'[data-act="g-use"][data-id="A"]');
cap('group editor with rows',p,/Goes into.*Jump rope.*Leg swings/);
click(p,'[data-act="closesession"]');cap('groups library with a group',p,/Warm-up A2 exercises.*used in 1 session/);
go(p,'week');click(p,'[data-act="opensession"][data-id="B"]');
click(p,'#sheet-root [data-act="s-select"]');cap('save as group with rows',p,/Save exercises as a group.*Romanian deadlift.*Calf raise/);click(p,'[data-act="pickback"]');
click(p,'#sheet-root [data-act="pickgroup"]');cap('add a group with a group listed',p,/Add a group to warm-up.*Warm-up AJump rope, Leg swings/);click(p,'[data-act="closesession"]');
// (3) the deload panel, and a week-only change
click(p,'[data-act="board-week"][data-v="4"]');click(p,'[data-act="week-deload"]');cap('week board with the deload panel',p,/Take one set off each exercise/);
click(p,'[data-act="opensession"][data-id="B"]');click(p,'[data-act="sheet-scope"][data-v="week"]');click(p,'[data-act="rx-sets-dec"][data-row="B-0"]');
cap('session sheet, week only, changed',p,/Changed for week 4./);click(p,'[data-act="closesession"]');
// (4) Today with an activity, and the quick log after a refusal
go(p,'today');click(p,'[data-act="ql-open"]');click(p,'[data-act="ql-save"]');cap('quick log after a refusal',p,/Log something you did.*Say what you did./);
input(p,'#ql-name','Walk with the dog');click(p,'[data-act="ql-save"]');cap('today with an activity',p,/Also today.*Walk with the dog/);
// (5) an Atlas entry after Add to a session, and after I did this
go(p,'plate:115');click(p,'[data-act="entry-session"]');cap('atlas entry with session chips',p,/In these sessions. Tap to change.Strength AStrength B/);
click(p,'[data-act="entry-did"]');cap('atlas entry after I did this',p,/Logged for today. Add details Undo/);
// (2) and (6) a new season, past seasons, a deload in the new block, the overview
let s=boot(handPlan(),'season-new');
click(s,'[data-act="ns-add"]');change(s,'[data-ns="name"]','Spring');change(s,'[data-ns="targetDate"]','2027-03-01');cap('new season with a goal and a date',s,/Goals, in order.*1Aesthetics.*2Sport-specific preparation/);ok('and the name and the date are filled in',$(s,'[data-ns="name"]').value==='Spring'&&$(s,'[data-ns="targetDate"]').value==='2027-03-01');
click(s,'[data-act="season-start"]');go(s,'seasons');cap('past seasons with one season',s,/Season 1.*Block 1.*0 sessions logged/);
go(s,'week');click(s,'[data-act="board-week"][data-v="4"]');click(s,'[data-act="week-deload"]');
go(s,'plan');cap('overview after a new season and a deload week',s,/Block 2.*deload week: 4/);
for(const r of Object.keys(pages)){
 ok(r+': no em dash',!/\u2014/.test(pages[r]));
 ok(r+': no hype or guilt words',!/streak|crush|smash|beast|you missed|falling behind/i.test(pages[r]));
 ok(r+': no emoji',!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u.test(pages[r].replace(/[☽☀]/g,'')));
}
for(const r of ROUTES){go(w,r);ok(r+': every button has text or a label',$$(w,'button').every(b=>b.textContent.trim()||b.getAttribute('aria-label')));}
for(const n of Object.keys(btnNames)) ok(n+': every button has text or a label',btnNames[n]);
finish([w,p,s]);
