import {R01,options,policy,raceView,tactics} from './sprint.mjs';
import {enter,commit} from './sprint-log.mjs';
export const demos=[
  ['R01 · 마지막 뒷바람','PCPDCD'],
  ['끝까지 나란히','PPCDCD'],
  ['바닥난 체력','DPPCCC'],
  ['진흙에서 질주','PDPCCC'],
  ['두 번의 뒷바람','CPPDCD'],
  ['초반 선두의 결말','DCDCDC']
];
export const strategies=[...tactics,'두 구간 계산','바람에만 질주','지금 가장 멀리'];
export function publicChoice(v,index){
  if(index<5)return policy(index,v.rows[0].e,v.leg,v.road,v.next);
  if(index===6)return v.road==='W'&&v.rows[0].e>=3?'D':'C';
  if(index===7)return [...v.legal].sort((a,b)=>b.meters-a.meters||b.after-a.after)[0].id;
  function score(a){
    if(!v.next)return a.meters;
    const next=options(v.next,a.after).filter(b=>b.after!==null);
    return a.meters+Math.max(...next.map(b=>b.meters+(v.leg<5?Math.min(4,b.after)*1.25:0)));
  }
  return [...v.legal].sort((a,b)=>score(b)-score(a)||b.after-a.after)[0].id;
}
export function watch(cat,index,bot=false,course=R01){
  const kind=bot?'bot':'demo',label=bot?strategies[index]:'시범 '+(index+1);
  let a=enter({cat,kind,label,course:bot?course:R01});
  for(let i=0;i<6;i++)a=commit(a,bot?publicChoice(raceView(a.race),index):demos[index][1][i]);
  return a;
}
