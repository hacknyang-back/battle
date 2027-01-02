// 내 경기 보관. 실행 파일로 열면 이 PC의 아레나 폴더에, HTML로 열면 이 브라우저에 남는다.
import {read} from '../record.mjs';
const KEY='arena.night.v1',MAX=300;
export function openStore(host){
  let rows=[],warning='';
  const parse=raw=>{const a=JSON.parse(raw);if(!Array.isArray(a))throw Error();return a.slice(0,MAX).filter(r=>r&&typeof r.at==='number'&&typeof r.id==='string'&&(r.rec===null||typeof r.rec==='object'))};
  const keep=async()=>{
    try{const raw=JSON.stringify(rows);if(host)await host.save(raw);else localStorage.setItem(KEY,raw);warning=''}
    catch{warning='저장하지 못했어요. 이 창을 닫으면 기록이 사라져요. 기록 파일로 저장해 두세요.'}
  };
  return {
    get rows(){return rows},get warning(){return warning},
    async load(){try{const raw=host?await host.load():localStorage.getItem(KEY);if(raw)rows=parse(raw)}catch{warning='지난 기록을 읽지 못했어요. 새 기록만 남겨요.'}},
    async add(rec,extra={}){const row={id:crypto.randomUUID(),at:Date.now(),rec,...extra};rows=[row,...rows].slice(0,MAX);await keep();return row},
    async patch(id,x){const r=rows.find(r=>r.id===id);if(r)Object.assign(r,x);await keep()},
    async clear(){rows=[];await keep()}
  };
}
export const today=(t,now=Date.now())=>new Date(t).toDateString()===new Date(now).toDateString();
// 묶음: 시작할 때 열 판을 선언한다. 중간에 그만둔 판은 0점이다.
export function packs(rows){
  const all=new Map();
  for(const r of rows)if(r.pack){const p=all.get(r.pack.id)??{...r.pack,at:r.at,scores:[],rows:[]};p.scores.push(r.rec?r.rec.end.score:0);p.rows.push(r);p.at=Math.min(p.at,r.at);all.set(r.pack.id,p)}
  return [...all.values()].map(p=>{
    const s=p.scores.concat(p.closed||p.rows.some(r=>r.closed)?Array(Math.max(0,p.n-p.scores.length)).fill(0):[]),mean=s.reduce((a,b)=>a+b,0)/s.length;
    const sd=s.length>1?Math.sqrt(s.reduce((a,b)=>a+(b-mean)**2,0)/(s.length-1)):0;
    return {...p,done:s.length>=p.n,count:s.length,mean,wobble:sd/Math.sqrt(s.length)};
  }).sort((a,b)=>b.mean-a.mean);
}
export const safe=rec=>{try{return read(structuredClone(rec))}catch{return null}};
