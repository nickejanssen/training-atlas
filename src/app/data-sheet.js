import { ctx, S } from './context.js';
import { exportBackup, parseBackup as readBackup } from '../storage/backup.js';
import { newId } from '../storage/records.js';
import { loadPlan, storageOK } from './data-access.js';
import { gym, stopGymTimers } from './gym.js';
import { esc } from './html.js';

/* ===== Backup and restore ===== */
export var BACKUP_KEYS=['ta2-draft-plan','ta2-committed','ta2-last-visit','ta2-lens-chosen','ta2-plan-prefs','ta2-practice-plan','ta2-start-choice','ta2-theme','ta2-dismissed','ta2-previous-week','ta2-units','ta2-tests','ta2-height-in','ta2-height-cm','ta2-ols-leg','ta2-walk-route','ta2-test-sound','ta2-test-safety','ta2-baseline-dismissed'];
export var LASTBACKUP_KEY='ta2-last-backup';
export function exportPayload(){
 return exportBackup(ctx.store.db,{now:new Date().toISOString(),theme:ctx.LS.getItem('ta2-theme')});
}
export function parseBackup(text){
 return readBackup(text,{now:function(){return new Date().toISOString();},newId:newId,exerciseIndex:ctx.deps.exerciseIndex,isGoalPlate:ctx.deps.isGoalPlate});
}
export function applyBackup(b){
 ctx.store.setDb(b.db,{persist:true}); ctx.LS.invalidate();
 if(b.theme) ctx.LS.setItem('ta2-theme',b.theme);
 stopGymTimers(); gym.sid=null; gym.leaving=false; gym.resting=false;
 S.PLAN=loadPlan(); S.sessionBackCached=null; S.startMode=null; S.boardWeek=null; S.lightenAsk=null; S.undoStack=[];
 try{ var t=ctx.LS.getItem('ta2-theme'); if(t) document.documentElement.setAttribute('data-theme',t); }catch(e){}
}
export function fmtBackup(){
 var v=ctx.LS.getItem(LASTBACKUP_KEY); if(!v) return 'You have not backed up yet.';
 var d=new Date(+v); return 'Last backup: '+d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})+'.';
}
export function savedLineText(){
 var st=ctx.store.status();
 if(st.kind==='memory') return 'Not saved on this device. ';
 if(st.error) return 'Could not save just now. Your changes are kept while this page is open. ';
 var when=st.lastSavedAt?' Last saved '+new Date(st.lastSavedAt).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})+'.':'';
 return 'Saved on this device.'+when+' ';
}
export function dataLinkHTML(){
 return '<p class="ta-muted ta-body-sm" style="margin:36px 0 0;text-align:center"><span id="save-line">'+esc(savedLineText())+'</span><button class="ta-btn ta-btn--text" data-act="opendata">Back up or restore</button> · <button class="ta-btn ta-btn--text" data-nav="settings">Settings</button></p>';
}
export function dataSheetHTML(){
 return '<div class="ta-scrim" data-act="closedata"></div><div class="ta-sheetwrap"><div class="ta-sheet ta-enter" style="max-height:88vh;overflow:auto" role="dialog" aria-modal="true" aria-label="Your data">'+
  '<h2 class="ta-title" style="margin:0 0 6px">Your data</h2>'+
  '<p class="ta-muted ta-body-sm" style="margin:0 0 14px">'+(storageOK()?'Your plan and your logs are kept in this browser, on this device. Nothing is sent anywhere. Clearing site data removes it, and some phones clear it by themselves if the app is not opened for a while. Adding the app to your home screen and keeping a backup file are what protect it.':'This browser is not saving anything right now. Copy a backup below before you close this page.')+' '+fmtBackup()+'</p>'+
  '<div style="display:flex;gap:10px;margin-bottom:12px"><button class="ta-btn ta-btn--commit" style="flex:1" data-act="export-file">Download backup</button><button class="ta-btn ta-btn--quiet" style="flex:1" data-act="export-copy">Copy as text</button></div>'+
  '<textarea id="backup-text" class="ta-search" style="height:96px;align-items:flex-start;padding-top:10px;width:100%" placeholder="Backup text appears here. To restore, paste a backup here." aria-label="Backup text"></textarea>'+
  '<div style="display:flex;gap:10px;margin-top:10px"><button class="ta-btn ta-btn--quiet" style="flex:1" data-act="restore-text">Restore from text</button><label class="ta-btn ta-btn--quiet" style="flex:1;cursor:pointer;justify-content:center;position:relative;overflow:hidden">Restore from file<input id="backup-file" type="file" accept=".json,application/json" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>'+
  '<p id="backup-status" class="ta-body-sm" style="margin:12px 0 0;min-height:20px" role="status"></p>'+
  '<button class="ta-btn ta-btn--text ta-btn--block" style="margin-top:6px" data-act="closedata">Close</button>'+
  '</div></div>';
}
export function backupStatus(msg,bad){ var el=document.getElementById('backup-status'); if(el){ el.textContent=msg; el.style.color=bad?'var(--danger)':'inherit'; } }
