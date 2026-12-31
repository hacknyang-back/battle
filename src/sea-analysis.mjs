import {pilot,names} from './sea-bots.mjs';
import {apply,start} from './voyage.mjs';
import {draw} from './tide.mjs';
import {observe,step,result,legal,sum} from './archipelago.mjs';

export function finishByBot(run,policy) {
  let k=0;
  const bot=pilot(policy,n=>draw(['bot-view/1',k++],n));
  while(run.record.end.score===null)run=apply(run,bot.decide(observe(run.w,run.s)));
  return run;
}
export function showBot(profile,cat,policy,seed,generator) {
  return finishByBot(start({profile,cat,seed,generator,mode:'bot',model:names[policy]}),policy);
}
// Retain one representative for the same physical state. No claim of optimality on large maps.
export async function bestFound(w,frames,cancel) {
  const start=frames[0],small=w.profile===8;
  let best=frames.at(-1).boarded?frames.at(-1):null;
  const bins=Array.from({length:w.limit+1},()=>new Map());
  bins[0].set('start',start);
  let mark=performance.now();
  for(const bin of bins) {
    let candidates=[...bin.values()];
    if(!small) {
      const rank=s=>sum(w,s.bag,'value')+(w.ports.some(p=>p.at===s.at&&p.due>s.t)?20000:0);
      candidates.sort((a,b)=>rank(b)-rank(a));candidates=candidates.slice(0,34);
    }
    for(const s of candidates) {
      if(cancel())return null;
      if(performance.now()-mark>10) {
        await new Promise(resolve=>setTimeout(resolve,0));mark=performance.now();
      }
      for(const a of legal(w,s)){
        if(a.id==='SCOUT')continue;
        const n=step(w,s,a.id);
        if(n.boarded) {
          if(!best||sum(w,n.bag,'value')>sum(w,best.bag,'value'))best=n;
        }else if(n.t<w.limit)bins[n.t].set([n.at,n.bag.join(),[...n.lost].sort().join()].join('/'),n);
      }
    }
    bin.clear();
  }
  if(!best)return null;
  const check=best.actions.reduce((s,a)=>step(w,s,a),start);
  if(!check.boarded)throw Error('후보 경로 불일치');
  return {score:result(w,check).score,actions:check.actions,small};
}
