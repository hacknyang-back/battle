import {createWorld,legacy,generator} from '../src/tide.mjs';
import {init,step,observe,result} from '../src/archipelago.mjs';
import {pilot} from '../src/sea-bots.mjs';
import {writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// Paired diagnostic. Use exactly the same layout, cargo and deterministic pilot.
function play(w) {
  const bot=pilot('react');
  let s=init(w);
  while(!s.boarded&&s.t<w.limit)s=step(w,s,bot.decide(observe(w,s)));
  return {actions:s.actions,score:result(w,s).score,boarded:+s.boarded};
}
const id=process.argv[2];
assert(['DEV2','VAL2','DEV','VAL'].includes(id));
const out='dist/voyages/',summary=JSON.parse(readFileSync(out+id+'-summary.json'));
const version=id.endsWith('2')?generator:legacy;
assert.equal(summary.generator,version);
const stats={id,generator:version};
for(const n of [25,50]){
  const {rows}=JSON.parse(readFileSync(out+id+n+'.json'));
  const samples=rows.filter(r=>r.policy==='react');
  assert.equal(new Set(samples.map(s=>s.seed)).size,100);
  const records=samples.map(({seed,actions,score,boarded})=>{
    const w=createWorld(n,seed,false,version);
    assert.deepEqual(play(w),{actions,score,boarded});
    const calm=play({...w,events:[]});
    return {seed,action:actions.join()!==calm.actions.join(),delta:score-calm.score,boarding:boarded-calm.boarded,calm};
  });
  stats[n]={maps:records.length,actions:records.filter(a=>a.action).length,
    scores:records.filter(a=>a.delta).length,boarding:records.filter(a=>a.boarding).length,
    up:records.filter(a=>a.delta>0).length,down:records.filter(a=>a.delta<0).length,
    mean:records.reduce((a,r)=>a+r.delta,0)/records.length};
  writeFileSync(out+id+n+'-calm.json',JSON.stringify(records));
}
console.log(stats);
writeFileSync(out+id+'-weather.json',JSON.stringify(stats,null,2)+'\n');
