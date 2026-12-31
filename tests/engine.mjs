import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {init,legal,step,observe,result,compare,island} from '../src/island.mjs';
import {record,replay} from '../src/replay.mjs';
import golden from '../fixtures/golden.json' with {type:'json'};
import roster from '../fixtures/roster.json' with {type:'json'};

const oracle = (...args) => execFileSync(process.execPath,['tools/verify-island.mjs',...args]);
assert.deepEqual(oracle(),readFileSync('evidence/01/verification.md'));
const graph = new Map(JSON.parse(oracle('--graph')).map(([key,end,next])=>[key,{end,next:new Map(next)}]));
function key(s) {
  const letters = mask => island.items.filter((_,i)=>mask & (1<<i)).map(x=>x.at).sort().join('');
  return [s.t,s.at,letters(s.bag),letters(s.bag | s.discarded)].join('/');
}
const visited = new Set();
let paths=0, boarded=0, max=-1, winners=[], transitions=0;
const moves=[];
function enumerate(s) {
  const k = key(s);
  if (!visited.has(k)) {
    const expected=graph.get(k);
    assert(expected,k);
    assert.deepEqual(result(s),expected.end,k);
    const actions=legal(s);
    const next=new Map(actions.map(a=>[a,key(step(s,a))]));
    assert.equal(next.size,actions.length);
    assert.deepEqual(next,expected.next,k);
    assert.deepEqual(observe(s,moves).legal,actions);
    transitions+=actions.length;
    visited.add(k);
  }
  const end=result(s);
  if (end.status==='playing') {
    for(const action of legal(s)) {
      moves.push(action);
      enumerate(step(s,action));
      moves.pop();
    }
  } else {
    paths++;
    if(end.status==='boarded') boarded++;
    if(end.score>max) { max=end.score; winners=[]; }
    if(end.score===max) winners.push([...moves]);
  }
}
enumerate(init());
assert.equal(visited.size,graph.size);
assert.deepEqual([visited.size,transitions,paths,boarded,max,winners.length],[1193,2730,110060,1041,16000,1]);
assert.deepEqual(winners[0],golden.cases[3].actions);
console.log('01 기준 출력 일치 | 전 상태와 전이 대조 PASS',visited.size,transitions,paths,boarded,max,winners.length);

const run=(actions,meta={})=>record({run_id:'test',mascot_id:'neo',nickname:'보리',controller:'design',...meta},actions);
const examples=golden.cases.map(c=>{
  const rec=run(c.actions,{run_id:c.id,branch:c.branch});
  assert.deepEqual(rec.end,c.end);
  const raw=JSON.stringify(rec);
  for(let i=0;i<100;i++) assert.deepEqual(replay(raw),rec);
  assert.equal(JSON.stringify(rec),raw);
  console.log(c.id,rec.end.status,rec.end.t,rec.end.score,'100회 동일',Buffer.byteLength(raw),'바이트');
  return rec;
});
const [first,safe]=examples;
const original=JSON.stringify(first);
const observation=observe(init(),[]);
assert.deepEqual(observation.legal,['MOVE_A']);
assert.equal(observation.left,12);
observation.items.pop();
assert.equal(island.items.length,4);
assert.throws(()=>{island.rules.limit=11});
const j={...first.frames[5],t:8};
assert(!visited.has(key(j)));
assert.equal(result(j).weight,3);
assert.equal(step(j,'MOVE_B').t,9);
assert.throws(()=>step({...j,t:9},'MOVE_B'));
assert.throws(()=>step({...j,bag:6},'MOVE_B'));
const b=step(j,'MOVE_B');
assert.equal(result(step(b,'MOVE_P')).status,'boarded');
assert.equal(result(step(b,'MOVE_J')).status,'playing');
const flood=result(step(b,'DROP_A'));
assert.equal(flood.status,'flooded');
const empty=run(['MOVE_A','MOVE_L','MOVE_J','MOVE_B','MOVE_P']);
assert.equal(empty.end.score,0);
assert(compare(empty.end,flood)<0);
assert.equal(compare(flood,first.end),0);
assert(compare(safe.end,examples[4].end)<0);
assert.throws(()=>step(empty.frames.at(-1),'MOVE_F'));
assert.throws(()=>step(first.frames[2],'TAKE_A'));
assert.throws(()=>step(step(first.frames[2],'DROP_A'),'TAKE_A'));
assert.throws(()=>step(first.frames[9],'TAKE_C'));
assert.throws(()=>step(init(),'MOVE_A MOVE_L'));
const interrupted=record(first,['MOVE_A'],'cancelled');
assert.equal(replay(JSON.stringify(interrupted)).end.score,null);
assert.throws(()=>record(first,['MOVE_A']));
for (const [change,reason] of [
  [x=>x.end.score=19000,/score/],[x=>x.end.t=11,/end.t/],
  [x=>x.frames[2].t=3,/frames.2.t/],[x=>x.frames[2].bag=0,/bag/],
  [x=>x.game='last-boat/2',/game/],[x=>x.map='other',/map/],
  [x=>x.actions[0]='MOVE_P',/불법/],[x=>x.actions.push('MOVE_J'),/행동 수/],
  [x=>x.extra=1,/불일치/],[x=>x.nickname='a'.repeat(49),/별명/]
]) {
  const x=structuredClone(first);
  change(x);
  assert.throws(()=>replay(JSON.stringify(x)),reason);
}
assert.throws(()=>replay('가'.repeat(90000)),/크기/);
assert.throws(()=>replay('{'),/JSON/);
for (const [i,cat] of roster.cats.entries()) {
  const copy = run(first.actions,{mascot_id:cat.id,nickname:cat.name});
  const speed=i%2?0.5:1;
  const frames=copy.frames.map((frame,index)=>({frame,shownAt:index/speed}));
  assert.deepEqual(frames.map(x=>x.frame),first.frames);
  assert.deepEqual(copy.end,first.end);
  assert.equal(copy.randomness,'none');
}
assert.equal(JSON.stringify(first),original);
console.log('T05~08, V02 PASS | 인공 8수 J, 종료·위조·불변성, 19냥이 및 표시 시간 분리');
