/* Today's rest day, and the quick log for training outside the plan. */
const {boot,ok,$,$$,has,click,input,key,txt,sheetT,toastT,go,DAY,handPlan,finish}=require('./harness.js');
const acts=w=>Object.values(w.__ta.store.db.activities).filter(a=>!a.deleted);

// ===== a session day =====
let w=boot(handPlan(),'today');
ok('on a session day Today opens straight into the session',$(w,'#app h1').textContent==='Strength A'&&has(w,'[data-act="startsession"][data-id="A"]'));
ok('and offers to log something else',has(w,'[data-act="ql-open"]')&&/Log something else you did/.test(txt(w)));
ok('with nothing logged there is no Also today section',!/Also today/.test(txt(w)));

// ===== a rest day =====
w.__shift+=DAY;w.eval('render()');
ok('on a day with nothing planned the title is Rest day',$(w,'#app h1').textContent==='Rest day');
ok('it names the next session and its day',/Nothing is planned for today\. Next: Thursday, Strength B\./.test(txt(w)));
ok('the next session can still be started from here',has(w,'[data-act="startsession"][data-id="B"][data-day="3"]')&&/Do Thursday.s session today/.test(txt(w)));
ok('the main action on a rest day is the quick log',/Log something you did/.test($(w,'.ta-panel [data-act="ql-open"]').textContent));
ok('no guilt and no streaks on a rest day',!/missed|streak|behind|should/i.test(txt(w)));

// ===== the quick log =====
click(w,'.ta-panel [data-act="ql-open"]');
ok('the sheet fades in when it opens',$(w,'#sheet-root .ta-sheet').classList.contains('ta-enter'));
ok('the sheet asks what, what kind, how long and how hard',/Log something you did/.test(sheetT(w))&&has(w,'#ql-name')&&$$(w,'[data-act="ql-type"]').length===6&&$$(w,'[data-act="ql-int"]').length===3&&has(w,'[data-act="ql-min-inc"]'));
ok('minutes start at 30 and moderate is preselected',$(w,'[data-ql="minutes"]').textContent==='30'&&$(w,'[data-act="ql-int"][aria-pressed="true"]').getAttribute('data-v')==='moderate');
ok('distance is not asked until the kind is cardio or skill',!has(w,'#ql-dist'));
click(w,'[data-act="ql-save"]');
ok('it will not save without a name, and says so',/Say what you did/.test(sheetT(w))&&acts(w).length===0&&has(w,'#ql-name'));
input(w,'#ql-name','Walk with the dog');
ok('typing a name clears the shown error',$(w,'#ql-err').textContent===''&&$(w,'#ql-name').value==='Walk with the dog');
click(w,'[data-act="ql-type"][data-v="cardio"]');
ok('tapping a chip does not replay the fade',!$(w,'#sheet-root .ta-sheet').classList.contains('ta-enter'));
ok('typing survives tapping a chip, and distance now shows',$(w,'#ql-name').value==='Walk with the dog'&&has(w,'#ql-dist'));
click(w,'[data-act="ql-min-inc"]');click(w,'[data-act="ql-min-inc"]');
ok('minutes move in fives',$(w,'[data-ql="minutes"]').textContent==='40');
ok('the minutes readout moves like a dial',$(w,'[data-ql="minutes"]').classList.contains('is-ticking'));
click(w,'[data-act="ql-int"][data-v="easy"]');input(w,'#ql-dist','3');
ok('the distance unit follows the units setting and can be switched',$(w,'[data-act="ql-unit"]').textContent==='mi');
click(w,'[data-act="ql-save"]');
const a=acts(w)[0];
ok('saving records the activity',acts(w).length===1&&a.name==='Walk with the dog'&&a.type==='cardio'&&a.minutes===40&&a.intensity==='easy'&&a.distance.value===3&&a.distance.unit==='mi'&&a.plate===null);
ok('the sheet closes and Today lists it',!has(w,'#ql-name')&&/Also today/.test(txt(w))&&/Walk with the dog/.test(txt(w))&&/Cardio · 40 min · easy · 3 mi/.test(txt(w)));
ok('This week says what was done outside the plan',/Outside the plan this week: Walk with the dog on Tuesday/.test(txt(w)));
go(w,'plan');click(w,'#sec-load [data-act="map-mode"][data-v="done"]');
ok('it feeds this week\'s endurance',/40 min easy/.test($(w,'#sec-load').textContent)&&/3 mi/.test($(w,'#sec-load').textContent));

