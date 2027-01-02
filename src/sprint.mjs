// The race judge has no dependency on the design verifier, UI, clocks or portraits.
export const game='last-sprint/1', R01='FMHWFW';
export const surfaces={F:'평지',M:'진흙',H:'오르막',W:'뒷바람'};
export const moves={C:'아끼기',P:'달리기',D:'전력 질주'};
export const tactics=['질주 우선','꾸준히','바람 대기','후반 승부','예보 활용'];
const meters={C:{F:6,M:5,H:4,W:7},P:{F:8,M:7,H:7,W:10},D:{F:11,M:7,H:9,W:15}};
const spent={C:-2,P:1,D:3};
export function options(road,energy) {
  return Object.keys(moves).map(id=>({id,meters:meters[id][road],need:Math.max(0,spent[id]),
    after:energy<spent[id]?null:Math.min(6,energy-spent[id])}));
}
export function courses(){
  const all=[];
  function place(prefix,remaining) {
    if(!remaining.length)all.push(prefix);
    for(const s of new Set(remaining))place(prefix+s,remaining.replace(s,''));
  }
  place('',R01);
  return all;
}
export function randomCourse(draw=()=>crypto.getRandomValues(new Uint32Array(1))[0]){
  const all=courses(),bound=2**32-2**32%all.length;
  let n;
  do{n=draw()}while(n>=bound);
  return all[n%all.length];
}
export function lineUp(course) {
  if(typeof course!=='string'||course.length!==6||[...course].sort().join('')!=='FFHMWW')throw Error('코스 구성 오류');
  return {course,frames:[Array.from({length:6},()=>({m:0,e:5,rank:1,move:null,gain:0}))]};
}
export function policy(i,e,leg,road,next){
  switch(i){
    case 0:return e>=3?'D':'C';
    case 1:return e>0?'P':'C';
    case 2:return road==='W'&&e>=3?'D':e>3?'P':'C';
    case 3:return leg<=3?(e?'P':'C'):(e>=3?'D':'C');
    case 4:return road==='W'&&e>=3?'D':next==='W'&&e<3?'C':e?'P':'C';
    default:throw Error('전략 오류');
  }
}
export function raceView({course,frames},i=frames.length-1) {
  const rows=frames[i],road=course[i]??null;
  return {game,seat:0,leg:i<6?i+1:null,road,next:course[i+1]??null,
    rows:rows.map(({m,e,rank},seat)=>({seat,m,e,rank})),
    legal:road?options(road,rows[0].e).filter(x=>x.after!==null):[]};
}
export function runLeg(race,id) {
  const {course,frames}=race,i=frames.length-1,last=frames[i];
  if(i>=6)throw Error('이미 결승을 통과했어요.');
  const road=course[i],next=course[i+1]??null;
  // All six decisions are bound to the same immutable pre-leg snapshot.
  const choices=last.map(({e},seat)=>seat?policy(seat-1,e,i+1,road,next):id);
  const rows=last.map(({m,e},seat)=>{
    const move=choices[seat];
    if(!Object.hasOwn(spent,move)||typeof move!=='string'||spent[move]>e)throw Error('행동이나 체력을 확인하세요.');
    const gain=meters[move][road];
    return {m:m+gain,e:Math.min(6,e-spent[move]),move,gain};
  });
  return {course,frames:[...frames,rows.map(r=>({...r,rank:1+rows.filter(o=>o.m>r.m).length}))]};
}
export function finish(race){
  if(race.frames.length!==7)return null;
  const prev=race.frames[5],last=race.frames[6];
  const winners=last.flatMap((r,i)=>r.rank===1?[i]:[]);
  return {winners,meters:last[0].m,rank:last[0].rank,
    comeback:winners.length===1&&prev[winners[0]].rank!==1};
}
export function passes(before,after,seat){
  return after.flatMap((r,i)=>before[seat].m<before[i].m&&after[seat].m>r.m?[i]:[]);
}
