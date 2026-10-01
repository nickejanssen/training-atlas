/* Runs every legacy-style suite against one app file and prints a total.
   Usage: node tests/legacy/run-all.js [path-to-app.html]   (default: training-atlas-redesign.html at the repo root) */
const {spawnSync}=require('child_process');const fs=require('fs');const path=require('path');
const app=process.argv[2]||path.join(__dirname,'..','..','legacy','training-atlas-redesign.html');
const suites=fs.readdirSync(__dirname).filter(f=>/^t\d+.*\.js$/.test(f)).sort();
let pass=0,failed=[];
for(const s of suites){
 const r=spawnSync(process.execPath,[path.join(__dirname,s),app],{encoding:'utf8',timeout:300000});
 const out=(r.stdout||'')+(r.stderr||'');
 const p=(out.match(/^pass: /gm)||[]).length, f=out.split('\n').filter(l=>/^FAIL: /.test(l));
 pass+=p;
 const okRun=r.status===0&&/ALL PASS/.test(out);
 console.log((okRun?'ok   ':'FAIL ')+s+'  '+p+' passed'+(f.length?', '+f.length+' failed':'')+(okRun||f.length?'':'  (did not finish: exit '+r.status+')'));
 f.forEach(l=>console.log('     '+l));
 if(!okRun) failed.push(s);
}
console.log(pass+' checks passed across '+suites.length+' suites'+(failed.length?'. FAILED: '+failed.join(', '):'. ALL PASS'));
process.exit(failed.length?1:0);
