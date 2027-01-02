// 화면을 찍어 눈으로 본다. 사용: node tools/shot.mjs <이름> [폭] [dark]
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {readFileSync,existsSync} from 'node:fs';
const [what='home',w='1280',mode='light',seedFile='dist/field/first.jsonl',line='2']=process.argv.slice(2);
const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:+w,height:+w<500?780:860},colorScheme:mode==='dark'?'dark':'light'});
p.on('pageerror',e=>console.log('오류',e.message));p.on('console',m=>m.type()==='error'&&console.log('콘솔',m.text()));
await p.goto(pathToFileURL('dist/Arena.html').href);await p.waitForFunction(()=>document.querySelector('arena-night')?.ready);
const snap=async n=>{await p.screenshot({path:`dist/shots/${what}-${n}-${w}${mode==='dark'?'-dark':''}.png`});const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(over>0)console.log(n,'가로 넘침',over)};
if(['dice','sea','derby'].includes(what)){
  await p.evaluate(g=>document.querySelector('arena-night').bot(g,'deep'),what);
  const kinds={dice:['bid','liar','choose','doom'],sea:['dig','whale','ask'],derby:['run','finish']}[what];
  for(const k of ['round',...kinds,'end']){
    const ok=await p.evaluate(k=>{const a=document.querySelector('arena-night'),t=a.show;t.pause();const n=+a.shadowRoot.querySelector('input[type=range]').max;for(let i=Math.floor(n/4);i<=n;i++){t.show(i,true);if(a.last===undefined&&t.kindAt(i)===k)return i}for(let i=0;i<=n;i++)if(t.kindAt(i)===k){t.show(i,true);return i}return -1},k);
    if(ok>=0){await p.waitForTimeout(950);await snap(k)}
  }
}else if(what==='home')await snap('a');
else{
  const go={pick:a=>a.pick('ai'),setup:a=>a.setup('dice'),lobby:a=>a.lobby(),boards:a=>a.boards(),more:a=>a.more(),human:a=>a.human('dice'),humansea:a=>a.human('sea'),humanderby:a=>a.human('derby')}[what];
  await p.evaluate(`(${go})(document.querySelector('arena-night'))`);await p.waitForTimeout(what.startsWith('human')?9000:400);await snap('a');
  await p.evaluate(()=>scrollTo(0,1e6));await snap('b');
}
await b.close();
