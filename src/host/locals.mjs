// 이 PC에서 도는 모델. 주소는 정해진 두 곳뿐이다.
import {schema} from '../night/ask.mjs';
export const spots={ollama:'http://127.0.0.1:11434',lmstudio:'http://127.0.0.1:1234'};
const names={ollama:'Ollama',lmstudio:'LM Studio'};
async function talk(url,body,ms,signal){
  const t=AbortSignal.timeout(ms);
  let r;
  try{
    r=await fetch(url,{method:body?'POST':'GET',redirect:'error',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:signal?AbortSignal.any([t,signal]):t});
    if(!r.ok)throw Error('refused');
    let text='';const dec=new TextDecoder();
    for await(const p of r.body){text+=dec.decode(p,{stream:true});if(text.length>400000)throw Error('long')}
    return JSON.parse(text);
  }catch(e){throw Error(signal?.aborted?'stopped':t.aborted?'late':['refused','long'].includes(e.message)?e.message:e instanceof SyntaxError?'format':'missing')}
}
export async function localPlayers(at=spots){
  const all=await Promise.all(Object.entries(at).map(async([via,base])=>{
    try{
      const d=await talk(base+(via==='ollama'?'/api/tags':'/v1/models'),null,700);
      const models=(via==='ollama'?d.models.map(m=>m.name):d.data.map(m=>m.id)).filter(m=>typeof m==='string'&&m.length<=80&&!/embed/i.test(m)).slice(0,40);
      return models.length?{via,name:names[via],note:'내 PC에서 도는 AI',place:'local',models:models.map(id=>({id,name:id}))}:null;
    }catch{return null}
  }));
  return all.filter(Boolean);
}
export const local=(via,model,at=spots)=>async({system,prompt,signal,timeout=180000,shape=schema})=>{
  const messages=[{role:'system',content:system},{role:'user',content:prompt}];
  if(via==='ollama'){
    const d=await talk(at.ollama+'/api/chat',{model,messages,stream:false,format:shape},timeout,signal);
    return {reply:d.message?.content??'',model:d.model??model};
  }
  const d=await talk(at.lmstudio+'/v1/chat/completions',{model,messages,stream:false,response_format:{type:'json_schema',json_schema:{name:'move',strict:true,schema:shape}}},timeout,signal);
  return {reply:d.choices?.[0]?.message?.content??'',model:d.model??model};
};
