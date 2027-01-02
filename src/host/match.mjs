// 한 판을 끝까지 돌린다. 부르는 횟수를 세고, 얼면 겁쟁이 행동을 대신 둔다.
import * as night from '../night/night.mjs';
import {system,question,answer,clip,limits} from '../night/ask.mjs';

export async function playMatch({season,seed,tactic='',call,budget,signal,shout=()=>'',onTurn=()=>{},onAsk=()=>{},maxCalls=90}){
  const s=night.begin({season,seed}),game=night.seasons[season].game,turns=[];
  let memo='',calls=0,model=null,stopped=null;
  const sys=system(game);
  while(s.phase!=='over'){
    const v=night.view(s),said=shout(),prompt=question(game,v,{tactic,memo,shout:said});
    onAsk(v.legal);
    let got=null,frozen=null;const t0=Date.now();
    for(let k=0;k<2&&!got;k++){
      if(calls>=maxCalls||!budget()){stopped='budget';break}
      calls++;
      try{
        const r=await call({system:sys,prompt:k?prompt+'\n\n방금 답은 쓸 수 없었다. 고를 수 있는 행동 이름 하나를 action에 글자 그대로 넣어 다시 답해라.':prompt,signal});
        model??=r.model;got=answer(r.reply,v.legal);
      }catch(e){
        frozen=e.message;
        if(['stopped','limit','login','missing'].includes(frozen)){stopped=frozen;break}
        if(frozen==='late')break;
      }
    }
    if(stopped)break;
    const turn=got?{a:got.action,think:got.think,...(got.talk?{talk:got.talk}:{})}:{a:night.coward(s),frozen:frozen==='late'?'late':'format'};
    if(said)turn.shout=clip(said,limits.shout);
    memo=got?got.memo:memo;
    turn.ms=Date.now()-t0;
    turns.push(turn);
    night.act(s,turn.a,turn.talk??'');
    onTurn({turn,state:s,calls,prompt});
  }
  return {state:s,turns,calls,model,stopped};
}
