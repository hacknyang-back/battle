// Reconstruct private replay records from local bot logs, without consulting a policy.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {start,apply,restore,size,request} from '../src/voyage.mjs';
import {names} from '../src/sea-bots.mjs';

const out='dist/voyages/',summary=[];
for(const id of ['DEV2','VAL2'])for(const n of [25,50]){
  const {rows}=JSON.parse(readFileSync(out+id+n+'.json'));
  const cases=new Set(),totals={id,n,games:0,moves:0,boarded:0,missed:0,empty:0,maxBytes:0,maxRequest:0};
  assert.equal(rows.length,900);
  for(const r of rows){
    const key=[r.seed,r.policy,r.repetition].join('/');
    assert(!cases.has(key)&&r.profile===n&&r.generator==='tide/2'&&!r.incomplete&&!r.error);
    cases.add(key);
    let a=start({cat:'neo',profile:n,seed:r.seed,generator:r.generator,mode:'bot',model:names[r.policy]});
    for(const action of r.actions){
      totals.maxRequest=Math.max(totals.maxRequest,size(JSON.stringify(request(a))));
      a=apply(a,action);
    }
    const raw=JSON.stringify(a.record),b=restore(raw);
    assert.deepEqual(b.frames,a.frames,key);
    assert.equal(b.record.end.score,r.score,key);
    assert.equal(+b.s.boarded,r.boarded,key);
    assert.equal(b.s.d,r.decisions,key);
    assert.equal(b.s.scanned.length,r.scouts,key);
    assert.equal(b.s.lost.reduce((sum,i)=>sum+b.w.items[i].weight,0),r.dropped,key);
    totals.games++;totals.moves+=b.s.d;
    if(b.s.boarded){totals.boarded++;if(!b.record.end.score)totals.empty++}
    else totals.missed++;
    totals.maxBytes=Math.max(totals.maxBytes,size(raw));
  }
  summary.push(totals);console.log(totals);
}
writeFileSync(out+'roundtrip.json',JSON.stringify(summary,null,2)+'\n');
