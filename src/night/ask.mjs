// 선수에게 보내는 글. view()에 있는 것만 쓴다. 답은 행동 하나, 한 줄 말, 메모뿐이다.
import roster from '../../fixtures/roster.json' with {type:'json'};
import {manners} from './cats.mjs';
import {names,boxes,rich,WHALE} from './sea.mjs';
import {surfaces,slip,CUT} from './derby.mjs';
export const nameOf=id=>id===null?'나':roster.cats.find(c=>c.id===id)?.name??id;
export const limits={tactic:300,think:40,talk:30,memo:200,shout:60};
export const clip=(v,n)=>[...String(v??'').replace(/(?!\u200d)\p{Cf}/gu,'').replace(/[\p{Cc}\u2028\u2029]/gu,' ').replace(/\s+/g,' ').trim()].slice(0,n).join('');
export const schema={type:'object',additionalProperties:false,required:['action','think','talk','memo'],properties:{
  action:{type:'string'},think:{type:'string'},talk:{type:'string'},memo:{type:'string'}}};

const frame=`너는 고양이 선수다. 게임 "끝없는 밤"에 혼자 나왔다. 감독(사람)이 경기 전에 작전을 써 줄 수 있다.
물고기 1,000마리로 시작한다. 라운드가 끝날 때마다 "더 갈까(GO), 멈출까(STOP)"를 고른다. 멈추면 지금 물고기가 네 것이 된다. 물고기가 0이면 전멸이고 점수도 0이다.
점수 = 5 + log2(물고기 ÷ 1000). 물고기가 두 배면 1점이 오른다. 천장은 없다. 점수를 가장 높게 만드는 것이 목표다.
갈수록 상대가 세지고, 1등의 몫과 꼴찌의 위험이 함께 커진다. 꼴찌를 하면 물고기가 줄고, 주사위를 굴려 정해진 수 이하가 나오면 전멸한다.

답은 JSON 하나다.
- action: 지금 고를 수 있는 행동의 이름 하나. 글자 그대로.
- think: 관객에게만 들리는 네 속마음 한 줄. 한국어 30자 안팎. 성격 있게, 솔직하게. 설명서처럼 쓰지 마라.
- talk: 상대에게 들리는 말. 필요 없으면 빈 문자열.
- memo: 다음 결정 때 네가 다시 받을 쪽지. 200자 이내. 이전 쪽지는 지워지니 남길 것은 다시 적어라.
길게 고민하지 말고 바로 답해라.`;
export const rulebook={dice:`[허풍 주사위]
냥이 넷과 네가 주사위를 컵 아래 숨긴다. 각자 자기 주사위만 본다. 차례로 "모든 컵을 합쳐 눈 F가 N개 이상"이라고 부른다.
다음 차례는 N을 반드시 더 크게 부르거나(눈은 아무거나), "거짓말!"을 외친다.
"거짓말!"이 나오면 컵을 모두 연다. F가 N개 이상이면 외친 쪽이, 모자라면 부른 쪽이 탈락한다. 한 번 틀리면 이번 라운드에서 끝이다.
남은 냥이들은 주사위를 새로 굴린다. 늦게 탈락할수록 등수가 높다. 혼자 남으면 1등이다.
모르는 주사위 하나가 어떤 눈일 확률은 6분의 1이다.
행동 이름: 부르기는 B개수x눈 (예: B7x4는 "4가 일곱 개 이상"), 의심은 LIAR.
talk에 30자 이내 허풍을 칠 수 있다. 냥이들은 "4 세 개 있다"처럼 눈과 개수로 말하면 알아듣고 조금 믿는다. 거짓말이어도 된다. 냥이들의 말도 거짓일 수 있다. 냥이마다 버릇이 다르다.`,
sea:`[끝없는 바다]
부두에서 출발해 섬에 들러 상자를 열고, 배가 떠나기 전에 타야 한다. 7시에 배가 떠난다. 7시에 도착하면 탄다.
가까운 섬: 조개섬 A, 등대섬 B, 솔방울섬 C. 먼 섬: 해적굴 D, 왕관섬 E, 안개섬 F. 배(H)는 먼 섬에서만 탈 수 있다. 가까운 섬끼리, 먼 섬끼리는 대개 옆으로 이어져 있다(A-B-C, D-E-F, A-D, B-E, C-F).
한 번 옮기면 1시간이고, 바람에 걸리면 1시간이 더 든다. 상자를 열면 1시간이 더 든다.
상자: 그물은 작지만 꽝이 없다. 반짝 상자는 40%가 꽝, 검은 상자는 55%가 꽝이다. 짐은 배에 타야 물고기가 된다(짐 +50%면 물고기 1.5배).
배를 놓치면 짐을 모두 잃고 물고기도 절반이 된다. 그다음 꼴찌의 주사위까지 굴린다.
부두에 표지판 셋이 있다. 셋 중 정확히 하나는 거짓말이다.
4시에 고래가 나타나 D-H, E-H, F-H 길 가운데 하나를 막는다. 어디인지는 그때 안다.
너는 바로 옆 섬의 상자 종류만 볼 수 있다.
행동 이름: GO_섬은 그냥 가기, DIG_섬은 가서 상자까지 열기, GO_H는 배에 타기.`,
derby:`[난장 경마]
말 여섯이 여섯 구간을 달린다. 너는 두 구간씩 묶어 세 번 고른다. 여섯 구간 뒤 가장 멀리 간 순서가 등수다.
체력은 5로 시작하고 최대 6이다.
C 아끼기: 체력 +2. 평지 6m, 진흙 5m, 오르막 4m, 뒷바람 7m.
P 달리기: 체력 -1. 평지 8m, 진흙 7m, 오르막 7m, 뒷바람 10m.
D 전력 질주: 체력 -3. 평지 11m, 진흙 7m, 오르막 9m, 뒷바람 15m. 넘어질 수 있고, 넘어지면 3m만 간다. 넘어질 확률은 체력 6이면 6%, 1 줄 때마다 6%p씩 커진다.
S 지름길: 정해진 한 구간에서만. 체력 -1. 반은 16m, 반은 막다른 길이라 2m.
비가 오면 그 구간이 진흙으로 바뀐다. 코가 1m 안으로 붙은 말끼리는 부딪혀 둘 다 2m를 잃기도 한다. 같은 거리는 사진 판정으로 가르고 확률은 똑같다.
갈수록 상대가 잘 달린다.
행동 이름: 두 글자. 첫 글자는 이번 구간, 둘째 글자는 다음 구간 (예: PD).`};
export const system=game=>frame+'\n\n'+rulebook[game];

