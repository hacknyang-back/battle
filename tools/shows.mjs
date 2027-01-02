// 재어 둔 진짜 AI 경기에서 전시할 것을 골라 링크로 묶는다.
// 사용: node tools/shows.mjs "<기록 파일>:<줄 번호>:<냥이>:<제목>" …  (나가는 파일: fixtures/shows.json)
import {readFileSync,writeFileSync} from 'node:fs';
import * as night from '../src/night/night.mjs';
import {write} from '../src/night/record.mjs';
import {fold,LINK_MAX} from '../src/night/pack.mjs';
import {film} from '../src/night/film.mjs';
import {verdict} from '../src/night/words.mjs';
const out=[];
for(const pick of process.argv.slice(2)){
  const [,file,n,cat,title]=/^(.+):(\d+):(\w+):(.+)$/.exec(pick),r=JSON.parse(readFileSync(file,'utf8').trim().split('\n')[n-1]),s=night.begin(r);
  for(const t of r.turns)night.act(s,t.a,t.talk??'');
  const turns=r.turns.map(({ms,...t})=>t),rec=write({season:r.season,seed:r.seed,turns,state:s,cat,tactic:r.tactic,who:{kind:'ai',model:r.model,via:'claude'}}),f=film(rec),v=verdict(rec,f),link=await fold(rec);
  if(link.length>LINK_MAX)throw Error(title+' 링크가 너무 길다 '+link.length);
  console.log(title,'|',r.season,f.end.score,f.end.why,'| 억울함',f.grudge,v.sad,'/',v.glad,'| 링크',link.length);
  out.push({title,link});
}
writeFileSync('fixtures/shows.json',JSON.stringify(out,null,1)+'\n');
