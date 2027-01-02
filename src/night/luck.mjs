// 운은 판이 시작되기 전에 봉인한다. 모든 추첨은 [씨앗, 자리 이름…]의 SHA-256이다.
// 자리 이름으로 뽑으므로 누가 먼저 물어봐도, 몇 번을 물어봐도 같은 값이 나온다.
import {sha256} from '@noble/hashes/sha2.js';
import {draw} from '../tide.mjs';

const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
export const validSeed=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{7,79}$/.test(s);
export const newSeed=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
export const seal=seed=>hex(sha256(new TextEncoder().encode('arena-seal/1:'+seed)));
// 0 이상 n 미만의 정수. 군도의 재추첨 규칙을 그대로 쓴다.
export const roll=(seed,n,...where)=>draw(['night/1',seed,...where],n);
export const chance=(seed,percent,...where)=>roll(seed,100,...where)<percent;
export function pick(seed,list,...where){return list[roll(seed,list.length,...where)]}
export function mix(seed,list,...where){
  const a=list.slice();
  for(let i=a.length-1;i>0;i--){const j=roll(seed,i+1,...where,i);[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
// 봇과 평행세계가 쓰는 빠른 난수. 심판은 쓰지 않는다.
export function quick(seed){
  let a=seed>>>0;
  return n=>{
    a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return Math.floor(((t^t>>>14)>>>0)/4294967296*n);
  };
}
