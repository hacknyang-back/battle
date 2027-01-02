// 경기 기록. 씨앗과 선택과 말만 남긴다. 결과는 심판이 처음부터 다시 계산한다.
import roster from '../../fixtures/roster.json' with {type:'json'};
import * as night from './night.mjs';
import {clip,limits} from './ask.mjs';
import {check} from './night.mjs';
import {validSeed} from './luck.mjs';
export const format='night/1';
const kinds=['ai','human','bot','hand'],vias=['','claude','codex','ollama','lmstudio','gear','self'],lucks=['sealed','again','daily','class','practice'];
const plain=(v,n)=>typeof v==='string'&&v===clip(v,n);
const only=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k));
export const players=roster.cats.filter(c=>c.id!=='arena').map(c=>c.id);
export function meta({cat='neo',tactic='',echo='',who={},luck='sealed'}={}){
  const w={kind:who.kind??'human',model:clip(who.model,60),via:who.via??'',gear:who.gear==='free'?'free':'bare',place:who.place==='local'?'local':'cloud'};
  return {cat,tactic:tactic===null?null:clip(tactic,limits.tactic),echo:clip(echo,120),who:w,luck};
}
export const write=({season,seed,turns,state,...m})=>({f:format,season,seed,...meta(m),turns,end:state.end});
// 받은 기록은 믿지 않는다. 모양을 검사하고 끝까지 다시 둔 뒤 결과를 견준다.
export function read(raw){
  if(typeof raw==='string'){
    check(raw.length<=200000,'기록이 너무 커요.');
    try{raw=JSON.parse(raw)}catch{throw Error('기록이 끊겼거나 잘못됐어요.')}
  }
  const r=raw;
  check(only(r,['f','season','seed','cat','tactic','echo','who','luck','turns','end'])&&r.f===format,'알 수 없는 기록이에요.');
  check(Object.hasOwn(night.seasons,r.season)&&validSeed(r.seed),'시즌이나 씨앗이 이상해요.');
  check(players.includes(r.cat)&&(r.tactic===null||plain(r.tactic,limits.tactic))&&plain(r.echo,120),'냥이나 작전이 이상해요.');
  check(only(r.who,['kind','model','via','gear','place'])&&kinds.includes(r.who.kind)&&vias.includes(r.who.via)&&plain(r.who.model,60)&&
    ['bare','free'].includes(r.who.gear)&&['cloud','local'].includes(r.who.place)&&lucks.includes(r.luck),'선수 정보가 이상해요.');
  check(Array.isArray(r.turns)&&r.turns.length>0&&r.turns.length<=600,'결정 수가 이상해요.');
  for(const t of r.turns)check(only(t,['a','think','talk','frozen','shout','ms'])&&typeof t.a==='string'&&t.a.length<=12&&
    (t.think===undefined||plain(t.think,limits.think))&&(t.talk===undefined||plain(t.talk,limits.talk))&&(t.shout===undefined||plain(t.shout,limits.shout))&&
    (t.frozen===undefined||['late','format'].includes(t.frozen))&&(t.ms===undefined||Number.isSafeInteger(t.ms)&&t.ms>=0&&t.ms<1e7),'결정 모양이 이상해요.');
  const s=night.begin(r);
  for(const t of r.turns)night.act(s,t.a,t.talk??'');
  check(s.phase==='over'&&only(r.end,['why','fish','score','round'])&&['why','fish','score','round'].every(k=>s.end[k]===r.end[k]),'다시 계산한 결과와 달라요.');
  return r;
}
