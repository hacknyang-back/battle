// Arena.exe의 시작점.
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {startServer} from './server.mjs';
import {openBox} from './box.mjs';
import {claudeAt,claude,stopAll} from './players.mjs';
import {localPlayers,local} from './locals.mjs';
export const VERSION='0.1.0';
function page(){
  try{const sea=process.getBuiltinModule('node:sea');if(sea.isSea())return sea.getAsset('page','utf8')}catch{}
  return readFileSync('dist/hosted.html','utf8');
}
export async function roster(){
  const out=[];
  if(claudeAt())out.push({via:'claude',name:'Claude Code',note:'이 PC에 설치된 그대로 불러요',place:'cloud',models:[{id:'haiku',name:'Haiku'},{id:'sonnet',name:'Sonnet'},{id:'opus',name:'Opus'}]});
  return [...out,...await localPlayers()];
}
export const summon=(via,model)=>via==='claude'?claude(model):local(via,model);
function show(url){
  // 주소를 셸에 넘기지 않는다.
  const [file,args]=process.platform==='win32'?['rundll32.exe',['url.dll,FileProtocolHandler',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];
  spawn(file,args,{detached:true,stdio:'ignore',windowsHide:true}).on('error',()=>console.log('브라우저에서 여세요: '+url)).unref();
}
async function main(){
  const args=process.argv.slice(2);
  if(args.includes('--version'))return console.log('HackNyang Arena '+VERSION);
  const s=await startServer({page:page(),box:openBox(),roster,summon,onIdle:()=>quit()});
  const quit=()=>{s.close();stopAll();setTimeout(()=>process.exit(0),400)};
  process.on('SIGINT',quit);process.on('SIGTERM',quit);
  if(args.includes('--no-open'))console.log(s.url);else show(s.url);
}
main().catch(e=>{console.error(e.message);process.exit(1)});
