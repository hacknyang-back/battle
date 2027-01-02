// 진짜 AI로 재기. 호출 수를 dist/field/calls.json에 쌓고 상한을 넘지 않는다.
// 사용: node tools/field.mjs <시즌> <모델> <판 수> [작전 파일] [묶음 이름] [상한]
import {mkdirSync,readFileSync,writeFileSync,existsSync,appendFileSync,openSync,closeSync,unlinkSync} from 'node:fs';
import {playMatch} from '../src/host/match.mjs';
import {claude} from '../src/host/players.mjs';
import {newSeed} from '../src/night/luck.mjs';
const [season,model,n,tacticFile='-',label='try',limit='1200']=process.argv.slice(2);
mkdirSync('dist/field',{recursive:true});
const book='dist/field/calls.json',lock='dist/field/lock';
const sleep=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
function spend(){
  for(let i=0;i<200;i++){let h;try{h=openSync(lock,'wx')}catch{sleep(10);continue}
    try{const b=existsSync(book)?JSON.parse(readFileSync(book)):{total:0};if(b.total>=+limit)return false;b.total++;writeFileSync(book,JSON.stringify(b));return true}
    finally{closeSync(h);unlinkSync(lock)}}
  return false;
}
const tactic=tacticFile==='-'?'':readFileSync(tacticFile,'utf8').trim();
const call=claude(model);
for(let i=0;i<+n;i++){
  const seed=newSeed(),t=Date.now();
  const r=await playMatch({season,seed,tactic,call,budget:spend});
  const row={label,season,model:r.model??model,seed,tactic,turns:r.turns,calls:r.calls,stopped:r.stopped,end:r.state.end,rounds:r.state.rounds,seconds:Math.round((Date.now()-t)/1000)};
  appendFileSync('dist/field/'+label+'.jsonl',JSON.stringify(row)+'\n');
  console.log(label,model,i+1,r.stopped??'',r.state.end?.score,r.state.end?.why,'라운드',r.state.round,'호출',r.calls,row.seconds+'초','얼음',r.turns.filter(t=>t.frozen).length);
  if(r.stopped)break;
}
