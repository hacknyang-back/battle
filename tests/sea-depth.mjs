import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorld,other} from '../src/tide.mjs';
import {init,step} from '../src/archipelago.mjs';
import {apply,branch,restore} from '../src/voyage.mjs';

const old=restore(readFileSync('tests/sea-v1.json','utf8'));
assert.equal(old.s.t,3);
let ended=old;
while(ended.record.end.score===null)ended=apply(ended,'WAIT');
assert.deepEqual(branch(ended,2).w,old.w);
const failures=[];
for(const n of [25,50])for(let k=0;k<100;k++){
  const w=createWorld(n,'GI-'+k);
  const pearl=Object.values(w.items).find(i=>i.weight===1&&w.edges.some(e=>other(e,w.start)===i.at&&e.cost===1));
  if(!pearl){failures.push([n,k]);continue}
  const s=step(w,step(w,init(w),'MOVE_'+pearl.at),'TAKE_'+pearl.id);
  assert.equal(s.t,2);
}
assert.deepEqual(failures,[],'진주는 출발 1시간 이내에 있어야 함');
console.log('기존 tide/1 복구와 분기, 군도 200개 첫 진주 PASS');

import {escape} from '../src/rescue.mjs';
import {observe,legal} from '../src/archipelago.mjs';
import {pilot} from '../src/sea-bots.mjs';

// Backwards recurrence from public deadlines, reading the fixed world directly.
// Does not use lane(), legal(), step() or the product's search to compute values.
function independent(w) {
  const cache=new Map();
  function crossings(t,at,bag) {
    const weight=bag.reduce((n,i)=>n+w.items[i].weight,0),moves={};
    for(const e of w.edges) {
      if(e.cap<weight||e.a!==at&&e.b!==at)continue;
      const effect=w.events.find(x=>x.hit&&x.key===e.key&&t>=x.start&&t<x.end);
      if(effect?.kind==='close')continue;
      const cost=effect?(effect.kind==='wind'?1:2):e.cost;
      if(t+cost<=w.limit)moves[e.a===at?e.b:e.a]=cost;
    }
    return moves;
  }
  function best(t,at,bag,drop){
    if(t>=w.limit)return -1;
    if(w.ports.some(p=>p.at===at&&t+1<=p.due))return bag.reduce((v,i)=>v+w.items[i].value,0);
    const key=[t,at,...bag,drop].join('/');
    if(cache.has(key))return cache.get(key);
    let answer=best(t+1,at,bag,drop);
    if(drop)for(const id of bag)answer=Math.max(answer,best(t+1,at,bag.filter(i=>i!==id),true));
    for(const [to,h] of Object.entries(crossings(t,at,bag)))answer=Math.max(answer,best(t+h,to,bag,drop));
    cache.set(key,answer);
    return answer;
  }
  return {crossings,best};
}
let states=0,analyses=0;
for(const profile of [25,50])for(let k=0;k<50;k++){
  const w=createWorld(profile,'check-'+k),judge=independent(w),bot=pilot(k%2?'react':'collect');
  let s=init(w);
  while(!s.boarded&&s.t<w.limit) {
    const moves=Object.fromEntries(legal(w,s).filter(a=>a.id.startsWith('MOVE_')).map(a=>[a.id.slice(5),a.cost]));
    assert.deepEqual(moves,judge.crossings(s.t,s.at,s.bag));states++;
    if(w.limit-s.t<=6||s.t===0)for(const drop of [false,true]){
      assert.equal(escape(w,s,drop)?.score??-1,judge.best(s.t,s.at,s.bag,drop));analyses++;
    }
    s=step(w,s,bot.decide(observe(w,s)));
  }
}
console.log('100판 독립 통행·비용',states,'상태, 탈출 분석',analyses,'건 PASS');
