// 이 PC 안에서만 열리는 작은 서버. 켤 때마다 포트와 열쇠가 바뀌고, 창이 닫히면 꺼진다.
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {newSeed,validSeed,seal} from '../night/luck.mjs';
import {seasons} from '../night/night.mjs';
import {limits,clip,system,answer} from '../night/ask.mjs';
import {players as cats,write} from '../night/record.mjs';
import {playMatch} from './match.mjs';

const json=(res,code,x)=>{const b=JSON.stringify(x);res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(b)});res.end(b)};
const bad=(code,msg)=>Object.assign(Error(msg),{code});
async function body(req,max){
  if(!/^application\/json\b/.test(req.headers['content-type']??''))throw bad(415,'형식을 확인하세요.');
  let n=0;const parts=[];
  for await(const p of req){n+=p.length;if(n>max)throw bad(413,'내용이 너무 커요.');parts.push(p)}
  let d;try{d=JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{throw bad(400,'형식을 확인하세요.')}
  if(!d||typeof d!=='object'||Array.isArray(d))throw bad(400,'형식을 확인하세요.');
  return d;
}
// box: 기록 상자와 하루 한도. roster(): 지금 부를 수 있는 선수. summon(via,model): 부르는 함수.
export function startServer({page,box,roster,summon,idle=15000,onIdle=()=>{},port=0,command='',gearWait=600000}){
  const key=randomBytes(24).toString('base64url'),gearKey=randomBytes(24).toString('base64url'),matches=new Map();let windows=0,timer=null,server=null,origin='',found=null;
  const quiet=()=>{clearTimeout(timer);if(windows===0)timer=setTimeout(()=>{if(windows===0)onIdle()},idle)};
  const allowed=(req,right)=>{
    const k=Buffer.from(String(req.headers['x-arena-key']??'')),want=Buffer.from(right);
    return k.length===want.length&&timingSafeEqual(k,want);
  };
  // 자유 장비: 선수가 스스로 묻고 둔다. 선수 열쇠로는 이 문만 열리고, 여기서는 씨앗이 보이지 않는다.
  let desk=null;const waiters=new Set(),wake=()=>{for(const w of waiters)w();waiters.clear()};
  const gearCall=m=>({system:sys,prompt,signal})=>new Promise((ok,no)=>{
    const drop=()=>{clearTimeout(t);no(Error('stopped'))},t=setTimeout(()=>{m.halt.abort()},gearWait);
    signal.addEventListener('abort',drop,{once:true});
    Object.assign(m,{sys,prompt,answer:x=>{clearTimeout(t);signal.removeEventListener('abort',drop);m.prompt=null;ok({reply:x,model:m.label})}});wake();
  });
  async function gear(req,res,path){
    const wait=async f=>{const until=Date.now()+20000;while(!f()&&Date.now()<until)await new Promise(r=>{const t=setTimeout(r,until-Date.now());waiters.add(()=>{clearTimeout(t);r()})})};
    const now=first=>{
      const m=desk;if(!m)return {state:'none'};
      if(m.over)return {state:'over',text:m.last,more:m.more};
      return m.prompt?{state:'turn',text:(first||!m.met?m.sys+'\n\n':'')+m.prompt}:{state:'wait'};
    };
    if(path==='/gear/next'&&req.method==='GET'){
      await wait(()=>desk&&(desk.over&&!desk.more||desk.prompt));const x=now(true);
      if(x.state==='turn'&&!desk.met){desk.met=true;desk.tell({type:'met'})}
      return json(res,200,x);
    }
    if(path==='/gear/play'&&req.method==='POST'){
      const d=await body(req,4000),m=desk;
      if(!m||m.over||!m.prompt)return json(res,200,now(false));
      let a;try{a=answer({...d,memo:''},m.legal)}catch{return json(res,200,{state:'again',text:'쓸 수 없는 행동이다. 고를 수 있는 행동: '+(m.legal.length>24?m.legal.slice(0,24).join(', ')+' …':m.legal.join(', '))})}
      m.met=true;m.answer(a);await wait(()=>m.over||m.prompt);return json(res,200,m.over?{state:'over',text:m.last,more:m.more}:{state:'turn',text:m.prompt});
    }
    throw bad(404,'없는 주소예요.');
  }
  const open=()=>[...matches.values()].filter(m=>!m.over).length;
  function begin(d){
    if(!Object.hasOwn(seasons,d.season))throw bad(400,'모르는 시즌이에요.');
    if(!cats.includes(d.cat))throw bad(400,'모르는 냥이에요.');
    if(d.seed!==undefined&&!validSeed(d.seed))throw bad(400,'씨앗 형식 오류');
    const free=d.via==='gear',who=free?{place:'cloud'}:found?.find(p=>p.via===d.via),pick=free||who?.models.find(m=>m.id===d.model);
    if(!pick)throw bad(400,'목록에 있는 AI를 골라 주세요.');
    if(open()>=2)throw bad(429,'한 번에 두 경기까지만 뛸 수 있어요.');
    if(free&&desk&&!desk.over)throw bad(429,'자유 장비 선수는 한 번에 한 경기만 뛰어요.');
    const id=randomBytes(9).toString('base64url'),halt=new AbortController(),seed=d.seed??newSeed(),tactic=clip(d.tactic,limits.tactic);
    const m={id,halt,label:clip(d.model,60),more:d.more===true,met:false,prompt:null,legal:[],last:'',log:[],ears:new Set(),over:false,whistle:'',whistled:false};matches.set(id,m);
    const tell=x=>{const line=JSON.stringify(x)+'\n';m.log.push(line);for(const e of m.ears)e.write(line)};
    m.tell=tell;const call=free?gearCall(m):summon(d.via,d.model);if(free)desk=m;
    m.close=()=>{m.over=true;wake();for(const e of m.ears)e.end();m.ears.clear();setTimeout(()=>matches.delete(id),60000).unref()};
    // 관객 화면에는 씨앗이 간다. 선수에게 가는 글에는 봉인 번호도 씨앗도 없다.
    tell({type:'open',seed,seal:seal(seed),model:m.label});
    (async()=>{
      let echo='',calls=0;
      const budget=()=>free||box.spend();
      if(tactic&&!free&&budget()){
        calls++;
        try{
          const r=await call({system:system(seasons[d.season].game)+'\n\n지금은 경기 전이다. 행동을 고르지 않는다.',prompt:'[감독의 작전] '+tactic+'\n\n이 작전을 네 말로 한 줄, 한국어 40자 이내로 복창해라.',signal:halt.signal,
            shape:{type:'object',additionalProperties:false,required:['echo'],properties:{echo:{type:'string'}}}});
          const x=typeof r.reply==='string'?JSON.parse(r.reply.match(/\{[\s\S]*\}/)?.[0]??'{}'):r.reply;
          echo=clip(x?.echo,60);if(echo)tell({type:'echo',text:echo});
        }catch(e){if(['stopped','limit','login','missing'].includes(e.message)){tell({type:'stopped',why:e.message});return m.close()}}
      }
      const r=await playMatch({season:d.season,seed,tactic,call,budget,signal:halt.signal,maxCalls:free?700:90,onAsk:l=>{m.legal=l},
        shout:()=>{const w=m.whistle;m.whistle='';return w},onTurn:({turn,calls:n})=>tell({type:'turn',turn,calls:calls+n})});
      if(r.stopped)m.last='경기가 중간에 멈췄다.';
      else m.last='경기 끝. '+r.state.end.round+'라운드, 물고기 '+r.state.end.fish.toLocaleString('en-US')+'마리, '+r.state.end.score.toFixed(1)+'점'+(r.state.end.why==='wiped'?' (전멸)':'')+'.';
      if(r.stopped)tell({type:'stopped',why:r.stopped});
      else tell({type:'done',record:write({season:d.season,seed,turns:r.turns,state:r.state,cat:d.cat,tactic,echo,luck:d.seed?'again':'sealed',who:{kind:'ai',model:free?m.label:r.model??d.model,via:d.via,gear:free?'free':'bare',place:d.place==='local'&&free?'local':who.place}})});
      m.close();
    })().catch(()=>{tell({type:'stopped',why:'broken'});m.close()});
    return {id};
  }
  async function api(req,res,path){
    if(path==='/api/hello'&&req.method==='GET'){found=await roster();return json(res,200,{players:found.map(({via,name,note,models,place})=>({via,name,note,models,place})),command,...box.today()})}
    if(path==='/api/alive'&&req.method==='GET'){
      windows++;clearTimeout(timer);res.writeHead(200,{'Content-Type':'text/plain'});res.write('\n');
      const beat=setInterval(()=>res.write('\n'),5000);
      res.on('close',()=>{clearInterval(beat);windows--;quiet()});return;
    }
    if(path==='/api/box'&&req.method==='GET')return json(res,200,{raw:box.read()});
    if(path==='/api/box'&&req.method==='POST'){const d=await body(req,24e6);if(typeof d.raw!=='string')throw bad(400,'형식을 확인하세요.');JSON.parse(d.raw);box.write(d.raw);return json(res,200,{})}
    if(path==='/api/limit'&&req.method==='POST'){const d=await body(req,1000);if(!Number.isInteger(d.n)||d.n<0||d.n>5000)throw bad(400,'0부터 5,000까지 넣을 수 있어요.');box.limit(d.n);return json(res,200,{})}
    if(path==='/api/match'&&req.method==='POST')return json(res,200,begin(await body(req,8000)));
    const hit=/^\/api\/match\/([\w-]{12})\/(events|stop|shout)$/.exec(path),m=hit&&matches.get(hit[1]);
    if(!m)throw bad(404,'없는 경기예요.');
    if(hit[2]==='events'&&req.method==='GET'){
      res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'});for(const l of m.log)res.write(l);
      if(m.over)return res.end();
      m.ears.add(res);res.on('close',()=>m.ears.delete(res));return;
    }
    if(req.method!=='POST')throw bad(405,'할 수 없는 요청이에요.');
    const d=await body(req,2000);
    if(hit[2]==='stop'){m.halt.abort();return json(res,200,{})}
    const text=clip(d.text,limits.shout);
    if(m.whistled||!text)throw bad(400,'타임아웃은 한 경기에 한 번이에요.');
    m.whistled=true;m.whistle=text;return json(res,200,{});
  }
  server=createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('Cross-Origin-Opener-Policy','same-origin');res.setHeader('X-Frame-Options','DENY');
    try{
      // 다른 웹페이지나 이름을 바꿔 들어온 요청은 여기서 끝난다.
      if(req.headers.host!==new URL(origin).host)throw bad(403,'이 PC의 아레나 창에서만 쓸 수 있어요.');
      if(req.headers.origin!==undefined&&req.headers.origin!==origin)throw bad(403,'이 PC의 아레나 창에서만 쓸 수 있어요.');
      const path=new URL(req.url,origin).pathname;
      if(path==='/'&&req.method==='GET'){
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"frame-ancestors 'none'"});return res.end(page);
      }
      if(!/^\/(api|gear)\//.test(path))throw bad(404,'없는 주소예요.');
      const site=req.headers['sec-fetch-site'];
      if(site!==undefined&&site!=='same-origin')throw bad(403,'이 PC의 아레나 창에서만 쓸 수 있어요.');
      const isGear=path.startsWith('/gear/');
      if(!allowed(req,isGear?gearKey:key))throw bad(403,'열쇠가 달라요. 아레나를 다시 켜 주세요.');
      await (isGear?gear:api)(req,res,path);
    }catch(e){if(!res.headersSent)json(res,e.code>=400&&e.code<600?e.code:400,{error:e.code?e.message:'요청을 처리하지 못했어요.'});else res.end()}
  });
  server.requestTimeout=30000;server.maxConnections=64;
  return new Promise((ok,no)=>{
    server.on('error',no);
    server.listen(port,'127.0.0.1',()=>{
      origin='http://127.0.0.1:'+server.address().port;quiet();
      ok({origin,key,gearKey,url:origin+'/#k='+key,close(){clearTimeout(timer);for(const m of matches.values())m.halt.abort();server.closeAllConnections();server.close()}});
    });
  });
}
