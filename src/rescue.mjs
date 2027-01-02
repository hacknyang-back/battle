import {sum,lane,step} from './archipelago.mjs';
import {other,fork} from './tide.mjs';

// Time-indexed DAG. No new loot. Only the surviving subset matters.
export function* search(w,s,drop=true) {
  const bins=Array.from({length:w.limit+1},()=>new Map());
  let expanded=0,peak=0,best=null,earliest=null;
  function add(t,p,bag,parent,a) {
    if(t>=w.limit)return;
    const k=p+':'+bag.join();
    if(!bins[t].has(k))bins[t].set(k,{t,p,bag,parent,a});
  }
  function path(node,last) {
    const ids=[last];
    while(node.parent){ids.push(node.a);node=node.parent}
    return ids.reverse();
  }
  if(s.boarded)return {score:sum(w,s.bag,'value'),time:s.t,earliest:s.t,actions:[],expanded,peak};
  add(s.t,s.at,s.bag);
  for(let t=s.t;t<w.limit;t++) {
    peak=Math.max(peak,bins[t].size);
    for(const node of bins[t].values()) {
      if(++expanded%256===0)yield expanded;
      const {p,bag}=node,score=sum(w,bag,'value');
      if(best&&score<=best.score)continue;
      if(w.ports.some(port=>port.at===p&&port.due>t)) {
        earliest??=t+1;
        best={score,time:t+1,actions:path(node,w.game===fork?'BOARD_'+p:'BOARD')};
        if(score===sum(w,s.bag,'value'))break;
        continue;
      }
      add(t+1,p,bag,node,'WAIT');
      if(drop)for(const id of bag)add(t+1,p,bag.filter(b=>b!==id),node,'DROP_'+id);
      const weight=sum(w,bag,'weight');
      for(const e of w.edges) {
        const dest=other(e,p);
        if(!dest||weight>e.cap)continue;
        const {cost,closed}=lane(w,e,t);
        if(!closed)add(t+cost,dest,bag,node,'MOVE_'+dest);
      }
    }
    bins[t].clear();
    if(best?.score===sum(w,s.bag,'value'))break;
  }
  if(!best)return null;
  const end=best.actions.reduce((state,id)=>step(w,state,id),s);
  if(!end.boarded||end.t!==best.time||sum(w,end.bag,'value')!==best.score)throw Error('경로 검증 실패');
  return {...best,earliest,expanded,peak};
}
export function escape(w,s,drop=true) {
  const it=search(w,s,drop);
  let r;
  do{r=it.next()}while(!r.done);
  return r.value;
}
export async function reviewSea(run,cancel) {
  const {w,frames}=run;
  let next=false,loss=null;
  // Feasibility is monotone along the actual path: TAKE can be replaced by WAIT.
  async function solve(i,allow) {
    const it=search(w,frames[i],allow);
    for(;;) {
      if(cancel())return null;
      const r=it.next();
      if(r.done)return r.value;
      await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  if(!run.s.boarded)for(let i=frames.length-2;i>=0&&!cancel();i--) {
    next=await solve(i,true);
    if(next){loss={before:i,...next};break}
  }
  const before=loss?.before??Math.max(0,frames.length-2);
  return {loss,before,keep:await solve(before,false),rescue:loss??await solve(before,true)};
}
