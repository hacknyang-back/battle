import '../tools/build.mjs';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {init,step,result,observe} from '../src/island.mjs';
import {botActions,choose} from '../src/bots.mjs';
import {sites} from '../src/map.mjs';
import golden from '../fixtures/golden.json' with {type:'json'};
import roster from '../fixtures/roster.json' with {type:'json'};

const url=pathToFileURL('dist/Arena.html').href+'#classic';
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[],external=[];
const ctx=await browser.newContext({viewport:{width:1366,height:768},hasTouch:true});
await ctx.route(/^https?:/,r=>{external.push(r.request().url());return r.abort()});
ctx.on('request',request=>{
  if(!request.url().startsWith('data:') && request.url()!==url&&request.url()!==url.split('#')[0]) external.push(request.url());
});
const p=await ctx.newPage();
p.on('pageerror',e=>errors.push(e.message));
// 03 승인 시점의 증거는 이후 회귀 시험에서 덮어쓰지 않는다.
const shot=name=>p.screenshot({path:'dist/regression/'+name+'.png',animations:'disabled'});
const resize=(width,height)=>p.setViewportSize({width,height});
const select=id=>p.selectOption('#game',id);
const seek=n=>p.fill('#seek',String(n));
const click=id=>p.click('#'+id);
const text=id=>p.textContent('#'+id);
const expected=golden.cases.map(c=>[c.id,c.actions]);
for(const policy of ['near/1','return/1']) expected.push([policy,botActions(policy)]);
async function checkFrame(state,id) {
  const actual=await p.evaluate(()=>{
    const t=id=>document.getElementById(id).textContent;
    return [t('turn'),t('left'),t('weight'),t('value'),t('score'),
      document.body.dataset.status,document.querySelector('#marker').dataset.at,
      document.querySelector('.here text').textContent,document.querySelectorAll('#log li').length];
  });
  const {t,at,weight,status,unbanked,score}=result(state);
  assert.deepEqual(actual,[t+'수',12-t+'수',weight+' / 5',unbanked.toLocaleString('ko-KR')+'점',
    score===null?'미확정':score.toLocaleString('ko-KR')+'점',status,at,sites[at][2],t+1],id+' '+t);
  if(status==='boarded') assert.equal(await text('bridge'),'승선 완료');
  if(status==='missed') assert.equal(await text('bridge'),'막배 출항 · 승선 실패');
  const hiddenLabels=await p.evaluate(()=>{
    const a=document.querySelector('#marker').getBoundingClientRect();
    return [...document.querySelectorAll('.site text')].filter(el=>{
      const b=el.getBoundingClientRect();
      return a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
    }).map(el=>el.textContent);
  });
  assert.deepEqual(hiddenLabels,[],id+' '+t);
}
async function layoutCheck() {
  const issues=await p.evaluate(()=>{
    const issues=[];
    const q=x=>document.querySelector(x);
    const rect=x=>q(x).getBoundingClientRect();
    if(document.documentElement.scrollWidth>innerWidth+1) issues.push('가로 스크롤');
    for(const el of document.querySelectorAll('.card,.row,#name,#play,.legend,.tools,.brand')) {
      if(el.scrollWidth>el.clientWidth+1) issues.push(el.id||el.className);
    }
    const box=rect('#game'), cat=rect('#pick');
    if(cat.right>box.left && cat.left<box.right && cat.top<box.bottom && cat.bottom>box.top) issues.push('선택 겹침');
    const canvas=document.createElement('canvas').getContext('2d');
    canvas.font=getComputedStyle(q('#game')).font;
    for(const option of q('#game').options) if(canvas.measureText(option.text).width>box.width-24) issues.push(option.text);
    return issues;
  });
  assert.deepEqual(issues,[],JSON.stringify(p.viewportSize()));
}
try {
  mkdirSync('dist/regression',{recursive:true});
  await p.goto(url);
  await p.waitForSelector('#marker img');
  console.log('Chrome',browser.version(),'첫 조작 가능 시점(스크립트 완료) ms',await p.evaluate(()=>Math.round(window.readyAt)));
  await shot('desktop-start');
  await p.check('#motion');
  assert.equal(await p.locator('#marker').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  const observation=observe(init(),[]);
  assert.equal(choose(observation,'near/1'),'MOVE_A');
  const alt={...observation,edges:['SC','SP'],legal:['MOVE_C','MOVE_P']};
  assert.equal(choose(alt,'near/1'),'MOVE_C');
  assert.equal(choose(alt,'return/1'),'MOVE_P');
  let frames=0;
  for(const [id,actions] of expected) {
    await select(id);
    let state=init();
    await checkFrame(state,id);
    frames++;
    for(const a of actions) {
      state=step(state,a);
      await p.locator('#next').evaluate(b=>b.click());
      await checkFrame(state,id);
      frames++;
      if(id==='F01'&&state.t===6){
        assert(await p.evaluate(()=>document.querySelector('#marker').getBoundingClientRect().right <
          document.querySelector('#itemR').getBoundingClientRect().left));
        await shot('desktop-crown');
      }
      if(id==='F01'&&state.t===7) await shot('desktop-danger');
    }
    assert.equal(await p.getAttribute('#seek','max'),String(actions.length));
    assert.equal(await p.inputValue('#seek'),String(actions.length));
    assert(await p.isDisabled('#next'));
    if(['F01','F04','F05'].includes(id)) await shot('desktop-'+id);
    await click('prev');
    assert.equal(await text('turn'),(actions.length-1)+'수');
    await click('reset');
    await checkFrame(init(),id);
  }
  console.log('심판 대조 PASS | 5개 예시와 규칙 봇 2종',frames,'장면 | 왕관 가림, 재생 범위, 처음·앞뒤');
  await select('F01');
  await p.focus('#play');
  for(let i=0;i<15;i++) await p.keyboard.press('ArrowRight');
  assert.equal(await text('turn'),'12수');
  for(let i=0;i<15;i++) await p.keyboard.press('ArrowLeft');
  assert.equal(await text('turn'),'0수');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'play');
  await p.locator('#pick').tap();
  assert.equal(await p.locator('#grid button').count(),24);
  for(const c of roster.cats){
    const button=p.locator('[data-id="'+c.id+'"]');
    await button.evaluate(b=>b.click());
    assert.equal(await p.getAttribute('#product a:first-of-type','href'),c.product_url);
    assert.equal(await p.getAttribute('#product a:last-of-type','href'),c.github_url);
    assert((await p.textContent('#product p')).length>5);
    assert(await button.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
  }
  await p.fill('#search','네오');
  assert.equal(await p.locator('#grid button').count(),1);
  await p.fill('#search','hkc');
  await p.locator('#grid button').focus();
  await p.keyboard.press('Enter');
  await p.locator('#save').tap();
  await p.reload();
  assert.equal(await text('name'),'네오');
  await click('pick');await click('clear');await p.reload();
  assert.equal(await text('name'),'아르콘');
  await p.check('#motion');
  await click('help');await p.keyboard.press('Escape');
  assert(!await p.isVisible('#rules'));
  await click('pick');await p.locator('[data-id="maestro"]').tap();await click('save');
  for(const [w,h,z] of [[360,800,1],[390,844,1],[1366,768,1],[1920,1080,1],[1366,768,1.25],[1366,768,1.5]]) {
    await resize(Math.floor(w/z),Math.floor(h/z));
    await layoutCheck();
    await seek(6);await layoutCheck();
    await seek(12);await layoutCheck();
    await click('reset');
  }
  await resize(390,844);
  await click('pick');await shot('mobile-roster');await click('clear');
  for(const id of ['F01','F04','F05']){
    await select(id);
    if(id==='F01'){await seek(7);await shot('mobile-danger')}
    await seek(Number(await p.getAttribute('#seek','max')));
    await shot('mobile-'+id);
  }
  console.log('화면 PASS | 360×800, 390×844, 1366×768, 1920×1080, 125/150% 상당 CSS 폭 | 검색·기억·초기화·터치·키보드·24개 이미지와 링크');
  await select('F04');
  await p.uncheck('#motion');
  await p.selectOption('#speed','2');
  await click('play');
  await p.waitForFunction(()=>document.querySelector('#seek').value>=1);
  await click('play');
  const paused=await text('turn');
  await p.waitForTimeout(950);
  assert.equal(await text('turn'),paused);
  await resize(1366,768);
  await p.selectOption('#speed','.5');
  await click('play');
  await p.waitForTimeout(1200);
  assert.equal(await text('turn'),paused);
  await p.selectOption('#speed','2');
  await p.waitForFunction(()=>document.body.dataset.status==='boarded');
  assert.equal(await text('score'),'16,000점');
  await click('play');
  assert.equal(await text('turn'),'0수');
  await click('reset');
  await select('F01');await click('play');
  await p.waitForFunction(()=>document.body.dataset.status==='missed');
  assert.equal(await text('score'),'0점');
  console.log('자동 재생 PASS | 일시정지·저속·배속·크기 변경·재시작, F04 승선 및 F01 놓침');
  await p.check('#motion');
  const count=()=>p.evaluate(()=>document.querySelectorAll('*').length);
  await select('F01');
  const initial=await count();
  await p.evaluate(()=>{
    const game=document.querySelector('#game');
    for(let i=0;i<100;i++){
      game.selectedIndex=i%game.length;
      game.dispatchEvent(new Event('change'));
    }
    game.selectedIndex=0;game.dispatchEvent(new Event('change'));
  });
  assert.equal(await count(),initial);
  await p.evaluate(()=>{for(const img of document.querySelectorAll('#portrait img,#marker img')) img.src='data:image/webp;base64,AA=='});
  await p.waitForSelector('#portrait .fallback');
  assert.equal(await p.textContent('#portrait .fallback'),'아르콘');
  assert.notEqual(await p.locator('#portrait .fallback').evaluate(el=>getComputedStyle(el,'::before').backgroundImage),'none');
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  console.log('100회 전환 전후 DOM 요소 수',initial,'동일 | 그림 누락 대체 PASS | 외부 요청 0, 페이지 오류 0');
} finally {await browser.close()}
