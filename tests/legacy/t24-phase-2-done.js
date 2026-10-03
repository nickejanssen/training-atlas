/* The spec's "done when" for Phase 2, one check per clause. */
const {boot,ok,$,$$,has,click,change,input,txt,sheetT,go,PP,DAY,handPlan,seedPlan,seedSession,finish}=require('./harness.js');
const D=w=>w.__ta.store.db;
const liveOf=(w,c)=>Object.values(D(w)[c]).filter(r=>!r.deleted);

// "from any screen you can reach the whole plan in one tap"
let w=boot(handPlan(),'today');
for(const r of ['atlas','plate:115','today','week','goals','groups','season-new','seasons','review','progress','baseline','settings','summary']){
 go(w,r);
 ok(r+': the whole plan is one tap away',has(w,'[data-nav="plan"]'));
}
ok('the Plan tab is on every one of them, phone or desktop',has(w,'.ta-nav [data-nav="plan"]')&&has(w,'.ta-header [data-nav="plan"]'));

// "goals and baseline are editable from the overview"
go(w,'plan');
ok('goals are editable from the overview',has(w,'#sec-season [data-nav="goals"]'));
ok('baseline is reachable from the overview',has(w,'#sec-baseline [data-nav="baseline"]'));
click(w,'#sec-baseline [data-nav="baseline"]');
ok('and a test can be started from there',has(w,'[data-act="t-open"]'));

// "Today opens straight into the day's session"
let t=boot(handPlan());
ok('with a saved plan the app opens on Today, on the day\'s session',$(t,'#app h1').textContent==='Strength A'&&has(t,'[data-act="startsession"][data-id="A"]'));

// "a warm-up group can be made once and added to seven sessions quickly"
const SIDS=['S1','S2','S3','S4','S5','S6','S7'];
let g=boot(seedPlan(SIDS.map((id,i)=>seedSession(id,'Session '+(i+1),'strength',{warmup:[['jrope','Jump rope',2,'45 s','Easy','30 s'],['legswing','Leg swings',1,'10 each way','Easy','']],main:[['goblet','Goblet squat',3,'8-12','Hard','90 s']]})),{0:['S1'],1:['S2'],2:['S3'],3:['S4'],4:['S5'],5:['S6'],6:['S7']}),'week');
let taps=0;const tap=(sel)=>{click(g,sel);taps++;};
tap('[data-act="opensession"][data-id="S1"]');tap('#sheet-root [data-act="s-select"]');
const wu=D(g).sessions.S1.sections.warmup.map(r=>r.id);
tap('[data-act="sel-toggle"][data-row="'+wu[0]+'"]');tap('[data-act="sel-toggle"][data-row="'+wu[1]+'"]');
input(g,'#g-new-name','Warm-up');tap('[data-act="sel-save"]');
tap('#sheet-root [data-act="g-edit"]');
SIDS.slice(1).forEach(id=>tap('[data-act="g-use"][data-id="'+id+'"]'));
const gid=liveOf(g,'groups')[0].id;
ok('a warm-up group made once is in seven sessions',SIDS.every(id=>D(g).sessions[id].sections.warmup.filter(r=>r.group&&r.group.id===gid).length===2));
ok('it took one name and twelve taps',taps===12);

// "an Atlas entry can be logged or added to the plan in one tap"
go(w,'plate:115');
click(w,'[data-act="entry-did"]');
ok('an Atlas entry is logged in one tap',liveOf(w,'activities').length===1);
go(w,'plate:116');const before=JSON.parse(w.localStorage.getItem('ta2-draft-plan')).length;
click(w,'#entry-add');
ok('and added to the plan in one tap',JSON.parse(w.localStorage.getItem('ta2-draft-plan')).length===before+1);

// "every non-Atlas surface uses the section component"
for(const r of ['today','plan','week','goals','groups','season-new','seasons','review','progress','baseline','settings']){
 go(w,r);ok(r+': uses the section component',$$(w,'#app .ta-section').length>=1&&!has(w,'.ta-rv-sec'));
}

// "the body map matches a hand count on a test plan"
let h=boot(handPlan(),'plan');
const HAND={quads:'3',calves:'6',glutes:'3',hamstrings:'4.5',shoulders:'7.5',chest:'4.5',triceps:'3','upper-back':'4.5',biceps:'5',lats:'4.5',abs:'3',forearms:'1','lower-back':'1.5'};
ok('the body map matches the hand count',Object.keys(HAND).every(m=>$(h,'#sec-load .ta-bm-row[data-v="'+m+'"] .ta-bm-sets').textContent===HAND[m])&&$$(h,'#sec-load .ta-bm-m.is-worked').length>0);

// "a deload week can be set in a block"
go(h,'week');click(h,'[data-act="board-week"][data-v="4"]');click(h,'[data-act="week-deload"]');
ok('a deload week can be set in a block',liveOf(h,'blocks')[0].weekKinds['4']==='deload');

// "a new season can be started without losing the old one"
go(h,'season-new');click(h,'[data-act="season-start"]');
ok('a new season can be started without losing the old one',liveOf(h,'seasons').length===2&&liveOf(h,'blocks').length===2&&Object.keys(PP(h).sessions).length===2);

// "there's a reason to open the app on days you don't plan"
let rd=boot(handPlan(),'today');rd.__shift+=DAY;rd.eval('render()');
ok('a rest day has something to do: log what you did, or look at the week',$(rd,'#app h1').textContent==='Rest day'&&has(rd,'[data-act="ql-open"]')&&has(rd,'#sec-today-week'));

// "the plan shows what it works from day one"
let d1=boot();require('./harness.js').makePlan(d1);go(d1,'plan');
ok('a brand new plan shows what it works before anything is logged',$$(d1,'#sec-load .ta-bm-row').length>0&&PP(d1).log.length===0);

finish([w,t,g,h,rd,d1]);
