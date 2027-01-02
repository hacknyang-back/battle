// 기록 하나를 장면의 줄로 바꾼다. 화면, 카드, 하이라이트가 모두 이것을 본다.
import * as night from './night.mjs';
import {score} from './score.mjs';
import * as dice from './dice.mjs';
import * as sea from './sea.mjs';
import {slip,CUT} from './derby.mjs';
const copy=v=>structuredClone(v);

// 선택하기 직전, 확률을 정확히 아는 것만 적는다.
function gauge(s){
  if(s.phase!=='play')return null;
  const g=s.g,name=night.seasons[s.season].game;
  if(name==='dice'){const o=dice.odds(g);return o&&{kind:'bid',p:o.seen,real:o.real,bid:o.bid}}
  if(name==='sea')return {kind:'home',p:sea.odds(g)};
  return {kind:'slip',p:slip(g.rows[0].e)/100};
}
// 결정이 하나씩 들어올 때마다 장면을 이어 붙인다. 생중계와 직접 하기도 이것을 쓴다.
export function reel({season,seed}){
  const s=night.begin({season,seed}),beats=[],moments=[];
  const sc={game:night.seasons[season].game,round:0,fish:1000,score:5,phase:'play',cats:[],think:'',talk:null,gauge:null,ask:null,last:null,seal:''};
  let roundBad=[],mark=5,count=0;
  const push=ev=>{apply(sc,ev);beats.push({ev,scene:copy(sc)})};
  const drain=()=>{
    for(const ev of s.log.splice(0)){
      if(ev.k==='round'){roundBad=[];mark=score(ev.fish)}
      watch(ev,roundBad,sc);
      push(ev);
      if(ev.k!=='pay'&&ev.k!=='doom')continue;
      if(ev.k==='doom'&&ev.dead)roundBad.push({kind:'doom',p:ev.need/6,good:false,need:ev.need});
      if(ev.k==='doom'&&!ev.dead&&ev.need>=3)moments.push({kind:'spared',p:1-ev.need/6,good:true,at:beats.length-1,round:sc.round,gain:0,lost:0,need:ev.need});
      const lost=mark-sc.score;
      if(ev.k==='doom'||!ev.worst)for(const m of roundBad)moments.push({...m,at:beats.length-1,round:sc.round,lost:m.good?0:Math.max(0,lost),gain:m.good?Math.max(0,-lost):0});
    }
  };
  // 선수 앞에 질문이 놓인 장면
  const ask=()=>{
    if(s.phase==='over')return;
    const g=gauge(s);
    sc.ask=s.phase==='stay'?'stay':'play';sc.gauge=g;
    push({k:'ask',stay:s.phase==='stay',gauge:g,danger:night.view(s).danger,round:s.round});
  };
  drain();ask();
  return {state:s,beats,moments,
    turn(t){
      const g=gauge(s),stay=s.phase==='stay';
      night.check(night.legal(s).includes(t.a),'지금 할 수 없는 행동이에요.');
      push({k:'choose',i:count++,a:t.a,think:t.think??'',talk:t.talk??'',frozen:t.frozen??null,shout:t.shout??null,stay,gauge:g});
      // 내가 부른 것이 진짜일 확률은 부르기 직전의 눈으로 센다.
      if(!stay&&sc.game==='dice'){
        if(t.a==='LIAR')sc.risk={p:g.p};
        else{const [n,f]=t.a.slice(1).split('x').map(Number);sc.risk={p:dice.believe(dice.open(s.g),0,s.g.seats[0].dice,f,n,()=>0)}}
      }
      if(!stay&&sc.game==='sea')sc.risk={p:g.p};
      night.act(s,t.a,t.talk??'');
      drain();ask();
    },
    sum(){
      const bad=moments.filter(m=>!m.good&&m.lost>0),by=(f,l)=>l.sort((x,y)=>f(y)-f(x))[0]??null;
      return {grudge:Math.min(100,Math.round(bad.reduce((n,m)=>n+(1-m.p)*m.lost,0)*12)),worst:by(m=>(1-m.p)*m.lost,bad),
        best:by(m=>(1-m.p)*(m.gain+.5),moments.filter(m=>m.good)),end:s.end};
    }};
}
export function film(r){
  const x=reel(r);
  for(const t of r.turns)x.turn(t);
  return {beats:x.beats,moments:x.moments,...x.sum()};
}
// 좋은 일과 나쁜 일 가운데 확률을 아는 것
function watch(ev,list,sc){
  const at=n=>list.push({...n});
  if(ev.k==='liar'){
    if(ev.seat===0&&sc.risk)at({kind:'call',p:ev.truth?sc.risk.p:1-sc.risk.p,good:!ev.truth,bid:ev.bid,real:ev.real});
    else if(ev.bid.seat===0&&sc.risk)at({kind:'mybid',p:ev.truth?sc.risk.p:1-sc.risk.p,good:ev.truth,bid:ev.bid,real:ev.real});
  }
  if(ev.k==='miss'&&sc.risk)at({kind:'boat',p:Math.max(.001,1-sc.risk.p),good:false});
  if(ev.k==='board'&&sc.risk&&ev.cargo&&sc.risk.p<.6)at({kind:'boat',p:sc.risk.p,good:true});
  if(ev.k==='dig'&&ev.kind!=='net')at({kind:'box',p:ev.dud?sea.boxes[ev.kind].dud/100:1-sea.boxes[ev.kind].dud/100,good:!ev.dud,box:ev.kind});
  if(ev.k==='run'){
    const n=ev.notes[0];
    if(n.what==='fall')at({kind:'fall',p:n.slip/100,good:false});
    if(n.what==='cut'||n.what==='lost')at({kind:'cut',p:n.what==='cut'?CUT/100:1-CUT/100,good:n.what==='cut'});
  }
  if(ev.k==='finish'&&ev.tied>1)at({kind:'photo',p:1/ev.tied,good:ev.order.indexOf(0)<ev.order.findIndex(i=>i&&ev.rows[i].m===ev.rows[0].m),tied:ev.tied});
}
function apply(sc,ev){
  sc.last=ev.k;
  switch(ev.k){
    case 'seal':sc.seal=ev.seal;break;
    case 'round':Object.assign(sc,{round:ev.round,cats:ev.cats,phase:'play',ask:null,think:'',gauge:null,pay:null,doom:null,dice:null,sea:null,derby:null});break;
    case 'ask':sc.think='';sc.choice=null;break;
    case 'choose':Object.assign(sc,{think:ev.think,choice:ev.a,frozen:ev.frozen,shout:ev.shout});break;
    case 'pay':Object.assign(sc,{fish:ev.fish,score:score(ev.fish),pay:ev,ask:null,gauge:null});break;
    case 'doom':sc.doom=ev;if(ev.dead){sc.fish=0;sc.score=0}break;
    case 'stay':sc.phase='play';break;
    case 'end':sc.phase='over';sc.end=ev;break;
    // 주사위
    case 'shake':sc.dice={deal:ev.deal,cups:ev.cups,out:ev.cups.map(c=>!c.length),calls:[],turn:null,open:null};sc.ask=null;break;
    case 'bid':sc.dice.calls.push({seat:ev.seat,n:ev.n,face:ev.face,talk:ev.talk});sc.dice.turn=ev.seat;sc.ask=null;sc.gauge=null;if(ev.seat)sc.think='';break;
    case 'liar':sc.dice.open={by:ev.seat,talk:ev.talk,real:ev.real,face:ev.bid.face,n:ev.bid.n,truth:ev.truth,loser:ev.loser};sc.dice.turn=ev.seat;sc.ask=null;sc.gauge=null;break;
    case 'out':sc.dice.out[ev.seat]=true;break;
    // 바다
    case 'sea':sc.sea={...copy(ev),at:'S',t:0,cargo:0,path:['S'],whale:false,note:null};break;
    case 'sail':Object.assign(sc.sea,{at:ev.to,t:ev.t,note:ev});sc.sea.path.push(ev.to);sc.ask=null;break;
    case 'dig':sc.sea.isles[ev.at].open=true;Object.assign(sc.sea,{t:ev.t,cargo:ev.cargo,note:ev});break;
    case 'whale':Object.assign(sc.sea,{whale:true,note:ev});break;
    case 'board':case 'miss':sc.sea.note=ev;break;
    // 경마
    case 'gate':sc.derby={course:ev.course,rain:ev.rain,cut:ev.cut,wet:[],leg:0,rows:ev.cats.concat(0).map(()=>({m:0,e:5})),before:null,notes:null,order:null};break;
    case 'run':sc.derby.before=sc.derby.rows;Object.assign(sc.derby,{rows:ev.rows,leg:ev.leg+1,notes:ev.notes});sc.derby.wet[ev.leg]=ev.wet;sc.ask=null;break;
    case 'finish':sc.derby.order=ev.order;break;
  }
}
// 45~75초에 맞춘다. 갈림길은 느리게, 뻔한 것은 빠르게.
const hold={seal:500,round:900,shake:650,bid:620,liar:1900,out:500,pay:1300,doom:2400,stay:300,end:2600,ask:500,choose:1700,sea:900,sail:700,dig:1000,whale:1000,board:900,miss:1600,gate:800,run:1100,finish:1400};
export function pace(beats,low=45000,high=75000){
  const t=beats.map(({ev,scene})=>{
    let x=hold[ev.k]??500;
    if(ev.k==='choose'&&ev.stay)x=2100;
    if(ev.k==='ask'&&ev.stay)x=1300;
    if(ev.k==='choose'&&!ev.think)x=800;
    if(ev.k==='bid'&&!ev.talk)x=420;
    if(ev.k==='liar'&&(ev.loser===0||ev.seat===0))x=2600;
    return x;
  });
  const all=t.reduce((a,b)=>a+b,0),k=all>high?high/all:all<low?Math.min(1.5,low/all):1;
  return t.map(x=>Math.round(x*k));
}
