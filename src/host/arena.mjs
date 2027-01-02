// Arena.exe의 시작점. 그냥 누르면 아레나 창이 열리고, next와 play는 자유 장비 선수의 명령이다.
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {startServer} from './server.mjs';
import {openBox,home} from './box.mjs';
import {claudeAt,claude,stopAll} from './players.mjs';
import {localPlayers,local} from './locals.mjs';
export const VERSION=ARENA_VERSION;
const packed=()=>{try{return process.getBuiltinModule('node:sea').isSea()}catch{return false}};
const page=()=>packed()?process.getBuiltinModule('node:sea').getAsset('page','utf8'):readFileSync('dist/hosted.html','utf8');
// 공개판은 구독 로그인을 쓰는 프로그램을 대신 부르지 않는다. 까닭은 docs/DECISIONS.md.
async function roster(){
  const out=[];
  if(ARENA_DIRECT&&claudeAt())out.push({via:'claude',name:'Claude Code',note:'이 PC에 설치된 그대로 불러요',place:'cloud',models:[{id:'haiku',name:'Haiku'},{id:'sonnet',name:'Sonnet'},{id:'opus',name:'Opus'}]});
  return [...out,...await localPlayers()];
}
const summon=(via,model)=>ARENA_DIRECT&&via==='claude'?claude(model):local(via,model);
function show(url){
  // 주소를 셸에 넘기지 않는다.
  const [file,args]=process.platform==='win32'?['rundll32.exe',['url.dll,FileProtocolHandler',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];
  spawn(file,args,{detached:true,stdio:'ignore',windowsHide:true}).on('error',()=>{}).unref();
}
async function serve(quiet){
  const box=openBox(),command=packed()?process.execPath.replaceAll('\\','/'):'';
  const s=await startServer({page:page(),box,roster,summon,command,onIdle:()=>quit()});
  box.live({pid:process.pid,port:+new URL(s.origin).port,key:s.gearKey});
  const quit=()=>{box.unlive();s.close();stopAll();setTimeout(()=>process.exit(0),400)};
  process.on('SIGINT',quit);process.on('SIGTERM',quit);
  if(quiet)console.log(s.url);else show(s.url);
}
const how='행동을 정했으면 이렇게 둔다: '+(packed()?'"'+process.execPath.replaceAll('\\','/')+'"':'arena')+' play <행동> "<관객에게 들리는 속마음 한 줄>" "<상대에게 들리는 말. 없으면 생략>"\n결과와 다음 상황이 바로 나온다. 끝날 때까지 되풀이해라. JSON으로 답하지 않아도 된다.';
async function talk(path,body){
  let at;try{at=JSON.parse(readFileSync(join(home(),'live.json'),'utf8'))}catch{return {state:'off'}}
  if(!Number.isInteger(at.port))return {state:'off'};
  try{
    const r=await fetch('http://127.0.0.1:'+at.port+path,{method:body?'POST':'GET',redirect:'error',headers:{'X-Arena-Key':String(at.key),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
    return await r.json();
  }catch{return {state:'off'}}
}
async function player(cmd,[action='',think='',said='']){
  const x=cmd==='next'?await talk('/gear/next'):await talk('/gear/play',{action,think,talk:said});
  if(x.state==='turn')console.log(x.text+(cmd==='next'?'\n\n'+how:''));
  else if(x.state==='again'){console.log(x.text);process.exitCode=2}
  else if(x.state==='over')console.log(x.text+(x.more?'\n묶음 경기다. next를 다시 불러 다음 판을 이어서 뛰어라.':'\n수고했다. 감독에게 결과를 짧게 알려라.'));
  else if(x.state==='off'){console.log('아레나가 꺼져 있다. 감독에게 Arena.exe를 열고 "내 AI 출전"을 눌러 달라고 해라.');process.exitCode=1}
  else{console.log('아직 열린 경기가 없다. 감독이 아레나 창에서 [출전!]을 누른 뒤 next를 다시 불러라.');process.exitCode=1}
}
const [cmd,...rest]=process.argv.slice(2);
(async()=>{
  if(cmd==='--version')console.log('HackNyang Arena '+VERSION);
  else if(cmd==='next'||cmd==='play')await player(cmd,rest);
  else if(cmd==='--serve')await serve(false);
  else if(cmd==='--no-open')await serve(true);
  else if(cmd===undefined&&packed()){
    // 명령 창은 바로 닫고, 아레나는 뒤에서 켠다.
    console.log('아레나를 엽니다.');
    spawn(process.execPath,['--serve'],{detached:true,stdio:'ignore',windowsHide:true}).unref();
  }else if(cmd===undefined)await serve(false);
  else{console.log('Arena.exe          아레나 열기\nArena.exe next     자유 장비: 지금 상황 보기\nArena.exe play <행동> "속마음" "한마디"');process.exitCode=cmd==='--help'?0:1}
})().catch(e=>{console.error(e.message);process.exit(1)});
