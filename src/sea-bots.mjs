// Policy inputs are fog/1 projections. The random stream is supplied separately.
import {other,edgeKey} from './tide.mjs';
export const version='sail/1';
export const names={random:'무작위',collect:'눈앞 수집',safe:'생환 우선',hold:'계획 유지',react:'상황 반응'};
const move=p=>'MOVE_'+p;
const legal=(v,id)=>v.legal.some(a=>a.id===id);
const order=(a,b)=>a.time-b.time||a.at.localeCompare(b.at,'en');
function routes(v,at,weight,t,stats) {
  const queue=[{at,time:t,ids:[]}],seen=new Map();
  while(queue.length) {
    queue.sort(order);
    const n=queue.shift();
    if(seen.has(n.at))continue;
    stats.expanded++;
    seen.set(n.at,n);
    for(const e of v.known_edges) {
      const p=other(e,n.at);
      if(!p||seen.has(p)||e.closed||weight>e.cap)continue;
      const alarm=v.forecasts.find(f=>f.road===edgeKey(e.a,e.b)&&f.start<=n.time&&n.time<f.end);
      let cost=e.cost;
      if(alarm&&alarm.outcome!==false) {
        const prob=alarm.outcome===true?1:alarm.prob/100;
        cost+=(alarm.kind==='close'?3:alarm.kind==='wave'?1:-1)*prob;
      }
      if(n.time+cost<=v.left+v.t)queue.push({at:p,time:n.time+cost,ids:[...n.ids,move(p)]});
    }
  }
  return seen;
}
function ferry(v,map) {
  return v.ports.map(p=>map.get(p.at)).filter(r=>r&&r.time+1<=v.ports.find(p=>p.at===r.at).due)
    .sort(order)[0];
}
function unknown(v,map) {
  const visited=new Set(v.actions_so_far.filter(s=>s.startsWith('MOVE_')).map(s=>s.slice(5)));
  return v.known_nodes.filter(p=>map.has(p.id)&&p.id!==v.at&&!visited.has(p.id))
    .map(p=>map.get(p.id)).sort(order)[0];
}
function lightest(v) {
  const low=v.known_items.filter(i=>i.status==='bag').sort((a,b)=>a.value-b.value)[0];
  return low&&'DROP_'+low.id;
}
function simple(v,policy,stats) {
  const map=routes(v,v.at,v.weight,v.t,stats),back=ferry(v,map);
  const take=v.legal.find(a=>a.id.startsWith('TAKE_'));
  if(policy==='safe') {
    if(back&&(back.time>=v.t+v.left-4||v.weight))return back.ids[0]??'BOARD';
    const path=v.known_edges.find(e=>e.safe&&other(e,v.at)&&!v.actions_so_far.includes(move(other(e,v.at)))&&
      !v.known_nodes.find(n=>n.id===other(e,v.at)).checked);
    if(take&&v.left>6)return take.id;
    if(path&&legal(v,move(other(path,v.at))))return move(other(path,v.at));
    if(back)return back.ids[0]??'BOARD';
    if(v.weight>3)return lightest(v);
  }
  if(back&&v.left<=5)return back.ids[0]??'BOARD';
  if(take)return take.id;
  const loot=v.known_items.filter(i=>i.status==='here'&&v.weight+i.weight<=v.capacity).map(i=>map.get(i.at)).filter(Boolean).sort(order)[0];
  return loot?.ids[0]??unknown(v,map)?.ids[0]??back?.ids[0]??(back?'BOARD':'WAIT');
}
function plan(v,stats) {
  const paths=routes(v,v.at,v.weight,v.t,stats);
  const back=ferry(v,paths),limit=v.t+v.left;
  const candidates=[];
  function add(ids,utility) {
    if(ids.length&&legal(v,ids[0]))candidates.push({ids,utility});
  }
  if(back)add([...back.ids,'BOARD'],v.unbanked-100*(back.time-v.t));
  for(const item of v.known_items) {
    const to=paths.get(item.at);
    if(!to||item.status!=='here'||v.weight+item.weight>v.capacity||to.time+2>limit)continue;
    const via=routes(v,item.at,v.weight+item.weight,to.time+1,stats),home=ferry(v,via);
    if(!home&&back)continue;
    const ids=[...to.ids,'TAKE_'+item.id];
    if(home)ids.push(...home.ids,'BOARD');
    add(ids,v.unbanked+item.value-200*(to.time-v.t)-100*((home?.time??limit)-v.t));
  }
  const target=unknown(v,paths);
  const room=back?limit-back.time-1:v.left;
  const scout=legal(v,'SCOUT')&&v.weight<v.capacity&&room>=4&&
    (v.forecasts.some(e=>e.road&&e.start-v.t>1)||v.known_edges.filter(e=>other(e,v.at)).length>=3);
  if(target&&room>=4&&v.weight<v.capacity) {
    add([...(scout?['SCOUT']:[]),...target.ids],v.unbanked+2300-350*(target.time-v.t));
  }
  if(scout&&back&&v.weight<v.capacity)add(['SCOUT',...back.ids,'BOARD'],v.unbanked+1100);
  if(!back&&v.weight>3)add([lightest(v)],v.unbanked+800);
  if(!candidates.length)add(target?.ids??['WAIT'],0);
  if(!candidates.length)add(['WAIT'],0);
  candidates.sort((a,b)=>b.utility-a.utility||a.ids.join().localeCompare(b.ids.join(),'en'));
  return {ids:candidates[0].ids.slice(),strict:candidates.every(c=>c.ids[0]===candidates[0].ids[0]||c.utility<candidates[0].utility)};
}
function changes(prev,v,remaining) {
  const roads=new Set();
  let p=v.at;
  for(const a of remaining)if(a.startsWith('MOVE_')){roads.add(edgeKey(p,a.slice(5)));p=a.slice(5)}
  const changed=v.known_edges.some(e=>{
    const k=edgeKey(e.a,e.b),old=prev.known_edges.find(l=>l.a===e.a&&l.b===e.b);
    return roads.has(k)&&old&&(old.closed!==e.closed||old.cost!==e.cost);
  });
  const loot=v.known_items.some(i=>!prev.known_items.some(j=>j.id===i.id));
  const info=loot||v.known_edges.length>prev.known_edges.length||v.observed_events.length!==prev.observed_events.length||
    JSON.stringify(v.forecasts)!==JSON.stringify(prev.forecasts);
  const discovery=loot&&v.actions_so_far.at(-1)==='SCOUT';
  return {impact:changed||discovery,changed,discovery,info};
}
export function pilot(policy,random) {
  const stats={plans:0,expanded:0,impact:0,changes:0,closures:0,roadChanges:0,rewards:0,checks:0};
  let pending=[],prev;
  function decide(v) {
    if(v.known_edges.some(e=>e.closed&&other(e,v.at)))stats.closures++;
    if(policy==='random')return v.legal[random(v.legal.length)].id;
    if(policy==='collect'||policy==='safe')return simple(v,policy,stats);
    const old=pending[0],valid=old&&legal(v,old);
    const update=old?changes(prev,v,pending):{};
    if(update.impact)stats.impact++;
    if(update.changed)stats.roadChanges++;
    if(update.discovery)stats.rewards++;
    if(!valid||policy==='react') {
      stats.plans++;
      const next=plan(v,stats);
      if(valid&&next.strict&&old!==next.ids[0]&&update.info) {
        // Diagnostic only. Hold current time, cargo and eligible decisions fixed.
        const stale={...v,known_edges:prev.known_edges,forecasts:prev.forecasts,known_nodes:prev.known_nodes,
          known_items:v.known_items.filter(i=>prev.known_items.some(j=>j.id===i.id))};
        const check={expanded:0};
        if(plan(stale,check).ids[0]===old)stats.changes++;
        stats.checks+=check.expanded;
      }
      pending=next.ids;
    }
    prev=v;
    return pending.shift();
  }
  return {stats,decide};
}
