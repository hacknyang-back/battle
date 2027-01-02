// 상대 냥이의 성격. 숫자는 0~100이고 규칙 화면에는 말로만 적는다.
// bluff 허풍, doubt 의심, honest 대사에 진짜가 섞이는 비율, chat 말수, jump 크게 부르기
const c=(line,bluff,doubt,honest,chat,jump=10)=>({line,bluff,doubt,honest,chat,jump});
export const manners={
  aegis:c('좀처럼 안 들어온다. 들어오면 진짜다',4,46,96,55,4),
  scout:c('남의 거짓말을 잘 잡는다',18,66,60,60),
  boost:c('무조건 전속력. 일찍 터진다',48,24,45,90,70),
  vault:c('무엇을 쥐었는지 절대 말하지 않는다',22,50,0,0),
  changer:c('라운드마다 성격이 바뀐다',30,45,50,80,25),
  rescue:c('꼴찌에서 강해진다',20,44,75,65),
  snap:c('지난 장면을 들먹이며 놀린다',32,48,40,95,20),
  maestro:c('숫자로만 말한다',10,54,88,85),
  prompt:c('명령어처럼 짧게 말한다',16,50,80,60),
  dock:c('컵을 차곡차곡 쌓아 둔다. 서두르지 않는다',12,44,72,50),
  cube:c('늘 여러 마리인 척한다',40,40,35,75,25),
  access:c('조용히 들어왔다 조용히 나간다',14,48,70,30),
  atlas:c('모두의 부탁을 들어주다 손해를 본다',8,34,90,70),
  sentinel:c('수상하면 바로 짖는다',12,72,70,65),
  prism:c('증거를 보여 달라고 조른다',14,60,78,70),
  loupe:c('주사위 눈금까지 들여다본다',10,58,82,45),
  trace:c('흔적을 남기면 기억한다',18,57,66,55),
  noah:c('언제나 도망갈 배를 마련해 둔다',10,52,80,50,4),
  flow:c('정해진 순서대로만 움직인다',6,50,92,50,6),
  finder:c('잃어버린 것을 꼭 찾아낸다',20,55,64,60),
  dot:c('모두를 한 화면에 놓고 본다',22,56,58,60),
  neo:c('보스. 네 지난 선택을 기억한다',34,60,42,70,20),
  archon:c('보스. 다른 냥이들을 움직인다',26,58,55,80,15)
};
export const bosses=['neo','archon'];
export const regulars=Object.keys(manners).filter(id=>!bosses.includes(id));
const moods=['aegis','boost','scout','snap','maestro'];
export const mannerOf=(id,round)=>id==='changer'?{...manners[moods[round%moods.length]],line:manners.changer.line}:manners[id];
