import assert from 'node:assert/strict';
import {demo,scenes} from '../src/scenes.mjs';
import {observe,step,legal} from '../src/archipelago.mjs';
import {apply,branch,restore} from '../src/voyage.mjs';
import {reviewSea} from '../src/rescue.mjs';
const expected=[[16000,7000],[12000,10000],[10000,0],[22000],[18000],[10000,21000],[10000,10000],
  [9000,0],[12000,10000],[10000,3000],[19000,0],[19000,0]];
for(const [i,row] of scenes.entries()) {
  const plans=expected[i].map((score,j)=>{
    const a=demo(i,'neo',j);
    assert.equal(a.record.end.score,score,row[0]);
    assert.deepEqual(restore(JSON.stringify(a.record)),a);
    return a;
  });
  if(plans.length<2)continue;
  const [a,b]=plans,k=row[6],original=JSON.stringify(a.record);
  if([0,1,5,6].includes(i)) {
    assert.deepEqual(observe(a.w,a.frames[k-1]),observe(b.w,b.frames[k-1]));
    assert.notDeepEqual(observe(a.w,a.frames[k]),observe(b.w,b.frames[k]));
    assert.notEqual(a.s.actions[k],b.s.actions[k]);
  }
  if(i===6){
    for(const r of plans)for(const act of [a.s.actions[k],b.s.actions[k]])assert(legal(r.w,r.frames[k]).some(l=>l.id===act));
    assert.equal(step(a.w,a.frames[k],b.s.actions[k]).t,15);
    assert.equal(step(b.w,b.frames[k],b.s.actions[k]).t,14);
  }
  if(a.record.seed===b.record.seed){
    let trial=branch(a,k);
    for(const id of b.s.actions.slice(k))trial=apply(trial,id);
    assert.deepEqual(trial.s,b.s);
    assert.equal(original,JSON.stringify(a.record));
  }
  if(!b.s.boarded){
    const report=await reviewSea(b,()=>false);
    assert(report.loss&&report.loss.actions.length);
  }
}
console.log('GI09 시범 12종 / 22개 완주, 두 날씨·다리·금괴·정찰 및 분기 불변');
