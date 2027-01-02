// 규칙 봇으로 등수 분포를 재고, 그 분포에서 가장 좋은 멈춤을 계산한다.
// 사용: node tools/calibrate.mjs dice 2000
import {games,seasons,prizeOf,danger} from '../src/night/night.mjs';
import * as bots from '../src/night/bots.mjs';
import {regulars} from '../src/night/cats.mjs';
import {mix,quick} from '../src/night/luck.mjs';
const [name='dice',n='1000',mode='']=process.argv.slice(2),N=+n,R=14,G=games[name];
const season=Object.keys(seasons).filter(k=>seasons[k].game===name).at(-1),ladder=seasons[season].prize,worst=ladder?.length;
const grid=Array.from({length:161},(_,i)=>i/10);
const sc=f=>f<=0?0:Math.max(0,5+Math.log2(f/1000));
for(const level of bots.levels){
  const dist=[];let dec=0;// 라운드마다 [배율, 꼴찌인가]의 표본
  for(let round=1;round<=R;round++){
    const d=[];
    for(let i=0;i<N;i++){
      const seed='calibrate-'+i,r=quick(i*31+round),cats=mix(seed,regulars,'table').slice(0,name==='derby'?5:4);
      if(round>=5)cats[cats.length-1]='neo';if(round>=8)cats[cats.length-2]='archon';
      const g=G.start({seed,round,cats});
      while(g.done===null){G.act(g,bots[name][level](G.view(g),r));if(round<=5)dec++}
      d.push(ladder?[prizeOf(season,g.done,round),g.done===worst,g.done]:[G.result(g).percent,G.result(g).worst]);
    }
    dist.push(d);
  }
  if(mode==='show')dist.forEach((d,i)=>console.log(level,i+1,ladder?ladder.map((_,p)=>(d.filter(x=>x[2]===p+1).length/N*100).toFixed(0)).join('/'):'놓침 '+(d.filter(x=>x[1]).length/N*100).toFixed(0)+'% 평균 '+(d.reduce((a,x)=>a+x[0],0)/N).toFixed(0)+'%'));
  const play=(stop,T=20000)=>{
    const r=quick(99),out=[];let rounds=0;
    for(let t=0;t<T;t++){
      let fish=1000,round=1;
      for(;;){
        const d=dist[Math.min(R,round)-1],[pay,worstNow]=d[r(d.length)];
        fish=Math.floor(fish*pay/100);
        if(worstNow&&r(6)<danger(round))fish=0;
        if(fish<=0||round>=40||stop(fish,round))break;
        round++;
      }
      out.push(sc(fish));rounds+=round;
    }
    out.sort((a,b)=>a-b);
    const q=p=>out[Math.floor(p*(T-1))].toFixed(1);
    return 'mean '+(out.reduce((a,b)=>a+b)/T).toFixed(2)+' wipe '+(out.filter(v=>v===0).length/T*100).toFixed(0)+'% med '+q(.5)+' p90 '+q(.9)+' p99 '+q(.99)+' ≥10 '+(out.filter(v=>v>=10).length/T*100).toFixed(1)+'% rounds '+(rounds/T).toFixed(1);
  };
  // 가장 좋은 멈춤: 점수의 기댓값을 뒤에서부터 계산한다.
  const V=Array.from({length:42},()=>grid.slice());
  for(let round=39;round>=1;round--)grid.forEach((s,i)=>{
    const d=dist[Math.min(R,round+1)-1];let ev=0;
    for(const [pay,w] of d){const to=Math.max(0,s+Math.log2(pay/100)),v=V[round+1][Math.min(160,Math.round(to*10))]??to;ev+=v*(w?1-danger(round+1)/6:1)/d.length}
    V[round][i]=Math.max(s,ev);
  });
  const best=(fish,round)=>{const s=sc(fish),i=Math.min(160,Math.round(s*10));return V[round][i]<=grid[i]+1e-9};
  console.log(level.padEnd(7),'결정/라운드',(dec/N/5).toFixed(2));
  for(const [k,f] of Object.entries({first:()=>true,three:(_,r)=>r>=3,five:(_,r)=>r>=5,ten:(_,r)=>r>=10,never:()=>false,best}))console.log('   ',k.padEnd(6),play(f));
}
