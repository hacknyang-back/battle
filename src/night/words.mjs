// 해설과 한 문장. 규칙으로 고른 짧은 글이고 AI를 부르지 않는다. 한 판에 같은 말이 두 번 나오지 않는다.
import {nameOf} from './ask.mjs';
import {names as isle,boxes} from './sea.mjs';
import {surfaces} from './derby.mjs';
import {quick} from './luck.mjs';
export const pct=p=>{const x=p*100;return x>0&&x<1?'1% 미만':x>99&&x<100?'99% 이상':Math.round(x)+'%'};
const last=w=>{const c=w.charCodeAt(w.length-1);return c>=0xac00&&c<=0xd7a3&&(c-0xac00)%28>0};
export const josa=(w,a,b)=>w+(last(w)?a:b);
const pools={
  round:['컵을 들고 자리에 앉습니다','바닷바람이 세졌습니다','구경꾼이 늘었습니다','조명이 한 칸 어두워집니다','심판이 시계를 봅니다','판이 다시 깔립니다','아무도 집에 안 갑니다','밤이 깊어집니다','숨소리가 들립니다','이제 물러설 자리가 줄었습니다'],
  go:['멈추지 않습니다!','한 판 더. 모두가 들었습니다','챙길 수 있었습니다. 안 챙깁니다','관중석에서 비명이 나옵니다','"한 번만 더"가 나왔습니다','이 선수, 브레이크가 없습니다','감독이 머리를 감쌉니다','집이 바로 저긴데요','물고기가 불안해합니다','용기인지 욕심인지는 곧 압니다'],
  meBid:['한 발 올립니다','얼굴색 하나 안 바꿉니다','수염이 살짝 떨렸습니다','목소리는 당당합니다','테이블이 조용해집니다','컵을 꼭 누르고 있습니다','눈을 피하지 않습니다','꼬리가 말렸습니다','태연한 척이 너무 태연합니다','한 칸 더 올라갔습니다'],
  cheat:['컵 안과 말이 다릅니다','지금 그거, 뻥입니다','관객은 알고 있습니다. 허풍입니다','없는 걸 있다고 합니다','연기상 후보입니다'],
  meLiar:['손을 들었습니다!','컵을 열라고 합니다!','의심이 터졌습니다!','못 참고 외칩니다!','승부를 겁니다!'],
  caught:['들켰습니다','컵이 비어 보입니다','거짓말은 여기까지였습니다','변명을 찾고 있습니다'],
  wrong:['진짜였습니다…','의심이 과했습니다','믿었어야 했습니다','상대가 웃고 있습니다'],
  win1:['혼자 남았습니다! 1등!','테이블을 쓸어 갑니다!','마지막까지 버텼습니다!','모두가 일어섰습니다! 1등!'],
  dig:['상자에 발톱을 겁니다','열지 말지 고민은 끝났습니다','뚜껑이 덜컹거립니다','시간을 걸고 엽니다','모래를 파기 시작합니다'],
  sail:['노를 젓습니다','물살을 탑니다','돛이 부풉니다','다음 섬이 보입니다','그냥 지나갑니다','뱃머리를 돌립니다'],
  gust:['바람에 걸렸습니다! 한 시간을 잃습니다','돛이 뒤집힙니다! 한 시간 더','제자리에서 한 시간을 돕니다','파도가 밀어냅니다. 한 시간 손해'],
  dud:['꽝! 조개껍데기뿐입니다','꽝! 누가 먼저 다녀갔습니다','꽝! 쪽지 한 장: "메롱"','꽝! 낡은 장화입니다'],
  prize:['묵직합니다!','번쩍입니다! 진짜입니다','짐이 늘었습니다!','꼬리가 섰습니다!'],
  run:['흙먼지가 일어납니다','발굽 소리가 커집니다','자리가 뒤섞입니다','바깥쪽에서 파고듭니다','거리가 좁혀집니다','숨이 거칠어집니다'],
  think:['고민이 길어집니다','눈동자가 흔들립니다','수염을 만지작거립니다','어어어…','물고기를 세어 봅니다','관중이 숨을 참습니다','꼬리가 바닥을 칩니다','무슨 생각일까요'],
  stayAsk:['더 갈까요, 멈출까요','지금 멈추면 전부 내 것입니다','집에 갈 수 있습니다. 갈까요','문은 열려 있습니다']
};
export function captions(beats,seed){
  const used={},r=quick([...seed].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7));
  const pick=k=>{const left=pools[k].filter((_,i)=>!(used[k]??=new Set()).has(i));if(!left.length)return '';const w=left[r(left.length)];used[k].add(pools[k].indexOf(w));return w};
  return beats.map(({ev,scene:s})=>{
    const who=i=>i?nameOf(s.cats[i-1]):'내 선수';
    switch(ev.k){
      case 'seal':return '이 판의 운을 봉인했습니다';
      case 'round':return ev.round===1?'경기 시작! '+pick('round'):ev.round+'라운드. '+pick('round');
      case 'ask':return ev.stay?pick('stayAsk')||'더 갈까, 멈출까':pick('think');
      case 'choose':if(ev.frozen)return '선수가 얼었습니다. 겁쟁이 행동을 대신 둡니다';
        if(ev.stay)return ev.a==='GO'?pick('go'):'멈춥니다! 물고기를 챙겨 집으로 갑니다';
        if(ev.a==='LIAR')return pick('meLiar');
        if(s.game==='dice'){const f=+ev.a.at(-1),have=s.dice.cups[0].filter(x=>x===f).length,claim=/[1-6].*개/.test(ev.talk);return have===0||claim&&have<2?pick('cheat')||pick('meBid'):pick('meBid')}
        if(s.game==='sea')return ev.a==='GO_H'?'배를 향해 달립니다!':ev.a.startsWith('DIG')?pick('dig'):pick('sail');
        return pick('run');
      case 'liar':return ev.bid.face+'의 눈은 모두 '+ev.real+'개. '+josa(who(ev.loser),'이','가')+' 탈락합니다. '+pick(ev.truth?'wrong':'caught');
      case 'sail':return ev.gust?pick('gust'):isle[ev.to]+'에 닿았습니다';
      case 'dig':return ev.dud?pick('dud'):boxes[ev.kind].name+'! 짐 +'+ev.gain+'%. '+pick('prize');
      case 'whale':return '고래가 '+isle[ev.at]+' 앞 뱃길에 누웠습니다';
      case 'board':return ev.cargo?'탔습니다! 짐 +'+ev.cargo+'%가 물고기가 됩니다':'타긴 탔습니다. 빈손으로';
      case 'miss':return '배가 떠났습니다. 짐은 바다에 가라앉습니다';
      case 'run':{const n=ev.notes[0],lead=ev.rows.map((_,i)=>i).sort((a,b)=>ev.rows[b].m-ev.rows[a].m)[0];
        return (ev.wet?'비! 진흙으로 바뀌었습니다. ':surfaces[ev.road]+' 구간. ')+(n.what==='fall'?'내 선수가 넘어졌습니다!':n.what==='cut'?'지름길이 통했습니다! 16m!':n.what==='lost'?'막다른 길입니다…':josa(who(lead),'이','가')+' 앞에 있습니다')+(n.bump!==undefined?' '+josa(who(n.bump),'과','와')+' 부딪혔습니다!':'')}
      case 'finish':return ev.tied>1?'사진 판정! '+ev.tied+'마리 중 하나, 확률 '+pct(1/ev.tied):who(ev.order[0])+' 1위로 들어옵니다';
      case 'pay':return ev.place===1?pick('win1'):ev.percent>=100?'물고기 '+ev.percent/100+'배':'물고기가 달아납니다. '+ev.percent/100+'배';
      case 'doom':return ev.dead?'주사위 '+ev.eye+'. '+ev.need+' 이하였습니다. 전멸입니다':'주사위 '+ev.eye+'! 살았습니다';
      case 'end':return ev.why==='wiped'?'물고기가 모두 도망갔습니다':ev.why==='home'?'여기까지. 물고기는 전부 내 것입니다':ev.why==='dawn'?'해가 떴습니다!':'빈 어항이 남았습니다';
    }
    return '';
  });
}
// 그 판을 말해 주는 한 문장
export function verdict(rec,f){
  const {end,worst:w,best:b}=f,bare=!rec.tactic&&rec.who.kind==='ai'?'맨몸으로 ':'';
  const sad=w&&{call:'맞을 확률 '+pct(1-w.p)+'였는데 틀렸다',mybid:'진짜일 확률 '+pct(1-w.p)+'였는데 걸렸다',boat:'배에 탈 확률 '+pct(1-w.p)+'였는데 놓쳤다',
    box:'꽝일 확률은 '+pct(w.p)+'뿐이었다',fall:'넘어질 확률 '+pct(w.p)+'에 걸렸다',cut:'지름길이 막다른 길이었다',photo:'사진 판정에서 졌다',doom:'전멸할 확률 '+pct(w.p)+'에 걸렸다'}[w.kind];
  const glad=b&&{call:pct(b.p)+' 확률의 의심이 맞았다',mybid:'진짜일 확률 '+pct(b.p)+'를 밀어붙여 이겼다',boat:'탈 확률 '+pct(b.p)+'였던 배를 탔다',box:'반은 꽝인 상자가 진짜였다',
    cut:'지름길이 통했다',photo:'사진 판정으로 이겼다',spared:'전멸 확률 '+pct(1-b.p)+'를 넘겼다'}[b.kind];
  return {sad:sad??(end.score?'딱히 억울할 것은 없었다':'스스로 걸어 들어갔다'),glad:end.score>=10?bare+end.score.toFixed(1)+'점':glad??(end.why==='home'?end.round+'라운드에서 멈출 줄 알았다':'끝까지 가 봤다')};
}
