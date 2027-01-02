import '../tools/build.mjs';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {init,step,legal,result} from '../src/island.mjs';
import {review,potential} from '../src/analysis.mjs';
import {begin,advance,choices} from '../src/personal.mjs';
import golden from '../fixtures/golden.json' with {type:'json'};

// 01의 독립 전이표를 마지막 층부터 거꾸로 계산한다.
const graph=JSON.parse(execFileSync(process.execPath,['tools/verify-island.mjs','--graph']));
const expected=new Map();
for(const [id,end,edges] of graph.reverse()){
  const children=edges.map(([,key])=>expected.get(key));
  expected.set(id,{canBoard:end.status==='boarded'||children.some(x=>x.canBoard),
    best:end.score??Math.max(...children.map(x=>x.best))});
}
const queue=new Map([['0/S//',init()]]);
const roads=new Map(graph.map(([id,,edges])=>[id,edges]));
let emptyPossible=0;
for(const [id,s] of queue) {
  const value=potential(s);
  assert.deepEqual(value,expected.get(id),id);
  if(!value.best && value.canBoard && legal(s).length) emptyPossible++;
  for(const [a,next] of roads.get(id)) queue.set(next,step(s,a));
}
assert.equal(queue.size,1193);
assert.equal(emptyPossible,65);
const cat={id:'neo',name:'네오'};
const testGame=actions=>actions.reduce(advance,begin(cat));
const roundTrip=testGame([...'ASASALJBJLAS'].map(x=>'MOVE_'+x));
const report=review(roundTrip);
assert.deepEqual([report.peak.t,report.peak.loss,report.cutoff],[7,7000,9]);
assert.throws(()=>review(begin(cat)));
const first=testGame(golden.cases[0].actions);
const snapshot=JSON.stringify(first);
assert.equal(review(first).cutoff,7);
const fork=begin(cat,first,6);
assert.deepEqual(fork.frames,first.frames.slice(0,7));
const rescue=golden.cases[4].actions.slice(6).reduce(advance,fork);
assert.equal(rescue.end.score,10000);
assert.equal(rescue.branch.parent,first.run_id);
assert.equal(JSON.stringify(first),snapshot);
assert.equal(choices(first).length,0);
assert.throws(()=>advance(first,'MOVE_P'));
console.log('승선 가능성과 상한 1193상태 일치 | 최고 0점인 생환 가능 진행 상태',emptyPossible,'개 | 별도 사례 최대 손실 7수, 승선 불가 전환 9수');

