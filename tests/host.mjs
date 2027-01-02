// 로컬 서버: 남의 웹페이지가 못 들어오고, 한도를 넘지 않고, 멈추면 아무것도 남지 않는다.
import assert from 'node:assert/strict';
import {createServer,request} from 'node:http';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startServer} from '../src/host/server.mjs';
import {openBox} from '../src/host/box.mjs';
import {run,running} from '../src/host/players.mjs';
import {localPlayers,local} from '../src/host/locals.mjs';
import {read} from '../src/night/record.mjs';
const dir=mkdtempSync(join(tmpdir(),'arena-test-')),box=openBox(dir);
let seen=[],mode='good',idle=false;
const fake=()=>async({system,prompt,signal,shape})=>{
  seen.push(system+prompt);
  if(mode==='slow')return new Promise((_,no)=>signal.addEventListener('abort',()=>no(Error('stopped')),{once:true}));
  if(shape)return {reply:{echo:'사리다가 친다'},model:'fake-1'};
  if(mode==='junk')return {reply:'음…',model:'fake-1'};
  const legal=prompt.match(/행동: (.+)$/m)[1];
  return {reply:{action:/GO 또는 STOP/.test(legal)?'STOP':legal.startsWith('LIAR')?'LIAR':'B1x1',think:'<img src=x>',talk:'',memo:'m'},model:'fake-1'};
};
const s=await startServer({page:'<!doctype html>',box,roster:async()=>[{via:'claude',name:'가짜',note:'',place:'cloud',models:[{id:'f',name:'f'}]}],summon:fake,idle:300,onIdle:()=>{idle=true}});
const port=+new URL(s.origin).port;
const ask=(path,{method='GET',headers={},body}={})=>new Promise((ok,no)=>{const q=request({host:'127.0.0.1',port,path,method,headers:{...(body?{'Content-Type':'application/json'}:{}),...headers}},r=>{let t='';r.setEncoding('utf8').on('data',d=>t+=d).on('end',()=>ok({code:r.statusCode,text:t,headers:r.headers}))});q.on('error',no);q.end(body?JSON.stringify(body):undefined)});
const K={'X-Arena-Key':s.key};
// 문지기
assert.equal((await ask('/')).code,200);
for(const [h,why] of [[{},'열쇠 없음'],[{'X-Arena-Key':s.key.slice(0,-1)+'_'},'틀린 열쇠'],[{...K,Origin:'https://evil.example'},'남의 페이지'],[{...K,Origin:'null'},'null 출처'],[{...K,Host:'evil.example:'+port},'이름 바꿔치기'],[{...K,Host:'localhost:'+port},'localhost'],[{...K,'Sec-Fetch-Site':'cross-site'},'다른 사이트'],[{...K,'Sec-Fetch-Site':'same-site'},'이웃 포트']])
  assert.equal((await ask('/api/hello',{headers:h})).code,403,why);
