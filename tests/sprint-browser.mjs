import '../tools/build.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {key,restoreRace,enter,commit,requestRace} from '../src/sprint-log.mjs';
import {start} from '../src/voyage.mjs';
import {watch} from '../src/sprint-watch.mjs';
import {R01} from '../src/sprint.mjs';

const folder='dist/regression/',url=pathToFileURL('dist/Arena.html').href;
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const ctx=await browser.newContext({viewport:{width:1366,height:768},hasTouch:true,acceptDownloads:true,reducedMotion:'no-preference'});
const errors=[],external=[];
ctx.on('page',p=>p.on('pageerror',e=>{console.error(e);errors.push(e.message)}));
ctx.on('request',r=>{if(!/^(file:|data:|blob:)/.test(r.url()))external.push(r.url())});
await ctx.route(/^https?:/,r=>r.abort());
const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);
p.setDefaultTimeout(4000);
const click=id=>p.locator('#'+id).click();
const press=name=>p.getByRole('button',{name,exact:true}).click();
const text=id=>p.innerText('#'+id);
const rows=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)??'[]'),key);
const action=id=>p.locator('[data-move="'+id+'"]');
const shot=async name=>{
  await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:folder+'race-'+name+'.png',fullPage:true});
};
const layout=async()=>{
  const issues=await p.evaluate(()=>{
    const issues=[];
    if(document.documentElement.scrollWidth>innerWidth+1)issues.push('page');
    for(const e of document.querySelectorAll('#race button,#race select,#race .rLabel,#race .rNumbers,#rSide,#rGrid,#rTiming,#rControls,#raceDialog button')){
      if(!e.clientWidth)continue;
      if(e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth+1)issues.push(e.id||e.innerText);
      if(e.dataset.move&&e.offsetHeight<44)issues.push('작은 행동');
    }
    return issues;
  });
  assert.deepEqual(issues,[]);
};
const viewport=async(width,height)=>{await p.setViewportSize({width,height});await layout()};
const open=async()=>{
  if(process.argv.includes('--preview'))await p.locator('#toSprint').evaluate(e=>e.hidden=false);
  await click('toSprint');await p.waitForSelector('#race');
};
async function metrics(){
  await cdp.send('HeapProfiler.collectGarbage');
  const {nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
  const {usedSize}=await cdp.send('Runtime.getHeapUsage');
  return {nodes,jsEventListeners,usedSize,dom:await p.locator('*').count(),records:(await rows()).length};
}
async function checkTrack(expected){
  const values=await p.locator('.rLane').evaluateAll(list=>list.map(l=>{
    const nose=l.querySelector('.rRunner'),r=nose.getBoundingClientRect(),s=nose.parentNode.getBoundingClientRect();
    return [+l.dataset.meters,+l.dataset.rank,(r.x+.96*r.width-s.x)/(s.width-1)*60];
  }));
  for(const [i,[m,rank,drawn]] of values.entries()){
    assert.equal(m,expected[i].m);assert.equal(rank,expected[i].rank);
    assert(Math.abs(m-drawn)<.08,'위치 '+[i,m,drawn]);
  }
}
const report={chrome:browser.version(),node:process.version};
try{
  if(existsSync('dist/before-sprint.html')){
    const before=await ctx.newPage();await before.goto(pathToFileURL('dist/before-sprint.html').href);
    report.oldMs=await before.evaluate(()=>window.readyAt);await before.close();
  }
  await p.goto(url);report.readyMs=await p.evaluate(()=>window.readyAt);
  const old=['arena.human.last-boat.1.pier-01','arena.relay.pier-01.v1','arena.archipelago.v1'];
  const saved=['{"best":16000,"attempts":8,"last":null}','[]',JSON.stringify([
    JSON.parse(readFileSync('tests/sea-v1.json')),start({profile:50,cat:'neo',seed:'protect'}).record])];
  await p.evaluate(([keys,values])=>keys.forEach((k,i)=>localStorage.setItem(k,values[i])),[old,saved]);
  await open();await shot('lobby');await layout();
  await viewport(320,720);await click('rGuide');
  const problems=await p.evaluate(()=>{
    const issues=[],node=document.querySelector('#rStory p'),end=document.querySelector('.rRuler i:last-child');
    const rgb=e=>getComputedStyle(e).color.match(/\d+/g).map(Number);
    const light=cs=>cs.reduce((n,c,i)=>n+[.2126,.7152,.0722][i]*(c<=10?c/3294.6:((c/255+.055)/1.055)**2.4),0);
    const bg=getComputedStyle(node.parentNode).backgroundColor.match(/\d+/g).map(Number);
    if((light(rgb(node))+.05)/(light(bg)+.05)<4.5)issues.push('해설 대비');
    if(end.offsetHeight>end.parentElement.clientHeight)issues.push('60m 눈금 줄바꿈');
    if(document.querySelector('[data-move=D]').getBoundingClientRect().bottom>innerHeight)issues.push('첫 선택 가림');
    return issues;
  });
  assert.deepEqual(problems,[]);
  await click('rLobby');await viewport(1366,768);
  await click('rGuide');await shot('start');
  const sample=watch('archon',0);
  for(const [i,id] of [...'PCPDCD'].entries()){
    const b=action(id);
    if(!i){
      await b.click();
      await p.waitForFunction(()=>{const m=+document.querySelector('.rLane').dataset.meters;return m>0&&m<8});
      await p.keyboard.press('P');
    }else if(i%2)await p.keyboard.press(id);
    else await b.tap();
    await p.waitForFunction(i=>document.querySelector('#rSteps').childElementCount===i+1,i);
    assert.equal((await rows())[0].steps.length,i+1);
    await checkTrack(sample.race.frames[i+1]);
    if(i===3)assert(await action('D').isDisabled());
    if(i===4){await shot('chase');assert.match(await text('rStory'),/2m 차이/)}
  }
  const first=(await rows())[0];
  assert.equal(first.end.meters,56);assert.match(await text('rStory'),/막판 역전 우승/);
  await shot('finish');
  await click('rStill');
  for(const [w,h] of [[320,720],[360,800],[390,844],[768,1024],[1920,1080],[1366,768]]){
    await viewport(w,h);await checkTrack(sample.race.frames[6]);
  }
  await p.evaluate(()=>document.body.style.zoom='2');await layout();await p.evaluate(()=>document.body.style.zoom='');
  await viewport(320,720);
  await press('마지막 선택 바꾸기');await shot('small');await layout();await action('P').tap();
  assert.equal((await rows())[0].end.meters,51);assert.deepEqual((await rows())[1],first);
  await press('원경기로 복귀');await click('rPrev');await p.keyboard.press('ArrowLeft');
  assert.equal(await p.inputValue('#rSeek'),'4');await press('여기서 다른 선택');
  await click('rLobby');await click('rGuide');
  await shot('mobile');await layout();
  await action('D').evaluate(e=>{e.click();document.querySelector('[data-move=C]').click()});
  assert.equal((await rows())[0].steps.length,1);
  await viewport(844,390);await viewport(390,844);
  await click('rLobby');await p.reload();await open();await click('rHistory');
  await p.locator('#raceDialog .rWide').first().click();assert.match(await text('rTiming'),/2구간/);
  await action('P').tap();await p.waitForTimeout(310);await action('P').tap();
  assert(await action('D').isDisabled());assert(await action('P').isDisabled());
  assert.match(await text('rSide'),/부족/);
  console.log('G02 R01 실조작·시간축·분기·모바일·회전·중복 PASS');
}finally{await browser.close()}
