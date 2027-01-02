// 허풍 주사위 심판. 화면, 시계, AI를 모른다. 같은 씨앗과 같은 선택이면 언제나 같은 결과다.
import {roll,chance,pick} from './luck.mjs';
import {mannerOf} from './cats.mjs';
import {line} from './lines.mjs';

export const id='bluff-dice/1';
export const title='허풍 주사위';
const SEATS=5;
const faces=[1,2,3,4,5,6];
const count=(dice,f)=>dice.filter(v=>v===f).length;
const alive=g=>g.seats.filter(s=>!s.out);
export const total=g=>alive(g).reduce((n,s)=>n+s.dice.length,0);

// 대사 속의 "4 세 개"를 읽는다. 냥이들도 이 모양만 알아듣는다.
const number={한:1,하나:1,두:2,둘:2,세:3,셋:3,네:4,넷:4,다섯:5};
export function claimOf(talk){
  const m=/([1-6])\s*(?:이|가|은|는|만|도)?\s*(?:정확히|진짜|무려|벌써)?\s*(한|두|세|네|다섯|[1-5])\s*개/.exec(talk??'');
  return m?{face:+m[1],n:number[m[2]]??+m[2]}:null;
}

// 모르는 주사위 묶음들에서 need개 이상 나올 확률. 사칙연산만 써서 어느 기계에서나 같다.
export function atLeast(groups,need){
  if(need<=0)return 1;
  let dist=[1];
  for(const [n,p] of groups)for(let i=0;i<n;i++){
    const next=Array(dist.length+1).fill(0);
    dist.forEach((v,k)=>{next[k]+=v*(1-p);next[k+1]+=v*p});
    dist=next;
  }
  return dist.slice(need).reduce((a,b)=>a+b,0);
}
// 한 자리에서 본 믿음. 남이 부른 눈과 대사를 얼마나 믿을지는 trust(0~1)로 정한다.
export function believe(table,seat,dice,face,n,trust){
  const groups=table.seats.flatMap((s,i)=>{
    if(s.out||i===seat)return [];
    const bid=table.calls.findLast(c=>c.seat===i);
    let p=1/6;
    if(bid?.face===face)p+=0.16*trust(i);
    else if(bid)p-=0.03*trust(i);
    const claim=table.calls.findLast(c=>c.seat===i&&c.claim)?.claim;
    if(claim?.face===face)p=p*(1-trust(i))+Math.min(1,claim.n/s.n)*trust(i);
    return [[s.n,Math.min(.95,Math.max(.02,p))]];
  });
  return atLeast(groups,n-count(dice,face));
}
export const open=g=>({seats:g.seats.map(s=>({cat:s.cat,n:s.dice.length,out:s.out})),calls:g.calls});

