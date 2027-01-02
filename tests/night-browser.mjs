// 처음 온 사람의 손길로 새 아레나를 끝까지 눌러 본다. 화면은 보이지 않는 창에서만 열린다.
import {chromium} from 'playwright-core';
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,delimiter} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {botPlay} from './night.mjs';
import {fold} from '../src/night/pack.mjs';
const dir=mkdtempSync(join(tmpdir(),'arena-ui-')),errors=[],outside=[];
const b=await chromium.launch({channel:'chrome',headless:true});
const open=async(url,opt={})=>{
  const c=await b.newContext({viewport:{width:1280,height:800},acceptDownloads:true,...opt}),p=await c.newPage();
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  c.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:'))outside.push(r.url())});
  await p.goto(url);await p.waitForFunction(()=>document.querySelector('arena-night')?.ready);return p;
};
const file=pathToFileURL('dist/Arena.html').href;
const skip=p=>p.evaluate(()=>{const t=document.querySelector('arena-night').show;t.show(1e9,true)});
try{
  // 1. 링크로 구경
  const rec=botPlay('dice/s1','link-0000000000000000000000000000');
  const p=await open(file+'#r='+await fold({...rec,tactic:'<img src=x onerror=alert(1)> https://evil.example'}));
  await p.locator('arena-night').getByText('링크로 받은 경기예요').waitFor();
  assert.equal(await p.locator('arena-night a[href*=evil]').count(),0,'남의 작전은 글자로만');
  await p.locator('arena-night').getByRole('button',{name:'결과로 건너뛰기'}).click();await p.locator('arena-night').getByText('운은 진짜인가요?').waitFor();
  // 결과 카드 셋과 저장
  await p.locator('arena-night').getByRole('button',{name:'카드 만들기'}).click();
  for(const k of ['억울','자랑'])await p.locator('arena-night').getByRole('button',{name:k,exact:true}).click();
  let got=p.waitForEvent('download');await p.locator('arena-night').getByRole('button',{name:'PNG 저장'}).click();
  const png=readFileSync(await (await got).path());assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1080,1350]);
  await p.locator('arena-night').getByRole('button',{name:'가로'}).click();await p.waitForTimeout(300);
  got=p.waitForEvent('download');await p.locator('arena-night').getByRole('button',{name:'PNG 저장'}).click();
  const wide=readFileSync(await (await got).path());assert.deepEqual([wide.readUInt32BE(16),wide.readUInt32BE(20)],[1200,630]);
  await p.keyboard.press('Escape');
  // 링크 만들기
  await p.locator('arena-night').getByRole('button',{name:'링크로 보내기'}).click();await p.waitForFunction(()=>document.querySelector('arena-night').shadowRoot.querySelector('dialog textarea')?.value.includes('#r='));
  await p.locator('arena-night').getByLabel('작전도 보여 주기').uncheck();await p.waitForTimeout(200);
  const link=await p.locator('arena-night').getByLabel('다시보기 링크').inputValue();assert.match(link,/^https:\/\/hacknyang-back\.github\.io\/Arena\/#r=/);
  await p.keyboard.press('Escape');
  const q=await open(file+link.slice(link.indexOf('#')));await q.locator('arena-night').getByText('감독이 작전을 공개하지 않았어요').waitFor();
  await q.context().close();
  // 2. 망가진 링크
  const bad=await open(file+'#r=AAAA');await bad.locator('arena-night').getByRole('button',{name:'내 AI 출전'}).waitFor();await bad.context().close();
  // 3. 내가 해 보기, 키보드만
  for(const [name,g] of [['허풍 주사위','dice'],['끝없는 바다','sea'],['난장 경마','derby']]){
    await p.evaluate(()=>document.querySelector('arena-night').home());
    await p.locator('arena-night').getByRole('button',{name:/내가 해 보기/}).focus();await p.keyboard.press('Enter');
    await p.locator('arena-night').getByRole('button',{name:new RegExp(name)}).first().focus();await p.keyboard.press('Enter');
    for(let i=0;i<60;i++){
      const s=await p.evaluate(()=>{const a=document.querySelector('arena-night');if(a.screen==='result')return 'result';const x=a.shadowRoot.querySelector('.hands');a.show?.show(1e9,true);a.show?.wake();if(!x||x.hidden||!x.querySelector('button'))return 'wait';return [...x.querySelectorAll('button')].some(b=>b.textContent.startsWith('멈춘다'))?'stay':'move'});
      if(s==='result')break;
      if(s==='wait'){await p.waitForTimeout(150);continue}
      const t=p.locator('.hands button').filter(s==='stay'?{hasText:'멈춘다'}:g==='dice'?{hasText:/거짓말!|부르기/}:{hasText:/./}).last();
      await t.focus();await p.keyboard.press('Enter');await p.waitForTimeout(80);
    }
    assert.equal(await p.evaluate(()=>document.querySelector('arena-night').screen),'result',name);
  }
  assert.equal(await p.evaluate(()=>document.querySelector('arena-night').store.rows.length),3);
  // 4. 손으로 옮기기
  await p.evaluate(()=>document.querySelector('arena-night').setup('dice'));
  await p.locator('arena-night').getByRole('button',{name:'계산기'}).click();await p.locator('arena-night').getByLabel('모델 이름').fill('내 모델');
  await p.locator('arena-night').getByRole('button',{name:'출전!'}).click();await p.waitForTimeout(300);
  for(let i=0;i<60;i++){
    const s=await p.evaluate(()=>{const a=document.querySelector('arena-night');if(a.screen==='result')return 'result';a.show?.show(1e9,true);a.show?.wake();const t=a.shadowRoot.querySelector('.ask');return !t||t.closest('[hidden]')?'':t.value});
    if(s==='result')break;if(!s){await p.waitForTimeout(150);continue}
    assert.ok(!/[0-9a-f]{32}/.test(s),'씨앗과 봉인 번호가 글에 없다');
    const stay=s.includes('GO 또는 STOP'),liar=s.includes('행동: LIAR');
    await p.locator('arena-night').getByLabel('AI의 답').fill('좋아!\n```json\n{"action":"'+(stay?'STOP':liar?'LIAR':'B1x1')+'","think":"가자"}\n```');await p.locator('arena-night').getByRole('button',{name:'② 답 넣기'}).click();await p.waitForTimeout(80);
  }
  const hand=await p.evaluate(()=>document.querySelector('arena-night').store.rows[0].rec);assert.deepEqual([hand.who.kind,hand.who.model],['hand','내 모델']);
  // 5. 기록과 옛 섬
  await p.evaluate(()=>document.querySelector('arena-night').boards());await p.locator('arena-night').getByText('오늘의 억울한 판').waitFor();
  await p.locator('arena-night').getByRole('button',{name:'더 보기'}).click();await p.locator('arena-night').getByRole('button',{name:/군도 탐험/}).click();await p.locator('#seaStart').waitFor();
  await p.getByRole('button',{name:'새 아레나로'}).click();await p.locator('arena-night').getByRole('button',{name:/내 AI 출전/}).waitFor();
  // 6. 폰, 어두움, 움직임 줄이기, 넘침
  for(const o of [{viewport:{width:360,height:740}},{viewport:{width:360,height:740},colorScheme:'dark',reducedMotion:'reduce'}]){
    const m=await open(file,o);
    for(const go of ['home()','pick("ai")','setup("sea")','lobby()','boards()','more()','human("dice")','bot("derby")','bot("dice")','bot("sea")']){
      await m.evaluate('document.querySelector("arena-night").'+go);await m.waitForTimeout(120);
      const r=await m.evaluate(()=>{const a=document.querySelector('arena-night').shadowRoot;return {wide:document.documentElement.scrollWidth-innerWidth,small:[...a.querySelectorAll('*')].filter(e=>e.checkVisibility()&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&!e.closest('style,svg')&&parseFloat(getComputedStyle(e).fontSize)<15).map(e=>e.className+':'+e.textContent.slice(0,20))}});
      assert.ok(r.wide<=0,go+' 가로 넘침 '+r.wide);assert.deepEqual(r.small,[],go+' 작은 글자');
    }
    await m.context().close();
  }
  await p.context().close();
  // 7. 실행 파일: 가짜 claude를 이 PC의 것처럼 두고 한 판
  if(existsSync('dist/app/Arena.exe')){
    const bin=join(dir,'bin'),inner=join(bin,'node_modules/@anthropic-ai/claude-code');mkdirSync(inner,{recursive:true});writeFileSync(join(bin,'claude.cmd'),'@echo off');
    writeFileSync(join(inner,'cli.js'),`let t='';process.stdin.on('data',d=>t+=d).on('end',()=>setTimeout(()=>{const l=(t.match(/행동: (.+)$/m)||[])[1]||'';const a=/GO 또는 STOP/.test(l)?'STOP':l.startsWith('LIAR')?'LIAR':'B1x1';console.log(JSON.stringify({is_error:false,structured_output:t.includes('복창')?{echo:'사리다가 친다'}:{action:a,think:'해 보자',talk:'',memo:''},modelUsage:{'claude-test-1':{}}}))},300))`);
    const env={...process.env,ARENA_HOME:join(dir,'home')};for(const k of Object.keys(env))if(/^path$/i.test(k))delete env[k];
    env.PATH=[bin,join(process.execPath,'..'),process.env.SystemRoot+'\\System32'].join(delimiter);
    const app=spawn('dist/app/Arena.exe',['--no-open'],{env,stdio:['ignore','pipe','pipe'],windowsHide:true});
    const url=await new Promise((ok,no)=>{app.stdout.on('data',d=>ok(String(d).trim()));setTimeout(()=>no(Error('안 켜짐')),15000)});
    const e=await open(url);assert.equal(await e.evaluate(()=>location.hash),'','열쇠를 주소에서 지운다');
    let clicks=0;const tap=async l=>{clicks++;await l.click()};
    await tap(e.locator('arena-night').getByRole('button',{name:/내 AI 출전/}));await tap(e.locator('arena-night').getByRole('button',{name:/허풍 주사위/}));
    await e.locator('arena-night').getByText('오늘 200번 남음').waitFor();await tap(e.locator('arena-night').getByRole('button',{name:'쫄보'}));await tap(e.locator('arena-night').getByRole('button',{name:'출전!'}));
    await e.locator('arena-night').getByText('사리다가 친다').waitFor({timeout:20000});
    await e.waitForFunction(()=>{const a=document.querySelector('arena-night');a.show?.show(1e9,true);a.show?.wake();return a.screen==='result'},null,{timeout:60000,polling:200});
    assert.match(await e.locator('.finale').textContent(),/claude-test-1 \(아레나가 직접 부름\)/);
    assert.equal(JSON.parse(readFileSync(join(dir,'home/records.json'))).length,1);
    // 멈추기와 묶음: 그만두면 남은 판은 0점
    await e.evaluate(()=>document.querySelector('arena-night').setup('dice'));await e.locator('arena-night').getByLabel(/10판 묶음/).check();await e.locator('arena-night').getByRole('button',{name:'출전!'}).click();await e.locator('arena-night').getByRole('button',{name:'멈추기'}).click();
    await e.locator('arena-night').getByText('멈췄어요').waitFor();await e.evaluate(()=>document.querySelector('arena-night').boards());await e.locator('arena-night').getByText('0.0 ± 0.0').waitFor();
    await e.reload();await e.waitForFunction(()=>document.querySelector('arena-night')?.ready);assert.ok(await e.evaluate(()=>document.querySelector('arena-night').store.rows.length)>=2,'다시 열어도 기록이 남는다');
    const gone=new Promise(r=>app.on('exit',r));const t0=Date.now();await e.context().close();await Promise.race([gone,new Promise((_,no)=>setTimeout(()=>no(Error('창을 닫아도 안 꺼짐')),25000).unref())]);
    console.log('실행 파일 PASS | 첫 출전까지 누른 횟수',clicks,'| 창 닫고 꺼지기까지',Math.round((Date.now()-t0)/1000)+'초');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  console.log('새 아레나 화면 PASS');
}finally{await b.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:300})}
