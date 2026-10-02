/* Voice and control rules across every screen: no em dashes, no hype words, every button named. */
const {boot,ok,$$,click,txt,sheetT,go,makePlan,finish}=require('./harness.js');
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
for(const r of Object.keys(pages)){
 ok(r+': no em dash',!/\u2014/.test(pages[r]));
 ok(r+': no hype or guilt words',!/streak|crush|smash|beast|you missed|falling behind/i.test(pages[r]));
 ok(r+': no emoji',!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u.test(pages[r].replace(/[☽☀]/g,'')));
}
for(const r of ROUTES){go(w,r);ok(r+': every button has text or a label',$$(w,'button').every(b=>b.textContent.trim()||b.getAttribute('aria-label')));}
finish([w]);
