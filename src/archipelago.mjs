import {fork,fog,goods,other} from './tide.mjs';

export const sum=(w,bag,field)=>bag.reduce((s,id)=>s+w.items[id][field],0);
export function lane(w,e,t) {
  const ev=w.events.find(v=>v.key===e.key&&v.hit&&v.start<=t&&t<v.end);
  return {closed:ev?.kind==='close',cost:ev?.kind==='wave'?2:ev?.kind==='wind'?1:e.cost};
}
export function result(w,s) {
  const status=s.boarded?'boarded':s.t>=w.limit?'missed':'incomplete';
  return {status,score:s.boarded?sum(w,s.bag,'value'):s.t>=w.limit?0:null};
}
export function legal(w,s) {
  if(s.boarded||s.t>=w.limit)return [];
  const list=[],weight=sum(w,s.bag,'weight');
  function offer(id,cost=1,cap=w.capacity) {
    if(cost+s.t<=w.limit&&weight<=cap)list.push({id,cost,cap});
  }
  for(const e of w.edges) {
    const b=other(e,s.at);
    if(!b)continue;
    const {closed,cost}=lane(w,e,s.t);
    if(!closed)offer('MOVE_'+b,cost,e.cap);
  }
  for(const v of Object.values(w.items))if(v.at===s.at&&!s.bag.includes(v.id)&&!s.lost.includes(v.id)&&weight+v.weight<=w.capacity)offer('TAKE_'+v.id);
  for(const id of s.bag)offer('DROP_'+id);
  if(w.game!==fork&&!s.scanned.includes(s.at))offer('SCOUT');
  offer('WAIT');
  if(w.ports.some(p=>p.at===s.at&&s.t<p.due))offer(w.game===fork?'BOARD_'+s.at:'BOARD');
  return list.sort((a,b)=>a.id<b.id?-1:1);
}
function reveal(w,s,scan) {
  const seen=new Set(s.seen),known=new Set(s.known),area=new Set([s.at]);
  const all=w.game===fork;
  for(const e of w.edges) {
    const b=other(e,s.at);
    if(b){area.add(b);known.add(e.key)}
    if(all)known.add(e.key);
  }
  if(scan) {
    const first=[...area];
    for(const p of first)for(const e of w.edges) {
      const b=other(e,p);
      if(b)area.add(b);
    }
    for(const e of w.edges)if(area.has(e.a)&&area.has(e.b)) {
      known.add(e.key);
      for(const v of w.events)if(v.key===e.key&&v.alert<=s.t&&s.t<v.start&&!s.intel.includes(v.id))s.intel.push(v.id);
    }
    s.scanned.push(s.at);
  }
  for(const p of all?Object.keys(w.nodes):scan?area:[s.at])seen.add(p);
  s.seen=[...seen];s.known=[...known];
}
export function init(w) {
  const s={at:w.start,t:0,d:0,boarded:false,bag:[],lost:[],scanned:[],intel:[],seen:[],known:[],log:[],actions:[]};
  reveal(w,s,false);
  return s;
}
function tick(w,s,time,mid) {
  for(const [field,type] of [['end','expire'],['start','hit'],['alert','alert']]) {
    for(const v of w.events)if(v[field]===time&&(field!=='end'||v.hit))
      s.log.push({time,id:v.id,type:type==='hit'&&!v.hit?'clear':type,mid});
  }
}
export function step(w,s,id) {
  const choice=legal(w,s).find(a=>a.id===id);
  if(!choice)throw Error('현재 선택할 수 없는 행동');
  const r={...s,t:s.t+choice.cost,d:s.d+1,actions:[...s.actions,id],log:s.log.slice(),
    scanned:s.scanned.slice(),intel:s.intel.slice()};
  for(let t=s.t+1;t<r.t;t++)tick(w,r,t,true);
  const [verb,arg]=id.split('_');
  switch(verb) {
    case 'MOVE':r.at=arg;break;
    case 'TAKE':r.bag=[...s.bag,arg].sort();break;
    case 'DROP':r.bag=s.bag.filter(b=>b!==arg);r.lost=[...s.lost,arg].sort();break;
    case 'BOARD':r.boarded=true;return r;
  }
  tick(w,r,r.t,false);
  reveal(w,r,id==='SCOUT');
  return r;
}
const byId=(a,b)=>a.id<b.id?-1:1;
export function observe(w,s,panorama=false) {
  // Boarding ends before this hour's scheduled events, including expirations.
  const weatherTime=s.t-Number(s.boarded);
  const nodes=new Set([s.at,...w.ports.map(p=>p.at),...s.seen]);
  const known_edges=[];
  for(const e of w.edges)if(panorama||s.known.includes(e.key)) {
    nodes.add(e.a);nodes.add(e.b);
    const [a,b]=e.key.split('-');
    known_edges.push({a,b,base:e.cost,cap:e.cap,safe:e.safe,...lane(w,e,weatherTime)});
  }
  known_edges.sort((a,b)=>a.a+a.b<b.a+b.b?-1:1);
  const known_nodes=[...nodes].sort().map(id=>({id,zone:w.nodes[id],checked:panorama||s.seen.includes(id),scouted:s.scanned.includes(id)}));
  const known_items=Object.values(w.items).filter(v=>panorama||s.seen.includes(v.at)).map(v=>({...v,
    status:s.bag.includes(v.id)?'bag':s.lost.includes(v.id)?'lost':'here'})).sort(byId);
  function broadcast(id) {
    const {key,zone,kind,prob,start,end,hit}=w.events.find(v=>v.id===id);
    const hiddenFork=w.game===fork&&s.t<3;
    return {id,zone,kind,prob,start,end,road:!hiddenFork&&(panorama||s.known.includes(key))?key:null,
      outcome:s.log.some(v=>v.id===id&&['hit','clear'].includes(v.type))||s.intel.includes(id)?hit:null};
  }
  const observed_events=s.log.map(v=>({...v,...broadcast(v.id)}));
  return {game:w.game,profile:w.profile,observation_version:fog,t:s.t,left:w.limit-s.t,at:s.at,capacity:w.capacity,
    bag:[...s.bag],weight:sum(w,s.bag,'weight'),unbanked:sum(w,s.bag,'value'),ports:w.ports.map(p=>({...p})),
    known_nodes,known_edges,known_items,observed_events,
    forecasts:observed_events.filter(v=>v.type==='alert'&&v.start>s.t),
    actions_so_far:s.actions.slice(),legal:legal(w,s),
    rules:{limit:w.limit,zones:w.profile===8?3:w.profile/5,goods:goods.slice(0,w.game===fork?3:4).map(row=>row.slice()),
      common:'이동은 출발 비용, 그 외 1시간. 줍기 1회, 버리면 소실. 배가 떠나기 전 BOARD 완료. 빈손 승선 가능. 미승선 0점. 동점 공동.',
      sea:w.game===fork?'3시 행동 직후 JB 또는 JC 한 곳이 반반 확률로 영구 폐쇄.':
        '항상 열린 뱃길 있음. SCOUT은 지점당 1회, 두 걸음 안과 완료 때 남은 현지 예보 결과 공개. close 폐쇄, wave 2시간, wind 1시간. 종료 시각부터 복구.'}};
}
