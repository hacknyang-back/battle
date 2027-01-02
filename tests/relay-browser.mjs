import '../tools/build.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';
import golden from '../fixtures/golden.json' with {type:'json'};
import {request,restoreRun} from '../src/relay.mjs';

const capture=process.argv.includes('--capture');
const folder=capture?'evidence/05':'dist/regression';
mkdirSync(folder,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true});
const ctx=await b.newContext({viewport:{width:1366,height:768},hasTouch:true,acceptDownloads:true});
const p=await ctx.newPage();
p.setDefaultTimeout(6000);
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('dialog',async dialog=>{errors.push('대화창');await dialog.dismiss()});
ctx.on('request',r=>{if(/^https?:/i.test(r.url())) errors.push('외부 요청')});
await ctx.route(/^https?:/i,route=>route.abort());
// 실제 PC 클립보드를 덮어쓰지 않고 브라우저가 쓰려는 문자열만 확인한다.
await ctx.addInitScript(()=>{
  window.testCopy='';
  window.executed=0;
  window.violations=0;
  document.addEventListener('securitypolicyviolation',()=>window.violations++);
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
    if(window.copyFailure) throw Error('자동 복사 차단');
    window.testCopy=value;
  }}});
});
const click=id=>p.click('#'+id);
const text=id=>p.textContent('#'+id);
const shot=name=>p.screenshot({path:folder+'/'+name+'.png',animations:'disabled',fullPage:true});
const latest=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('arena.relay.pier-01.v1'))[0]);
const fill=async value=>{await p.fill('#answer',value);await click('checkAnswer')};
async function start(){
  await click('aiMenu');
  await p.fill('#model','형식 시험');
  await p.fill('#effort','미확인');
  await click('launchAI');
}
async function copy() {
  await click('copyTurn');
  const original=await p.evaluate(()=>window.testCopy);
  const payload=JSON.parse(original.split('\n')[1]);
  assert.deepEqual(payload,request(await latest()));
  assert(!original.includes('형식 시험'));
  return payload;
}
async function sendFile(raw){
  await p.setInputFiles('#replyFile',{name:'reply.json',mimeType:'application/json',buffer:Buffer.from(raw)});
}
const reply=(view,action)=>JSON.stringify({protocol:view.protocol,run_id:view.run_id,decision_id:view.decision_id,action});
try {
  await p.goto(pathToFileURL('dist/Arena.html').href+'#classic');
  await p.check('#motion');
  await click('aiMenu');
  await p.fill('#model','<svg onload=alert(1)>');
  await click('launchAI');
  assert.match(await text('setupMessage'),/모델/);
  await p.fill('#model','형식 시험');
  await p.fill('#effort','미확인');
  await click('launchAI');
  const first=await copy();
  await shot('relay-start');
  assert.equal(first.at,'S');
  assert(await p.isHidden('#direct'));
  assert(await p.isHidden('#analysis'));
  await p.keyboard.press('1');
  assert.equal(await text('turn'),'0수');
  await p.evaluate(()=>{window.copyFailure=true});
  await click('copyTurn');
  assert.deepEqual(JSON.parse((await p.inputValue('#manualCopy textarea')).split('\n')[1]),first);
  await p.evaluate(()=>{window.copyFailure=false});
  await fill('MOVE_P');
  assert.match(await text('aiFeedback'),/이번에는/);
  await click('retryTurn');
  assert(await p.isDisabled('#retryTurn'));
  const correction=await p.evaluate(()=>window.testCopy);
  assert.match(correction,/다시 보내/);
  assert.deepEqual(JSON.parse(correction.split('\n')[1]),first);
  assert.deepEqual(await copy(),first);
  for (const data of [
    'MOVE_A MOVE_A','<svg onload="window.executed=1">','<img src="invalid" onerror="window.executed=2">',
    '</textarea><script>window.executed=3</script>','javascript:window.executed=4','MOVE_A\nwindow.executed=5',
    'MOVE_A'+' '.repeat(2100),reply(first,'MOVE_A')
  ]) {
    await fill(data);
    assert(await p.isDisabled('#accept'));
    assert.equal(await text('turn'),'0수');
    assert.equal(await p.evaluate(()=>window.executed),0);
    assert(!(await text('aiFeedback')).includes('executed'));
  }
  assert(!(JSON.stringify(await latest())).includes('executed'));
  assert.equal(await p.evaluate(()=>window.violations),0);
  await fill('MOVE_A MOVE_L');
  await shot('relay-reject');
  await fill('MOVE_A');
  await p.fill('#answer','MOVE_P');
  assert(await p.isDisabled('#accept'));
  console.log('복사 문자열과 차단 시 대체 복사 일치 | HTML·스크립트·다중 행동·초과·다른 경기·수정 후 재확인 PASS');
  for(const [i,a] of golden.cases[3].actions.entries()){
    const view=await copy();
    assert.equal(view.t,i);
    await fill(a);
    assert.equal(await text('turn'),i+'수');
    assert.match(await text('aiFeedback'),new RegExp(a));
    if(i===5) await shot('relay-preview');
    await click('accept');
    assert.equal(await text('turn'),(i+1)+'수');
    assert(await p.isDisabled('#accept'));
    if(i===2){
      const before=await copy();
      await click('pauseAI');
      await p.reload();
      await click('aiMenu');
      await p.click('#aiList button');
      assert.deepEqual(await copy(),before);
      await fill(reply(first,'MOVE_A'));
      assert(await p.isDisabled('#accept'));
    }
  }
  assert.equal(await text('score'),'16,000점');
  assert.match(await text('division'),/AI만 참여.*사용자 신고/);
  assert.match(await text('proof'),/행동 재현 확인/);
  assert.match(await text('pilot'),/사용자 입력.*형식 시험.*미확인/);
  const completed=restoreRun(JSON.stringify(await latest()));
  assert.deepEqual(completed.game.end,golden.cases[3].end);
  for(const type of ['pause','resume','retry','reject']) assert(completed.events.some(e=>e.type===type));
  await shot('relay-finish');
  await p.reload();await click('aiMenu');await p.click('#aiList button');
  assert.equal(await text('turn'),'0수');
  await p.fill('#seek','12');
  assert.equal(await text('score'),'16,000점');
  await click('branch');
  await click('back');
  assert.equal(await text('score'),'16,000점');
  console.log('수동 전달 화면 자동 입력 F04 12수 16000점 | 중단·복귀·재생 및 신고 배지 PASS');
  await p.setViewportSize({width:360,height:800});
  await start();
  const current=await copy();
  if(!(await p.locator('#exchange').evaluate(el=>el.open))) await p.click('#exchange summary');
  const download=p.waitForEvent('download');
  await click('downloadTurn');
  const downloaded=await download;
  assert.deepEqual(JSON.parse(readFileSync(await downloaded.path(),'utf8')),current);
  await sendFile(' '.repeat(2049));
  assert.match(await text('aiFeedback'),/2,048/);
  await sendFile('MOVE_A');
  await p.waitForFunction(()=>document.querySelector('#aiFeedback').textContent.includes('JSON'));
  assert(await p.isDisabled('#accept'));
  for(const [fields,message] of [[{decision_id:'d09'},'현재 수'],[{run_id:'wrong'},'다른 경기']]){
    await sendFile(reply({...current,...fields},'MOVE_A'));
    await p.waitForFunction(s=>document.querySelector('#aiFeedback').textContent.includes(s),message);
    assert(await p.isDisabled('#accept'));
    assert.equal(await text('turn'),'0수');
  }
  await sendFile(reply(current,'MOVE_A'));
  await p.waitForSelector('#accept:enabled');
  await p.tap('#accept');
  await click('handoff');
  await p.tap('#alternatives button:first-child');
  await p.tap('#accept');
  assert.equal(await text('division'),'사람 개입');
  assert.match(await text('proof'),/인계 시도 1회.*사람 선택 2수/);
  await shot('relay-mobile');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const mixed=await latest();
  assert.deepEqual(mixed.game.actions,['MOVE_A','MOVE_S']);
  for(const a of ['MOVE_A','MOVE_L','MOVE_J','MOVE_B','MOVE_P']){
    await sendFile(reply(await copy(),a));await p.waitForSelector('#accept:enabled');await click('accept');
  }
  assert.equal(await text('score'),'0점');
  assert.equal(await text('division'),'사람 개입');
  assert.match(await text('proof'),/행동 재현 확인/);
  assert.equal(await p.evaluate(()=>localStorage.getItem('arena.human.last-boat.1.pier-01')),null);
  await start();
  await fill('MOVE_A');
  const second=await ctx.newPage();
  await second.goto(pathToFileURL('dist/Arena.html').href+'#classic');
  await second.click('#aiMenu');
  await second.locator('#aiList button').first().click();
  await second.fill('#answer','MOVE_A');
  await second.click('#checkAnswer');await second.click('#accept');
  await click('accept');
  assert.match(await text('aiFeedback'),/다른 창/);
  assert.deepEqual((await latest()).game.actions,['MOVE_A']);
  await second.close();
  console.log('다른 창에서 먼저 진행한 기록 덮어쓰기 거부 PASS');
  assert.equal(await p.evaluate(()=>window.violations),0);
  assert.deepEqual(errors,[]);
  console.log('JSON 요청 저장·응답 읽기·사람 인계·기록 격리·터치 PASS | 페이지 오류·외부 요청 0');
} finally {await b.close()}
