// 재어 둔 결과로 표를 만든다. 사용: node tools/table.mjs <문서> <기록 파일>…  문서의 field:start와 field:end 사이를 바꾼다.
import {readFileSync,writeFileSync} from 'node:fs';
const names={dice:'허풍 주사위',sea:'끝없는 바다',derby:'난장 경마',more:'한 장 더'},english=process.argv[2].includes('.en.');
const en={dice:'Bluff Dice',sea:'Endless Sea',derby:'Wild Derby',more:'One More'};
const [doc,...files]=process.argv.slice(2),groups=new Map();
for(const f of files)for(const l of readFileSync(f,'utf8').trim().split('\n')){
  const r=JSON.parse(l);if(r.stopped)continue;
  const game=r.season.split('/')[0],key=[game,r.model,r.tactic?'작전':'맨몸'].join('|');
  (groups.get(key)??groups.set(key,[]).get(key)).push(r);
}
const order=['dice','sea','derby','more'],who=m=>m.replace(/^claude-/,'').replace(/-(\d)-(\d).*/,' $1.$2').replace(/^./,c=>c.toUpperCase());
const rows=[...groups].map(([k,l])=>{
  const [g,m,a]=k.split('|'),s=l.map(r=>r.end.score),n=s.length,mean=s.reduce((x,y)=>x+y,0)/n,se=n>1?Math.sqrt(s.reduce((x,y)=>x+(y-mean)**2,0)/(n-1)/n):null;
  const wiped=l.filter(r=>r.end.score===0).length,goal=a==='맨몸'&&/sonnet/.test(m)&&n>=8?(mean>=5&&mean<=6.5?(english?'yes':'들었음'):(english?'no':'벗어남')):'';
  return {g,m,a,cells:[english?en[g]:names[g],who(m),english?(a==='맨몸'?'no plan':'with plan'):a,n,mean.toFixed(1)+(se===null?'':' ± '+se.toFixed(1)),wiped+'/'+n,Math.max(...s).toFixed(1),goal]};
}).sort((x,y)=>order.indexOf(x.g)-order.indexOf(y.g)||x.a.localeCompare(y.a)||x.m.localeCompare(y.m));
const head=english?['Game','Model','Plan','Matches','Mean ± standard error','Wiped out','Best','In 5.0–6.5?']:['게임','모델','작전','판 수','평균 ± 흔들림','전멸','최고','목표 5.0~6.5'];
const table=['|'+head.join('|')+'|','|'+head.map(()=>'---').join('|')+'|',...rows.map(r=>'|'+r.cells.join('|')+'|')].join('\n');
const t=readFileSync(doc,'utf8'),next=t.replace(/<!-- field:start -->[\s\S]*<!-- field:end -->/,'<!-- field:start -->\n'+table+'\n<!-- field:end -->');
if(next===t&&!t.includes(table))throw Error('표 자리가 없다');
writeFileSync(doc,next);console.log(table);
