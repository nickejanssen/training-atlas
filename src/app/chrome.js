import { ctx, S } from './context.js';
import { storageOK } from './data-access.js';

export function storageBannerHTML(){
 if(storageOK()) return '';
 return '<div class="ta-panel" style="border-color:var(--danger);margin-bottom:16px" role="alert"><strong style="display:block;margin-bottom:4px">This device or browser will not save your plan.</strong><span class="ta-body-sm ta-muted">Everything you add here will be gone if you reload or close this page. If you downloaded this file, open it directly in a normal browser tab rather than a preview window, then try again.</span></div>';
}
export function storageBannerGymHTML(){
 if(storageOK()) return '';
 return '<div style="border:1px solid var(--gym-accent);border-radius:8px;padding:10px 12px;margin-bottom:16px" role="alert"><strong style="display:block;margin-bottom:2px;font-size:13px">Not saving on this device.</strong><span style="font-size:12px;color:var(--gym-muted)">Your set will not be remembered if this page reloads.</span></div>';
}

/* ===== Theme ===== */
export function setTheme(t){ document.documentElement.setAttribute('data-theme',t); try{ctx.LS.setItem('ta2-theme',t);}catch(e){} }
export function currentTheme(){ return document.documentElement.getAttribute('data-theme')||'light'; }
export function headerHTML(){
 return '<header class="ta-header ta-desktop-only"><span class="ta-display" style="font-size:20px">Training Atlas</span>'+
  '<nav><a data-nav="atlas" aria-current="'+(S.current.view==='atlas'?'page':'false')+'">Atlas</a>'+
  '<a data-nav="plan" aria-current="'+((S.current.view==='plan'||S.current.view==='week'||S.current.view==='review')?'page':'false')+'">Plan</a>'+
  '<a data-nav="today" aria-current="'+((S.current.view==='today'||S.current.view==='summary'||S.current.view==='progress'||S.current.view==='baseline'||S.current.view==='test')?'page':'false')+'">Today</a><a data-nav="settings" aria-current="'+(S.current.view==='settings'?'page':'false')+'">Settings</a></nav>'+
  '<button class="ta-theme-toggle" data-act="theme" aria-label="Switch theme">'+(currentTheme()==='dark'?'\u2600':'\u263D')+'</button></header>';
}
export function navHTML(){
 if(S.current.view==='gym'||(S.current.view==='test'&&S.testFull)) return '';
 return '<nav class="ta-nav"><a data-nav="atlas" aria-current="'+(S.current.view==='atlas'?'page':'false')+'">Atlas</a>'+
  '<a data-nav="plan" aria-current="'+((S.current.view==='plan'||S.current.view==='week'||S.current.view==='review')?'page':'false')+'">Plan</a>'+
  '<a data-nav="today" aria-current="'+((S.current.view==='today'||S.current.view==='summary'||S.current.view==='progress'||S.current.view==='baseline'||S.current.view==='test')?'page':'false')+'">Today</a></nav>';
}
