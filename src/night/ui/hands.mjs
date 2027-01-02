// 사람이 직접 고르는 손잡이. 게임마다 하나씩.
import {h,fill,die} from './dom.mjs';
import {names as isle,boxes,rich} from '../sea.mjs';
import {surfaces,moves,slip} from '../derby.mjs';
import {limits} from '../ask.mjs';
export function hands(box,game,v,go){
  const b=(label,a,cls='',sub='',talk)=>h('button'+(cls?'.'+cls:''),{onclick:()=>go(a,talk?.value??'')},h('b',{},label),sub?h('small',{},sub):null);
  if(v.phase==='stay')return fill(box,h('div.choices.two',{},b('더 간다','GO','hot',(v.round+1)+'라운드, 더 센 상대'),b('멈춘다','STOP','cool',v.score.toFixed(1)+'점 챙기기')));
  const g=v.game;
  if(game==='dice'){
    const last=g.calls.at(-1),low=(last?.n??0)+1,high=Math.max(low,...g.legal.filter(a=>a!=='LIAR').map(a=>+a.slice(1).split('x')[0]));
    let n=low,f=g.mine[2]??1;
    const talk=h('input.talk',{maxlength:limits.talk,placeholder:'허풍 한마디 (안 해도 돼요)','aria-label':'허풍 한마디'}),show=h('b.count'),faces=h('div.faces'),shout=h('button.hot',{onclick:()=>go('B'+n+'x'+f,talk.value)});
    const paint=()=>{show.textContent=n+'개 이상';shout.textContent=f+'이(가) '+n+'개 이상! 부르기';fill(faces,[1,2,3,4,5,6].map(k=>h('button.pip'+(k===f?'.on':''),{'aria-label':'눈 '+k,'aria-pressed':String(k===f),onclick:()=>{f=k;paint()}},die(k))))};
    paint();
    return fill(box,h('div.dicehand',{},low<=g.total&&g.legal.some(a=>a!=='LIAR')?[faces,h('div.step',{},h('button',{'aria-label':'하나 줄이기',onclick:()=>{n=Math.max(low,n-1);paint()}},'−'),show,h('button',{'aria-label':'하나 늘리기',onclick:()=>{n=Math.min(high,n+1);paint()}},'+')),talk,shout]:null,
      last?h('button.liar',{onclick:()=>go('LIAR',talk.value)},'거짓말!'):null));
  }
  if(game==='sea')return fill(box,h('div.choices',{},g.near.flatMap(({to,wind})=>{
    if(to==='H')return [b('배에 탄다','GO_H','hot','바람 '+wind+'%')];
    const k=g.kinds[to],row=[b(isle[to]+' 지나가기','GO_'+to,'','1시간, 바람 '+wind+'%')];
    if(g.legal.includes('DIG_'+to))row.unshift(b(isle[to]+' 상자 열기','DIG_'+to,'cool',boxes[k].name+' +'+rich(k,v.round)+'%'+(boxes[k].dud?', 꽝 '+boxes[k].dud+'%':', 꽝 없음')+', 2시간'));
    return row;
  })));
  let first=null;
  const draw=()=>{
    const can=[...'CPDS'].filter(m=>g.legal.some(a=>first?a===first+m:a[0]===m)),leg=g.leg+(first?1:0);
    fill(box,h('div.derbyhand',{},h('p',{},(leg+1)+'구간 '+surfaces[g.course[leg]]+(g.rain[leg]?' (비 '+g.rain[leg]+'%)':'')+': 어떻게 달릴까요?',first?h('button.text',{onclick:()=>{first=null;draw()}},'다시 고르기'):null),
      h('div.choices',{},can.map(m=>h('button'+(m==='D'?'.hot':m==='C'?'.cool':''),{onclick:()=>{if(first)go(first+m,'');else{first=m;draw()}}},h('b',{},moves[m]),h('small',{},m==='C'?'체력 +2':m==='P'?'체력 −1':m==='D'?'체력 −3'+(first?'':', 넘어질 확률 '+slip(g.rows[0].e)+'%'):'체력 −1, 반은 막다른 길'))))));
    box.querySelector('button:not(.text)')?.focus({preventScroll:true});
  };
  draw();
}
