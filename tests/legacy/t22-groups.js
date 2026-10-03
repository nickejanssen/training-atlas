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
const clearToasts=()=>{$(w,'#toast-root').innerHTML='';};
// a name that is refused, and a group with nothing in it yet
change(w,'#sheet-root [data-g="name"]','   ');
ok('an empty name is refused in plain words and the box gets the old name back',/A group needs a name\./.test(toastT(w))&&$(w,'#sheet-root [data-g="name"]').value==='New group'&&groups(w)[0].name==='New group');
ok('an empty group cannot be put in a session yet, and says why',$$(w,'[data-act="g-use"]').length===7&&$$(w,'[data-act="g-use"]').every(b=>b.disabled&&b.getAttribute('aria-disabled')==='true')&&/Add an exercise first, then choose where it is used\./.test(sheetT(w)));
click(w,'[data-act="g-use"][data-id="S1"]');
ok('tapping a session does nothing while the group is empty',SIDS.every(id=>sec(w,id,'warmup').length===0));
click(w,'#sheet-root [data-act="pickex"]');key(w,'Escape');
ok('Escape in the picker goes back to the group',/Goes into/.test(sheetT(w))&&has(w,'#sheet-root [data-g="name"]'));
click(w,'[data-act="g-delete"]');key(w,'Escape');
ok('Escape in the group editor closes it',$(w,'#sheet-root').textContent==='');
go(w,'week');click(w,'[data-act="opensession"][data-id="S1"]');
ok('the next sheet is the session, not the group',$(w,'#sheet-root .ta-sheet').getAttribute('aria-label')==='Session'&&/Delete session/.test(sheetT(w))&&!/Tap again/.test(sheetT(w)));
click(w,'#sheet-root [data-act="pickgroup"][data-sec="cool"]');clearToasts();
click(w,'[data-act="g-add-here"]');
ok('an empty group is not added to a session, and it says why',/That group has no exercises yet\./.test(toastT(w))&&sec(w,'S1','cool').length===0&&has(w,'[data-act="g-add-here"]'));
key(w,'Escape');
ok('Escape in the group list goes back to the session',/Changes apply to/.test(sheetT(w)));
click(w,'#sheet-root [data-act="s-select"]');click(w,'[data-act="sel-toggle"]');input(w,'#g-new-name','Half typed');key(w,'Escape');
ok('Escape in Save exercises as a group goes back to the session',/Changes apply to/.test(sheetT(w))&&groups(w).length===1);
click(w,'#sheet-root [data-act="s-select"]');
ok('what was ticked before does not carry over',$$(w,'[data-act="sel-toggle"][aria-pressed="true"]').length===0&&$(w,'#g-new-name').value==='');
key(w,'Escape');key(w,'Escape');clearToasts();
go(w,'groups');click(w,'[data-act="undo"]');
ok('none of that took an undo step: one Undo takes back the new group',groups(w).length===0&&$(w,'#app [data-act="undo"]').disabled);
click(w,'[data-act="group-new"]');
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

// ===== moving a linked row in one session detaches that copy =====
const order=id=>sec(w,id,'warmup').map(r=>r.name).join();
go(w,'week');click(w,'[data-act="opensession"][data-id="S4"]');clearToasts();
click(w,'#sheet-root [data-act="itemdown"][data-item="'+sec(w,'S4','warmup')[0].id+'"]');
ok('moving a linked row detaches that session\'s copy first, and says so',order('S4')==='Jump rope,Leg swings'&&sec(w,'S4','warmup').every(r=>!r.group)&&/Detached from Warm-up A, so only this session changed\./.test(toastT(w))&&order('S5')==='Leg swings,Jump rope');
click(w,'[data-act="closesession"]');click(w,'[data-act="undo"]');
ok('and Undo puts the order and the links back in one step',order('S4')==='Leg swings,Jump rope'&&sec(w,'S4','warmup').every(r=>r.group&&r.group.id===G().id));
click(w,'[data-act="opensession"][data-id="S4"]');click(w,'#sheet-root [data-act="itemdown"][data-item="'+sec(w,'S4','warmup')[0].id+'"]');click(w,'[data-act="closesession"]');
go(w,'groups');click(w,'[data-act="group-open"]');
click(w,'#sheet-root [data-act="rx-rest-inc"][data-row="'+G().rows[0].id+'"]');
click(w,'[data-act="closesession"]');
ok('a later change to the group leaves the moved copy alone',order('S4')==='Jump rope,Leg swings'&&sec(w,'S4','warmup').every(r=>!r.group)&&order('S5')==='Leg swings,Jump rope'&&G().rows[0].rest&&G().rows[0].rest.sec===15&&sec(w,'S5','warmup')[0].rest&&sec(w,'S5','warmup')[0].rest.sec===15&&sec(w,'S4','warmup')[1].rest===null);
clearToasts();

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
key(w,'Escape');click(w,$$(w,'[data-act="group-open"]').find(b=>/Warm-up A/.test(b.textContent)));
ok('a first tap on Delete is forgotten once the editor closes',/Delete group/.test(sheetT(w))&&!/Tap again/.test(sheetT(w))&&groups(w).length===2);
click(w,'[data-act="g-delete"]');
click(w,'[data-act="g-delete"]');
ok('the group goes and its exercises stay in the sessions, unlinked',groups(w).length===1&&sec(w,'S5','warmup').length===2&&sec(w,'S5','warmup').every(r=>!r.group)&&/Its exercises stay in your sessions/.test(toastT(w)));
click(w,'[data-act="undo"]');
ok('undo brings the group and its links back',groups(w).length===2&&sec(w,'S5','warmup').every(r=>r.group));

