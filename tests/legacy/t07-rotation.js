/* Rotation mode: sessions as an ordered cycle, workouts per week, Next up, skip, and how the review scales the cycle. */
const {boot,ok,$,$$,has,click,txt,sheetT,toastT,go,dump,PP,KV,makePlan,finish}=require('./harness.js');
const edit=(w,fn)=>{const pp=PP(w);fn(pp);w.localStorage.setItem('ta2-practice-plan',JSON.stringify(pp));w.eval('render()');};
const RV=w=>JSON.parse(w.eval('JSON.stringify((function(){var r=reviewCompute(ppLoad());return {score:r.score,bal:r.parts[2].value,g:r.gauges.map(function(g){return g.v;})};})())'));
const order=w=>$$(w,'[data-act="rot-remove"]').map(b=>b.dataset.id);

let w=boot();makePlan(w);go(w,'week');
const [A,C,B]=[PP(w).days[0][0],PP(w).days[2][0],PP(w).days[4][0]];
ok('the board offers two modes, Fixed days first',$$(w,'[data-act="set-mode"]').map(b=>b.dataset.v).join()==='week,rotation'&&$(w,'[data-act="set-mode"][data-v="week"]').getAttribute('aria-pressed')==='true');
const daysBefore=JSON.stringify(PP(w).days);
click(w,'[data-act="set-mode"][data-v="rotation"]');
let pp=PP(w);
ok('switching to Rotation builds the cycle from the week, in day order',pp.mode==='rotation'&&pp.cycle.join()===[A,C,B].join()&&pp.cursor===0);
ok('workouts per week starts at the number of training days',pp.perWeek===3&&/Workouts per week/.test(txt(w)));
ok('switching deletes nothing: the fixed days stay underneath',JSON.stringify(pp.days)===daysBefore);
ok('the board becomes Your rotation, numbered, with the first marked Next up',/Your rotation/.test(txt(w))&&order(w).join()===[A,C,B].join()&&/1Strength ANext up/.test(txt(w))&&(txt(w).match(/Next up/g)||[]).length===1&&/Nothing spare/.test(txt(w)));
ok('rotation cards are not draggable and have no weekday',!has(w,'[data-drag-session]')&&!has(w,'.ta-day-row'));
// ===== workouts per week =====
click(w,'[data-act="pw-inc"]');ok('the stepper raises workouts per week',PP(w).perWeek===4);
for(let i=0;i<5;i++) click(w,'[data-act="pw-inc"]');
ok('it stops at 7',PP(w).perWeek===7&&$(w,'[data-act="pw-inc"]').disabled);
for(let i=0;i<9;i++) click(w,'[data-act="pw-dec"]');
ok('and at 1',PP(w).perWeek===1&&$(w,'[data-act="pw-dec"]').disabled);
click(w,'[data-act="pw-inc"]');click(w,'[data-act="pw-inc"]');
// ===== ordering =====
ok('the first card cannot move earlier and the last cannot move later',$(w,'[data-act="rot-up"][data-id="'+A+'"]').disabled&&$(w,'[data-act="rot-down"][data-id="'+B+'"]').disabled);
click(w,'[data-act="rot-down"][data-id="'+A+'"]');
ok('moving a session later reorders the cycle',PP(w).cycle.join()===[C,A,B].join());
ok('and Next up stays on the same session',PP(w).cursor===1&&/2Strength ANext up/.test(txt(w)));
click(w,'[data-act="rot-up"][data-id="'+A+'"]');ok('moving it earlier puts it back',PP(w).cycle.join()===[A,C,B].join()&&PP(w).cursor===0);
click(w,'[data-act="rot-remove"][data-id="'+C+'"]');
ok('Take out of the rotation moves a session to the spares, and keeps it',PP(w).cycle.join()===[A,B].join()&&!!PP(w).sessions[C]&&/Not in the rotation/.test(txt(w))&&has(w,'[data-act="rot-add"][data-id="'+C+'"]'));
go(w,'review');
ok('spare sessions are not counted in the review, and the review says one is not scheduled',/1 session is not scheduled/.test(txt(w))&&RV(w).g[0]===0);
go(w,'week');click(w,'[data-act="rot-add"][data-id="'+C+'"]');
ok('Add to the rotation puts it at the end',PP(w).cycle.join()===[A,B,C].join());
// ===== the sheet in rotation mode =====
click(w,'[data-act="opensession"][data-id="'+C+'"]');
ok('the sheet offers In the rotation or Not, in place of day chips',$$(w,'[data-act="s-rot"]').length===2&&!has(w,'[data-act="s-day"]')&&$(w,'[data-act="s-rot"][data-v="1"]').getAttribute('aria-pressed')==='true');
click(w,'[data-act="s-rot"][data-v="0"]');ok('the chip takes it out',PP(w).cycle.join()===[A,B].join());
click(w,'[data-act="s-rot"][data-v="1"]');ok('and puts it back',PP(w).cycle.join()===[A,B,C].join());
click(w,'#sheet-root [data-act="closesession"]');
click(w,'[data-act="addsession"]');click(w,'[data-act="newsess"][data-type="mobility"][data-how="empty"]');
const M=Object.keys(PP(w).sessions).filter(k=>[A,B,C].indexOf(k)<0)[0];
ok('a session added in rotation mode joins the rotation',PP(w).cycle.join()===[A,B,C,M].join());
click(w,'[data-act="s-del"]');click(w,'[data-act="s-del"]');
ok('deleting a session takes it out of the rotation',PP(w).cycle.join()===[A,B,C].join()&&!PP(w).sessions[M]);
// ===== Today in rotation =====
go(w,'today');
ok('Today says Rotation, not a weekday, and offers the next session',/Rotation, week 1 of 8/.test(txt(w))&&$(w,'[data-act="startsession"]').dataset.id===A&&$(w,'[data-act="startsession"]').dataset.day==='-1');
ok('the week strip becomes one block per workout this week',/0 of 3 workouts this week/.test(txt(w))&&!/MTWTFSS/.test(txt(w)));
click(w,'[data-act="rot-skip"]');
ok('Skip to the next session moves the marker on',PP(w).cursor===1&&$(w,'[data-act="startsession"]').dataset.id===B);
click(w,'[data-act="rot-skip"]');click(w,'[data-act="rot-skip"]');ok('skipping wraps around the cycle',PP(w).cursor===0);
click(w,'[data-act="startsession"]');click(w,'[data-act="gymdone"]');click(w,'[data-act="gymleave"]');click(w,'[data-act="gymfinish"]');
ok('finishing a session moves Next up to the one after it',PP(w).cursor===1&&PP(w).log[0].sessionId===A&&PP(w).log[0].dayIdx===-1);
go(w,'today');
ok('Today then offers the next session and counts this week’s workouts',$(w,'[data-act="startsession"]').dataset.id===B&&/1 of 3 workouts this week/.test(txt(w)));
// ===== the review scales the cycle by workouts per week =====
go(w,'review');
ok('the review lists the cycle and says how often you train',/Session 1Strength A/.test(txt(w))&&/Rotation, 3 workouts a week\. Sessions run in order on whatever days you train/.test(txt(w)));
const at3=RV(w);
edit(w,p=>{p.perWeek=6;});
const at6=RV(w);
ok('doubling workouts per week doubles the weekly totals',at6.g[1]===at3.g[1]*2&&at6.g[2]===at3.g[2]*2&&at6.g[0]===at3.g[0]*2);
edit(w,p=>{p.perWeek=3;p.sessions[A].int='hard';p.sessions[B].int='hard';});
ok('two hard sessions in a row are not flagged at three workouts a week',RV(w).bal===1&&!/Two hard sessions sit/.test(txt(w)));
edit(w,p=>{p.perWeek=4;});
ok('at four or more a week they are',RV(w).bal===0.75&&/Two hard sessions sit on neighboring days/.test(txt(w)));
go(w,'week');click(w,'[data-act="opensession"][data-id="'+A+'"]');
ok('and the session sheet notes it in rotation terms',/Another hard session is next to this one in the rotation\. With 4 workouts a week/.test(sheetT(w)));
click(w,'#sheet-root [data-act="closesession"]');
// ===== switching back =====
click(w,'[data-act="set-mode"][data-v="week"]');
ok('switching back to Fixed days restores the weekday board untouched',PP(w).mode==='week'&&JSON.stringify(PP(w).days)===daysBefore&&$$(w,'.ta-day-row').length===7);
edit(w,p=>{p.cycle=[B,A,C];});
click(w,'[data-act="set-mode"][data-v="rotation"]');
ok('switching to Rotation again keeps the order you set, it is not rebuilt',PP(w).cycle.join()===[B,A,C].join());
let r=boot(dump(w),'today');ok('the mode survives a reload',/Rotation, week 1 of 8/.test(txt(r)));
ok('no em dashes in rotation screens',!/\u2014/.test(txt(w)+txt(r)));
finish([w,r]);
