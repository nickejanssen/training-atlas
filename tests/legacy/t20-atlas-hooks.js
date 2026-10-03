/* From any Atlas entry: add to plan, add to a session, or log as done, each in one tap. */
const {boot,ok,$,$$,has,click,txt,sheetT,toastT,go,PP,PLANNOS,handPlan,finish}=require('./harness.js');
const acts=w=>Object.values(w.__ta.store.db.activities).filter(a=>!a.deleted);
const plates=(w,id)=>w.__ta.store.db.sessions[id].plates||[];
const NO='115';

// ===== without a saved plan the entry is as it was =====
let n=boot(null,'plate:'+NO);
ok('without a saved plan there are no session or log actions',!has(n,'[data-act="entry-session"]')&&!has(n,'[data-act="entry-did"]')&&has(n,'#entry-add'));

// ===== with a saved plan =====
let w=boot(handPlan(),'plate:'+NO);
const name=w.eval('byNo["'+NO+'"].name');
ok('an entry offers all three actions',has(w,'#entry-add')&&has(w,'[data-act="entry-session"]')&&has(w,'[data-act="entry-did"]'));
ok('the log button says what it does',/Log it for today/.test($(w,'[data-act="entry-did"]').textContent));
ok('both new actions are full-size buttons with words',$$(w,'.ta-entry-hooks .ta-btn').every(b=>b.textContent.trim().length>3));

// add to a session
click(w,'[data-act="entry-session"]');
ok('one tap adds the plate to the next session',plates(w,'A').includes(NO)&&/Added to Strength A/.test(toastT(w)));
ok('and to the plan, if it was not there',PLANNOS(w).includes(NO)&&/Remove from plan/.test($(w,'#entry-add').textContent));
ok('it then shows every session so it can be moved',$$(w,'[data-act="entry-session-toggle"]').length===2&&$(w,'[data-act="entry-session-toggle"][data-id="A"]').getAttribute('aria-pressed')==='true'&&$(w,'[data-act="entry-session-toggle"][data-id="B"]').getAttribute('aria-pressed')==='false');
click(w,'[data-act="entry-session-toggle"][data-id="B"]');click(w,'[data-act="entry-session-toggle"][data-id="A"]');
ok('a session can be switched on and off',plates(w,'B').includes(NO)&&!plates(w,'A').includes(NO));
go(w,'week');
ok('the plate shows on that session\'s card',new RegExp(NO).test($(w,'[data-act="opensession"][data-id="B"]').textContent)&&!new RegExp(NO).test($(w,'[data-act="opensession"][data-id="A"]').textContent));
click(w,'[data-act="undo"]');
ok('each change is one undo step',plates(w,'A').includes(NO)&&plates(w,'B').includes(NO));

// Log it for today
go(w,'plate:'+NO);click(w,'[data-act="entry-did"]');
ok('one tap logs it for today, named after the plate',acts(w).length===1&&acts(w)[0].plate===NO&&acts(w)[0].name===name&&acts(w)[0].minutes===null&&/Logged for today/.test(toastT(w)));
ok('with a way to add details or undo',has(w,'.ta-entry-hooks [data-act="ql-edit"]')&&has(w,'.ta-entry-hooks [data-act="act-remove"]'));
click(w,'.ta-entry-hooks [data-act="ql-edit"]');
ok('Add details opens the quick log with the name filled in',/Change what you logged/.test(sheetT(w))&&$(w,'#ql-name').value===name);
click(w,'[data-act="ql-close"]');
go(w,'today');
ok('Today lists it',/Also today/.test(txt(w))&&new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(txt(w)));
go(w,'plate:'+NO);click(w,'.ta-entry-hooks [data-act="act-remove"]');
ok('undo removes it',acts(w).length===0&&!has(w,'.ta-entry-hooks [data-act="ql-edit"]'));
ok('and does not offer a second Undo',!has(w,'#toast-root [data-toast-undo]'));

// another entry starts clean
go(w,'plate:204');
ok('another entry does not carry the last one\'s state',!has(w,'[data-act="entry-session-toggle"]')&&!has(w,'.ta-entry-hooks [data-act="ql-edit"]'));

ok('no em dashes on the entry',!/\u2014/.test(txt(w)+txt(n)));
finish([n,w]);
