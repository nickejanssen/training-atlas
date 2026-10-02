/* Reusable groups: made once, used in many sessions, linked with detach. */
const {boot,ok,$,$$,has,click,change,input,key,txt,sheetT,toastT,go,seedPlan,seedSession,finish}=require('./harness.js');
const SIDS=['S1','S2','S3','S4','S5','S6','S7'];
const seven=()=>seedPlan(SIDS.map((id,i)=>seedSession(id,'Session '+(i+1),'strength',{main:[['goblet','Goblet squat',3,'8-12','Hard','90 s'],['pushup','Push-up',3,'8-15','Hard','90 s']]})),{0:['S1'],1:['S2'],2:['S3'],3:['S4'],4:['S5'],5:['S6'],6:['S7']});
const groups=w=>Object.values(w.__ta.store.db.groups).filter(g=>!g.deleted);
const sec=(w,sid,k)=>w.__ta.store.db.sessions[sid].sections[k];
const sheetSets=(w,rowId)=>$(w,'#sheet-root [data-row="'+rowId+'"] [data-rxv="sets"]').textContent;

let w=boot(seven(),'plan');
ok('the overview has a Groups section that leads to the library',has(w,'#sec-groups [data-nav="groups"]')&&/Save a set of exercises you reuse/.test($(w,'#sec-groups').textContent));
click(w,'#sec-groups [data-nav="groups"]');
ok('the library starts empty and says how to begin',w.location.hash==='#groups'&&/No groups yet/.test(txt(w))&&has(w,'[data-act="group-new"]')&&has(w,'#app .ta-back[data-nav="plan"]'));

// ===== make a group from scratch =====
click(w,'[data-act="group-new"]');
ok('New group opens the group editor',groups(w).length===1&&/Goes into/.test(sheetT(w))&&$(w,'#sheet-root [data-g="name"]').value==='New group');
change(w,'#sheet-root [data-g="name"]','Warm-up A');
ok('it can be named',groups(w)[0].name==='Warm-up A');
ok('it goes into the warm-up unless you say otherwise',$(w,'[data-act="g-section"][aria-pressed="true"]').getAttribute('data-v')==='warmup');
const anyEquipment=()=>{const b=$(w,'[data-act="pick-mine"]');if(b.getAttribute('aria-pressed')==='true') click(w,b);};
click(w,'#sheet-root [data-act="pickex"]');anyEquipment();input(w,'#pick-q','jump rope');click(w,'[data-act="pick-add"][data-ex="jrope"]');
click(w,'#sheet-root [data-act="pickex"]');anyEquipment();input(w,'#pick-q','leg swings');click(w,'[data-act="pick-add"][data-ex="legswing"]');
const G=()=>groups(w)[0];
ok('exercises are added from the same picker, with their usual numbers',G().rows.map(r=>r.name).join()==='Jump rope,Leg swings'&&G().rows[0].sets===2&&G().rows[0].target.measure==='time');
ok('each has the structured controls',$$(w,'#sheet-root .ta-rx').length===2&&has(w,'#sheet-root [data-act="rx-sets-inc"]'));

// ===== add it to seven sessions =====
ok('the editor lists every session to add the group to',$$(w,'[data-act="g-use"]').length===7&&$$(w,'[data-act="g-use"][aria-pressed="true"]').length===0);
SIDS.forEach(id=>click(w,'[data-act="g-use"][data-id="'+id+'"]'));
ok('seven taps put it in seven sessions',SIDS.every(id=>sec(w,id,'warmup').map(r=>r.name).join()==='Jump rope,Leg swings')&&$$(w,'[data-act="g-use"][aria-pressed="true"]').length===7);
ok('every copy is linked and has its own row ids',new Set(SIDS.flatMap(id=>sec(w,id,'warmup').map(r=>r.id))).size===14&&SIDS.every(id=>sec(w,id,'warmup').every(r=>r.group&&r.group.id===G().id)));

// ===== change it once, it changes everywhere =====
click(w,'#sheet-root [data-act="rx-sets-inc"][data-row="'+G().rows[0].id+'"]');
ok('a change in the group changes all seven sessions',G().rows[0].sets===3&&SIDS.every(id=>sec(w,id,'warmup')[0].sets===3));
click(w,'[data-act="g-rowdown"][data-item="'+G().rows[0].id+'"]');
ok('reordering the group reorders every session',SIDS.every(id=>sec(w,id,'warmup').map(r=>r.name).join()==='Leg swings,Jump rope'));
click(w,'[data-act="closesession"]');
ok('the library shows the group, its size and its uses',/Warm-up A/.test(txt(w))&&/2 exercises/.test(txt(w))&&/used in 7 sessions/.test(txt(w)));

