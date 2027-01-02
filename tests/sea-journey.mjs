import '../tools/build.mjs';
import {test,beforeEach,afterEach,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';
import {start,apply,branch,storageKey} from '../src/voyage.mjs';
import {demo} from '../src/scenes.mjs';

const b=await chromium.launch({channel:'chrome',headless:true}),url=pathToFileURL('dist/Arena.html').href+'#classic';
mkdirSync('dist/regression',{recursive:true});
let p,errors;
const click=id=>p.locator('#'+id).click();
const action=id=>p.locator('[data-action="'+id+'"]');
const press=name=>p.getByRole('button',{name,exact:true}).click();
const rows=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)??'[]'),storageKey);
async function load(r){
  await click('seaHistory');
  await p.locator('#seaDialog input').setInputFiles({name:'trip.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(r))});
  await p.waitForSelector('#seaDialog',{state:'hidden'});
}
beforeEach(async()=>{
  p=await b.newPage({viewport:{width:1366,height:768},hasTouch:true});
  p.setDefaultTimeout(2500);
  errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await click('toSea');
});
afterEach(async()=>{await p.close();assert.deepEqual(errors,[])});
after(()=>b.close());

test('시간축 손잡이를 놓지 않고 끝까지 끌고 뒤로 이동',async()=>{
  const bar=p.locator('#seaSeek'),r=await bar.boundingBox();
  await p.mouse.move(r.x+8,r.y+r.height/2);await p.mouse.down();
  await p.mouse.move(r.x+r.width-6,r.y+r.height/2,{steps:28});await p.mouse.up();
  assert.equal(await bar.inputValue(),await bar.getAttribute('max'));
  await p.keyboard.press('ArrowLeft');
  assert.equal(+await bar.inputValue(),+await bar.getAttribute('max')-1);
});
test('AI가 입력한 문구는 지도 이동 후 유지하고 승인만 해제',async()=>{
  await load(start({profile:25,mode:'ai',cat:'neo',seed:'draft'}).record);
  const box=p.getByLabel('군도 AI 답'),approve=p.getByRole('button',{name:'확정',exact:true});
  await box.fill('WAIT');
  for(const id of ['seaPorts','seaHome','seaZoom','seaMinus']){
    await press('답 확인');assert(await approve.isEnabled());
    await click(id);assert.equal(await box.inputValue(),'WAIT');assert(await approve.isDisabled());
  }
  assert.equal((await rows())[0].turns.length,0);
});
test('분기 복귀 시 시범 제목과 비교 상대 유지',async()=>{
  await p.selectOption('#seaModes','8');
  await p.locator('#seaSeek').press('End');
  await press('다른 선택');await press('분기 그만하기');
  assert.match(await p.innerText('#seaTitle'),/진주를 지나친 이유/);
  assert.match(await p.innerText('#seaPair'),/7,000/);
});
test('개인 파일에서 불러온 분기 진행을 중단하고 다시 열기',async()=>{
  const original=demo(3,'neo'),a=branch(original,3);
  await load(a.record);await action('WAIT').click();await press('중단 · 기록 보기');
  const saved=(await rows())[0];
  assert.equal(saved?.id,a.record.id);assert.equal(saved.turns.length,4);
  await p.reload();await click('toSea');await click('seaHistory');
  await p.locator('#seaDialog .seaWide').first().click();
  assert.match(await p.innerText('#seaDeck'),/결정 5/);
});
test('모바일에서 확인한 물건과 무게·버리기 손실·마감 경고 확인 후 마지막 시간 승선',async()=>{
  await p.setViewportSize({width:360,height:800});
  const r=demo(0,'neo');
  let player=start({profile:8,cat:'neo',seed:'X'});
  for(const a of r.s.actions.slice(0,3))player=apply(player,a);
  await load(player.record);
  assert.match(await action('MOVE_C').innerText(),/루비/);
  assert.match(await action('DROP_J').innerText(),/7,000/);
  for(const id of ['MOVE_C','TAKE_C','MOVE_D','MOVE_Q','BOARD_Q']){
    const el=action(id);
    if(id==='BOARD_Q')assert.match(await p.innerText('#seaPanel'),/마지막/);
    await el.tap();await p.waitForTimeout(310);
  }
  assert.equal((await rows())[0].end.score,16000);
  assert.match(await p.innerText('#seaDeadlines'),/승선/);
});
test('시야에 공개된 사건 및 항구 마감으로 이동, 결말 미리 노출 방지',async()=>{
  assert.equal(await p.locator('#seaEvents [data-event]').count(),0);
  assert.equal(await p.locator('#seaEvents [data-due]').count(),2);
  await p.locator('#seaSeek').press('End');
  const marker=p.locator('#seaEvents [data-event]').first();
  assert.equal(await marker.getAttribute('data-event'),'2');
  await marker.click();assert.match(await p.innerText('#seaTitle'),/2시/);
  assert.doesNotMatch(await p.innerText('#seaPanel'),/승선 성공/);
});
test('기존 생성기 저장판의 진행과 같은 조건 재도전',async()=>{
  const r=JSON.parse(readFileSync('tests/sea-v1.json'));
  await load(r);
  assert.match(await p.innerText('#seaTitle'),/3시/);
  await action('WAIT').tap();
  assert.equal((await rows())[0].generator,'tide/1');
  await click('seaExit');await click('toSea');
  const old=demo(3,'neo').record;
  await load(old);await p.locator('#seaSeek').press('End');
  await press('같은 조건 재도전');
  assert.equal((await rows())[0].generator,'tide/1');
  assert.equal((await rows())[0].seed,old.seed);
});

test('두 번 거절 후 화면 회전과 복구에도 중단 안내 유지',async()=>{
  await load(start({profile:50,mode:'ai',cat:'neo',seed:'rotate'}).record);
  await p.getByLabel('군도 AI 답').fill('WAIT WAIT');
  await press('답 확인');await press('답 확인');
  assert.match(await p.innerText('#seaPanel'),/두 번 거절/);
  await p.setViewportSize({width:390,height:844});await p.waitForTimeout(100);
  assert.match(await p.innerText('#seaPanel'),/두 번 거절/);
  await press('중단 · 기록 보기');await p.locator('#seaDialog .seaWide').first().click();
  assert.match(await p.innerText('#seaPanel'),/두 번 거절/);
  assert(await p.getByLabel('군도 AI 답').isDisabled());
  assert.equal((await rows())[0].turns.length,0);
});

for(const [profile,score,script] of [
  [25,12000,'SCOUT MOVE_N87 TAKE_I76 MOVE_N89 MOVE_N81 MOVE_N78 MOVE_N51 TAKE_I59 MOVE_N44 BOARD'],
  [50,10000,'SCOUT MOVE_N12 TAKE_I87 MOVE_N60 MOVE_N97 MOVE_N33 TAKE_I12 MOVE_N57 MOVE_N26 BOARD']
])test(profile+'곳 세로·가로 회전과 정찰, 진주를 챙겨 안전 길로 승선 후 재생',async()=>{
  const portrait={width:profile===25?390:360,height:profile===25?844:800};
  await p.setViewportSize(portrait);
  let a=start({profile,cat:'neo',seed:'journey-'+profile});
  await load(a.record);
  for(const id of script.split(' ')){
    if(a.s.d===1){
      await p.setViewportSize({width:portrait.height,height:portrait.width});
      await click('seaPorts');await click('seaHome');await p.setViewportSize(portrait);
      assert.equal((await rows())[0].turns.length,1);
    }
    if(a.s.d===3){
      await p.evaluate(()=>window.scrollTo(0,0));
      await p.screenshot({path:'dist/regression/trip-'+profile+'.png',fullPage:true});
    }
    const issue=await p.evaluate(()=>[...document.querySelectorAll('[data-action]')].filter(e=>
      e.offsetHeight<44||e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth).map(e=>e.dataset.action));
    assert.deepEqual(issue,[]);
    await action(id).tap();a=apply(a,id);await p.waitForTimeout(310);
    assert.deepEqual((await rows())[0],a.record);
  }
  assert.equal(a.record.end.score,score);
  await press('처음');assert.doesNotMatch(await p.innerText('#seaPanel'),/승선 성공/);
  await p.locator('#seaSeek').press('End');
  assert.match(await p.innerText('#seaPanel'),/승선 성공/);
  assert.deepEqual((await rows())[0],a.record);
});
