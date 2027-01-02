// 기록을 주소의 # 뒤에 넣을 만큼 작게 접는다. 펼칠 때는 크기를 세면서 멈춘다.
import {format,read} from './record.mjs';
import {check} from './night.mjs';
export const LINK_MAX=7000,RAW_MAX=200000;
const b64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')};
const un64=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
async function pump(stream,max){
  const parts=[];let n=0;const r=stream.getReader();
  for(;;){const {done,value}=await r.read();if(done)break;n+=value.length;if(n>max){r.cancel().catch(()=>{});throw Error('기록이 너무 커요.')}parts.push(value)}
  const all=new Uint8Array(n);let at=0;for(const p of parts){all.set(p,at);at+=p.length}
  return all;
}
const whoKeys=['kind','model','via','gear','place'];
export async function fold(r){
  const row=[1,r.season,r.seed,r.cat,r.tactic,r.echo,whoKeys.map(k=>r.who[k]),r.luck,r.turns.map(t=>{
    const x=[t.a,t.think??0,t.talk??0,t.shout??0,t.frozen??0];while(x.length>1&&!x.at(-1))x.pop();return x.length>1?x:x[0]}),[r.end.why,r.end.fish,r.end.score,r.end.round]];
  return b64(await pump(new Blob([JSON.stringify(row)]).stream().pipeThrough(new CompressionStream('deflate-raw')),RAW_MAX));
}
export async function unfold(text){
  check(typeof text==='string'&&/^[\w-]{10,60000}$/.test(text),'링크가 끊겼어요.');
  let row;
  try{row=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await pump(new Blob([un64(text)]).stream().pipeThrough(new DecompressionStream('deflate-raw')),RAW_MAX)))}
  catch(e){throw Error(e.message==='기록이 너무 커요.'?e.message:'링크가 끊겼거나 잘못됐어요.')}
  check(Array.isArray(row)&&row[0]===1&&row.length===10&&Array.isArray(row[6])&&Array.isArray(row[8])&&Array.isArray(row[9]),'알 수 없는 링크예요.');
  const [,season,seed,cat,tactic,echo,who,luck,turns,end]=row;
  return read({f:format,season,seed,cat,tactic,echo,who:Object.fromEntries(whoKeys.map((k,i)=>[k,who[i]])),luck,
    turns:turns.map(x=>{const t=Array.isArray(x)?x:[x],o={a:t[0]};['think','talk','shout','frozen'].forEach((k,i)=>{if(t[i+1])o[k]=t[i+1]});return o}),
    end:{why:end[0],fish:end[1],score:end[2],round:end[3]}});
}