// ===== the week board and the load count are unchanged by linking =====
go(w,'plan');
ok('linked rows count like any other',$(w,'#sec-load .ta-bm-row[data-v="quads"] .ta-bm-sets').textContent==='21');
key(w,'Escape');
ok('no em dashes',!/\u2014/.test(txt(w)));

// ===== an edit in gym mode follows the same rule as the sheet =====
{
 const D=z=>z.__ta.store.db, two=['S1','S2'];
 const gw=boot(seedPlan(two.map((id,i)=>seedSession(id,'Session '+(i+1),'strength',{warmup:[['jrope','Jump rope',2,'45 s','Easy','30 s'],['legswing','Leg swings',1,'10','Easy','']],main:[['goblet','Goblet squat',3,'8-12','Hard','90 s']]})),{0:['S1'],1:['S2']}),'week');
 click(gw,'[data-act="opensession"][data-id="S1"]');click(gw,'#sheet-root [data-act="s-select"]');
 D(gw).sessions.S1.sections.warmup.forEach(r=>click(gw,'[data-act="sel-toggle"][data-row="'+r.id+'"]'));input(gw,'#g-new-name','Warm-up');click(gw,'[data-act="sel-save"]');click(gw,'[data-act="closesession"]');
 click(gw,'[data-act="opensession"][data-id="S2"]');click(gw,'#sheet-root [data-act="pickgroup"][data-sec="warmup"]');click(gw,'[data-act="g-add-here"]');click(gw,'[data-act="closesession"]');
 const gg=Object.values(D(gw).groups).find(g=>!g.deleted),s2rope=()=>D(gw).sessions.S2.sections.warmup.find(r=>r.group&&r.name==='Jump rope');
 const shareNote=/Part of Warm-up\. A change here changes every session that uses it\./;
 go(gw,'today');click(gw,'[data-act="startsession"][data-id="S1"]');click(gw,'[data-act="gymedit"]');
 ok('editing a linked row in gym mode says the change reaches every session that uses its group',shareNote.test(gw.document.getElementById('app').textContent));
 click(gw,'[data-act="gymedit"]');click(gw,'[data-act="gymleave"]');click(gw,'[data-act="gymdiscard"]');
 go(gw,'today');click(gw,'[data-act="startsession"][data-id="S1"]');click(gw,'[data-act="gymedit"]');input(gw,'#gym-sets','5');click(gw,'[data-act="gymedit"]');
 click(gw,'[data-act="gymleave"]');click(gw,'[data-act="gymdiscard"]');
 ok('a gym edit to a linked row changes the group, and so the other sessions that use it',D(gw).sessions.S1.sections.warmup[0].sets===5&&D(gw).groups[gg.id].rows[0].sets===5&&s2rope().sets===5);
 go(gw,'groups');click(gw,'[data-act="group-open"][data-id="'+gg.id+'"]');click(gw,'[data-act="rx-sets-inc"][data-row="'+D(gw).groups[gg.id].rows[1].id+'"]');click(gw,'[data-act="closesession"]');
 ok('a gym edit to a linked row is not undone by a later group edit',D(gw).sessions.S1.sections.warmup[0].sets===5&&s2rope().sets===5);
 const s1rows=()=>D(gw).sessions.S1.sections.warmup;
 go(gw,'week');click(gw,'[data-act="opensession"][data-id="S1"]');click(gw,'#sheet-root [data-act="g-detach"]');click(gw,'[data-act="closesession"]');
 go(gw,'today');click(gw,'[data-act="startsession"][data-id="S1"]');click(gw,'[data-act="gymedit"]');
 ok('editing a row that is not linked says nothing about groups',s1rows().every(r=>!r.group)&&has(gw,'#gym-sets')&&!/Part of/.test(gw.document.getElementById('app').textContent));
 click(gw,'[data-act="gymedit"]');click(gw,'[data-act="gymleave"]');click(gw,'[data-act="gymdiscard"]');
 ok('no runtime errors in gym mode with a group',gw.__errs.length===0);
}
finish([w]);