// ===== inside a session =====
go(w,'week');click(w,'[data-act="opensession"][data-id="S1"]');
const jr=()=>sec(w,'S1','warmup').find(r=>r.name==='Jump rope');
ok('a linked row says which group it is part of',/Part of Warm-up A/.test(sheetT(w))&&has(w,'#sheet-root [data-act="g-detach"]')&&has(w,'#sheet-root [data-act="g-edit"]'));
click(w,'#sheet-root [data-act="rx-sets-dec"][data-row="'+jr().id+'"]');
ok('changing it in Every week changes the group and the other sessions',G().rows.find(r=>r.name==='Jump rope').sets===2&&sec(w,'S5','warmup').find(r=>r.name==='Jump rope').sets===2);
click(w,'[data-act="sheet-scope"][data-v="week"]');
click(w,'#sheet-root [data-act="rx-sets-dec"][data-row="'+jr().id+'"]');
ok('changing it for one week stays in this session',jr().sets===2&&jr().weeks['1'].sets===1&&G().rows.find(r=>r.name==='Jump rope').sets===2&&!('1' in sec(w,'S5','warmup').find(r=>r.name==='Jump rope').weeks));
click(w,'[data-act="sheet-scope"][data-v="all"]');

// detach
click(w,'#sheet-root [data-act="g-detach"]');
ok('Detach makes this session\'s copy its own, and says so',sec(w,'S1','warmup').every(r=>!r.group)&&/Detached/.test(toastT(w))&&!/Part of Warm-up A/.test(sheetT(w)));
click(w,'#sheet-root [data-act="rx-sets-inc"][data-row="'+jr().id+'"]');
ok('after that, a change here changes only here',jr().sets===3&&sec(w,'S5','warmup').find(r=>r.name==='Jump rope').sets===2);
click(w,'[data-act="closesession"]');

// removing a linked row detaches first
click(w,'[data-act="opensession"][data-id="S2"]');
click(w,'#sheet-root [data-act="itemrm"][data-item="'+sec(w,'S2','warmup')[0].id+'"]');
ok('removing a linked row detaches that session\'s copy first',sec(w,'S2','warmup').length===1&&!sec(w,'S2','warmup')[0].group&&sec(w,'S3','warmup').length===2&&/Detached from Warm-up A/.test(toastT(w)));
click(w,'[data-act="closesession"]');click(w,'[data-act="undo"]');
ok('and it is one undo step',sec(w,'S2','warmup').length===2&&sec(w,'S2','warmup').every(r=>r.group));

// add a group to a section
click(w,'[data-act="opensession"][data-id="S3"]');
click(w,'#sheet-root [data-act="pickgroup"][data-sec="cool"]');
ok('a section offers the saved groups',/Warm-up A/.test(sheetT(w))&&has(w,'[data-act="g-add-here"]'));
click(w,'[data-act="g-add-here"]');
ok('one tap adds the group to that section',sec(w,'S3','cool').length===2&&sec(w,'S3','cool').every(r=>r.group)&&/Warm-up A added/.test(toastT(w)));

// save exercises as a group
click(w,'#sheet-root [data-act="s-select"]');
ok('Save exercises as a group lists the session\'s exercises to choose from',$$(w,'[data-act="sel-toggle"]').length===6&&has(w,'#g-new-name'));
click(w,'[data-act="sel-save"]');
ok('it needs a name and at least one exercise, in plain words',/A group needs a name|Choose at least one exercise/.test(toastT(w))&&groups(w).length===1);
const mainIds=sec(w,'S3','main').map(r=>r.id);
click(w,'[data-act="sel-toggle"][data-row="'+mainIds[0]+'"]');click(w,'[data-act="sel-toggle"][data-row="'+mainIds[1]+'"]');
input(w,'#g-new-name','Main pair');click(w,'[data-act="sel-save"]');
ok('the chosen exercises become a group and stay linked here',groups(w).length===2&&groups(w).find(g=>g.name==='Main pair').rows.length===2&&sec(w,'S3','main').every(r=>r.group)&&/Part of Main pair/.test(sheetT(w)));
click(w,'[data-act="closesession"]');

// ===== delete =====
go(w,'groups');click(w,$$(w,'[data-act="group-open"]').find(b=>/Warm-up A/.test(b.textContent)));
click(w,'[data-act="g-delete"]');
ok('deleting asks for a second tap',groups(w).length===2&&/Tap again to delete/.test(sheetT(w)));
click(w,'[data-act="g-delete"]');
ok('the group goes and its exercises stay in the sessions, unlinked',groups(w).length===1&&sec(w,'S5','warmup').length===2&&sec(w,'S5','warmup').every(r=>!r.group)&&/Its exercises stay in your sessions/.test(toastT(w)));
click(w,'[data-act="undo"]');
ok('undo brings the group and its links back',groups(w).length===2&&sec(w,'S5','warmup').every(r=>r.group));

// ===== the week board and the load count are unchanged by linking =====
go(w,'plan');
ok('linked rows count like any other',$(w,'#sec-load .ta-bm-row[data-v="quads"] .ta-bm-sets').textContent==='21');
key(w,'Escape');
ok('no em dashes',!/\u2014/.test(txt(w)));
finish([w]);