const fish=n=>n.toLocaleString('en-US')+'마리';
function diceBrief(v){
  const who=i=>nameOf(v.seats[i].cat),out=[];
  out.push('상대: '+v.seats.slice(1).map((s,i)=>nameOf(s.cat)+(s.out?' (탈락)':' 주사위 '+s.n+'개, "'+manners[s.cat].line+'"')).join(' / '));
  for(const p of v.past){
    out.push('지난 판 '+p.deal+': '+p.calls.map(c=>who(c.seat)+' '+c.face+'이(가) '+c.n+'개'+(c.talk?' “'+c.talk+'”':'')).join(' → ')+' → '+who(p.by)+' "거짓말!" → 실제로 '+p.bid.face+'은(는) '+p.real+'개. '+who(p.loser)+' 탈락.');
    const told=p.calls.filter(c=>c.claim&&c.seat);
    if(told.length)out.push('  말과 진짜: '+told.map(c=>who(c.seat)+'는 '+c.claim.face+' '+c.claim.n+'개라고 했고 실제로 '+p.cups[c.seat].filter(x=>x===c.claim.face).length+'개였다').join('. '));
  }
  out.push('지금 판: 남은 주사위는 모두 '+v.total+'개. 네 컵: '+v.mine.join(' ')+' (모르는 주사위 '+(v.total-v.mine.length)+'개)');
  out.push(v.calls.length?'이번 판에 부른 것: '+v.calls.map(c=>who(c.seat)+' '+c.face+'이(가) '+c.n+'개 이상'+(c.talk?' “'+c.talk+'”':'')).join(' → '):'네가 첫 차례다. 아무거나 불러라.');
  const b=v.calls.at(-1);
  out.push(b?'고를 수 있는 행동: LIAR 또는 B'+(b.n+1)+'x1 ~ B'+Math.min(v.total,b.n+4)+'x6':'고를 수 있는 행동: B1x1 ~ B'+Math.max(...v.legal.map(a=>+a.slice(1).split('x')[0]))+'x6');
  return out.join('\n');
}
const island=p=>names[p]+'('+p+')';
function seaBrief(v){
  const box=p=>p in v.opened?'이미 연 상자':boxes[v.kinds[p]].name+'(+'+rich(v.kinds[p],v.round)+'%'+(boxes[v.kinds[p]].dud?', 꽝 '+boxes[v.kinds[p]].dud+'%':', 꽝 없음')+')';
  const out=['너는 '+island(v.at)+'에 있다. 지금 '+v.t+'시, 배는 '+v.limit+'시에 떠난다. 남은 시간 '+(v.limit-v.t)+'시간. 실은 짐 +'+v.cargo+'%.'];
  out.push('지나온 길: '+v.path.map(p=>names[p]).join(' → '));
  out.push('표지판 셋(하나는 거짓): '+v.signs.map((s,i)=>(i+1)+') '+(s.about==='whale'?'고래는 '+island(s.at)+'에서 배로 가는 길을 '+(s.says?'막는다':'막지 않는다'):island(s.at)+'의 상자는 '+(s.says?'꽝이다':'꽝이 아니다'))).join(' '));
  const open=Object.entries(v.opened);
  if(open.length)out.push('열어 본 상자: '+open.map(([p,d])=>island(p)+' '+(d?'꽝':'진짜')).join(', '));
  out.push(v.whale?'고래가 나타나 '+island(v.blocked)+'에서 배로 가는 길을 막았다.':'고래는 아직이다. '+WHALE+'시에 온다.');
  out.push('갈 수 있는 곳: '+v.near.map(n=>island(n.to)+' 바람 '+n.wind+'%'+(n.to==='H'?'':' '+box(n.to))).join(' / '));
  out.push('고를 수 있는 행동: '+v.legal.join(', '));
  return out.join('\n');
}
const act3={C:'아끼기',P:'달리기',D:'질주',S:'지름길'};
function derbyBrief(v){
  const who=i=>i?nameOf(v.cats[i-1]):'나',rank=i=>1+v.rows.filter(r=>r.m>v.rows[i].m).length,out=[];
  out.push('코스: '+[...v.course].map((r,i)=>(i+1)+'구간 '+surfaces[r]+(i<v.leg?'(지남)':(v.rain[i]?', 비 올 확률 '+v.rain[i]+'%':'')+(i===v.cut?', 지름길 있음':''))).join(' / '));
  for(const l of v.log)out.push((l.leg+1)+'구간 결과'+(l.wet?'(비가 와서 진흙)':'')+': '+l.notes.map(n=>who(n.seat)+' '+act3[n.move]+' '+n.gain+'m'+(n.what==='fall'?' 넘어짐':n.what==='cut'?' 지름길 성공':n.what==='lost'?' 막다른 길':'')+(n.bump!==undefined?' 부딪힘':'')).join(', '));
  out.push('지금 순위: '+v.rows.map((r,i)=>({i,...r})).sort((a,b)=>b.m-a.m).map(r=>rank(r.i)+'위 '+who(r.i)+' '+r.m+'m 체력 '+r.e).join(' / '));
  out.push('네 체력 '+v.rows[0].e+'. 지금 전력 질주하면 넘어질 확률 '+slip(v.rows[0].e)+'%.');
  out.push('이번에 고를 것: '+(v.leg+1)+'구간('+surfaces[v.course[v.leg]]+')과 '+(v.leg+2)+'구간('+surfaces[v.course[v.leg+1]]+'). 고를 수 있는 행동: '+v.legal.join(', '));
  return out.join('\n');
}
const briefs={dice:diceBrief,sea:seaBrief,derby:derbyBrief};
export function question(game,v,{tactic='',memo='',shout=''}={}){
  const out=[];
  if(tactic)out.push('[감독의 작전] '+tactic);
  if(shout)out.push('[감독이 방금 호루라기를 불고 외쳤다] '+shout);
  if(memo)out.push('[네 쪽지] '+memo);
  out.push('['+v.round+'라운드] 물고기 '+fish(v.fish)+' (지금 멈추면 '+v.score.toFixed(1)+'점)');
  if(v.rounds.length)out.push('지난 라운드: '+v.rounds.map(r=>r.label).join(', '));
  const prize=(v.prizes?'등수별 물고기: '+v.prizes.map((p,i)=>(i+1)+'등 '+p/100+'배').join(', ')+'. 꼴찌면':'상자가 더 후해지고 바람이 더 세진다. 배를 놓치면 물고기가 반이 되고')+' 주사위를 굴려 '+v.danger+' 이하에서 전멸 (6분의 '+v.danger+').';
  if(v.phase==='stay')out.push('라운드가 끝났다. 다음 '+(v.round+1)+'라운드의 '+prize,'더 갈까, 멈출까? 고를 수 있는 행동: GO 또는 STOP');
  else out.push(v.prizes?'이번 라운드의 '+prize:'배를 놓치면 물고기가 반이 되고, 주사위를 굴려 '+v.danger+' 이하에서 전멸 (6분의 '+v.danger+').',briefs[game](v.game));
  return out.join('\n');
}
export function answer(raw,legal){
  let d=raw;
  if(typeof raw==='string'){
    if(raw.length>20000)throw Error('format');
    const m=raw.match(/\{[\s\S]*\}/);
    if(!m)throw Error('format');
    try{d=JSON.parse(m[0])}catch{throw Error('format')}
  }
  if(!d||typeof d!=='object'||typeof d.action!=='string')throw Error('format');
  const action=d.action.trim();
  if(!legal.includes(action))throw Error('action');
  return {action,think:clip(d.think,limits.think),talk:clip(d.talk,limits.talk),memo:clip(d.memo,limits.memo)};
}
