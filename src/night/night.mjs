// 끝없는 밤. 라운드 하나를 하고, 물고기를 셈하고, "더 갈까, 멈출까?"를 묻는다.
import {seal,validSeed,roll,mix} from './luck.mjs';
import {START,score,times} from './score.mjs';
import {regulars} from './cats.mjs';
import * as dice from './dice.mjs';
import * as sea from './sea.mjs';
import * as derby from './derby.mjs';

export const games={dice,sea,derby};
export const DAWN=40;
export const check=(ok,msg)=>{if(!ok)throw Error(msg)};

// 시즌 숫자. 얼린 뒤에는 바꾸지 않는다. 새 숫자는 새 시즌 이름으로 만든다.
export const seasons={
  'dice/s1':{game:'dice',prize:[300,170,100,60,30],grow:10},
  'sea/s1':{game:'sea',prize:null,grow:0},
  'derby/s1':{game:'derby',prize:[320,200,140,100,75,50],grow:10}
};
// 망했을 때 굴리는 주사위. 이 수 이하가 나오면 전멸이다.
export const danger=round=>Math.min(5,1+Math.floor((round-1)/2));
export function prizeOf(season,place,round){
  const s=seasons[season],base=s.prize[place-1];
  // 이기는 쪽만 갈수록 커진다.
  return base>100?base+s.grow*(round-1):base;
}

export const tableFor=(seed,n=4)=>mix(seed,regulars,'table').slice(0,n);
function cast(s){
  const cats=tableFor(s.seed,s.season.startsWith('derby')?5:4);
  if(s.round>=5)cats[cats.length-1]='neo';
  if(s.round>=8)cats[cats.length-2]='archon';
  return cats;
}
function deal(s){
  const G=games[seasons[s.season].game];
  s.phase='play';
  s.g=G.start({seed:s.seed,round:s.round,cats:cast(s)});
  s.log.push({k:'round',round:s.round,fish:s.fish,cats:cast(s)},...s.g.events);
  s.g.events.length=0;
  settle(s);
}
// 한 라운드의 결과. 등수 게임은 상금표로, 바다는 실은 짐으로 셈한다.
function outcome(s){
  const {prize}=seasons[s.season],g=s.g;
  if(!prize)return gameOf(s).result(g);
  return {place:g.done,percent:prizeOf(s.season,g.done,s.round),worst:g.done===prize.length,label:g.done+'등'};
}
function settle(s){
  const g=s.g;
  if(g.done===null)return;
  const r=outcome(s),{percent}=r,before=s.fish;
  s.fish=times(s.fish,percent);
  s.log.push({k:'pay',...r,before,fish:s.fish});
  let dead=false;
  if(r.worst){
    const need=danger(s.round),eye=roll(s.seed,6,'doom',s.round)+1;
    dead=eye<=need;
    s.log.push({k:'doom',need,eye,dead});
    if(dead)s.fish=0;
  }
  s.rounds.push({label:r.label,percent,fish:s.fish,worst:r.worst});
  if(s.fish<=0)finish(s,dead?'wiped':'empty');
  else if(s.round>=DAWN)finish(s,'dawn');
  else s.phase='stay';
}
function finish(s,why){
  s.phase='over';s.end={why,fish:s.fish,score:score(s.fish),round:s.round};
  s.log.push({k:'end',...s.end});
}
export function begin({season,seed}){
  check(Object.hasOwn(seasons,season),'모르는 시즌이에요.');
  check(validSeed(seed),'씨앗 형식 오류');
  const s={season,seed,fish:START,round:1,phase:'play',g:null,log:[{k:'seal',seal:seal(seed)}],rounds:[],end:null};
  deal(s);
  return s;
}
// 봇과 시험이 쓰는 한 줄.
export const gameOf=s=>games[seasons[s.season].game];
export const legal=s=>s.phase==='play'?gameOf(s).legal(s.g):s.phase==='stay'?['GO','STOP']:[];
export const coward=s=>s.phase==='stay'?'STOP':gameOf(s).coward(s.g);
export function act(s,action,talk=''){
  check(legal(s).includes(action),'지금 할 수 없는 행동이에요.');
  if(s.phase==='stay'){
    s.log.push({k:'stay',action});
    if(action==='STOP')finish(s,'home');
    else{s.round++;deal(s)}
    return s;
  }
  gameOf(s).act(s.g,action,talk);
  s.log.push(...s.g.events);s.g.events.length=0;
  settle(s);
  return s;
}
// 선수가 받는 것. 씨앗, 봉인 번호, 남의 비밀은 없다.
export function view(s){
  const base={phase:s.phase,round:s.round,fish:s.fish,score:score(s.fish),rounds:s.rounds,danger:danger(s.phase==='stay'?s.round+1:s.round),
    prizes:seasons[s.season].prize?.map((_,i)=>prizeOf(s.season,i+1,s.phase==='stay'?s.round+1:s.round))??null,legal:legal(s)};
  return s.phase==='play'?{...base,game:gameOf(s).view(s.g)}:base;
}
