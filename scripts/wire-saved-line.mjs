/* One-time edit (Task B7): the saved line with a time, flush when hidden, and reload when another tab saves.
   Every edit must match exactly once, or the script stops without writing. */
import fs from 'node:fs';
const once = (s, find, put, label) => { if (s.split(find).length !== 2) throw new Error('expected exactly one match for: ' + label); return s.replace(find, () => put); };

let boot = fs.readFileSync('src/storage/boot.js', 'utf8');
boot = once(boot, "    start(store, createLegacyLS(store, win, deps));\n",
  "    const ls = createLegacyLS(store, win, deps);\n    const reload = () => Promise.resolve(backend.load()).then(db => { if (db) { store.setDb(db); ls.invalidate(); } });\n    start(store, ls, reload);\n", 'start call');
boot += `
/* Tell other tabs when this one has saved, and call onOtherTabSaved when another one has. */
export function watchOtherTabs(win, store, onOtherTabSaved) {
  if (typeof win.BroadcastChannel !== 'function') return;
  const chan = new win.BroadcastChannel('training-atlas-store');
  let last = null;
  store.onChange(st => {
    if (st.saved && st.lastSavedAt && st.lastSavedAt !== last) { last = st.lastSavedAt; chan.postMessage({ type: 'saved', at: st.lastSavedAt }); }
  });
  chan.onmessage = e => { if (e && e.data && e.data.type === 'saved') onOtherTabSaved(); };
}
`;
fs.writeFileSync('src/storage/boot.js', boot);

let main = fs.readFileSync('src/main.js', 'utf8');
main = once(main, 'bootStorage(window, deps, (store, ls) => startApp(ls, store, deps));', 'bootStorage(window, deps, (store, ls, reload) => startApp(ls, store, deps, reload));', 'main start');
fs.writeFileSync('src/main.js', main);

let app = fs.readFileSync('src/legacy/app.js', 'utf8');
app = once(app, 'export function startApp(LS, store, deps){', 'export function startApp(LS, store, deps, reload){', 'startApp signature');
app = once(app, "import { newId } from '../storage/records.js';\n", "import { newId } from '../storage/records.js';\nimport { watchOtherTabs } from '../storage/boot.js';\n", 'imports');
const d0 = app.indexOf('function dataLinkHTML(){'), d1 = app.indexOf('function dataSheetHTML(){');
if (d0 < 0 || d1 < d0) throw new Error('dataLinkHTML not found');
app = app.slice(0, d0) + `function savedLineText(){
 var st=store.status();
 if(st.kind==='memory') return 'Not saved on this device. ';
 if(st.error) return 'Could not save just now. Your changes are kept while this page is open. ';
 var when=st.lastSavedAt?' Last saved '+new Date(st.lastSavedAt).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+'.':'';
 return 'Saved on this device.'+when+' ';
}
function dataLinkHTML(){
 return '<p class="ta-muted ta-body-sm" style="margin:36px 0 0;text-align:center"><span id="save-line">'+esc(savedLineText())+'</span><button class="ta-btn ta-btn--text" data-act="opendata">Back up or restore</button></p>';
}
` + app.slice(d1);
app = once(app, 'Your plan and sessions are saved on this device, in this browser. Clearing site data or switching browsers removes them, so keep a backup.',
  'Your plan and your logs are kept in this browser, on this device. Nothing is sent anywhere. Clearing site data removes it, and some phones clear it by themselves if the app is not opened for a while. Adding the app to your home screen and keeping a backup file are what protect it.', 'sheet copy');
app = once(app, "restoreGym();\nrender();\n", `restoreGym();
render();
store.onChange(function(){ var el=document.getElementById('save-line'); if(el){ var t=savedLineText(); if(el.textContent!==t) el.textContent=t; } });
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden') store.flush(); });
window.addEventListener('pagehide',function(){ store.flush(); });
watchOtherTabs(window,store,function(){ if(reload) reload().then(function(){ PLAN=loadPlan(); render(); }); });
`, 'startup tail');
fs.writeFileSync('src/legacy/app.js', app);
console.log('saved line, background flush, and other-tab reload wired');
