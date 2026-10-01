/* Click actions for one screen. Each function is called as fn(act, a, e): the element with data-act, the action name, the event. */
import { clearT, initTest, soundOn, tBegin, tFinish, tFinishOls, tStart } from '../baseline-tests.js';
import { S, ctx } from '../context.js';
import { loadTests, mutate, saveTests, testById, testUnit, unitPref } from '../data-access.js';
import { releaseWake } from '../gym.js';
import { toast, todayStr } from '../html.js';
import { render } from '../router.js';
import { T_RANGE, applyBaselineStrength, baselineProfile } from '../../engine/baseline.js';
import { uid } from '../../engine/plan-builder.js';

function act0(act, a, e){ ctx.LS.setItem('ta2-baseline-dismissed','1'); render(); return; }
function act1(act, a, e){ S.tRun.seq=S.current.view==='baseline'||S.tRun.seq; initTest(act.dataset.id); location.hash='test:'+act.dataset.id; render(); window.scrollTo(0,0); return; }
function act2(act, a, e){ S.tRun.seq=true; initTest(act.dataset.id); location.hash='test:'+act.dataset.id; render(); window.scrollTo(0,0); return; }
function act3(act, a, e){ S.tRun.variant=act.dataset.v; S.tRun.err=''; render(); return; }
function act4(act, a, e){ S.tRun.leg=act.dataset.v; S.tRun.err=''; render(); return; }
function act5(act, a, e){ ctx.LS.setItem('ta2-test-sound',soundOn()?'0':'1'); render(); return; }
function act6(act, a, e){ S.tSafetyOpen=true; S.tSafetyThen=null; render(); return; }
function act7(act, a, e){ S.tSafetyOpen=false; S.tSafetyThen=null; render(); return; }
function act8(act, a, e){ ctx.LS.setItem('ta2-test-safety',new Date().toISOString()); S.tSafetyOpen=false; var then=S.tSafetyThen; S.tSafetyThen=null; if(then==='start') tStart(); else render(); return; }
function act9(act, a, e){ tStart(); return; }
function act10(act, a, e){ clearT(); releaseWake(); S.tRun.phase='brief'; render(); toast('Test cancelled. Nothing was saved.'); return; }
function act11(act, a, e){
    var tt=testById(S.tRun.id); if(!S.tRun.started) return;
    if(S.tRun.phase==='olsmax'){ tFinishOls((Date.now()-S.tRun.startedAt)/1000); return; }
    if(tt&&tt.guided==='paced'){ tFinish(Math.min(tt.cap,Math.floor((Date.now()-S.tRun.startedAt)/1500))); return; }
    tFinish(null); return;
   }
function act12(act, a, e){ S.tRun.olsPass=true; S.tRun.phase='olspart2'; render(); return; }
function act13(act, a, e){ S.tRun.olsTries++; tBegin('ols10',3); return; }
function act14(act, a, e){ S.tRun.olsPass=false; S.tRun.phase='olspart2'; render(); return; }
function act15(act, a, e){ tBegin('olsmax',3); return; }
function act16(act, a, e){ S.tRun.phase='brief'; S.tRun.err=''; render(); toast('Result discarded.'); return; }
function act17(act, a, e){
    var t5=testById(S.tRun.id); if(!t5) return;
    var entry={id:uid(),test:t5.id,date:todayStr(),unit:testUnit(t5),note:'',cond:{when:(function(h){return h<12?'morning':(h<17?'afternoon':'evening');})(new Date().getHours())}};
    var err='';
    if(a==='t-savewhtr'){
     var wv=parseFloat((document.getElementById('t-waist').value||'').trim()), hv=parseFloat((document.getElementById('t-height').value||'').trim()), cmU=unitPref()==='kg';
     var wr=cmU?[38,203]:[15,80], hr=cmU?[120,245]:[48,96];
     if(isNaN(wv)||wv<wr[0]||wv>wr[1]) err='Enter your waist in '+(cmU?'cm':'inches')+' (between '+wr[0]+' and '+wr[1]+').';
     else if(isNaN(hv)||hv<hr[0]||hv>hr[1]) err='Enter your height in '+(cmU?'cm':'inches')+' (between '+hr[0]+' and '+hr[1]+').';
     if(err){ S.tRun.err=err; render(); return; }
     ctx.LS.setItem('ta2-height-'+(cmU?'cm':'in'),String(hv));
     entry.value=Math.round(wv/hv*100)/100; entry.unit='ratio'; entry.extra={waist:Math.round(wv*10)/10,height:Math.round(hv*10)/10,unit:cmU?'cm':'in'};
    } else {
     var raw=(document.getElementById('t-val').value||'').trim(), num=parseFloat(raw), rg=T_RANGE[t5.id];
     if(t5.id==='walk12') rg=unitPref()==='kg'?[0.2,5,0.01]:[0.1,3,0.01];
     if(!raw||isNaN(num)||!/^\d*\.?\d+$/.test(raw)) err='Enter the number from your test.';
     else if(num<rg[0]||num>rg[1]) err='That number is outside what this test allows ('+rg[0]+' to '+rg[1]+'). Check it and try again.';
     else if(rg[2]===1&&Math.round(num)!==num) err='Use a whole number.';
     if(err){ S.tRun.err=err; render(); return; }
     entry.value=rg[2]===1?num:Math.round(num*100)/100;
     entry.note=((document.getElementById('t-note')||{}).value||'').trim().slice(0,80);
     if(t5.variants) entry.variant=S.tRun.variant;
     if(t5.guided==='ols'){ entry.leg=S.tRun.leg; entry.pass=S.tRun.olsPass===true; }
     if(t5.id==='walk12'){ var rt=((document.getElementById('t-route')||{}).value||'').trim().slice(0,60); entry.cond.route=rt; if(rt) ctx.LS.setItem('ta2-walk-route',rt); }
    }
    var tsx=loadTests(); tsx.entries.push(entry); saveTests(tsx);
    S.tRun.saved=entry; S.tRun.err=''; S.tRun.phase='done'; render(); window.scrollTo(0,0); return;
   }
function act18(act, a, e){
    var prof=baselineProfile(), nS=0;
    mutate(function(pp){ Object.keys(pp.sessions).forEach(function(id){ var x=pp.sessions[id]; if(x.type==='strength'){ applyBaselineStrength(x,prof); nS++; } }); });
    render(); toast(nS?'Applied to '+nS+' strength session'+(nS===1?'':'s')+'. Undo is on the week board.':'No strength sessions to update.'); return;
   }

export const actions = {
 "baseline-dismiss": act0,
 "t-open": act1,
 "t-next": act2,
 "t-variant": act3,
 "t-leg": act4,
 "t-sound": act5,
 "t-safety": act6,
 "t-safety-close": act7,
 "t-safety-ok": act8,
 "t-start": act9,
 "t-cancel": act10,
 "t-stop": act11,
 "t-olsyes": act12,
 "t-olsretry": act13,
 "t-olsno": act14,
 "t-olsgo": act15,
 "t-discard": act16,
 "t-save": act17,
 "t-savewhtr": act17,
 "bl-apply": act18
};