mkdirSync('evidence/04',{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true});
const context=await b.newContext({viewport:{width:1366,height:768},hasTouch:true});
const p=await context.newPage();
p.setDefaultTimeout(8000);
const problems=[];
p.on('pageerror',e=>problems.push(e.message));
await context.route(/^https?:/,req=>{problems.push(req.request().url());return req.abort()});
const file=f=>pathToFileURL(f).href;
const capture=process.argv.includes('--capture');
const click=id=>p.click('#'+id);
const txt=id=>p.textContent('#'+id);
const action=a=>'[data-action="'+a+'"]';
const shot=name=>p.screenshot({path:(capture?'evidence/04/':'dist/regression/')+name+'.png',animations:'disabled',fullPage:true});
const saved=()=>p.evaluate(()=>localStorage.getItem('arena.human.last-boat.1.pier-01'));
const frame=()=>p.evaluate(()=>['turn','score','value','where','detail'].map(id=>document.getElementById(id).textContent));
const input=async (actions,method)=>{
  for(const a of actions) {
    if(method==='touch') await p.tap(action(a));
    else if(method==='keyboard'){
      const i=await p.locator('#choices button').evaluateAll((nodes,x)=>nodes.findIndex(n=>n.dataset.action===x),a);
      assert(i>=0);
      await p.keyboard.press(String(i+1));
    } else await p.click(action(a));
  }
};
try {
  await p.goto(file('docs/04-class.html'));
  const pdf=await p.pdf({preferCSSPageSize:true,displayHeaderFooter:false});
  // PDF의 교차 참조 위치를 보존하면서 브라우저 환경을 담은 Creator 줄만 비운다.
  const creator=pdf.indexOf('/Creator (Mozilla/');
  if(creator>=0){
    const end=pdf.indexOf('\n',creator);
    assert(end>creator && end-creator<500 && pdf[end-1]===41);
    pdf.fill(32,creator,end);
  }
  assert(!pdf.includes('Mozilla/'));
  writeFileSync(capture?'docs/04-class.pdf':'dist/04-class.pdf',pdf);
  assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,1);
  console.log('수업용 A4 질문지 PDF 1쪽');
  await p.goto(file('dist/Arena.html')+'#classic');
  await p.check('#motion');
  const start=await frame();
  assert(await p.isHidden('#analysis'));
  assert.equal(await txt('finding'),'');
  for(const prediction of ['yes','no','skip']) {
    await p.selectOption('#game','F01');
    await click(prediction);
    assert.deepEqual(await frame(),start);
    assert(await p.isHidden('#analysis'));
    await p.fill('#seek','12');
    assert.equal(await txt('score'),'0점');
    assert.equal(await txt('value'),'19,000점');
    assert.equal(await txt('verdict'),({yes:'내 예측 · 돌아온다 · 빗나감',no:'내 예측 · 놓친다 ✓ 적중',skip:''})[prediction]);
  }
  const originalEnd=await frame();
  await click('rescue');
  assert.equal(await txt('turn'),'6수');
  assert.match(await txt('where'),/가상/);
  await p.fill('#seek','9');
  assert.equal(await txt('score'),'10,000점');
  await click('back');
  assert.deepEqual(await frame(),originalEnd);
  await p.selectOption('#game','near/1');
  await p.check('#pauseOne');await p.selectOption('#speed','2');
  await click('play');await p.waitForTimeout(1900);
  assert.equal(await txt('turn'),'1수');
  assert.equal(await txt('play'),'재생');
  await p.fill('#seek','12');
  assert.equal(await saved(),null);
  console.log('T11 예측 세 선택·결말 숨김·F05 복귀·한 수 뒤 정지 PASS');

  for(const [index,how] of [[0,'mouse'],[3,'keyboard'],[4,'touch']]) {
    const sample=golden.cases[index];
    if(how==='touch') await p.setViewportSize({width:360,height:800});
    await click('human');
    assert.equal(await txt('score'),'미확정');
    assert(await p.isHidden('#player'));
    await input(sample.actions.slice(0,5),how);
    if(index===0) await shot('desktop-play');
    if(how==='touch') {
      assert(await p.locator('#choices').evaluate(el=>el.children.length===6 &&
        el.getBoundingClientRect().bottom<=innerHeight && document.documentElement.scrollWidth<=innerWidth));
      await shot('mobile-play');
    }
    await input(sample.actions.slice(5),how);
    const history=JSON.parse(await saved());
    assert.deepEqual(history.last.end,sample.end);
    assert.deepEqual(history.last.actions,sample.actions);
    if(index===0) {
      await shot('desktop-analysis');
      assert.match(await txt('finding'),/7수째/);
      const before=await saved();
      await click('branch');
      assert.match(await txt('where'),/가상 분기/);
      assert.match(await txt('original'),/왕관 줍기/);
      assert.equal(await txt('turn'),'6수');
      await p.keyboard.press('ArrowRight');
      assert.equal(await txt('turn'),'6수');
      await input(['MOVE_J','MOVE_B','MOVE_P'],'keyboard');
      assert.equal(await txt('score'),'10,000점');
      assert.match(await txt('trial'),/내 기록에 미포함/);
      await shot('desktop-branch');
      await click('back');
      assert.equal(await txt('score'),'0점');
      assert.equal(await saved(),before);
      await p.locator('#chart button').nth(6).click();
      assert.equal(await txt('turn'),'6수');
      await click('next');
      assert.equal(await txt('value'),'19,000점');
    }
  }
  await shot('mobile-finish');
  await p.reload();
  await click('mine');
  assert.match(await txt('personal'),/16,000점 · 3회/);
  assert.equal(await txt('turn'),'0수');
  await p.fill('#seek','9');
  assert.equal(await txt('score'),'10,000점');
  await click('watch');
  const stats=await saved();
  await p.selectOption('#game','return/1');await p.fill('#seek','7');
  assert.equal(await saved(),stats);
  console.log('V04 직접 3회 | 마우스 F01·키보드 F04·터치 F05 | 재생·가상 기록 분리·새로고침 후 최고 16000점 유지 PASS');
  await click('human');
  await input(['MOVE_A','TAKE_A','DROP_A'],'mouse');
  assert.equal(await p.locator(action('TAKE_A')).count(),0);
  assert.match(await txt('detail'),/다시 주울 수 없어요/);
  await click('leave');
  assert.equal(JSON.parse(await saved()).last.end.score,10000);
  await click('human');
  await input(first.actions.slice(0,8),'touch');
  assert.doesNotMatch(await txt('detail'),/소문/);
  assert.match(await txt('detail'),/남은 수는 4수/);
  assert.equal(await p.locator(action('MOVE_B')).count(),0);
  await click('leave');
  await click('human');
  await input(['MOVE_A','TAKE_A','MOVE_L','MOVE_J','MOVE_L','MOVE_J','MOVE_L','MOVE_J','MOVE_B','DROP_A'],'keyboard');
  assert.equal(await p.getAttribute('body','data-status'),'flooded');
  assert.equal(await txt('score'),'0점');
  assert.match(await txt('headline'),/잠겼어요/);
  console.log('작은 화면 6개 선택지·왕관 획득 후 안내·침수 경로 PASS');
  assert.deepEqual(problems,[]);
  console.log('버리기·재획득 금지·중단 후 이전 완료 기록 유지 PASS | 외부 요청 및 페이지 오류 0건');
} finally {await b.close()}
