import { settingsHTML } from './settings-page.js';
import { S } from './context.js';
import { baselinePageHTML, clearT, initTest, safetySheetHTML, testViewHTML } from './baseline-tests.js';
import { planRouteHTML, weekRouteHTML } from './block-review.js';
import { headerHTML, navHTML, storageBannerHTML } from './chrome.js';
import { hasChosenLens, hasStartChoice, isCommitted } from './data-access.js';
import { dataLinkHTML, dataSheetHTML } from './data-sheet.js';
import { planGateHTML } from './draft-plan.js';
import { goalsHTML } from './goals-page.js';
import { groupsHTML } from './groups-page.js';
import { seasonNewHTML, seasonsHTML } from './seasons-page.js';
import { markTicks, readTicks } from './feel.js';
import { gym, gymHTML, releaseWake, summaryHTML } from './gym.js';
import { startChoiceHTML } from './plan-start.js';
import { mSheet, measureSheetHTML, progressHTML } from './progress-page.js';
import { logSheet, quickLogHTML } from './quick-log.js';
import { reviewHTML } from './review-page.js';
import { sessionSheetHTML, sheet } from './session-sheet.js';
import { todayHTML } from './today.js';
import { atlasHomeHTML } from '../atlas/atlas-home.js';
import { entryHTML } from '../atlas/entry.js';

export function route(){
 var hash=location.hash.replace('#','');
 if(hash && hash.indexOf('plate:')===0){
  return {view:'entry',no:hash.slice(6)};
 }
 if(hash && hash.indexOf('gym:')===0 && gym.sid){
  return {view:'gym'};
 }
 if(hash==='today') return {view:'today'};
 if(hash==='review') return {view:'review'};
 if(hash==='summary') return {view:'summary'};
 if(hash==='progress') return {view:'progress'};
 if(hash==='settings') return {view:'settings'};
 if(hash==='baseline') return {view:'baseline'};
 if(hash&&hash.indexOf('test:')===0){ var tid=hash.slice(5); if(S.tRun.id!==tid) initTest(tid); return {view:'test'}; }
 if(hash==='plan') return {view:'plan'};
 if(hash==='week') return {view:'week'};
 if(hash==='goals') return {view:'goals'};
 if(hash==='groups') return {view:'groups'};
 if(hash==='season-new') return {view:'season-new'};
 if(hash==='seasons') return {view:'seasons'};
 if(hash==='start') return {view:'startchoice'};
 if(hash==='atlas') return {view:'atlas',firstVisit:!hasChosenLens()};
 if(!hash && isCommitted()) return {view:'today'};
 if(!hash && !S.PLAN.length && !isCommitted() && !hasStartChoice()) return {view:'startchoice'};
 return {view:'atlas',firstVisit:!hasChosenLens()};
}

/* ===== Mount ===== */
export function render(){
 var ticks=readTicks(document);
 S.current=route();
 if(S.current.view!=='season-new') S.newSeason=null;
 var app=document.getElementById('app');
 var html='';
 if(S.current.view==='entry'){
  html='<div class="ta-page-pad">'+storageBannerHTML()+entryHTML(S.current.no)+'</div>';
 } else if(S.current.view==='startchoice'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+startChoiceHTML()+dataLinkHTML()+'</div>';
 } else if(S.current.view==='plan'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+planRouteHTML()+dataLinkHTML()+'</div>';
 } else if(S.current.view==='week'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+weekRouteHTML()+dataLinkHTML()+'</div>';
 } else if(S.current.view==='goals'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+goalsHTML()+'</div>';
 } else if(S.current.view==='groups'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+groupsHTML()+'</div>';
 } else if(S.current.view==='season-new'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+seasonNewHTML()+'</div>';
 } else if(S.current.view==='seasons'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+seasonsHTML()+'</div>';
 } else if(S.current.view==='today'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+todayHTML()+dataLinkHTML()+'</div>';
 } else if(S.current.view==='baseline'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+baselinePageHTML()+'</div>';
 } else if(S.current.view==='test'){
  var tv=testViewHTML(); S.testFull=tv.full; html=tv.full?tv.html:'<div class="ta-app ta-page-pad">'+storageBannerHTML()+tv.html+'</div>';
 } else if(S.current.view==='settings'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+settingsHTML()+'</div>';
 } else if(S.current.view==='progress'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+progressHTML()+'</div>';
 } else if(S.current.view==='summary'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+summaryHTML()+'</div>';
 } else if(S.current.view==='review'){
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+reviewHTML()+'</div>';
 } else if(S.current.view==='gym'){
  html=gymHTML();
 } else {
  html='<div class="ta-app ta-page-pad">'+storageBannerHTML()+atlasHomeHTML()+dataLinkHTML()+'</div>';
 }
 if(S.current.view!=='test'&&S.tRun.timer){ clearT(); if(!gym.sid) releaseWake(); }
 /* Where the open sheet is scrolled, read before the page changes: read after, it makes the browser lay out the new page on the spot. */
 var sr=document.getElementById('sheet-root');
 var oldSh=sr.querySelector('.ta-sheet'), keepTop=oldSh?oldSh.scrollTop:0;
 app.innerHTML=((S.current.view==='gym'||(S.current.view==='test'&&S.testFull))?'':headerHTML())+html+navHTML();
 sr.innerHTML=S.dataOpen?dataSheetHTML():(logSheet.open?quickLogHTML():(S.tSafetyOpen?safetySheetHTML():(mSheet.open&&S.current.view!=='gym'?measureSheetHTML():(sheet.open&&S.current.view!=='gym'?sessionSheetHTML():(S.gateOpen?planGateHTML():'')))));
 /* The session and group editors dock at the right on wide screens. A class on the page, set only when it changes,
    costs far less than a stylesheet rule that asks the whole page whether such a sheet is open after every change. */
 var docked=!!sr.querySelector('[aria-label="Session"],[aria-label="Group"]');
 if(document.body.classList.contains('ta-sheet-docked')!==docked) document.body.classList.toggle('ta-sheet-docked',docked);
 /* Docked beside the page (the same width the stylesheet docks at), it does not block the page, so it is not modal for a screen reader. */
 if(docked&&window.matchMedia&&window.matchMedia('(min-width:1200px)').matches){ var dk=sr.querySelector('[role="dialog"]'); if(dk) dk.setAttribute('aria-modal','false'); }
 var newSh=sr.querySelector('.ta-sheet'); if(newSh&&oldSh&&!S.sheetAnim&&keepTop) newSh.scrollTop=keepTop;   // a new sheet already starts at the top
 S.sheetAnim=false;
 if(S.stampQueue){ var el=document.querySelector('[data-stamp="'+S.stampQueue+'"] .ta-seal'); if(el) el.classList.add('is-stamping'); S.stampQueue=null; }
 markTicks(document,ticks);
 if(S.current.view==='today') S.stampDay=null;
 S.settleId=null;
}
