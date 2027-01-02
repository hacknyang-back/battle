// 규칙 봇 네 단계. 선수가 받는 관찰만 본다. 무작위, 눈앞만 봄, 계산함, 많이 계산함.
import {believe} from './dice.mjs';
import {manners} from './cats.mjs';
import {homeChance,doubts,boxes,rich} from './sea.mjs';
import {options} from '../sprint.mjs';
import {slip,CUT} from './derby.mjs';
export const levels=['random','near','calc','deep'];
export const levelNames={random:'무작위',near:'눈앞만 봄',calc:'계산함',deep:'많이 계산함'};
const have=(d,f)=>d.filter(v=>v===f).length;
export const dice={
  random:(v,r)=>v.legal[r(v.legal.length)],
  near(v){
    const b=v.calls.at(-1),others=v.total-v.mine.length;
    if(b&&b.n>have(v.mine,b.face)+Math.round(others/5))return 'LIAR';
    const list=v.legal.filter(a=>a!=='LIAR').map(a=>{const [n,f]=a.slice(1).split('x').map(Number);return {a,s:have(v.mine,f)*2-n}});
    return list.length?list.sort((x,y)=>y.s-x.s)[0].a:'LIAR';
  },
  calc:v=>solve(v,()=>.35,.35),
  deep(v){
    // 성격표를 읽고, 부른 눈과 대사를 그만큼 믿는다.
    const lied=i=>{let ok=1,all=2;for(const p of v.past)for(const c of p.calls)if(c.seat===i&&c.claim){all++;if(have(p.cups[i],c.claim.face)>=c.claim.n)ok++}return ok/all};
    return solve(v,i=>{const m=manners[v.seats[i].cat];return .25+.45*(1-m.bluff/100)*(v.calls.some(c=>c.seat===i&&c.claim)?lied(i)*1.2:.8)},.35);
  }
};
function solve(v,trust,nerve){
  const b=v.calls.at(-1);let best={a:null,x:-1};
  for(const a of v.legal){
    let x;
    if(a==='LIAR')x=1-believe(v,0,v.mine,b.face,b.n,trust);
    else{
      const [n,f]=a.slice(1).split('x').map(Number),p=believe(v,0,v.mine,f,n,trust);
      // 부른 것이 거짓이어도 다음 냥이가 안 열 수 있다. 진짜면 대개 누군가 대신 틀린다.
      x=p+(1-p)*nerve*Math.max(0,1-(n-1)/v.total*2);
    }
    if(x>best.x)best={a,x};
  }
  return best.a;
}

// 바다: 지도의 뼈대(가까운 섬, 먼 섬, 배)는 규칙에 적혀 있다. 못 본 길의 바람은 25%로 친다.
const other=(k,a)=>k[0]===a?k[1]:k[1]===a?k[0]:null;
const guess=v=>{
  const base=['SA','SB','SC','AB','BC','AD','BE','CF','DE','EF','DH','EH','FH'].map(k=>({k,wind:25+Math.min(45,(v.round-1)*6)}));
  for(const {to,wind} of v.near){const r=base.find(r=>other(r.k,v.at)===to);if(r)r.wind=wind;else base.push({k:v.at+to,wind})}
  return base;
};
function sail(v,dud,depth){
  const roads=guess(v),D=Math.min(5,1+Math.floor((v.round-1)/2))/6,sunk=-1-D*6;
  const worth=(at,t,cargo)=>{const p=homeChance({at,t,limit:v.limit,roads,whale:v.whale,blocked:v.blocked});return p*Math.log2(1+cargo/100)+(1-p)*sunk};
  // 바람과 꽝을 모두 센 기댓값
  const spread=(wind,d,f,t,cargo,gain)=>{const q=wind/100;return (1-q)*(d*f(t,cargo)+(1-d)*f(t,cargo+gain))+q*(d*f(t+1,cargo)+(1-d)*f(t+1,cargo+gain))};
  const best=(at,t,cargo,opened,left)=>{
    let top=worth(at,t,cargo);
    if(left)for(const r of roads){
      const to=other(r.k,at);
      if(!to||to==='S'||to==='H'||opened.includes(to))continue;
      const kind=v.kinds[to]??'shiny',f=(time,c)=>time>=v.limit?sunk:best(to,time,c,[...opened,to],left-1);
      top=Math.max(top,spread(r.wind,dud(to,kind),f,t+2,cargo,rich(kind,v.round)));
    }
    return top;
  };
  let pick=null;
  for(const a of v.legal){
    const [verb,to]=a.split('_'),{wind}=v.near.find(n=>n.to===to);let x;
    if(to==='H')x=spread(wind,1,(t,c)=>t<=v.limit?Math.log2(1+c/100):sunk,v.t+1,v.cargo,0);
    else{
      const dig=verb==='DIG',kind=v.kinds[to],opened=Object.keys(v.opened).concat(dig?to:[]);
      x=spread(wind,dig?dud(to,kind):1,(t,c)=>t>=v.limit?sunk:best(to,t,c,opened,depth),v.t+(dig?2:1),v.cargo,dig?rich(kind,v.round):0);
    }
    if(!pick||x>pick.x+1e-12)pick={a,x};
  }
  return pick.a;
}
export const sea={
  random:dice.random,
  near(v){
    const dig=v.legal.filter(a=>a.startsWith('DIG'));
    if(v.t<=3&&dig.length)return dig.sort((a,b)=>boxes[v.kinds[b[4]]].gain-boxes[v.kinds[a[4]]].gain)[0];
    return v.legal.includes('GO_H')?'GO_H':v.legal.filter(a=>a.startsWith('GO')).sort().at(-1);
  },
  calc:v=>sail(v,(p,k)=>boxes[k].dud/100,0),
  deep(v){const d=doubts(v);return sail(v,(p,k)=>d[p]??boxes[k].dud/100,2)}
};
// 경마: 남은 코스에서 기대 거리를 가장 크게 만드는 길.
const use={C:-2,P:1,D:3,S:1};
function gallop(v,a,leg,e){
  const road=v.course[leg],r=v.rain[leg]/100,far=x=>options(x,6).find(o=>o.id===a).meters;
  if(a==='S')return 2+14*CUT/100;
  const m=(1-r)*far(road)+r*far('M');
  return a==='D'?m*(1-slip(e)/100)+3*slip(e)/100:m;
}
function race(v,until,spare){
  const memo=new Map();
  const go=(leg,e)=>{
    if(leg>=until)return {x:leg===6?0:e*spare,a:''};
    const key=leg*10+e;if(memo.has(key))return memo.get(key);
    let top={x:-1};
    for(const a of 'CPDS')if(e>=Math.max(0,use[a])&&(a!=='S'||leg===v.cut)){
      const n=go(leg+1,Math.min(6,e-use[a])),x=gallop(v,a,leg,e)+n.x;
      if(x>top.x)top={x,a:a+n.a};
    }
    memo.set(key,top);return top;
  };
  return go(v.leg,v.rows[0].e).a.slice(0,2);
}
export const derby={
  random:dice.random,
  near:v=>['DD','DP','DC','PP','PC','CD','CP','CC'].find(a=>v.legal.includes(a)),
  calc:v=>race(v,v.leg+2,1.5),
  deep:v=>race(v,6,0)
};
