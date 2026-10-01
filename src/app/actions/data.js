/* Click actions for one screen. Each function is called as fn(act, a, e): the element with data-act, the action name, the event. */
import { S, ctx } from '../context.js';
import { isCommitted } from '../data-access.js';
import { LASTBACKUP_KEY, applyBackup, backupStatus, exportPayload, parseBackup } from '../data-sheet.js';
import { toast } from '../html.js';
import { render } from '../router.js';

function act0(act, a, e){ S.dataOpen=true; S.restoreArmed=false; render(); return; }
function act1(act, a, e){ S.dataOpen=false; S.restoreArmed=false; render(); return; }
function act2(act, a, e){
    var json=exportPayload(), tb=document.getElementById('backup-text');
    if(tb){ tb.value=json; }
    if(a==='export-file'){
     try{
      var blob=new Blob([json],{type:'application/json'}), url=URL.createObjectURL(blob), lk=document.createElement('a');
      lk.href=url; lk.download='training-atlas-backup-'+new Date().toISOString().slice(0,10)+'.json'; document.body.appendChild(lk); lk.click(); lk.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); },1000);
      ctx.LS.setItem(LASTBACKUP_KEY,String(Date.now()));
      backupStatus('Download started. If no file appears, use Copy as text instead.');
     }catch(err){ backupStatus('This browser blocked the download. Copy the text above and save it somewhere safe.',true); }
     return;
    }
    if(tb){ tb.focus(); tb.select(); }
    if(navigator.clipboard&&navigator.clipboard.writeText){
     navigator.clipboard.writeText(json).then(function(){ ctx.LS.setItem(LASTBACKUP_KEY,String(Date.now())); backupStatus('Copied. Paste it into a note to yourself.'); }).catch(function(){ backupStatus('Could not copy automatically. Select the text above and copy it.',true); });
    } else { backupStatus('Select the text above and copy it.',true); }
    return;
   }
function act3(act, a, e){
    var rt=document.getElementById('backup-text'), txt2=(rt&&rt.value||'').trim();
    if(!txt2){ backupStatus('Paste a backup into the box first.',true); return; }
    var pr=parseBackup(txt2);
    if(pr.error){ S.restoreArmed=false; backupStatus(pr.error,true); return; }
    if(!S.restoreArmed){ S.restoreArmed=true; backupStatus('This replaces the plan on this device. Tap Restore from text again to continue.'); return; }
    applyBackup(pr); S.restoreArmed=false; S.dataOpen=false;
    location.hash=isCommitted()?'today':(S.PLAN.length?'plan':'atlas'); render(); toast('Backup restored.');
    return;
   }

export const actions = {
 "opendata": act0,
 "closedata": act1,
 "export-file": act2,
 "export-copy": act2,
 "restore-text": act3
};
