import assert from 'node:assert/strict';
import {createInterface} from 'node:readline';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {writeFileSync,mkdirSync} from 'node:fs';
import {apply,start,authorize,archive,restore,reply,request,size,note,intervention,storageKey} from '../src/voyage.mjs';

const ai=(profile,seed='Trial')=>start({profile,seed,cat:'neo',mode:'ai',model:'형식 시험'});
const first=ai(25),q=request(first),token=Symbol(),submit=authorize(first,token);
const packet=({protocol,run_id,decision_id},action)=>({protocol,run_id,decision_id,action});
const a=packet(q,'WAIT'),raw=JSON.stringify(a);
assert.equal(reply(raw,q),'WAIT');
for(const text of [raw.slice(0,-1),raw.replace('{','{"action":"WAIT",'),raw.replace('WAIT','wait'),
  raw.replace('WAIT','WAIT\n'),raw+'{}',raw.replace('WAIT','MOVE_N100'),raw.replace('WAIT','MOVE_A'),
  raw.replace('turn/2','turn/1'),raw.replace('d01','d20'),raw.replace('WAIT','<script>'),raw.replace('WAIT','WAIT;dir'),
  raw.replace('"WAIT"','{"a":1}'),raw.replace('WAIT','W\\u0041IT'),raw+' '.repeat(2048)])
  assert.throws(()=>reply(text,q));
for(const text of ['WAIT NOW','WAIT\n','WAIT\x00','WAIT && whoami','`WAIT`','<b>WAIT</b>',raw,'한'.repeat(700)])
  assert.throws(()=>reply(text,q,true));
assert.throws(()=>submit(first,Symbol(),a));
assert.throws(()=>submit(first,token,{...a,run_id:crypto.randomUUID()}));
const sent=submit(first,token,a);
assert.equal(submit(sent.run,token,a).receipt,sent.receipt);
assert.throws(()=>submit(sent.run,token,{...a,action:'SCOUT'}));
const err=note(first,'bad-format'),again=note(err,'retry');
assert.deepEqual(request(again),q);
assert.throws(()=>note(again,'retry'));
const rejected=note(again,'bad-id');
assert.throws(()=>submit(rejected,token,a));
const human=apply(note(note(rejected,'pause'),'resume'),'WAIT','human');
assert(intervention(human.record));assert.deepEqual(restore(JSON.stringify(human.record)),human);
assert.throws(()=>start({...first.record,model:'<script>'}));
const memory=new Map(),db={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
const vault=archive(db),stale=archive(db);
vault.save(first);assert.throws(()=>stale.save(sent.run));
const saved=memory.get(storageKey);
const fail=archive({...db,setItem(){throw Error('quota')}});
fail.save(human);assert(fail.warning);assert.equal(memory.get(storageKey),saved);
const bad=archive({getItem:()=>'[{"game":"unknown"}]',setItem(){assert.fail()}});
assert(bad.warning);
let max=0;
for(const n of [25,50])for(const miss of [false,true]){
  const child=spawn(process.execPath,['examples/sea-participant.mjs',...(miss?['--wait']:[])],{windowsHide:true,stdio:['pipe','pipe','inherit']});
  const done=once(child,'close'),reader=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  let run=ai(n,'port-'+n);
  const channel=authorize(run,token);
  try{
    while(run.record.end.score===null){
      const q=request(run),line=JSON.stringify(q);
      max=Math.max(max,size(line));
      assert(!/seed|generator|model|cat"|solution|future|hash/.test(line));
      child.stdin.write(line+'\n');
      const {value}=await reader.next();
      const act=reply(value,q);
      assert.equal(reply(act,q,true),act);
      const manual=apply(run,act);
      run=channel(run,token,JSON.parse(value)).run;
      assert.deepEqual(manual,run);
    }
  }finally{child.stdin.end()}
  assert.equal((await done)[0],0);
  assert.equal(run.s.boarded,!miss);
  const json=JSON.stringify(run.record);
  assert.deepEqual(restore(json),run);
  for(const fn of [r=>r.game='future',r=>r.turns.push(r.turns[0]),r=>r.end.score++,r=>r.turns[0].t++,
    r=>r.turns[0].bag.push('I00'),r=>r.turns[0].action='MOVE_Q',r=>r.extra=true]){
    const copy=structuredClone(run.record);fn(copy);assert.throws(()=>restore(JSON.stringify(copy)));
  }
  for(const damaged of [json.slice(0,-3),json+' '.repeat(65536),json.replace('{','{"id":"bad",')])assert.throws(()=>restore(damaged));
  console.log('GI10',n,run.s.d,run.record.end,size(json),'B');
}
if(process.argv.includes('--example')) {
  const d=request(start({...first.record,id:'00000000-0000-4000-8000-000000000001'}));
  mkdirSync('evidence/G01-archipelago',{recursive:true});
  writeFileSync('evidence/G01-archipelago/turn.json',JSON.stringify(d));
  writeFileSync('evidence/G01-archipelago/reply.json',JSON.stringify(packet(d,d.legal[0].id)));
}
console.log('GI10–12 수동·프로그램·오류·권한·복구 PASS, 요청 최대',max);
