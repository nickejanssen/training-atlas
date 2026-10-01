/* Click actions for one screen. Each function is called as fn(act, a, e): the element with data-act, the action name, the event. */
import { initTest } from '../baseline-tests.js';
import { allTests, latestEntry, loadTests, saveTests, testById, testUnit } from '../data-access.js';
import { toast, todayStr } from '../html.js';
import { mSheet } from '../progress-page.js';
import { render } from '../router.js';
import { T_RANGE } from '../../engine/baseline.js';
import { uid } from '../../engine/plan-builder.js';

function act0(act, a, e){ if(act.dataset.test==='whtr'){ initTest('whtr'); location.hash='test:whtr'; render(); return; } mSheet.open=true; mSheet.mode='add'; mSheet.test=act.dataset.test||null; mSheet.err=''; var lt=mSheet.test&&latestEntry(mSheet.test); mSheet.variant=lt&&lt.variant&&lt.variant!=='legacy'?lt.variant:null; mSheet.pass=null; render(); return; }
function act1(act, a, e){ mSheet.variant=act.dataset.v; render(); return; }
function act2(act, a, e){ mSheet.pass=act.dataset.v==='1'; render(); return; }
function act3(act, a, e){ mSheet.open=true; mSheet.mode='custom'; mSheet.err=''; render(); return; }
function act4(act, a, e){ mSheet.open=false; mSheet.err=''; render(); return; }
function act5(act, a, e){ if(act.dataset.test==='whtr'){ mSheet.open=false; initTest('whtr'); location.hash='test:whtr'; render(); return; } mSheet.test=act.dataset.test; mSheet.err=''; mSheet.variant=null; mSheet.pass=null; render(); return; }
function act6(act, a, e){
    var mt=testById(mSheet.test); if(!mt) return;
    var vv=(document.getElementById('mt-value').value||'').trim(), dd=(document.getElementById('mt-date').value||'').trim(), nn=(document.getElementById('mt-note').value||'').trim().slice(0,80);
    var num=parseFloat(vv), err='';
    if(!vv||isNaN(num)||!/^-?\d*\.?\d+$/.test(vv)) err='Enter the number you measured.';
    else if(num<0||num>100000) err='That number is outside what makes sense. Check it and try again.';
    else if(!/^\d{4}-\d{2}-\d{2}$/.test(dd)||isNaN(new Date(dd+'T00:00:00').getTime())) err='Pick a date.';
    else if(dd>todayStr()) err='The date cannot be in the future.';
    else if(dd<'2000-01-01') err='That date is too far back.';
    else if(mt.variants&&!mSheet.variant) err='Choose which version you did.';
    else if(mt.guided==='ols'&&mSheet.pass===null) err='Say whether you held one leg for 10 seconds.';
    else if(T_RANGE[mt.id]&&(num<T_RANGE[mt.id][0]||num>T_RANGE[mt.id][1])) err='That number is outside what this test allows ('+T_RANGE[mt.id][0]+' to '+T_RANGE[mt.id][1]+').';
    if(err){ mSheet.err=err; var er=document.getElementById('mt-err'); if(er) er.textContent=err; return; }
    var tt=loadTests(); var ne={id:uid(),test:mt.id,date:dd,value:Math.round(num*100)/100,unit:testUnit(mt),note:nn}; if(mt.variants) ne.variant=mSheet.variant; if(mt.guided==='ols') ne.pass=mSheet.pass; tt.entries.push(ne); saveTests(tt);
    mSheet.open=false; mSheet.err=''; render(); toast('Saved.'); return;
   }
function act7(act, a, e){
    var cn=(document.getElementById('mt-cname').value||'').trim(), cu=(document.getElementById('mt-cunit').value||'').trim(), cerr='';
    if(!cn) cerr='Give the test a name.'; else if(!cu) cerr='Say what it is measured in.'; else if(allTests().some(function(x){return x.name.toLowerCase()===cn.toLowerCase();})) cerr='You already have a test with that name.';
    if(cerr){ mSheet.err=cerr; var ce=document.getElementById('mt-err'); if(ce) ce.textContent=cerr; return; }
    var t2=loadTests(); var nid='c-'+uid(); t2.custom.push({id:nid,name:cn.slice(0,40),unit:cu.slice(0,12)}); saveTests(t2);
    mSheet.mode='add'; mSheet.test=nid; mSheet.err=''; render(); return;
   }
function act8(act, a, e){
    var did=act.dataset.id;
    if(mSheet.delId!==did){ mSheet.delId=did; render(); return; }
    var t3=loadTests(); t3.entries=t3.entries.filter(function(e){return e.id!==did;}); saveTests(t3); mSheet.delId=null; render(); toast('Removed.'); return;
   }
function act9(act, a, e){
    var rid=act.dataset.test;
    if(mSheet.delTest!==rid){ mSheet.delTest=rid; render(); return; }
    var t4=loadTests(); t4.custom=t4.custom.filter(function(c){return c.id!==rid;}); t4.entries=t4.entries.filter(function(e){return e.test!==rid;}); saveTests(t4); mSheet.delTest=null; render(); toast('Test deleted.'); return;
   }

export const actions = {
 "mt-add": act0,
 "mt-variant": act1,
 "mt-pass": act2,
 "mt-new": act3,
 "mt-close": act4,
 "mt-pick": act5,
 "mt-save": act6,
 "mt-create": act7,
 "mt-del": act8,
 "mt-rmtest": act9
};
