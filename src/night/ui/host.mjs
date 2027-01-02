// 이 PC의 작은 서버와 이야기한다. 열쇠는 주소의 # 뒤로 한 번 받고 곧바로 지운다.
export async function connect(){
  if(location.protocol!=='http:'||location.hostname!=='127.0.0.1')return null;
  const m=/^#k=([\w-]{20,80})$/.exec(location.hash);
  if(m){try{sessionStorage.setItem('arena.key',m[1])}catch{}history.replaceState(null,'',location.pathname)}
  let key=m?.[1];try{key??=sessionStorage.getItem('arena.key')}catch{}
  if(!key)return null;
  const ask=async(path,body,method=body===undefined?'GET':'POST',signal)=>{
    const r=await fetch(path,{method,signal,cache:'no-store',headers:{'X-Arena-Key':key,...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
    if(!r.ok)throw Error((await r.json().catch(()=>({}))).error??'서버가 대답하지 않아요.');
    return r;
  };
  let hello;
  try{hello=await (await ask('/api/hello')).json()}catch{return null}
  // 이 줄이 끊기면 아레나는 꺼진다.
  const hold=async()=>{for(;;){try{const r=await ask('/api/alive');for await(const _ of r.body);}catch{}await new Promise(r=>setTimeout(r,1000))}};
  hold();
  return {hello,
    refresh:async()=>Object.assign(hello,await (await ask('/api/hello')).json()),
    load:async()=>(await (await ask('/api/box')).json()).raw,
    save:raw=>ask('/api/box',{raw}),
    limit:n=>ask('/api/limit',{n}),
    start:async body=>(await ask('/api/match',body)).json(),
    stop:id=>ask('/api/match/'+id+'/stop',{}),
    shout:(id,text)=>ask('/api/match/'+id+'/shout',{text}),
    async *events(id,signal){
      const r=await ask('/api/match/'+id+'/events',undefined,'GET',signal),dec=new TextDecoder();let rest='';
      for await(const part of r.body){rest+=dec.decode(part,{stream:true});let i;while((i=rest.indexOf('\n'))>=0){const l=rest.slice(0,i);rest=rest.slice(i+1);if(l)yield JSON.parse(l)}}
    }};
}
