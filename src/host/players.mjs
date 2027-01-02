// 이 PC에 이미 설치된 AI를 한 수에 한 번 부른다. 로그인 정보는 읽지 않는다.
import {spawn} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,delimiter} from 'node:path';
import {schema} from '../night/ask.mjs';

const path=()=>(process.env.PATH??process.env.Path??'').split(delimiter).filter(Boolean);
export function find(exe){
  for(const d of path()){const f=join(d,exe);if(existsSync(f))return f}
  return null;
}
// npm으로 깐 명령은 .cmd 껍데기다. 셸을 거치지 않도록 안쪽 파일을 node로 직접 부른다.
function locate(name,inner){
  const exe=find(name+'.exe')??(process.platform==='win32'?null:find(name));
  if(exe)return {file:exe,lead:[]};
  const shim=find(name+'.cmd'),node=find('node.exe');
  if(shim&&node)for(const p of inner){const f=join(dirname(shim),'node_modules',p);if(existsSync(f))return f.endsWith('.exe')?{file:f,lead:[]}:{file:node,lead:[f]}}
  return null;
}
export const claudeAt=()=>locate('claude',['@anthropic-ai/claude-code/bin/claude.exe','@anthropic-ai/claude-code/cli.js']);
const live=new Set();
export const running=()=>live.size;
export function killTree(child){
  if(child.exitCode!==null||child.signalCode!==null)return;
  // 우리가 켠 번호와 그 자식만 끈다.
  if(process.platform==='win32')spawn('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'}).on('error',()=>child.kill());
  else child.kill('SIGKILL');
}
export const stopAll=()=>{for(const c of live)killTree(c)};
export function run({file,args,input,cwd,env=process.env,timeout,signal}){
  return new Promise((done,fail)=>{
    if(signal?.aborted)return fail(Error('stopped'));
    const child=spawn(file,args,{cwd,env,windowsHide:true,shell:false,stdio:['pipe','pipe','pipe']});
    let out='',err='',why=null;
    const stop=w=>{why??=w;killTree(child)};
    const timer=setTimeout(()=>stop('late'),timeout),halt=()=>stop('stopped');
    live.add(child);signal?.addEventListener('abort',halt,{once:true});
    child.stdout.setEncoding('utf8').on('data',d=>{out+=d;if(out.length>400000)stop('long')});
    child.stderr.setEncoding('utf8').on('data',d=>{if(err.length<4000)err+=d});
    child.stdin.on('error',()=>{});
    child.on('error',()=>{why??='missing'});
    child.on('close',code=>{
      clearTimeout(timer);live.delete(child);signal?.removeEventListener('abort',halt);
      why?fail(Error(why)):done({code,out,err});
    });
    child.stdin.end(input);
  });
}
export function emptyRoom(){const dir=mkdtempSync(join(tmpdir(),'arena-'));return {dir,clean(){try{rmSync(dir,{recursive:true,force:true})}catch{}}}}
const goodModel=m=>typeof m==='string'&&/^[A-Za-z0-9][\w.:/@-]{0,79}$/.test(m);
export const claudeModels=['haiku','sonnet','opus'];
export function claude(model){
  if(!goodModel(model))throw Error('모델 이름을 확인하세요.');
  const at=claudeAt();
  if(!at)throw Error('missing');
  return async({system,prompt,signal,timeout=60000,shape=schema})=>{
    const room=emptyRoom();
    try{
      const {out}=await run({file:at.file,cwd:room.dir,input:prompt,timeout,signal,args:[...at.lead,'-p','--safe-mode','--restricted','--strict-mcp-config','--tools','',
        '--disable-slash-commands','--no-session-persistence','--no-chrome','--setting-sources','','--permission-prompts','none','--model',model,
        '--system-prompt',system,'--json-schema',JSON.stringify(shape),'--output-format','json']});
      let r;try{r=JSON.parse(out)}catch{throw Error('format')}
      if(r.is_error)throw Error(/limit|429|quota/i.test(String(r.result)+r.api_error_status)?'limit':/auth|log ?in|401/i.test(String(r.result)+r.api_error_status)?'login':'refused');
      return {reply:r.structured_output??r.result,model:Object.keys(r.modelUsage??{})[0]??model};
    }finally{room.clean()}
  };
}
