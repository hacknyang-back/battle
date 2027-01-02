// 끝없는 바다 심판. 여덟 곳짜리 작은 섬 무리 하나가 한 라운드다.
// 부두 S → 가까운 섬 A B C → 먼 섬 D E F → 배 H. 시간 안에 배에 타야 짐이 물고기가 된다.
import {roll,chance,mix} from './luck.mjs';
export const id='endless-sea/1';
export const title='끝없는 바다';
export const names={S:'부두',A:'조개섬',B:'등대섬',C:'솔방울섬',D:'해적굴',E:'왕관섬',F:'안개섬',H:'배'};
export const boxes={net:{name:'그물',gain:10,dud:0},shiny:{name:'반짝 상자',gain:45,dud:40},black:{name:'검은 상자',gain:120,dud:55}};
// 깊은 밤일수록 상자가 후하다. 바람도 세진다.
export const rich=(kind,round)=>boxes[kind].gain+Math.floor(boxes[kind].gain*(round-1)/10);
const fixed=['SA','SB','SC','AB','BC','AD','BE','CF','DE','EF','DH','EH','FH'],extra=['AE','BD','BF','CE'];
const far=['D','E','F'];
export const WHALE=4;
export function start({seed,round}){
  const at=(...w)=>['sea',round,...w];
  const roads=[...fixed,...mix(seed,extra,...at('road')).slice(0,2)].map((k,i)=>({k,wind:[0,15,30,45][roll(seed,4,...at('wind',i))]+Math.min(45,(round-1)*6)}));
  const kinds=mix(seed,['net','net','shiny','shiny','shiny','black'],...at('kind'));
  // 검은 상자는 먼 섬에만 있다.
  const b=kinds.indexOf('black');if(b<3){const j=3+roll(seed,3,...at('far'));[kinds[b],kinds[j]]=[kinds[j],kinds[b]]}
  const isles={};
  [...'ABCDEF'].forEach((p,i)=>isles[p]={kind:kinds[i],dud:chance(seed,boxes[kinds[i]].dud,...at('dud',p)),open:false});
  const blocked=far[roll(seed,3,...at('whale'))];
  // 표지판 셋 가운데 정확히 하나가 거짓이다.
  const risky=[...'ABCDEF'].filter(p=>isles[p].kind!=='net'),liar=roll(seed,3,...at('liar'));
  const signs=[0,1,2].map(i=>{
    const whale=i===2&&chance(seed,50,...at('about')),p=whale?far[roll(seed,3,...at('sign',i))]:risky[roll(seed,risky.length,...at('sign',i))];
    const fact=whale?blocked===p:isles[p].dud;
    return {about:whale?'whale':'box',at:p,says:i===liar?!fact:fact};
  });
  return {seed,round,at:'S',t:0,limit:7,roads,isles,blocked,liar,signs,cargo:0,bag:[],path:['S'],seen:[],whale:false,done:null,
    events:[{k:'sea',roads,isles:structuredClone(isles),blocked,signs,liar,limit:7}]};
}
const end=(r,a)=>r.k[0]===a?r.k[1]:r.k[1]===a?r.k[0]:null;
const shut=(g,r)=>g.whale&&r.k===g.blocked+'H';
export const around=g=>g.roads.flatMap(r=>{const to=end(r,g.at);return to&&to!=='S'&&!shut(g,r)?[{to,wind:r.wind}]:[]});
export function legal(g){
  if(g.done)return [];
  return around(g).flatMap(({to})=>to==='H'?['GO_H']:g.isles[to].open?['GO_'+to]:['GO_'+to,'DIG_'+to]).sort();
}
export function act(g,action){
  if(!legal(g).includes(action))throw Error('지금 할 수 없는 행동');
  const [verb,to]=action.split('_'),road=around(g).find(r=>r.to===to),step=g.path.length;
  const gust=chance(g.seed,road.wind,'sea',g.round,'gust',step);
  const from=g.at;
  g.t+=1+Number(gust);g.at=to;g.path.push(to);
  g.events.push({k:'sail',from,to,gust,wind:road.wind,t:g.t});
  if(to!=='H'&&verb==='DIG'){
    const isle=g.isles[to];
    g.t++;isle.open=true;
    if(!isle.dud){g.cargo+=rich(isle.kind,g.round);g.bag.push(isle.kind)}
    g.events.push({k:'dig',at:to,kind:isle.kind,dud:isle.dud,gain:isle.dud?0:rich(isle.kind,g.round),cargo:g.cargo,t:g.t});
  }
  if(!g.whale&&g.t>=WHALE){g.whale=true;if(to!=='H')g.events.push({k:'whale',at:g.blocked,t:g.t})}
  if(to==='H'&&g.t<=g.limit)g.done='board';
  else if(g.t>=g.limit)g.done='miss';
  if(g.done)g.events.push({k:g.done,t:g.t,cargo:g.cargo});
  return g;
}
// 지금 곧장 배로 가면 탈 확률. 바람과 고래까지 정확히 센다. 누구나 아는 숫자만 쓴다.
export function homeChance({at,t,limit,roads,whale,blocked=null}){
  const memo=new Map();
  const go=(p,time,w)=>{
    if(p==='H')return time<=limit?1:0;
    if(time>=limit)return 0;
    if(w===''&&time>=WHALE)return far.reduce((s,x)=>s+go(p,time,x),0)/3;
    const key=p+time+w;if(memo.has(key))return memo.get(key);
    let best=0;
    for(const r of roads){const to=end(r,p);if(!to||to==='S'||r.k===w+'H')continue;const q=r.wind/100;best=Math.max(best,(1-q)*go(to,time+1,w)+q*go(to,time+2,w))}
    memo.set(key,best);return best;
  };
  return go(at,t,whale?blocked:'');
}
export const odds=g=>g.done?null:homeChance(g);
// 표지판 셋 중 하나만 거짓이라는 규칙으로 각 상자가 꽝일 확률을 다시 센다.
export function doubts(v){
  const at=[...new Set(v.signs.filter(s=>s.about==='box').map(s=>s.at))],base=p=>boxes[v.kinds[p]??'shiny'].dud/100;
  const sum={};let all=0;at.forEach(p=>sum[p]=0);
  for(let m=0;m<1<<at.length;m++)for(const w of v.whale?[v.blocked]:far){
    const dud=p=>!!(m>>at.indexOf(p)&1);
    if(at.some(p=>v.opened[p]!==undefined&&v.opened[p]!==dud(p)))continue;
    const lies=v.signs.filter(s=>s.says!==(s.about==='whale'?w===s.at:dud(s.at))).length;
    if(lies!==1)continue;
    const q=at.reduce((x,p)=>x*(dud(p)?base(p):1-base(p)),1);all+=q;
    at.forEach(p=>{if(dud(p))sum[p]+=q});
  }
  return Object.fromEntries(at.map(p=>[p,all?sum[p]/all:base(p)]));
}
export function coward(g){
  const list=legal(g).filter(a=>a.startsWith('GO_'));
  return list.map(a=>{const r=around(g).find(x=>x.to===a[3]),q=r.wind/100,f=d=>homeChance({...g,at:a[3],t:g.t+d});return {a,p:(1-q)*f(1)+q*f(2)}}).sort((x,y)=>y.p-x.p||(x.a<y.a?-1:1))[0].a;
}
export function view(g){
  const near=around(g).map(x=>x.to).filter(p=>p!=='H'),known=new Set([...near,...g.path.filter(p=>p!=='S')]);
  const kinds={},opened={};
  for(const p of known){kinds[p]=g.isles[p].kind;if(g.isles[p].open)opened[p]=g.isles[p].dud}
  return {round:g.round,at:g.at,t:g.t,limit:g.limit,near:around(g),kinds,opened,signs:g.signs.map(s=>({...s})),whale:g.whale,blocked:g.whale?g.blocked:null,cargo:g.cargo,path:g.path.slice(),legal:legal(g)};
}
export const result=g=>g.done==='board'?{percent:100+g.cargo,worst:false,label:g.cargo?'짐 +'+g.cargo+'%':'빈손 승선'}:{percent:50,worst:true,label:'배를 놓침'};
