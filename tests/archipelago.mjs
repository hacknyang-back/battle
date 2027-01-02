import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {key,verify} from '../tools/verify-archipelago.mjs';
import {createWorld,waterway,paths,other,draw,edgeKey,sequence} from '../src/tide.mjs';
import {init,step,result,observe,legal,lane} from '../src/archipelago.mjs';
import {escape} from '../src/rescue.mjs';
import {start,apply,branch,restore,archive,note,authorize,request,reply,size} from '../src/voyage.mjs';

const line=(w,actions,s=init(w))=>actions.reduce((r,a)=>step(w,r,a),s);
const wait=n=>Array(n).fill('WAIT');
const id=s=>key(s.t,s.at,s.bag,s.lost,s.boarded);
const moves=(w,s)=>legal(w,s).map(a=>a.id);
const [X,Y]=verify();
let transitions=0;
for(const tree of [X,Y]) {
  const w=waterway(tree===X),visited=new Set();
  function brute(k,drop) {
    const r=tree.graph.get(k);
    if(!r.total||!Object.keys(r.next).length)return r.board?r.best:-1;
    return Math.max(-1,...Object.entries(r.next).filter(([a])=>!a.startsWith('TAKE')&&(drop||!a.startsWith('DROP'))).map(([,v])=>brute(v,drop)));
  }
  function visit(s) {
    const k=id(s);
    if(visited.has(k))return;
    visited.add(k);
    const row=tree.graph.get(k);
    assert.deepEqual(moves(w,s),Object.keys(row.next).sort(),k);
    for(const drop of [true,false])assert.equal(escape(w,s,drop)?.score??-1,brute(k,drop),k);
    const initial=structuredClone(s);
    for(const [a,q] of Object.entries(row.next)) {
      const n=step(w,s,a);transitions++;
      assert.equal(id(n),q);visit(n);
    }
    assert.deepEqual(initial,s);
    if(!moves(w,s).length)assert.equal(result(w,s).score,row.best);
  }
  visit(init(w));assert.equal(visited.size,tree.graph.size);
}
console.log('GI03/13 전 상태·전이와 두 탈출 분석',X.graph.size+Y.graph.size,transitions);
const x=waterway(true),y=waterway(false),atJ=['MOVE_A','MOVE_J'];
const j=line(x,atJ);
assert.deepEqual(observe(x,j),observe(y,j));
assert.equal(step(x,j,'MOVE_B').at,'B');
assert.throws(()=>line(x,[...atJ,'MOVE_B','MOVE_J']));
assert.throws(()=>line(y,[...atJ,'WAIT','MOVE_C']));
const near=step(y,j,'WAIT');
assert(moves(y,{...near,bag:['A','J']}).includes('MOVE_B'));
assert(!moves(y,{...near,bag:['A','C']}).includes('MOVE_B'));
assert(!moves(y,{...near,bag:['A','C'],at:'B'}).includes('MOVE_J'));
assert.throws(()=>line(x,['MOVE_A','TAKE_A','DROP_A','TAKE_A']));
const p=line(y,[...atJ,'MOVE_B','MOVE_P',...wait(2)]);
assert.deepEqual(result(y,step(y,p,'BOARD_P')),{status:'boarded',score:0});
assert.throws(()=>step(y,step(y,p,'WAIT'),'BOARD_P'));
assert.deepEqual(result(y,line(y,wait(8))),{status:'missed',score:0});
assert.deepEqual(result(y,j),{status:'incomplete',score:null});
// Mutants live only in the test. Each should violate a specific invariant.
const mutant=structuredClone(x);mutant.events[0].start=2;
assert.throws(()=>line(mutant,[...atJ,'MOVE_B']));
const late=structuredClone(y);late.ports[0].due++;
assert.notDeepEqual(moves(late,step(y,p,'WAIT')),moves(y,step(y,p,'WAIT')));
const wide=structuredClone(y);wide.edges.find(e=>e.key==='B-J').cap++;
assert.notDeepEqual(moves(wide,{...near,bag:['C','A']}),moves(y,{...near,bag:['C','A']}));
assert.notDeepEqual(moves(x,{...j,bag:[]}),moves(x,{...j,lost:['J']}));
assert.notDeepEqual({...observe(x,j),future:x.events[0].key},{...observe(y,j),future:y.events[0].key});
assert.notEqual((X.stats[3]+Y.stats[3])/2,11500);
assert.equal(draw(['tide/1','test'],100),createHash('sha256').update('["tide/1","test",0]').digest().readUInt32BE()%100);
function validate(w) {
  const n=w.profile,R=n/5,items=Object.values(w.items),r=paths(w,w.start);
  assert.equal(r.size,n);
  assert.equal(new Set(w.edges.map(e=>e.key)).size,8*R);
  assert(w.edges.every(e=>e.a!==e.b&&e.key===edgeKey(e.a,e.b)));
  assert.equal(w.edges.filter(e=>e.cost===2).length,6*R/5);
  assert.equal(w.edges.filter(e=>e.cap===3).length,4*R/5);
  for(const a of r.keys())assert([2,3,4,5].includes(w.edges.filter(e=>other(e,a)).length));
  for(const p of w.ports) {
    assert(p.at!==w.start&&!items.some(i=>i.at===p.at));
    assert(paths(w,w.start,other(r.get(p.at)[0],w.start)).has(p.at));
  }
  assert.equal(new Set(items.map(i=>i.at)).size,2*R);
  assert(items.some(i=>i.weight===1&&r.get(i.at).length===1));
  for(const zone of sequence(R)) {
    const pair=items.filter(i=>w.nodes[i.at]===zone);
    assert.equal(pair.length,2);assert(pair.filter(i=>i.weight===4).length<2);
  }
  assert.deepEqual([1,2,3,4].map(k=>items.filter(v=>v.weight===k).length),[3,3,2,2].map(v=>v*R/5));
  assert(w.edges.filter(e=>e.safe).every(e=>e.cost===1&&e.cap===w.capacity));
  const dest=w.ports.at(-1).at;
  assert(r.get(dest).every(e=>e.safe));
  let s=init(w);
  for(const e of r.get(dest))s=step(w,s,'MOVE_'+other(e,s.at));
  assert(step(w,s,'BOARD').boarded);
  for(const a of w.events) {
    assert(!w.edges.find(e=>e.key===a.key).safe);
    assert(w.events.every(b=>b===a||a.key!==b.key||a.end<=b.alert||b.end<=a.alert));
  }
}
let maximum=0;
for(const n of [25,50]) {
  const fixed=createWorld(n,'reserve',true);
  validate(fixed);
  const ids=Object.keys(fixed.nodes);
  assert.deepEqual(fixed.ports.map(p=>paths(fixed,fixed.start).get(p.at).length),n===25?[5,4]:[6,7,4]);
  assert.equal(fixed.edges.filter(e=>ids.indexOf(e.a)%5===1&&ids.indexOf(e.b)%5===3).length,n/5);
  const signatures=new Set();
  for(let i=0;i<50;i++) {
    const w=createWorld(n,'GI-'+i);
    validate(w);
    assert.deepEqual(w,createWorld(n,'GI-'+i));
    signatures.add(w.ports.map(p=>paths(w,w.start).get(p.at).length).join());
  }
  assert(signatures.size>1);
  const w=createWorld(n,'pair'),s=init(w);
  const e=w.edges.find(e=>e.a===w.start),b=e.b;
  const visible=observe(w,s),nearby=structuredClone(w);
  const item=Object.values(nearby.items).find(i=>nearby.edges.some(edge=>other(edge,w.start)===i.at));
  item.value++;
  const foggy=structuredClone(w);
  const inner=foggy.edges.find(edge=>!other(edge,w.start)&&paths(w,w.start).get(edge.a).length<=2&&paths(w,w.start).get(edge.b).length<=2);
  inner.cost=3-inner.cost;
  for(const alt of [nearby,foggy]) {
    assert.deepEqual(visible,observe(alt,s));
    assert.notDeepEqual(observe(alt,step(alt,s,'SCOUT')),observe(w,step(w,s,'SCOUT')));
  }
  const event={id:1,key:e.key,kind:'close',zone:0,start:4,end:7,alert:2,hit:true,prob:70};
  w.events=[event];e.cost=2;
  const alt=structuredClone(w);alt.events[0].hit=false;
  const warned=line(w,wait(2));
  assert.deepEqual(observe(w,warned),observe(alt,warned));
  for(const sea of [w,alt]) {
    const v=observe(sea,step(sea,warned,'SCOUT'));
    assert.equal(v.forecasts[0].outcome,sea.events[0].hit);
    assert(!v.legal.some(a=>a.id==='SCOUT'));
    const at4=line(sea,['WAIT','SCOUT'],warned);
    assert.deepEqual(at4.intel,[]);
    assert.equal(at4.log.at(-1).type,sea===w?'hit':'clear');
  }
  const cross=t=>line(w,[...wait(t),'MOVE_'+b]);
  assert.equal(cross(1).log[0].mid,true);
  assert.equal(cross(3).log.at(-1).type,'hit');
  assert.equal(cross(3).t,5);assert.equal(cross(3).d,4);
  assert.equal(cross(3).at,b);
  assert(!moves(w,cross(3)).includes('MOVE_'+w.start));
  assert.throws(()=>cross(5));
  const another=w.edges.find(l=>other(l,w.start)&&l!==e);another.cost=2;
  assert.equal(line(w,[...wait(6),'MOVE_'+other(another,w.start)]).log.at(-1).mid,true);
  assert.equal(cross(7).at,b);
  assert.throws(()=>cross(w.limit-1));
  assert.deepEqual(line(w,wait(5)).log,cross(3).log.map(v=>({...v,mid:false})));
  event.kind='wind';
  assert.equal(lane(w,e,4).cost,1);assert.equal(lane(w,e,7).cost,2);
  event.kind='wave';e.cost=1;
  assert.equal(lane(w,e,4).cost,2);assert.equal(lane(w,e,7).cost,1);
  const port=w.ports.at(-1);
  event.start=w.limit;
  const last=step(w,{...s,t:w.limit-1,at:port.at},'BOARD');
  assert.equal(last.log.length,0);assert(last.boarded);
  const cats=JSON.parse(readFileSync('fixtures/roster.json')).cats;
  for(const cat of cats) {
    let run=start({profile:n,seed:'same',cat:cat.id,model:cat.name});
    run=apply(run,'SCOUT');
    assert.deepEqual(run.w,createWorld(n,'same'));
    const q=request(run);delete q.run_id;
    if(cat===cats[0])maximum=Math.max(maximum,size(JSON.stringify(q)));
    assert.deepEqual(q,JSON.parse(JSON.stringify(q)));
    assert.deepEqual(restore(JSON.stringify(run.record)),run);
  }
}
console.log('GI04–08 지도 100개, 지형·시야 쌍·정찰·중간 방송·마감·19냥이 통과',maximum);
