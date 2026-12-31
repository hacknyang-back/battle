import assert from 'node:assert/strict';
import {createInterface} from 'node:readline';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {R01} from '../src/sprint.mjs';
import {enter,commit,requestRace,parseRace,submitRace,restoreRace,forkRace,reject,pauseRace,library} from '../src/sprint-log.mjs';
import roster from '../fixtures/roster.json' with {type:'json'};

const fresh=()=>enter({cat:'neo',course:R01,kind:'ai'});
const a=fresh(),q=requestRace(a),raw=JSON.stringify(q);
assert.deepEqual(requestRace(enter({...a.record,course:'FMWHWF',cat:'vault',label:'test'})),q);
assert(!/course|cat"|move"|seed|name"|future|policy|label/.test(raw));
const packet=parseRace('D',q,true),line=JSON.stringify(packet);
assert.deepEqual(parseRace(line,q),packet);
for(const bad of [line+'{}',line.replace('{','{"action":"D",'),line.replace('d01','d02'),line.replace('D','P D'),
  line.replace(q.run_id,crypto.randomUUID()),line.slice(0,-2),line.replace('D','\\u0044'),line.replace('D','<a>'),line.replace('D','D;whoami'),
  line.replace('{','{"other":0,'),' '.repeat(2049),line+'\r'])assert.throws(()=>parseRace(bad,q));
for(const bad of ['DD','C D','p','C\n','D && echo','<P>','체력'])assert.throws(()=>parseRace(bad,q,true));
const {run,receipt}=submitRace(a,packet);
assert.equal(submitRace(run,packet).receipt,receipt);
assert.throws(()=>submitRace(run,{...packet,action:'P'}));
assert.throws(()=>submitRace(fresh(),packet));
assert.throws(()=>parseRace('D',requestRace(run),true));
const fail=reject(reject(a,'format'),'session');
assert.throws(()=>submitRace(fail,packet));
const hand=commit(pauseRace(pauseRace(fail,true),false),'D','human');
assert.deepEqual(restoreRace(JSON.stringify(hand.record)),hand);
let match;
for(const cat of roster.cats){
  const other=[...'PCPDCD'].reduce((s,c)=>commit(s,c),enter({cat:cat.id,course:R01}));
  if(match)assert.deepEqual(other.race,match.race);
  match=other;
}
const original=JSON.stringify(match.record),branch=commit(forkRace(match,5),'P');
assert.equal(branch.record.end.meters,51);assert.equal(original,JSON.stringify(match.record));
assert.deepEqual(restoreRace(JSON.stringify(branch.record)),branch);
for(const edit of [r=>r.steps[0].rows[4].m++,r=>r.steps[0].rows[1].e--,r=>r.steps[2].rows[0].rank++,r=>r.game='new',
  r=>r.steps[4].move='D',r=>r.steps.pop(),r=>r.steps.push({}),r=>r.end.meters++,r=>r.extra=1]){
  const r=JSON.parse(original);edit(r);assert.throws(()=>restoreRace(JSON.stringify(r)));
}
for(const raw of [original.slice(0,-1),original.replace('{','{"id":"bad",'),' '.repeat(16385)])assert.throws(()=>restoreRace(raw));
const db={getItem(){return this.data??null},setItem(k,v){this.data=v}};
const shelf=library(db),stale=library(db);
shelf.save(a);assert.throws(()=>stale.save(run));
for(let i=0;i<24;i++)shelf.save(commit(forkRace(match,5),'D'));
assert.equal(shelf.rows.length,20);assert(shelf.rows.some(r=>r.id===a.record.id));
const mixed=JSON.stringify([match.record,{game:'broken'},branch.record]);
db.data=mixed;
const protectedShelf=library(db);assert.equal(protectedShelf.rows.length,2);protectedShelf.save(a);
assert.equal(db.data,mixed);assert(protectedShelf.warning);
const child=spawn(process.execPath,['examples/sprint-participant.mjs'],{windowsHide:true,stdio:['pipe','pipe','inherit']});
const done=once(child,'close'),lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
let racer=fresh();
try{
  for(let i=0;i<6;i++){
    const obs=requestRace(racer);
    child.stdin.write(JSON.stringify(obs)+'\n');
    const {value}=await lines.next();
    const answer=parseRace(value,obs);
    assert.equal(answer.action,parseRace(answer.action,obs,true).action);
    racer=submitRace(racer,answer).run;
    assert.deepEqual(restoreRace(JSON.stringify(racer.record)),racer);
  }
}finally{child.stdin.end()}
assert.equal((await done)[0],0);
assert.equal(racer.record.steps.length,6);assert.equal(racer.record.steps.flatMap(s=>s.rows.slice(1)).length,30);
assert.throws(()=>requestRace(racer));
console.log('G02 파일·대화·표준 입출력 6결정 / CPU 30행동, 19냥이, 거절·중복·복구·분기 PASS',racer.record.end);

// A legally replayable race cannot be relabelled as the fixed tutorial.
const free=enter({cat:'neo',course:'FMWHWF'});
assert.throws(()=>restoreRace(JSON.stringify({...free.record,kind:'guide'})));
const full=library({getItem:db.getItem,setItem:db.setItem});
for(let i=0;i<20;i++)full.save(fresh());
assert.throws(()=>full.save(fresh()));
const quota=library({getItem:()=>null,setItem(){throw Error('quota')}});
quota.save(hand);assert.equal(quota.rows.length,1);assert(quota.warning);
console.log('G02 고정 시범 코스·저장 한도·저장 실패 보호 PASS');
