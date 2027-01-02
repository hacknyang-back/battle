// 끝없는 밤의 빠른 시험: 재현, 운의 봉인, 새는 정보, 확률, 기록과 링크.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as N from '../src/night/night.mjs';
import * as bots from '../src/night/bots.mjs';
import {seal,quick,roll} from '../src/night/luck.mjs';
import {question,answer,system,clip} from '../src/night/ask.mjs';
import {write,read} from '../src/night/record.mjs';
import {fold,unfold,LINK_MAX} from '../src/night/pack.mjs';
import {film,pace} from '../src/night/film.mjs';
import * as dice from '../src/night/dice.mjs';
import * as sea from '../src/night/sea.mjs';
import * as derby from '../src/night/derby.mjs';

export function botPlay(season,seed,level='calc',stop=4,talk=''){
  const s=N.begin({season,seed}),g=N.seasons[season].game,turns=[],r=quick(7);
  while(s.phase!=='over'){
    const v=N.view(s),a=s.phase==='stay'?(s.round>=stop?'STOP':'GO'):bots[g][level](v.game,r);
    turns.push({a,think:'시험 한 줄',...(talk?{talk}:{})});N.act(s,a,talk);
  }
  return write({season,seed,turns,state:s,cat:'neo',who:{kind:'bot',model:level}});
}
if(process.argv[1]?.endsWith('night.mjs')){
  assert.equal(seal('abcdefgh'),createHash('sha256').update('arena-seal/1:abcdefgh').digest('hex'));
  assert.equal(roll('abcdefgh',6,'x',1),createHash('sha256').update(JSON.stringify(['night/1','abcdefgh','x',1,0])).digest().readUInt32BE(0)%6);
  let longest=0,mostBeats=0;
  for(const season of Object.keys(N.seasons))for(const level of bots.levels)for(let i=0;i<12;i++){
    const r=botPlay(season,'night-test-'+i,level,5,i%2?'나 4 세 개 있다':''),raw=JSON.stringify(r);
    assert.deepEqual(read(raw),r);
    const link=await fold(r);longest=Math.max(longest,link.length);
    const back=await unfold(link);assert.deepEqual(back.end,r.end);assert.deepEqual(back.turns,r.turns);
    const f=film(r);assert.deepEqual(f.end,r.end);mostBeats=Math.max(mostBeats,f.beats.length);
    const t=pace(f.beats).reduce((a,b)=>a+b,0);assert.ok(t<=76000,'길이 '+t);
    assert.ok(f.moments.every(m=>m.p>0&&m.p<=1),JSON.stringify(f.moments.find(m=>!(m.p>0&&m.p<=1))));
    // 위조: 점수, 행동, 씨앗, 모르는 칸
    for(const bad of [{...r,end:{...r.end,fish:r.end.fish+1}},{...r,seed:r.seed+'x'},{...r,turns:r.turns.slice(0,-1)},{...r,extra:1},{...r,tactic:'<b>\u0000'},{...r,season:'__proto__'}])
      assert.throws(()=>read(JSON.stringify(bad)));
  }
  assert.ok(longest<LINK_MAX,'링크 길이 '+longest);
  // 새는 정보: 남의 컵, 꽝, 비, 씨앗을 바꿔도 선수에게 가는 글이 같다.
  for(let i=0;i<60;i++){
    const d=N.begin({season:'dice/s1',seed:'leak-test-'+i});
    if(d.phase==='play'){
      const a=question('dice',N.view(d)),e=structuredClone(d);
      e.seed=e.g.seed='other-seed-'+i;e.g.seats.forEach((s,k)=>{if(k)s.dice=s.dice.map(v=>v%6+1)});
      assert.equal(question('dice',N.view(e)),a);assert.ok(!a.includes('leak-test'));assert.ok(!a.includes(seal('leak-test-'+i).slice(0,8)));
    }
    const w=N.begin({season:'sea/s1',seed:'leak-test-'+i}),q=question('sea',N.view(w)),x=structuredClone(w);
    x.seed=x.g.seed='other';Object.values(x.g.isles).forEach(s=>s.dud=!s.dud);x.g.liar=(x.g.liar+1)%3;x.g.blocked='DEF'['DEF'.indexOf(x.g.blocked)+1]??'D';
    for(const p of 'DEF')x.g.isles[p].kind='net';
    assert.equal(question('sea',N.view(x)),q);
    const h=N.begin({season:'derby/s1',seed:'leak-test-'+i}),p=question('derby',N.view(h)),y=structuredClone(h);
    y.seed=y.g.seed='other';y.g.wet=y.g.wet.map(v=>!v);
    assert.equal(question('derby',N.view(y)),p);
  }
  // 확률: 이항분포와 맞는가, 표지판은 정확히 하나만 거짓인가, 승선 확률이 실제 빈도와 맞는가.
  const C=(n,k)=>k?C(n-1,k-1)*n/k:1;
  for(const n of [1,5,12,20])for(let k=0;k<=n;k++){let p=0;for(let i=k;i<=n;i++)p+=C(n,i)*(1/6)**i*(5/6)**(n-i);assert.ok(Math.abs(p-dice.atLeast([[n,1/6]],k))<1e-9)}
  for(let i=0;i<300;i++){const g=sea.start({seed:'sign-test-'+i,round:1+i%6});
    assert.equal(g.signs.filter(s=>s.says!==(s.about==='whale'?g.blocked===s.at:g.isles[s.at].dud)).length,1);
    assert.equal(Object.values(g.isles).filter(s=>s.kind==='black').length,1)}
  {const base=sea.start({seed:'boat-odds-0',round:6});let win=0,sum=0;
    for(let i=0;i<4000;i++){const g=sea.start({seed:'boat-odds-'+i,round:6});sum+=sea.odds(g);
      while(!g.done){ // 바람만 보고 곧장 간다: 매 순간 가장 잘 탈 길
        sea.act(g,sea.coward(g))}
      win+=g.done==='board'}
    assert.ok(Math.abs(win/4000-sum/4000)<.03,'승선 '+win/4000+' 계산 '+sum/4000);}
  // 대사 읽기와 글 자르기
  assert.deepEqual(dice.claimOf('나 4 세 개 있다'),{face:4,n:3});assert.deepEqual(dice.claimOf('5가 2개'),{face:5,n:2});assert.equal(dice.claimOf('난 편안해'),null);
  assert.equal(clip('가\u202e나\n다',9),'가나 다');
  assert.equal(answer('앞말 {"action":"GO","think":"간다","talk":"","memo":"m"} 뒷말',['GO','STOP']).action,'GO');
  for(const bad of ['GO','{"action":"RUN"}','{"action":1}','x'.repeat(30000)])assert.throws(()=>answer(bad,['GO','STOP']));
  await assert.rejects(unfold('x'.repeat(70000)));await assert.rejects(unfold('AAAAAAAAAAAA'));
  {const bomb=Buffer.from(await new Response(new Blob([new Uint8Array(30000000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()).toString('base64url');await assert.rejects(unfold(bomb),/너무 커요|끊겼/)}
  for(const g of ['dice','sea','derby'])assert.ok(system(g).length<2600,g+' 규칙 '+system(g).length);
  console.log('끝없는 밤 PASS | 가장 긴 링크',longest,'글자 | 가장 많은 장면',mostBeats);
}
