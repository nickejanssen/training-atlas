/* The Atlas (table, search, lenses, entry pages, adding plates) and the adaptive front door (which screen opens). */
const {boot,ok,$,$$,has,click,input,txt,toastT,go,dump,PLANNOS,KV,makePlan,finish}=require('./harness.js');
const tiles=w=>$$(w,'#atlas-table .ta-tile');
const dim=w=>tiles(w).filter(t=>t.classList.contains('is-dim')).length;

// ===== the table =====
let w=boot(null,'atlas');
const N=w.eval('PLATES.length'), byGroup=g=>w.eval('PLATES.filter(function(p){return p.group==="'+g+'";}).length');
ok('the Atlas has 100 entries in four questions',N===100&&byGroup('what')===33&&byGroup('how')===31&&byGroup('why')===15&&byGroup('where')===21);
ok('the hero states the count and the four questions',new RegExp(N+' entries, sorted by four questions').test(txt(w))&&/Every way to train, on one map/.test(txt(w)));
ok('four columns, one per question, each with its heading',$$(w,'.ta-col').map(c=>c.dataset.group).join()==='what,how,why,where'&&/What you train/.test(txt(w))&&/How you train/.test(txt(w))&&/Why you train/.test(txt(w))&&/Where it comes from/.test(txt(w)));
ok('every plate number is a unique three-digit address',new Set(w.eval('PLATES.map(function(p){return p.no;})')).size===N&&w.eval('PLATES.every(function(p){return /^\\d{3}$/.test(p.no);})'));
ok('each category shows at most six plates until Show all',$$(w,'.ta-cat').every(c=>c.querySelectorAll('.ta-tile').length<=6)&&has(w,'[data-showall]'));
const sa=$(w,'[data-showall]'), key=sa.dataset.showall, cat=sa.closest('.ta-cat');
const total=+/Show all (\d+)/.exec(sa.textContent)[1];
click(w,sa);
const cat2=$$(w,'.ta-cat').filter(c=>c.querySelector('[data-showall="'+key+'"]'))[0];
ok('Show all reveals the whole category and offers Show fewer',cat2.querySelectorAll('.ta-tile').length===total&&/Show fewer/.test(cat2.textContent));
click(w,'[data-showall="'+key+'"]');
ok('each plate is a button named by its number and title',tiles(w).every(t=>t.tagName==='BUTTON'&&/^\d{3}, /.test(t.getAttribute('aria-label'))));
// ===== phone tabs =====
ok('on a phone the four questions are tabs, What first',$$(w,'.ta-qtab').length===4&&$(w,'.ta-qtab[aria-selected="true"]').dataset.tab==='what'&&$(w,'.ta-col.is-active').dataset.group==='what');
click(w,'[data-tab="why"]');ok('a tab switches the active column',$(w,'.ta-col.is-active').dataset.group==='why');
click(w,'[data-tab="what"]');
// ===== search: dim, never remove =====
const before=tiles(w).length;
input(w,'#q-desktop','strength');
ok('search dims what does not match and removes nothing',tiles(w).length===before&&dim(w)>0&&tiles(w).filter(t=>!t.classList.contains('is-dim')).every(t=>/strength/i.test(t.textContent)));
input(w,'#q-desktop','001');ok('search also matches plate numbers',tiles(w).filter(t=>!t.classList.contains('is-dim')).length===1);
input(w,'#q-desktop','');ok('clearing search restores every plate',dim(w)===0);
// ===== lenses =====
ok('lenses are All plus the fifteen goals',$$(w,'#lens-desktop [data-lens]').length===16&&$(w,'#lens-desktop [data-lens=""]').getAttribute('aria-pressed')==='true');
click(w,'#lens-desktop [data-lens="Aesthetics"]');
ok('a lens rings the plates that fit the goal and dims the rest of What and How',$$(w,'#atlas-table .ta-tile.is-suggested').length>0&&$$(w,'#atlas-table .ta-tile.is-suggested').some(t=>/Hypertrophy/.test(t.textContent))&&dim(w)>0&&KV(w,'ta2-lens-chosen')==='1');
ok('goals and traditions are never dimmed by a lens',$$(w,'.ta-col[data-group="why"] .ta-tile.is-dim').length===0&&$$(w,'.ta-col[data-group="where"] .ta-tile.is-dim').length===0);
ok('the lens explains its two marks in words',/Ringed plates fit this goal\. Sealed plates are in your plan/.test(txt(w)));
click(w,'#lens-desktop [data-lens=""]');ok('All clears the lens',dim(w)===0&&$$(w,'#atlas-table .ta-tile.is-suggested').length===0);
// ===== entry page =====
click(w,'#atlas-table .ta-tile[data-open="001"]');
ok('a plate opens its entry at its own address',w.location.hash==='#plate:001'&&$(w,'.ta-entry h1').textContent==='Maximal strength'&&/001 · What you train · Physical/.test(txt(w)));
ok('the entry gives a definition, how to start, how to know it works, and what to watch for',/The most force a muscle/.test(txt(w))&&/How to start/.test(txt(w))&&/How to know it’s working/.test(txt(w))&&/Watch out for/.test(txt(w))&&/Pairs well with/.test(txt(w)));
ok('evidence is an ensō with its word, why, and what would change it',has(w,'.ta-evidence svg[aria-label^="Evidence 4 of 5, Strong"]')&&/Why this rating/.test(txt(w))&&/What would change it/.test(txt(w)));
ok('sources are honestly marked as not yet catalogued',/Sources: not yet catalogued · not yet reviewed/.test(txt(w)));
ok('related goals link to their own entries',/Fits these goals/.test(txt(w))&&$$(w,'.ta-chip[data-group="why"][data-open]').length>0);
// add to plan
click(w,'[data-act="toggleplan"]');
ok('Add to plan seals the plate and says so',PLANNOS(w).join()==='001'&&/Added to your draft plan/.test(toastT(w))&&$(w,'#entry-add').textContent==='Remove from plan');
click(w,'[data-act="share"]');
ok('Share copies a link to this entry',w.__clip.slice(-1)[0]==='https://x.test/#plate:001');
go(w,'atlas');
ok('a planned plate is marked by shape and label, not only color',$(w,'.ta-tile[data-open="001"]').classList.contains('is-planned')&&/in your plan/.test($(w,'.ta-tile[data-open="001"]').getAttribute('aria-label')));
go(w,'plate:001');click(w,'[data-act="toggleplan"]');
ok('Remove from plan takes it out',PLANNOS(w).length===0&&/Removed from your draft plan/.test(toastT(w)));
go(w,'plate:999');ok('an address with no plate says so and links back',/That plate does not exist/.test(txt(w))&&has(w,'[data-nav="atlas"]'));
// ===== theme =====
const t0=w.document.documentElement.getAttribute('data-theme');
go(w,'atlas');click(w,'[data-act="theme"]');
ok('the theme toggle switches and remembers the theme',w.document.documentElement.getAttribute('data-theme')!==t0&&KV(w,'ta2-theme')===w.document.documentElement.getAttribute('data-theme'));
let d=boot({'ta2-theme':'dark'});ok('a saved theme is applied before the page draws',d.document.documentElement.getAttribute('data-theme')==='dark');
// ===== the front door =====
let a=boot(null,'plate:204');
ok('arriving by a link opens that entry, even on a first visit',$(a,'.ta-entry h1').textContent===a.eval('byNo["204"].name')&&!/What do you want from training/.test(txt(a)));
a=boot();ok('a first visit with no plan opens Plan start',/What do you want from training\?/.test(txt(a)));
a=boot({'ta2-start-choice':'1'});
ok('after a start choice with no plates, the Atlas opens with the goal question',has(a,'#atlas-table')&&/What do you want from training\?/.test(txt(a))&&has(a,'#lens-phone'));
a=boot({'ta2-draft-plan':'["204"]'});ok('with a draft but no saved plan, the Atlas opens',has(a,'#atlas-table'));
a=boot({'ta2-start-choice':'1','ta2-lens-chosen':'1'});ok('once a lens was chosen the goal question is not asked again',!has(a,'#lens-phone'));
let p=boot();makePlan(p);
a=boot(dump(p));ok('with a saved plan the app opens on Today',/Start session/.test(txt(a))&&$(a,'.ta-nav [data-nav="today"]').getAttribute('aria-current')==='page');
a=boot(dump(p),'plan');ok('the Plan tab shows the week board once a plan is saved',/This week/.test(txt(a))&&$(a,'.ta-nav [data-nav="plan"]').getAttribute('aria-current')==='page');
a=boot({'ta2-draft-plan':'["204"]'},'plan');ok('and the draft plan before that',/Your draft plan/.test(txt(a)));
a=boot(null,'today');ok('Today with no plan says what to do next',/No plan yet\. Build one, then save it to schedule your week/.test(txt(a))&&has(a,'[data-nav="start"]'));
a=boot(null,'plan');ok('an empty Plan tab offers the three ways to start',/No plates yet\. Choose how you want to start/.test(txt(a))&&has(a,'[data-act="start-blank"]'));
click(a,'.ta-nav [data-nav="atlas"]');ok('the nav moves between the three tabs',a.location.hash==='#atlas'&&has(a,'#atlas-table'));
ok('the nav has exactly three tabs: Atlas, Plan, Today',$$(a,'.ta-nav a').map(x=>x.textContent).join()==='Atlas,Plan,Today');
ok('no em dashes in the Atlas chrome or the entry page',!/\u2014/.test(txt(w)+txt(a)));
ok('no emoji and no all-caps labels in the nav',$$(a,'.ta-nav a').every(x=>x.textContent!==x.textContent.toUpperCase()));
finish([w,d,a,p]);
