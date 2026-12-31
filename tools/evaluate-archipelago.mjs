import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createWorld,draw,paths,sequence,game,generator,legacy} from '../src/tide.mjs';
import {init,step,observe,result,sum} from '../src/archipelago.mjs';
import {pilot,version,names} from '../src/sea-bots.mjs';
const suiteVersion=id=>['DEV','VAL'].includes(id)?legacy:generator;
export function replayPair(pair) {
  for(const r of pair) {
    const profile=Number(r.seed.split('-')[1]);
    const w=createWorld(profile,r.seed,false,suiteVersion(r.seed.split('-')[0]));
    const s=r.actions.reduce((state,a)=>step(w,state,a),init(w));
    assert.equal(result(w,s).score,r.score);assert.equal(+s.boarded,r.boarded);
  }
}
const out='dist/voyages/';
const avg=a=>a.reduce((s,n)=>s+n,0)/a.length;
const pct=(a,p)=>[...a].sort((a,b)=>a-b)[Math.max(0,Math.ceil(a.length*p)-1)];
const round=n=>Math.round(10000*n)/10000;
const mean=a=>round(avg(a));
const middle=a=>{const b=[...a].sort((a,b)=>a-b);return (b[Math.floor(a.length/2)]+b[Math.floor((a.length-1)/2)])/2};
const seedName=(id,n,i)=>[id,'0'+n,String(i).padStart(3,'0')].join('-');
function simulation(w,seed,policy,repetition){
  const before=performance.now();
  let index=0,s=init(w),error=null;
  const bot=pilot(policy,n=>draw([version,'uniform',seed,repetition,index++],n));
  try{
    while(result(w,s).score===null)s=step(w,s,bot.decide(observe(w,s)));
  }catch(e){error=e.message}
  const r=result(w,s);
  return {game,generator:suiteVersion(seed.split('-')[0]),profile:w.profile,seed,policy,version,repetition,score:r.score,boarded:+s.boarded,
    empty:+(s.boarded&&r.score===0),miss:+(r.status==='missed'),incomplete:+(r.score===null),error,
    decisions:s.d,dropped:sum(w,s.lost,'weight'),scouts:s.scanned.length,...bot.stats,actions:s.actions,ms:round(performance.now()-before)};
}
function evaluate(id,n) {
  const rows=[],maps=[];
  for(const i of sequence(100)){
    const seed=seedName(id,n,i),w=createWorld(n,seed,false,suiteVersion(id)),route=paths(w,w.start);
    maps.push({seed,attempt:w.attempts,reserve:w.fallback,ports:w.ports.map(p=>route.get(p.at).length),
      zones:w.events.map(e=>e.zone),hits:w.events.filter(e=>e.hit).length});
    for(const policy of Object.keys(names))for(const j of sequence(policy==='random'?5:1))rows.push(simulation(w,seed,policy,j));
    if(i%25===24)console.log(id,n,i+1,'/ 100');
  }
  writeFileSync(out+id+n+'.json',JSON.stringify({maps,rows}));
  return {maps,rows};
}
function stats(rows,policy) {
  const a=rows.filter(r=>r.policy===policy),seeds=[...new Set(a.map(r=>r.seed))];
  const groups=seeds.map(s=>a.filter(r=>r.seed===s));
  const scores=groups.filter(g=>g.every(r=>r.score!==null)).map(g=>avg(g.map(r=>r.score)));
  const metrics=['boarded','empty','miss','incomplete','decisions','scouts','dropped','plans','expanded','checks','closures'];
  return {runs:a.length,maps:scores.length,mean:mean(scores),median:middle(scores),p10:pct(scores,.1),p90:pct(scores,.9),
    ...Object.fromEntries(metrics.map(k=>[k,mean(groups.map(g=>avg(g.map(r=>r[k]))))])),
    road:a.filter(r=>r.roadChanges).length,rewards:a.filter(r=>r.rewards).length,impact:a.filter(r=>r.impact).length,changes:a.filter(r=>r.changes).length};
}
function compare(rows,id,n,a,b){
  const pairs=rows.filter(r=>r.policy===a).map(r=>[r,rows.find(s=>s.policy===b&&s.seed===r.seed)]);
  const done=pairs.filter(p=>p.every(r=>r&&r.score!==null));
  const deltas=done.map(([r,s])=>r.score-s.score),boards=done.map(([r,s])=>r.boarded-s.boarded);
  const scores=[],survival=[];
  for(const i of sequence(2000)) {
    let sum=0,hits=0;
    for(let j=0;j<done.length;j++) {
      const k=draw(['paired/1',id,n,i,j],done.length);
      sum+=deltas[k];hits+=boards[k];
    }
    scores.push(sum/done.length);survival.push(hits/done.length);
  }
  const interval=a=>[pct(a,.025),pct(a,.975)];
  const cases=f=>done.filter(f).slice(0,3).map(p=>p.map(({seed,policy,score,boarded,actions})=>({seed,policy,score,boarded,actions})));
  return {a,b,n:done.length,missing:pairs.length-done.length,delta:mean(deltas),median:middle(deltas),
    wdl:[1,0,-1].map(i=>deltas.filter(v=>Math.sign(v)===i).length),
    boarding:mean(boards),score95:interval(scores),boarding95:interval(survival),
    wins:cases(([r,s])=>r.score>s.score),losses:cases(([r,s])=>r.score<s.score),misses:cases(([r])=>!r.boarded)};
}
export function runSuite(id,report=false) {
  assert(['DEV','VAL','DEV2','VAL2'].includes(id));
  mkdirSync(out,{recursive:true});
  const summary={id,version,game,generator:suiteVersion(id)};
  for(const n of [25,50]) {
    const file=out+id+n+'.json';
    const {maps,rows}=report?JSON.parse(readFileSync(file)):evaluate(id,n);
    const policies=Object.fromEntries(Object.keys(names).map(p=>[p,stats(rows,p)]));
    const pairs=compare(rows,id,n,'react','hold'),safe=compare(rows,id,n,'safe','collect');
    const range=w=>[Math.min(...w),Math.max(...w)];
    summary[n]={policies,pairs,safe,misses:rows.filter(a=>a.incomplete).length,
      reserve:maps.filter(a=>a.reserve).length,attempts:range(maps.map(a=>a.attempt)),
      distance:maps[0].ports.map((_,i)=>range(maps.map(a=>a.ports[i]))),
      targets:sequence(n/5).map(i=>maps.flatMap(a=>a.zones).filter(k=>k===i).length)};
    for(const c of [pairs,safe])for(const p of [...c.wins,...c.losses,...c.misses])replayPair(p);
    console.table(policies);
    console.log(n,rows.length,'회, 계획 대비',pairs.delta,pairs.wdl,pairs.score95,'생환 대비',safe.boarding,safe.boarding95);
    assert.equal(rows.length,900);assert.equal(pairs.missing+ pairs.n,100);
    if(summary[n].misses)process.exitCode=1;
  }
  writeFileSync(out+id+'-summary.json',JSON.stringify(summary,null,2)+'\n');
}
if(import.meta.main)runSuite(process.argv[2]??'DEV',process.argv.includes('--report'));
