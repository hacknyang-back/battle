import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {createRun,desk,division,protocol,request,restoreRun,promptText,parseReply} from '../src/relay.mjs';
import {replay} from '../src/replay.mjs';
import golden from '../fixtures/golden.json' with {type:'json'};

const owner=Symbol(), stranger=Symbol();
const start=()=>createRun({id:'archon',name:'아르콘'},'규약 시험','미확인');
const fail=(fn,code)=>assert.throws(fn,e=>e.code===code);
const game=start();
const d=desk(game,owner);
const message=(action,extra={})=>({protocol,run_id:game.game.run_id,decision_id:'d01',action,...extra});
const msg=message('MOVE_A');
const initial=request(game);
assert.deepEqual(initial.legal,['MOVE_A']);
assert(!/규약 시험|아르콘|미확인|seed|best|canBoard|nickname|mascot|effort/.test(promptText(game)));
assert.deepEqual(JSON.parse(promptText(game).split('\n')[1]),initial);
fail(()=>d.submit(stranger,msg),'AUTH');
fail(()=>d.preview(stranger,'MOVE_A'),'AUTH');
fail(()=>d.note(stranger,'handoff'),'AUTH');
fail(()=>d.preview(owner,JSON.stringify(msg)),'FORMAT');
assert.deepEqual(d.preview(owner,JSON.stringify(msg),true),msg);
for(const [text,code] of [
  ['','EMPTY'],[' '.repeat(2049),'SIZE'],['글'.repeat(700),'SIZE'],['MOVE_A MOVE_L','FORMAT'],
  ['MOVE_A\nDROP_A','FORMAT'],['MOVE_A\0','FORMAT'],['**MOVE_A**','FORMAT'],
  ['MOVE_P','ILLEGAL'],['move_a','FORMAT'],['TAKE_S','ILLEGAL'],['DROP_L','ILLEGAL'],
  ['<img src=x onerror=alert(1)>','FORMAT'],['<script>throw 1</script>','FORMAT'],
  ['javascript:alert(1)','FORMAT'],['{"action":"MOVE_A"}','JSON'],
  [JSON.stringify({...msg,score:10}),'JSON'],[JSON.stringify({...msg,action:['MOVE_A']}),'JSON'],
  [JSON.stringify(msg).replace('{','{"action":"MOVE_P",'),'JSON'],
  [JSON.stringify({...msg,protocol:'bad'}),'VERSION'],[JSON.stringify({...msg,run_id:'other'}),'RUN'],
  [JSON.stringify({...msg,decision_id:'d02'}),'STALE']
]) fail(()=>d.preview(owner,text,text.startsWith('{')),code);
fail(()=>parseReply('MOVE_A'),'JSON');
assert.deepEqual(d.snapshot(),game);
const other=desk(start(),owner);
fail(()=>other.submit(owner,msg),'RUN');
const failing=desk(game,owner,()=>{throw Error('저장 실패')});
assert.throws(()=>failing.submit(owner,msg),/저장 실패/);
assert.deepEqual(failing.snapshot(),game);
d.note(owner,'retry');
fail(()=>d.note(owner,'retry'),'RETRY');
assert.deepEqual(request(d.snapshot()),initial);
const receipt=d.submit(owner,d.preview(owner,' \nMOVE_A '));
assert.deepEqual(receipt,d.submit(owner,msg));
assert.equal(d.snapshot().game.actions.length,1);
fail(()=>d.submit(owner,{...msg,action:'MOVE_L'}),'CONFLICT');
fail(()=>d.preview(owner,JSON.stringify(msg),true),'STALE');
d.note(owner,'pause');
const resumed=desk(restoreRun(JSON.stringify(d.snapshot())),owner);
resumed.note(owner,'resume');
assert.deepEqual(request(resumed.snapshot()),request(d.snapshot()));
const take=resumed.preview(owner,'TAKE_A');
fail(()=>resumed.submit(owner,take,'human'),'CORRUPT');
resumed.note(owner,'handoff');
resumed.submit(owner,take,'human');
assert.equal(division(resumed.snapshot()),'사람 개입');
for(const change of [r=>r.events.pop(),r=>r.game.end.score=123,r=>r.model='<img>',r=>r.effort='',
  r=>r.events[0].at=8,r=>r.events.push({at:2,type:'relay',value:'MOVE_L'})]){
  const r=resumed.snapshot();
  change(r);
  assert.throws(()=>restoreRun(JSON.stringify(r)));
}
console.log('T13 PASS | 권한·범위·길이·잘못된 규격·중복과 충돌·재시도·원자 저장·재개·인계');
const repeated=desk(start(),owner);
for(let n=0;n<300;n++) repeated.note(owner,'pause');
assert.equal(repeated.snapshot().events.length,3);
repeated.submit(owner,repeated.preview(owner,'MOVE_A'));
assert.equal(repeated.snapshot().game.actions.length,1);
console.log('같은 수에서 중단 요청 300회 뒤에도 제출 가능 PASS');
for(const c of golden.cases){
  const connection=desk(start(),owner);
  let last;
  for(const action of c.actions){
    const text=promptText(connection.snapshot());
    const view=JSON.parse(text.split('\n')[1]);
    assert.deepEqual(view,request(connection.snapshot()));
    assert(view.legal.includes(action));
    last=connection.preview(owner,action);
    connection.submit(owner,last);
  }
  const row=connection.snapshot();
  assert.deepEqual(row.game.end,c.end);
  assert.deepEqual(replay(JSON.stringify(row.game)),row.game);
  assert.equal(connection.submit(owner,last).t,row.game.actions.length);
  fail(()=>connection.submit(owner,{...last,decision_id:'d99'}),'CLOSED');
  fail(()=>request(row),'CLOSED');
}
console.log('예시 5경로 전달과 재생 PASS | 종료 뒤 새 입력 거부');

// 한 프로세스에서 한 경기만, 응답을 확인하고 나서 다음 요청을 보낸다.
const child=spawn(process.execPath,['examples/participant.mjs'],{windowsHide:true,stdio:['pipe','pipe','inherit']});
const finished=once(child,'exit');
const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
const timer=setTimeout(()=>child.kill(),10000);
const external=desk(start(),owner);
try {
  while(external.snapshot().game.interruption){
    const row=external.snapshot();
    const payload=JSON.stringify(request(row));
    assert.deepEqual(JSON.parse(payload),JSON.parse(promptText(row).split('\n')[1]));
    child.stdin.write(payload+'\n');
    const {done,value}=await lines.next();
    assert(!done);
    external.submit(owner,external.preview(owner,value,true));
  }
  child.stdin.end();
  assert.equal((await finished)[0],0);
}finally {clearTimeout(timer);if(child.exitCode===null)child.kill()}
const result=external.snapshot();
assert.deepEqual(result.game.actions,golden.cases[1].actions);
assert.deepEqual(result.game.end,golden.cases[1].end);
assert.deepEqual(restoreRun(JSON.stringify(result)),result);
console.log('T14·V05 PASS | 별도 표준 입출력 프로그램',result.game.actions.length,'회 교환,',result.game.end.status,result.game.end.score,'점, 모델 호출 0회');
