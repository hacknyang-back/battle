import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createWorld,waterway,other} from '../src/tide.mjs';
import {step,init,observe} from '../src/archipelago.mjs';
import {bestFound,finishByBot,showBot} from '../src/sea-analysis.mjs';
import {escape} from '../src/rescue.mjs';
import {pilot} from '../src/sea-bots.mjs';
import {start,apply,archive,branch,note,restore,size,request} from '../src/voyage.mjs';
import {demo} from '../src/scenes.mjs';
import {bulletin,routes} from '../src/sea-chart.mjs';
import {replayPair} from '../tools/evaluate-archipelago.mjs';

const first=()=>start({profile:25,cat:'neo',seed:'test'});
const db={getItem(){return this.item??null},setItem(k,v){this.item=v}};
let shelf=archive(db);
const active=first();
shelf.save(active);
for(let j=0;j<25;j++)shelf.save(showBot(25,'neo','safe','history-'+j));
assert.equal(shelf.rows.length,20);assert(shelf.rows.some(r=>r.id===active.record.id));
shelf=archive(db);
assert.equal(shelf.rows.length,20);
for(let j=0;j<19;j++)shelf.save(first());
assert.throws(()=>shelf.save(first()));
let paused=first();
for(let j=0;j<20;j++)paused=note(note(paused,'pause'),'resume');
assert.deepEqual(restore(JSON.stringify(paused.record)),paused);
const base=demo(4,'neo'),trial=branch(base,2);
const bot=finishByBot(apply(trial,'WAIT'),'safe');
assert.deepEqual(restore(JSON.stringify(bot.record)),bot);
assert.equal(base.record.end.score,18000);
for(const code of ['sk-sample','ghp_sample','file:///x','x@y.org','C:\\file'])assert.throws(()=>start({...first().record,effort:code}));

const check=(w,s)=>[observe(w,s),routes(observe(w,s)),observe(w,s).observed_events.map(e=>bulletin(observe(w,s),e))];
const w=createWorld(25,'pair'),s=init(w),scanned=step(w,s,'SCOUT');
const edge=structuredClone(w);
const hidden=edge.edges.find(e=>scanned.known.includes(e.key)&&!s.known.includes(e.key));
edge.edges.splice(edge.edges.indexOf(hidden),1);
assert.deepEqual(check(w,s),check(edge,s));
assert.notDeepEqual(check(w,scanned),check(edge,step(edge,s,'SCOUT')));
const loot=structuredClone(w);
const l=Object.values(loot.items).find(i=>scanned.seen.includes(i.at));l.value+=1000;
assert.deepEqual(check(w,s),check(loot,s));
assert.notDeepEqual(check(w,scanned),check(loot,step(loot,s,'SCOUT')));
const twins=[waterway(true),waterway(false)];
for(const t of [0,1,2,3]){
  const [a,b]=twins.map(w=>check(w,['MOVE_A','MOVE_J','TAKE_J'].slice(0,t).reduce((s,a)=>step(w,s,a),init(w))));
  if(t<3)assert.deepEqual(a,b);else assert.notDeepEqual(a,b);
}
// Item identity, not the label, determines possession.
const same=structuredClone(w);
const [a,b]=Object.values(same.items);
a.at=same.start;b.at=other(same.edges[0],a.at);b.name=a.name;b.value=a.value;b.weight=a.weight;
const both=['TAKE_'+a.id,'MOVE_'+b.at,'TAKE_'+b.id].reduce((s,id)=>step(same,s,id),init(same));
assert.equal(observe(same,both).unbanked,a.value*2);
assert.deepEqual(step(same,both,'DROP_'+a.id).bag,[b.id]);

// Synthetic full exposure for the transport limit, not a claimed playthrough.
let peak=0;
for(const n of [25,50]){
  const run=start({profile:n,seed:'budget',cat:'neo'}),{s,w}=run;
  s.known=w.edges.map(e=>e.key);s.seen=Object.keys(w.nodes);
  s.log=w.events.flatMap(e=>['alert','hit','expire'].map(type=>({time:10,id:e.id,type,mid:false})));
  s.t=w.limit-1;s.actions=Array(s.t).fill('DROP_I99');s.d=s.t;
  s.bag=Object.keys(w.items).slice(0,w.capacity);
  const bytes=size(JSON.stringify(request(run)));
  assert(bytes<=16384);peak=Math.max(bytes,peak);
}
console.log('GI06/07/12/18 부분 관찰·중복 보물·기록 보존·최대 부하',peak,'B');
const perf=performance.now();
for(const [i,w] of twins.entries()){
  const best=await bestFound(w,[init(w)],()=>false);
  assert.equal(best.score,i?10000:16000);
}
const state=init(base.w);state.bag=Object.values(base.w.items).filter(i=>i.weight===1).map(i=>i.id);
const memory=process.memoryUsage().heapUsed;
const outcome=escape(base.w,state);
assert(outcome);
console.log('GI13 계산 시료',Math.round(performance.now()-perf),'ms, 전경 탐색',outcome.expanded,'최대 시간층',outcome.peak,'힙 변화',process.memoryUsage().heapUsed-memory);
for(const code of ['DEV','VAL','DEV2','VAL2']){
  const set=JSON.parse(readFileSync('evidence/G01-archipelago/'+code+'-summary.json'));
  for(const n of [25,50]){
    const t=set[n];
    if(code.endsWith('2')){
      const weather=JSON.parse(readFileSync('evidence/G01-archipelago/'+code+'-weather.json'));
      assert.equal(weather.generator,set.generator);
      const row=weather[n];
      assert.equal(row.maps,100);assert.equal(row.up+row.down,row.scores);
      assert(t.policies.react.impact>=30&&t.policies.react.changes>=15);
    }
    assert.equal(t.misses,0);assert.equal(t.pairs.n,100);assert.equal(t.safe.n,100);
    assert.equal(t.policies.random.runs,500);
    for(const c of [t.pairs,t.safe])for(const pair of [...c.wins,...c.losses,...c.misses]){
      replayPair(pair);
      for(const r of pair){
        const replay=showBot(n,'neo',r.policy,r.seed,set.generator);
        assert.deepEqual(replay.s.actions,r.actions);
      }
    }
    const sea=createWorld(n,'GI14');
    const view=observe(sea,init(sea)),snap=structuredClone(view);
    const hold=pilot('hold'),react=pilot('react');
    assert.equal(hold.decide(view),react.decide(view));assert.deepEqual(hold.stats,react.stats);
    assert.deepEqual(view,snap);
  }
}
console.log('GI14 고정 정책, 비교 표본과 승리·손실·미승선 사례 재생 PASS');