assert.equal((await ask('/',{headers:{Host:'evil.example'}})).code,403);
assert.equal((await ask('/api/match',{method:'POST',headers:{...K,'Content-Type':'text/plain'},body:{}})).code,415);
assert.ok(!(await ask('/')).text.includes(s.key),'열쇠는 페이지에 없다');
const hello=JSON.parse((await ask('/api/hello',{headers:K})).text);assert.deepEqual([hello.limit,hello.used],[200,0]);
// 한 판
const go=async x=>ask('/api/match',{method:'POST',headers:K,body:{season:'dice/s1',via:'claude',model:'f',cat:'dot',tactic:'사려라',...x}});
const events=async id=>(await ask('/api/match/'+id+'/events',{headers:K})).text.trim().split('\n').map(x=>JSON.parse(x));
let ev=await events(JSON.parse((await go()).text).id);
const done=ev.at(-1);assert.equal(done.type,'done');read(done.record);
assert.equal(done.record.echo,'사리다가 친다');
assert.ok(seen.every(t=>!t.includes(ev[0].seed)&&!t.includes(ev[0].seal)),'선수에게 씨앗도 봉인 번호도 가지 않는다');
assert.equal(box.today().used,seen.length,'부른 만큼 센다');
for(const x of [{season:'nope'},{cat:'arena'},{seed:'zz'},{model:'g'},{via:'codex'}])assert.equal((await go(x)).code,400,JSON.stringify(x));
// 얼음: 두 번 틀리면 겁쟁이 행동
mode='junk';ev=await events(JSON.parse((await go({tactic:''})).text).id);
assert.ok(ev.filter(e=>e.type==='turn').every(e=>e.turn.frozen==='format'));read(ev.at(-1).record);
// 한도
mode='good';box.limit(box.today().used+1);ev=await events(JSON.parse((await go({tactic:''})).text).id);
if(ev.at(-1).type==='stopped')assert.equal(ev.at(-1).why,'budget');assert.ok(box.today().used<=box.today().limit);
assert.equal((await ask('/api/limit',{method:'POST',headers:K,body:{n:-1}})).code,400);box.limit(5000);
// 멈추기
mode='slow';const ids=[JSON.parse((await go()).text).id,JSON.parse((await go()).text).id];
assert.equal((await go()).code,429,'동시에 둘까지');
for(const id of ids){const t=events(id);await ask('/api/match/'+id+'/stop',{method:'POST',headers:K,body:{}});assert.equal((await t).at(-1).why,'stopped')}
// 자유 장비: 선수 열쇠로는 선수의 문만 열린다
const G={'X-Arena-Key':s.gearKey};
assert.equal((await ask('/api/hello',{headers:G})).code,403);assert.equal((await ask('/gear/next',{headers:K})).code,403);assert.equal((await ask('/gear/next',{headers:{...G,Origin:'https://evil.example'}})).code,403);
const before=box.today().used,g=JSON.parse((await go({via:'gear',model:'<b>내 AI</b>'})).text),stream=events(g.id);
let q=JSON.parse((await ask('/gear/next',{headers:G})).text),said='';assert.match(q.text,/\[감독의 작전\] 사려라/);
assert.equal(JSON.parse((await ask('/gear/play',{method:'POST',headers:G,body:{action:'FLY'}})).text).state,'again');
for(let i=0;i<200&&q.state==='turn';i++){said+=q.text;const l=q.text.match(/행동: (.+)$/m)[1];q=JSON.parse((await ask('/gear/play',{method:'POST',headers:G,body:{action:/GO 또는 STOP/.test(l)?'STOP':l.startsWith('LIAR')?'LIAR':'B1x1',think:'흠'}})).text)}
assert.equal(q.state,'over');assert.match(q.text,/경기 끝/);
ev=await stream;const gr=ev.at(-1).record;read(gr);assert.deepEqual([gr.who.via,gr.who.gear,gr.who.model],['gear','free','<b>내 AI</b>']);
assert.ok(!said.includes(ev[0].seed)&&!said.includes(ev[0].seal));assert.equal(box.today().used,before,'자유 장비는 아레나의 호출 수에 들지 않는다');
// 진짜 자식 프로세스: 손자까지 꺼진다
const halt=new AbortController(),p=run({file:process.execPath,args:['-e','const c=require("child_process").spawn(process.execPath,["-e","setInterval(()=>{},1e3)"],{stdio:"ignore"});require("fs").writeFileSync(process.argv[1],String(c.pid));setInterval(()=>{},1e3)',join(dir,'pid')],input:'',cwd:dir,timeout:60000,signal:halt.signal});
let pid=0;for(let i=0;i<100&&!pid;i++){await new Promise(r=>setTimeout(r,50));try{pid=+readFileSync(join(dir,'pid'),'utf8')}catch{}}
halt.abort();await assert.rejects(p,/stopped/);await new Promise(r=>setTimeout(r,600));
assert.equal(running(),0);assert.throws(()=>process.kill(pid,0),'손자 프로세스도 남지 않는다');
// 기록 상자
await ask('/api/box',{method:'POST',headers:K,body:{raw:'[1]'}});assert.equal(openBox(dir).read(),'[1]');
// 로컬 모델(가짜 서버)
const f=createServer(async(q,r)=>{let b='';for await(const p of q)b+=p;r.setHeader('Content-Type','application/json');const u=q.url;
  if(u==='/api/tags')return r.end('{"models":[{"name":"tiny:1b"},{"name":"nomic-embed-text"}]}');if(u==='/v1/models')return r.end('{"data":[{"id":"lm-x"}]}');
  const d=JSON.parse(b);assert.equal(d.messages.length,2);if(d.model==='slow')return;r.end(u==='/api/chat'?'{"model":"tiny:1b","message":{"content":"{\\"action\\":\\"GO\\"}"}}':'{"model":"lm-x","choices":[{"message":{"content":"{\\"action\\":\\"GO\\"}"}}]}')});
await new Promise(r=>f.listen(0,'127.0.0.1',r));const at={ollama:'http://127.0.0.1:'+f.address().port,lmstudio:'http://127.0.0.1:'+f.address().port};
const found=await localPlayers(at);assert.deepEqual(found.map(x=>[x.via,x.models.length,x.place]),[['ollama',1,'local'],['lmstudio',1,'local']]);
for(const v of ['ollama','lmstudio'])assert.match((await local(v,'m',at)({system:'s',prompt:'p'})).reply,/GO/);
await assert.rejects(local('ollama','slow',at)({system:'s',prompt:'p',timeout:200}),/late/);f.closeAllConnections();f.close();
assert.deepEqual(await localPlayers(at),[]);
// 창이 닫히면 꺼진다
idle=false;const alive=request({host:'127.0.0.1',port,path:'/api/alive',headers:K});alive.on('error',()=>{});alive.end();await new Promise(r=>alive.on('response',x=>{x.resume();r()}));
await new Promise(r=>setTimeout(r,600));assert.equal(idle,false,'창이 있으면 켜져 있다');alive.destroy();await new Promise(r=>setTimeout(r,800));assert.equal(idle,true);
s.close();rmSync(dir,{recursive:true,force:true});console.log('로컬 서버 PASS');