function shake(g){
  g.deal++;g.calls=[];g.step=0;
  g.seats.forEach((s,i)=>{s.dice=s.out?[]:Array.from({length:s.keep},(_,k)=>roll(g.seed,6,'dice',g.round,g.deal,i,k)+1).sort()});
  g.events.push({k:'shake',deal:g.deal,cups:g.seats.map(s=>s.dice.slice())});
}
// 깊은 밤에는 냥이들의 주사위가 늘어난다.
export const extra=round=>round<7?0:Math.min(3,Math.floor((round-4)/3));
export function start({seed,round,cats,boost=0}){
  const g={seed,round,deal:0,step:0,calls:[],past:[],events:[],turn:0,done:null,lost:[],
    seats:[null,...cats].map(cat=>({cat,keep:5+(cat?extra(round):boost),out:false,dice:[]}))};
  shake(g);
  g.turn=roll(seed,SEATS,'first',round);
  run(g);
  return g;
}
const nextSeat=(g,i)=>{do i=(i+1)%SEATS;while(g.seats[i].out);return i};
export const last=g=>g.calls.at(-1)??null;
const higher=(bid,n)=>!bid||n>bid.n;
export function legal(g){
  if(g.done!==null)return [];
  const bid=last(g),all=total(g),list=[];
  const low=bid?.n??1;
  for(let n=low;n<=Math.min(all,low+(bid?4:Math.ceil(all/2)));n++)for(const f of faces)if(higher(bid,n))list.push('B'+n+'x'+f);
  if(bid)list.push('LIAR');
  return list;
}
function fall(g,seat,why){
  const s=g.seats[seat];
  s.out=true;s.keep=0;g.lost.push(seat);
  g.events.push({k:'out',seat,why,left:alive(g).length});
}
function liar(g,seat,talk){
  const bid=last(g),real=alive(g).reduce((n,s)=>n+count(s.dice,bid.face),0),truth=real>=bid.n,loser=truth?seat:bid.seat;
  const cups=g.seats.map(s=>s.dice.slice());
  g.events.push({k:'liar',seat,talk,bid,real,truth,loser,cups});
  g.past.push({deal:g.deal,calls:g.calls,by:seat,bid,real,loser,cups});
  fall(g,loser,truth?'의심이 틀렸다':'거짓말이 들켰다');
  const left=alive(g).length;
  if(loser===0||left===1){g.done=left+(loser===0?1:0);return}
  shake(g);
  g.turn=nextSeat(g,loser);
}
function bid(g,seat,n,face,talk){
  const claim=claimOf(talk);
  const c={seat,n,face,talk:talk||'',...(claim?{claim}:{})};
  g.calls=[...g.calls,c];
  g.events.push({k:'bid',...c});
  g.turn=nextSeat(g,seat);
}
// 냥이 한 마리의 차례. 자기 컵과 공개된 것만 본다.
export function think(g,seat){
  const me=g.seats[seat],m=mannerOf(me.cat,g.round),table=open(g),all=total(g),b=last(g);
  const where=['cat',g.round,g.deal,g.step,seat],skill=Math.min(100,30+g.round*12);
  const noise=w=>(roll(g.seed,201,...where,w)-100)/100*(112-skill)/100*.34;
  const trust=i=>i===0?(m.doubt>55?.3:.6):.15+.55*skill/100;
  const sure=(n,f,w)=>believe(table,seat,me.dice,f,n,trust)+noise(w);
  const lucky=me.cat==='rescue'&&alive(g).length<=3?.1:0;
  let best=null;
  const wild=chance(g.seed,m.bluff,...where,'bluff'),jump=chance(g.seed,m.jump,...where,'jump')?1+roll(g.seed,2,...where,'by'):0;
  for(const f of faces){
    const n=Math.max(1,(b?b.n+1:Math.max(1,Math.floor(all/6)))+jump);
    if(n>all)continue;
    const p=sure(n,f,'f'+f)+lucky;
    const value=p+(1-p)*(.42-m.doubt*.001)+(wild?roll(g.seed,40,...where,'w'+f)/100:count(me.dice,f)*.03);
    if(!best||value>best.value)best={n,f,value};
  }
  if(!b)return best;
  const lie=1-sure(b.n,b.face,'call')+(m.doubt-50)*.004+(b.seat===0&&g.round>=8?.04:0);
  return !best||lie>best.value?null:best;
}
function speak(g,seat,n,face){
  const s=g.seats[seat],m=mannerOf(s.cat,g.round),where=['talk',g.round,g.deal,g.step,seat];
  if(!chance(g.seed,m.chat,...where))return '';
  if(m.honest&&chance(g.seed,45,...where,'kind')){
    const real=count(s.dice,face);
    if(chance(g.seed,m.honest,...where,'honest')){if(real)return line('claim',s.cat,g.seed,where,{f:face,n:real})}
    else return line('claim',s.cat,g.seed,where,{f:face,n:Math.min(s.dice.length,real+1+roll(g.seed,2,...where,'lie'))});
  }
  return line('taunt',s.cat,g.seed,where,{f:face,n});
}
function run(g){
  while(g.done===null&&g.turn!==0){
    const seat=g.turn,what=think(g,seat);
    if(what)bid(g,seat,what.n,what.f,speak(g,seat,what.n,what.f));
    else liar(g,seat,line('liar',g.seats[seat].cat,g.seed,['liar',g.round,g.deal,g.step,seat],{}));
    g.step++;
  }
}
export function act(g,action,talk=''){
  if(!legal(g).includes(action))throw Error('지금 할 수 없는 행동');
  if(action==='LIAR')liar(g,0,talk);
  else{const [,n,f]=/^B(\d+)x([1-6])$/.exec(action);bid(g,0,+n,+f,talk)}
  g.step++;
  run(g);
  return g;
}
// 가장 겁쟁이 행동: 내 눈으로 더 안전한 쪽.
export function coward(g){
  const b=last(g),me=g.seats[0].dice,t=open(g),safe=()=>0;
  const raises=legal(g).filter(a=>a!=='LIAR').map(a=>{const [n,f]=a.slice(1).split('x').map(Number);return {a,p:believe(t,0,me,f,n,safe)}}).sort((x,y)=>y.p-x.p);
  return b&&(!raises.length||1-believe(t,0,me,b.face,b.n,safe)>=raises[0].p)?'LIAR':raises[0].a;
}
// 선수가 아는 것만 담는다. 남의 컵과 씨앗은 넣지 않는다.
export function view(g){
  return {round:g.round,deal:g.deal,mine:g.seats[0].dice.slice(),total:total(g),...open(g),
    past:g.past.slice(-3).map(({deal,calls,by,bid,real,loser,cups})=>({deal,calls,by,bid,real,loser,cups})),legal:legal(g)};
}
// 관객용. 마지막으로 부른 것이 진짜인지, 선수 눈으로는 몇 %인지.
export function odds(g){
  const b=last(g);
  if(!b||g.done!==null)return null;
  return {seen:believe(open(g),0,g.seats[0].dice,b.face,b.n,()=>0),real:alive(g).reduce((n,s)=>n+count(s.dice,b.face),0),bid:b};
}
