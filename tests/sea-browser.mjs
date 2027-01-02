import '../tools/build.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {cpus,platform,release,totalmem} from 'node:os';
import {createRun} from '../src/relay.mjs';
import {storageKey,start,apply,restore,request} from '../src/voyage.mjs';

import {pilot} from '../src/sea-bots.mjs';
import roster from '../fixtures/roster.json' with {type:'json'};
const capture=process.argv.includes('--capture'),out=capture?'evidence/G01-archipelago/':'dist/regression/';
mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true});
const ctx=await b.newContext({viewport:{width:1366,height:768},hasTouch:true,acceptDownloads:true,reducedMotion:'reduce'});
const p=await ctx.newPage(),errors=[],external=[];
p.setDefaultTimeout(4500);
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
ctx.on('request',r=>{if(!/^(file:|data:|blob:)/.test(r.url()))external.push(r.url())});
await ctx.route(/^https?:/,r=>r.abort());
await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.testCopy=t}}}));
const stats={chrome:b.version(),node:process.version,system:[platform(),release(),cpus()[0].model,Math.round(totalmem()/2**30)+' GiB']};
const url=pathToFileURL('dist/Arena.html').href+'#classic';
const shot=async name=>{await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:out+name+'.png',fullPage:true})};
const click=id=>p.click('#'+id);
const button=name=>p.getByRole('button',{name,exact:true});
const press=name=>button(name).click();
const text=id=>p.locator('#'+id).innerText();
const select=n=>p.selectOption('#seaModes',String(n));
const jump=i=>p.locator('#seaDeck input').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},i);
const rows=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)??'[]'),storageKey);
const read=async()=>restore(JSON.stringify((await rows())[0]));
const layout=async()=>assert.deepEqual(await p.evaluate(()=>{
  const issues=[];
  if(document.documentElement.scrollWidth>innerWidth+1)issues.push('가로 스크롤');
  for(const el of document.querySelectorAll('#seaApp button,#seaApp select,#seaPanel,#seaMap,#seaDeck')){
    if(el.clientWidth&&el.scrollWidth>el.clientWidth+2)issues.push(el.id||el.textContent);
    if(el.dataset.action&&el.offsetHeight<44)issues.push('작은 버튼');
  }
  return issues;
}),[]);
const viewport=async(width,height)=>{await p.setViewportSize({width,height});await p.waitForTimeout(60);await layout()};
const oldKey='arena.relay.pier-01.v1',humanKey='arena.human.last-boat.1.pier-01';
const legacy=Array.from({length:10},()=>createRun(roster.cats[0],'형식 시험','미확인'));
const baseline=JSON.stringify({best:16000,attempts:12,last:null});
const legacyBytes=JSON.stringify(legacy);
async function resumeFirst() {
  await click('seaHistory');await p.locator('#seaDialog .seaWide').first().click();
}
async function enterAI(n) {
  await select(n);await click('seaAI');await p.locator('#seaDialog input').first().fill('형식 시험');
  await p.locator('#seaDialog .strong').click();
}
async function sendAI(id,file=false){
  const q=request(await read());
  if(file){
    await p.locator('#seaPanel summary').click();
    const [download]=await Promise.all([p.waitForEvent('download'),press('요청 저장')]);
    assert.deepEqual(JSON.parse(readFileSync(await download.path())),q);
    await p.locator('#seaPanel input[type=file]').setInputFiles({name:'reply.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({protocol:q.protocol,decision_id:q.decision_id,run_id:q.run_id,action:id}))});
  }else{
    await p.getByLabel('군도 AI 답').fill(id);await press('답 확인');
  }
  await press('확정');
}
const perf=async p=>p.evaluate(()=>window.readyAt);
const cdp=await ctx.newCDPSession(p);
async function resources(){
  await cdp.send('HeapProfiler.collectGarbage');
  const {nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
  const {usedSize}=await cdp.send('Runtime.getHeapUsage');
  return {nodes,jsEventListeners,usedSize,dom:await p.locator('*').count(),records:(await rows()).length};
}
try{
  if(existsSync('dist/baseline.html')){
    const old=await ctx.newPage();await old.goto(pathToFileURL('dist/baseline.html').href);stats.oldReady=await perf(old);
    stats.oldUpdate=await old.evaluate(()=>{
      const times=[];
      for(let i=0;i<100;i++){
        const start=performance.now();document.querySelector(i%2?'#prev':'#next').click();
        document.body.getBoundingClientRect();times.push(performance.now()-start);
      }
      return times.sort((a,b)=>a-b)[94];
    });await old.close();
  }
  await p.goto(url);stats.ready=await perf(p);
  await p.evaluate(([a,b,c,d])=>{localStorage.setItem(a,b);localStorage.setItem(c,d)},[oldKey,legacyBytes,humanKey,baseline]);
  await click('toSea');await p.waitForSelector('#seaApp');
  const captures=[];
  for(const hit of [0,1]){
    let sample=start({profile:25,cat:'neo',seed:'scene-close-'+hit});
    for(const id of ['MOVE_N29','TAKE_I86','MOVE_N78'])sample=apply(sample,id);
    await p.evaluate(([key,r])=>localStorage.setItem(key,JSON.stringify([r])),[storageKey,sample.record]);
    await p.reload();await click('toSea');await resumeFirst();
    const before=await p.locator('#seaApp').ariaSnapshot();
    assert(!before.includes('scene-close'));
    assert(!await p.locator('#seaPlay').count());
    await p.locator('[data-action="MOVE_N98"]').click();
    captures.push([before,await p.locator('#seaApp').ariaSnapshot()]);
  }
  assert.equal(captures[0][0],captures[1][0]);
  assert.notEqual(captures[0][1],captures[1][1]);
  await p.evaluate(k=>localStorage.removeItem(k),storageKey);
  await p.reload();await click('toSea');
  assert.equal(await p.locator('#seaApp').count(),1);
  assert(!(await text('seaPanel')).includes('승선 성공'));
  await jump(7);assert.equal((await text('seaEvents')).match(/정찰 확인/g).length,1);
  assert.match(await text('seaEvents'),/정찰 확인 · 발생/);
  await layout();await shot('sea-desktop');
  await viewport(1920,1080);await click('seaPorts');await click('seaHome');
  await viewport(683,384);
  await p.evaluate(()=>document.body.style.zoom='2');await layout();await p.evaluate(()=>document.body.style.zoom='');
  await viewport(390,844);await select(8);await jump(3);
  assert.match(await text('seaPair'),/금괴/);
  await shot('sea-fork');
  await jump(8);assert.match(await text('seaPair'),/16,000/);assert.match(await text('seaPair'),/7,000/);
  await press('사후 전경 분석');await p.getByText(/전경 최고점/).waitFor();
  await jump(2);await press('여기서 다른 선택');await p.locator('[data-action="MOVE_C"]').tap();
  assert.match(await text('seaPair'),/원경기/);await press('분기 그만하기');
  await select(50);await p.getByLabel('배속').selectOption('4');
  await click('seaPlay');await p.waitForTimeout(750);await click('seaPlay');
  assert(Number(await p.inputValue('#seaDeck input'))>=1);
  await press('처음');await p.keyboard.press('ArrowRight');
  assert.equal(await p.inputValue('#seaDeck input'),'1');
  await press('관객 전경');await click('seaPorts');await layout();await click('seaHome');
  await viewport(360,800);await click('seaStart');await layout();
  await p.locator('[data-action="SCOUT"]').tap();
  await layout();await shot('sea-mobile');
  assert.equal((await read()).s.d,1);
  await p.waitForTimeout(310);
  await p.locator('[data-action="WAIT"]').evaluate(b=>{b.click();document.querySelector('[data-action="WAIT"]').click()});
  assert.equal((await read()).s.d,2);
  await p.waitForTimeout(310);await p.keyboard.press('1');
  assert.equal((await read()).s.d,3);
  await click('seaExit');await p.reload();await click('toSea');await resumeFirst();
  assert.equal((await read()).s.d,3);
  const [backup]=await Promise.all([p.waitForEvent('download'),press('개인 복구 저장 · 결말 포함')]);
  const raw=readFileSync(await backup.path(),'utf8');
  assert.equal(restore(raw).s.d,3);
  await click('seaExit');await click('toSea');await click('seaHistory');
  await p.locator('#seaDialog input').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(raw.slice(0,-3))});
  await p.locator('#seaDialog [role=status]').filter({hasText:/끊겼/}).waitFor();
  await p.locator('#seaDialog button').first().click();
  await p.evaluate(k=>localStorage.removeItem(k),storageKey);
  await p.reload();await click('toSea');await click('seaHistory');
  await p.locator('#seaDialog input').setInputFiles({name:'recover.json',mimeType:'application/json',buffer:Buffer.from(raw)});
  await p.waitForSelector('[data-action="WAIT"]');
  assert.equal((await read()).s.d,3);
  await click('seaExit');await click('toSea');
  console.log('GI09·12·15 전환·분기·확대·터치·중복·복구 PASS');
  await viewport(1366,768);
  for(const n of [25,50]){
    for(const miss of [false,true]){
      await enterAI(n);
      const bot=pilot('safe');
      while((await read()).record.end.score===null){
        const run=await read(),q=request(run);
        if(!run.s.d){
          await press('관찰 복사');
          assert.deepEqual(await p.evaluate(()=>JSON.parse(window.testCopy.split('\n').at(-1))),q);
          await p.getByLabel('군도 AI 답').fill('WAIT');await press('답 확인');
          await p.getByLabel('군도 AI 답').fill('WAIT WAIT');assert(await button('확정').isDisabled());
          await press('답 확인');await press('수정 요청 복사');
          assert(await button('수정 요청 복사').isDisabled());
          await layout();
          if(n===25&&!miss)await shot('sea-relay');
        }
        if(!miss&&run.s.d===1) {
          const saved=JSON.stringify(q);
          await press('중단 · 기록 보기');
          await p.keyboard.press('Escape');
          await p.reload();await click('toSea');await resumeFirst();
          assert.equal(JSON.stringify(request(await read())),saved);
        }
        if(miss&&run.s.d===1){
          await press('사람이 선택');await p.locator('[data-action="WAIT"]').click();
        }else await sendAI(miss?'WAIT':bot.decide(q),!run.s.d);
      }
      const r=await read();assert.equal(r.s.boarded,!miss);
      assert.match(await text('seaPanel'),miss?/사람 개입/:/AI만 참여/);
      console.log('GI10 Chrome',n,r.s.d,r.record.end);
    }
  }
  assert.deepEqual(await p.evaluate(([a,b])=>[localStorage.getItem(a),localStorage.getItem(b)],[oldKey,humanKey]),[legacyBytes,baseline]);
  await click('seaExit');await click('aiMenu');assert.equal(await p.locator('#aiList button').count(),10);
  await p.keyboard.press('Escape');await click('toSea');
  await select(50);await jump(8);
  const before=performance.now();await press('사후 전경 분석');
  await p.getByText(/짐 유지/).waitFor();stats.analysisMs=Math.round(performance.now()-before);
  await press('다른 선택');await p.locator('[data-action="WAIT"]').click();await press('분기 그만하기');
  await select(50);
  for(const n of [25,50]) {
    await select(n);await click('seaStart');
    const bot=pilot('safe');
    while((await read()).record.end.score===null){
      const r=await read();
      await p.waitForTimeout(310);
      await p.locator('[data-action="'+bot.decide(request(r))+'"]').click();
    }
    const original=await read();
    assert(original.s.boarded);
    await jump(1);await press('여기서 다른 선택');
    await p.locator('[data-action="WAIT"]').click();
    await press('상황 반응 봇에게 남은 수 맡기기');
    await jump(30);
    assert.match(await text('seaPair'),/상황 반응 봇/);
    await press('원경기로 복귀');
    assert.deepEqual((await read()).record,original.record);
    await press('같은 조건 재도전');
    assert.deepEqual((await read()).w,original.w);
    assert.equal((await read()).record.attempt,'retry');
    await click('seaExit');await click('toSea');
  }
  await select(50);
  const cycle=async count=>p.evaluate(count=>{
    const $=id=>document.getElementById(id),timings=[];
    for(let i=0;i<count;i++){
      $('seaShow').click();
      $('seaDialog').querySelector('[data-policy="safe"]').click();
      if(!$('seaTitle').textContent.includes('생환 우선'))throw Error('규칙 봇 선택 오류');
      document.querySelector('#seaSeek').value=30;
      document.querySelector('#seaSeek').dispatchEvent(new Event('input'));
      $('seaModes').dispatchEvent(new Event('change'));
      $('seaZoom').click();$('seaMinus').click();$('seaPorts').click();$('seaHome').click();
      const seek=document.querySelector('#seaDeck input');
      seek.value=2;seek.dispatchEvent(new Event('input'));
      const t=performance.now();
      document.querySelector('#seaNext').click();
      document.body.getBoundingClientRect();timings.push(performance.now()-t);
    }
    return timings;
  },count);
  await cycle(4);stats.before=await resources();
  const times=[];
  for(let i=0;i<10;i++)times.push(...await cycle(10));
  stats.p95=times.sort((a,b)=>a-b)[94];stats.after=await resources();
  assert.equal(stats.before.dom,stats.after.dom);assert.equal(stats.before.records,stats.after.records);
  assert(stats.after.jsEventListeners<=stats.before.jsEventListeners+15);
  for(const blocked of ['denied','quota']) {
    const tab=await ctx.newPage();
    tab.on('pageerror',e=>errors.push(e.message));
    await tab.addInitScript(mode=>{
      if(mode==='denied')Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}});
      else Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')};
    },blocked);
    await tab.goto(url);await tab.click('#toSea');await tab.click('#seaStart');
    await tab.click('[data-action="WAIT"]');
    assert.match(await tab.innerText('#seaWarning'),/이 창/);
    assert.match(await tab.innerText('#seaTitle'),/1시/);
    await tab.close();
  }
  const sheet=await ctx.newPage();
  await sheet.goto(pathToFileURL('docs/G01-class.html').href);
  const pdf=await sheet.pdf({format:'A4',preferCSSPageSize:true,printBackground:true,path:'dist/G01-class.pdf'});
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)??[]).length,1);
  await sheet.close();
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  Object.assign(stats,{external:external.length,errors:errors.length});
  console.log('GI16–18',stats);
  writeFileSync(out+'sea-browser.json',JSON.stringify(stats,null,2)+'\n');
}finally{await b.close()}