// ===== change and remove =====
go(w,'today');click(w,'[data-act="ql-edit"]');
ok('an activity reopens with its values',$(w,'#ql-name').value==='Walk with the dog'&&$(w,'[data-act="ql-int"][aria-pressed="true"]').getAttribute('data-v')==='easy'&&$(w,'[data-ql="minutes"]').textContent==='40'&&$(w,'#ql-dist').value==='3');
click(w,'[data-act="ql-int"][data-v="hard"]');click(w,'[data-act="ql-save"]');
ok('and can be changed without making a second one',acts(w).length===1&&acts(w)[0].intensity==='hard');
click(w,'[data-act="ql-open"]');key(w,'Escape');
ok('Escape closes the sheet',!has(w,'#ql-name'));
click(w,'[data-act="act-remove"]');
ok('an activity can be removed',acts(w).length===0&&!/Also today/.test(txt(w)));
ok('removed activities are kept as deleted records',Object.values(w.__ta.store.db.activities).length===1);
ok('the Removed message offers Undo',/Removed\./.test(toastT(w))&&has(w,'#toast-root [data-toast-undo]'));
click(w,'#toast-root [data-toast-undo]');
ok('Undo brings the activity back, and says so',acts(w).length===1&&/Also today/.test(txt(w))&&/Back\./.test(toastT(w))&&!has(w,'#toast-root [data-toast-undo]'));
click(w,'[data-act="act-remove"]');
ok('it can be removed again',acts(w).length===0);

// ===== a rotation has no rest day =====
let r=boot(handPlan(),'week');click(r,'[data-act="set-mode"][data-v="rotation"]');r.__shift+=DAY;go(r,'today');
ok('a rotation always shows the next session',$(r,'#app h1').textContent!=='Rest day'&&has(r,'[data-act="startsession"]')&&has(r,'[data-act="ql-open"]'));

// ===== backups carry activities =====
go(w,'today');click(w,'[data-act="ql-open"]');input(w,'#ql-name','Climbing');click(w,'[data-act="ql-type"][data-v="skill"]');click(w,'[data-act="ql-save"]');
click(w,'[data-act="opendata"]');click(w,'[data-act="export-copy"]');
const B=JSON.parse($(w,'#backup-text').value);
ok('a backup carries activities',Object.values(B.db.activities).some(x=>x.name==='Climbing'));

// ===== a day that gets done is pressed in, once =====
let s=boot(handPlan(),'today');click(s,'[data-act="startsession"]');
while(!/That is the session/.test(txt(s))) click(s,'[data-act="gymdone"]');
click(s,'[data-act="gymfinish"]');go(s,'today');
ok('the day just finished is pressed in on the week strip',$$(s,'.ta-daycell.is-pressing').length===1&&$$(s,'.ta-daycell.is-done').length===1);
s.eval('render()');
ok('and only the first time it is shown',$$(s,'.ta-daycell.is-pressing').length===0&&$$(s,'.ta-daycell.is-done').length===1);
ok('the stylesheet turns the motion off for people who ask for less',/prefers-reduced-motion:\s*reduce\)\{[^}]*\.is-ticking/.test(s.document.querySelector('style').textContent.replace(/\s+/g,' ').replace(/\) \{/g,'){')));

ok('no em dashes on Today or in the sheet',!/\u2014/.test(txt(w)+sheetT(w)+txt(r)));
finish([w,r,s]);
