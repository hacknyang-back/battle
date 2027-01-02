// 난장 경마 심판. 여섯 구간을 두 구간씩 세 번 고른다. 거리와 체력 표는 last-sprint/1의 것이다.
import {roll,chance,mix} from './luck.mjs';
import {options,surfaces,courses} from '../sprint.mjs';
export const id='wild-derby/1';
export const title='난장 경마';
export const moves={C:'아끼기',P:'달리기',D:'전력 질주',S:'지름길'};
export {surfaces};
const all=courses();
const cost={C:-2,P:1,D:3,S:1};
const after=(e,m)=>Math.min(6,e-cost[m]);
// 지칠수록 잘 넘어진다.
export const slip=e=>6+(6-e)*6;
export const CUT=50;
const reach=(road,m)=>options(road,6).find(o=>o.id===m).meters;
export function start({seed,round,cats}){
  const at=(...w)=>['derby',round,...w];
  const course=all[roll(seed,all.length,...at('course'))];
  const rain=Array.from({length:6},(_,i)=>i<1?0:[0,0,20,40,60][roll(seed,5,...at('rain',i))]);
  const wet=rain.map((p,i)=>chance(seed,p,...at('wet',i)));
  const cut=1+roll(seed,5,...at('cut'));
  return {seed,round,cats,course,rain,wet,cut,leg:0,rows:[null,...cats].map(()=>({m:0,e:5})),log:[],done:null,order:null,
    events:[{k:'gate',cats,course,rain,cut}]};
}
const pace=(round,seat)=>(round-1)*4+(seat===1?4:0);
// 냥이의 달리기. 자기 체력과 공개된 코스만 본다.
export function cat(g,seat,leg){
  const {e,m}=g.rows[seat],road=g.course[leg],next=g.course[leg+1],who=g.cats[seat-1],lead=Math.max(...g.rows.map(r=>r.m));
  if(leg===g.cut&&e>=1&&(who==='boost'||m<lead-4||chance(g.seed,25,'derby',g.round,'try',seat)))return 'S';
  if(who==='boost')return e>=3?'D':'C';
  if(who==='rescue'&&m<lead-6&&e>=3)return 'D';
  if(road==='W'&&e>=3)return 'D';
  if(leg===5)return e>=3&&road!=='M'?'D':e?'P':'C';
  if(next==='W'&&e<4)return e<3?'C':'P';
  if(road==='M')return e<3?'C':'P';
  return e>3&&!g.course.slice(leg+1).includes('W')?'D':e>1?'P':'C';
}
export function legal(g){
  if(g.done)return [];
  const list=[],ok=(e,m,leg)=>e>=Math.max(0,cost[m])&&(m!=='S'||leg===g.cut),e=g.rows[0].e;
  for(const a of 'CPDS')if(ok(e,a,g.leg))for(const b of 'CPDS')if(ok(after(e,a),b,g.leg+1))list.push(a+b);
  return list;
}
function gallop(g,mine){
  const leg=g.leg,where=(...w)=>['derby',g.round,...w,leg],road=g.wet[leg]?'M':g.course[leg];
  const picks=g.rows.map((_,s)=>s?cat(g,s,leg):mine),before=g.rows.map(r=>r.m);
  const notes=picks.map((m,s)=>{
    const r=g.rows[s];let gain,what=null;
    if(m==='S'){const win=chance(g.seed,CUT,...where('cut',s));gain=win?16:2;what=win?'cut':'lost'}
    else gain=reach(road,m);
    if(m==='D'&&chance(g.seed,slip(r.e),...where('slip',s))){gain=3;what='fall'}
    if(s){const k=pace(g.round,s);gain+=Math.floor(k/50)+Number(chance(g.seed,k%50*2,...where('pace',s)))}
    r.e=after(r.e,m);r.m+=gain;
    return {seat:s,move:m,gain,what,slip:m==='D'?slip(r.e+cost.D):0};
  });
  // 부딪힘: 코가 1m 안에 붙으면 여섯 번에 한 번 둘 다 2m를 잃는다.
  const order=g.rows.map((_,i)=>i).sort((a,b)=>g.rows[b].m-g.rows[a].m||a-b),hit=new Set();
  for(let i=0;i<5;i++){
    const [a,b]=[order[i],order[i+1]];
    if(hit.has(a)||g.rows[a].m-g.rows[b].m>1||!chance(g.seed,17,...where('bump',Math.min(a,b),Math.max(a,b))))continue;
    hit.add(a);hit.add(b);
    for(const s of [a,b]){const cut=Math.min(2,g.rows[s].m-before[s]);g.rows[s].m-=cut;notes[s].gain-=cut;notes[s].bump=s===a?b:a}
  }
  g.events.push({k:'run',leg,road,wet:g.wet[leg],rain:g.rain[leg],notes,rows:g.rows.map(r=>({...r}))});
  g.log.push({leg,road,wet:g.wet[leg],notes});
  g.leg++;
}
export function act(g,action){
  if(!legal(g).includes(action))throw Error('지금 할 수 없는 행동');
  gallop(g,action[0]);gallop(g,action[1]);
  if(g.leg===6){
    // 같은 거리는 사진 판정. 비긴 냥이끼리 확률이 똑같다.
    const lot=mix(g.seed,[0,1,2,3,4,5],'derby',g.round,'photo'),order=[0,1,2,3,4,5].sort((a,b)=>g.rows[b].m-g.rows[a].m||lot.indexOf(a)-lot.indexOf(b));
    const tied=g.rows.filter(r=>r.m===g.rows[0].m).length;
    g.order=order;g.done=order.indexOf(0)+1;
    g.events.push({k:'finish',order,rows:g.rows.map(r=>({...r})),place:g.done,tied});
  }
  return g;
}
export function coward(g){
  const list=legal(g);
  return ['PP','PC','CP','CC'].find(a=>list.includes(a))??list[0];
}
export function view(g){
  return {round:g.round,leg:g.leg,course:g.course,rain:g.rain.slice(),wet:g.wet.slice(0,g.leg),cut:g.cut,cats:g.cats.slice(),
    rows:g.rows.map(r=>({...r})),log:g.log.slice(-2),legal:legal(g)};
}
export const odds=()=>null;
