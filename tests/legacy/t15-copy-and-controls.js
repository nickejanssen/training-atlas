/* Voice and control rules across every screen: no em dashes, no hype words, every button named. */
const {boot,ok,$$,click,txt,sheetT,go,makePlan,finish}=require('./harness.js');
const ROUTES=['atlas','plate:001','start','plan','week','today','review','progress','baseline','test:pushups','settings','summary'];
let w=boot();makePlan(w);
const pages={};
for(const r of ROUTES){go(w,r);pages[r]=txt(w)+' '+sheetT(w);}
go(w,'today');click(w,'[data-act="opendata"]');pages['data sheet']=sheetT(w);click(w,'[data-act="closedata"]');
go(w,'week');click(w,'[data-act="opensession"]');pages['session sheet']=sheetT(w);
for(const r of Object.keys(pages)){
 ok(r+': no em dash',!/\u2014/.test(pages[r]));
 ok(r+': no hype or guilt words',!/streak|crush|smash|beast|you missed|falling behind/i.test(pages[r]));
 ok(r+': no emoji',!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u.test(pages[r].replace(/[☽☀]/g,'')));
}
for(const r of ROUTES){go(w,r);ok(r+': every button has text or a label',$$(w,'button').every(b=>b.textContent.trim()||b.getAttribute('aria-label')));}
finish([w]);
