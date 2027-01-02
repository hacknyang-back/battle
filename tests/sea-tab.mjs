import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,realpathSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

// Playwright는 기본적으로 각 탭에 초점을 강제한다. 이 검사는 별도 임시 프로필에서 실시한다.
// Exercise the new player's pause with the same isolated Chrome launch as the original.
const parent=realpathSync(resolve('dist'));
const profile=mkdtempSync(resolve(parent,'tab-'));
const proc=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',[
  '--headless','--no-first-run','--no-default-browser-check','--disable-background-networking',
  '--disable-extensions','--disable-sync','--remote-debugging-pipe','--disable-gpu',
  '--disable-renderer-backgrounding','--disable-background-timer-throttling',
  '--user-data-dir='+profile,'about:blank'
],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']});
const pending=new Map();
let serial=0, buffer='';
proc.stdio[4].setEncoding('utf8').on('data',data=>{
  const lines=(buffer+data).split('\0');
  buffer=lines.pop();
  for(const line of lines) {
    const msg=JSON.parse(line);
    pending.get(msg.id)?.(msg);
  }
});
function send(method,params={},sessionId) {
  const id=++serial;
  return new Promise((res,rej)=>{
    const timeout=setTimeout(()=>rej(Error(method+' '+params.expression)),12000);
    pending.set(id,m=>{
      clearTimeout(timeout); pending.delete(id);
      if(m.error) rej(Error(m.error.message)); else res(m.result);
    });
    proc.stdio[3].write(JSON.stringify({method,id,params,sessionId})+'\0');
  });
}
try {
  const {targetId}=await send('Target.createTarget',{url:pathToFileURL('dist/Arena.html').href+'#classic'});
  const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
  const read=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true},sessionId)).result.value;
  await send('Target.activateTarget',{targetId});
  for(let i=0;i<40 && !await read('!!document.querySelector("#marker")');i++) await delay(100);
  assert.equal(await read('document.hidden'),false);
  await read('document.querySelector("#toSea").click();document.querySelector("#seaPlay").click()');
  await send('Target.createTarget',{url:'about:blank'});
  await delay(200);
  assert.equal(await read('document.hidden'),true);
  await delay(2100);
  await send('Target.activateTarget',{targetId});
  await delay(150);
  assert.equal(await read('document.hidden'),false);
  assert.equal(await read('document.querySelector("#seaSeek").value'),'0');
  assert.match(await read('document.querySelector("#seaPlay").innerText'),/재생/);
  await read('const seek=document.querySelector("#seaSeek");seek.value=12;seek.dispatchEvent(new Event("input"))');
  assert.match(await read('document.querySelector("#seaPanel").innerText'),/22,000/);
  console.log('GI09 Chrome 군도 탭 숨김 중 정지와 복귀 후 승선 PASS');
} finally {
  const closed=new Promise(done=>proc.once('close',done));
  await send('Browser.close').catch(()=>proc.kill());
  if(proc.exitCode===null) await closed;
  if(dirname(profile)===parent && realpathSync(profile)===profile)
    rmSync(profile,{recursive:true,maxRetries:4,retryDelay:250});
}
