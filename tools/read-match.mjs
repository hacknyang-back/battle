// 경기 기록을 글로 읽는다. 사용: node tools/read-match.mjs dist/field/first.jsonl [줄 번호]
import {readFileSync} from 'node:fs';
import * as N from '../src/night/night.mjs';
import {nameOf} from '../src/night/ask.mjs';
const [file,only]=process.argv.slice(2);
readFileSync(file,'utf8').trim().split('\n').forEach((l,i)=>{
  if(only&&+only!==i+1)return;
  const r=JSON.parse(l),s=N.begin(r);
  console.log('\n=====',i+1,r.model,r.tactic?'작전 '+r.tactic:'맨몸',r.end?.score);
  const show=()=>{for(const e of s.log.splice(0)){const w=x=>x===0?'나':nameOf(s.g.seats?.[x]?.cat);
    if(e.k==='round')console.log('## 라운드',e.round,'물고기',e.fish);
    if(e.k==='shake')console.log('  컵',e.cups.map((c,i)=>i?c.join(''):'['+c.join('')+']').join(' '));
    if(e.k==='bid')console.log('   ',w(e.seat),e.n+'x'+e.face,e.talk?'“'+e.talk+'”':'');
    if(e.k==='liar')console.log('   ',w(e.seat),'거짓말!',e.talk?'“'+e.talk+'”':'','→ 실제',e.real,'탈락',w(e.loser));
    if(e.k==='pay')console.log('  ',e.place+'등',e.percent/100+'배 →',e.fish);
    if(e.k==='doom')console.log('   꼴찌 주사위',e.eye,'/',e.need,e.dead?'전멸':'생존')}};
  show();
  for(const t of r.turns){console.log('   >>',t.a,'💭',t.think??'(얼음 '+t.frozen+')',Math.round(t.ms/100)/10+'s');N.act(s,t.a,t.talk??'');show()}
});
