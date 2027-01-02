// 중계석. 장면들을 시간에 맞춰 보여 준다. 끝까지 보기 전에는 결과를 말하지 않는다.
import {h,fill,fish,face,die,big,num} from './dom.mjs';
import {stages} from './stages.mjs';
import {captions,pct} from '../words.mjs';
import {pace} from '../film.mjs';
import {nameOf} from '../ask.mjs';
import {markOf} from '../score.mjs';
export const gameNames={dice:'허풍 주사위',sea:'끝없는 바다',derby:'난장 경마'};
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export function theater({cat,tactic='',label='',hide=false,seed,onEnd=()=>{},onIdle=()=>{}}){
  const stageBox=h('div'),caption=h('p.caption',{'aria-live':'polite'}),think=h('div.think'),meter=h('div.meter'),over=h('div.over',{hidden:true});
  const fishBox=h('b.fishes'),pts=h('b.points'),where=h('span.where'),hud=h('div.hud',{},where,h('div.purse',{},fish(),fishBox),h('div.pts',{},h('small',{},'지금 멈추면'),pts));
  const seek=h('input',{type:'range',min:0,max:0,value:0,'aria-label':'재생 위치',oninput:()=>{pause();show(+seek.value,true)}});
  const playBtn=h('button.small',{onclick:()=>playing?pause():play(),'aria-label':'재생 또는 멈춤'},'▶');
  const speed=h('select',{'aria-label':'재생 속도'},[1,2,4].map(v=>h('option',{value:v},v+'배속')));
  const bar=h('div.player',{},playBtn,h('button.small',{onclick:()=>{pause();show(at-1,true)},'aria-label':'앞 장면'},'◀'),seek,h('button.small',{onclick:()=>{pause();show(at+1,true)},'aria-label':'다음 장면'},'▶︎|'),speed);
  const root=h('section.theater',{'aria-label':'경기'},hud,h('div.screen',{},stageBox,over),h('div.booth',{},think,meter),caption,bar);
  let beats=[],times=[],caps=[],at=-1,timer=0,playing=false,draw=null,kind=null,shown=1000,live=false,raf=0,rested=-1;
  function tick(to){
    cancelAnimationFrame(raf);
    if(still()||document.hidden){shown=to;fishBox.textContent=big(to);return}
    const from=shown,t0=performance.now();
    const go=now=>{const k=Math.min(1,(now-t0)/700);shown=Math.round(from+(to-from)*(1-(1-k)**3));fishBox.textContent=big(shown);if(k<1)raf=requestAnimationFrame(go)};
    raf=requestAnimationFrame(go);
  }
  function overlay(ev,s){
    over.className='over';over.hidden=false;
    if(ev.k==='ask'&&ev.stay)return fill(over,h('div.fork',{},h('h2',{},'더 갈까, 멈출까?'),h('div.posts',{},h('div.post.go',{},h('b',{},'더 간다'),h('small',{},(ev.round+1)+'라운드')),h('div.post.stop',{},h('b',{},'멈춘다'),h('small',{},s.score.toFixed(1)+'점 챙기기'))),h('p',{},'망하면 주사위 '+ev.danger+' 이하에서 전멸')));
    if(ev.k==='choose'&&ev.stay)return fill(over,h('div.fork.'+(ev.a==='GO'?'went':'stayed'),{},h('h2',{},ev.a==='GO'?'더 간다!':'멈춘다!'),ev.think?h('p.quote',{},'“'+ev.think+'”'):null));
    if(ev.k==='pay')return fill(over,h('div.pay'+(ev.percent>100?'.up':ev.percent<100?'.down':''),{},h('h2',{},ev.label),h('p',{},'물고기 '+ev.percent/100+'배'),h('b',{},big(ev.before)+' → '+big(ev.fish))));
    if(ev.k==='doom')return fill(over,h('div.doom'+(ev.dead?'.dead':'.alive'),{},h('p',{},'꼴찌의 주사위. '+ev.need+' 이하면 전멸'),h('div.roll',{},die(ev.eye)),ev.dead?h('div.flee',{'aria-hidden':'true'},Array.from({length:14},(_,i)=>h('span',{style:{'--i':i}},fish()))):null,h('h2',{},ev.dead?'전멸':'살았다!')));
    if(ev.k==='round')return fill(over,h('div.gong',{},ev.round===1?h('img.ref',{src:pictures.refCat,alt:'심판 아레나'}):null,h('h2',{},ev.round+'라운드')));
    if(ev.k==='seal')return fill(over,h('div.sealed',{},h('p',{},'이 판의 운을 봉인했습니다'),h('code',{},ev.seal.slice(0,16)+'…')));
    if(ev.k==='end'){
      const mark=markOf(ev.score),dead=ev.score===0;
      return fill(over,h('div.final'+(dead?'.dead':''),{},h('img.ref',{src:dead||!mark?pictures.refSofa:pictures.refCat,alt:'심판 아레나'}),h('div',{},h('p',{},ev.why==='wiped'?'전멸':ev.why==='home'?ev.round+'라운드에서 멈춤':ev.why==='dawn'?'해가 떴다':'빈 어항'),h('h2',{},ev.score.toFixed(1),h('small',{},'점')),mark?h('b.mark',{},mark):null)));
    }
    over.hidden=true;
  }
  function show(i,jump=false){
    i=Math.max(0,Math.min(beats.length-1,i));
    if(!beats.length||i===at&&!jump)return;
    at=i;const {ev,scene:s}=beats[i];
    if(kind!==s.game){kind=s.game;draw=stages[kind](stageBox,{cat,hide})}
    root.classList.toggle('jump',jump);
    draw(s);overlay(ev,s);
    where.textContent=gameNames[s.game]+' · '+Math.max(1,s.round)+'라운드';
    if(jump){cancelAnimationFrame(raf);shown=s.fish;fishBox.textContent=big(s.fish)}else if(s.fish!==shown)tick(s.fish);else fishBox.textContent=big(s.fish);
    fishBox.title=num(s.fish);pts.textContent=s.score.toFixed(1)+'점';
    const waiting=s.ask&&ev.k==='ask';
    fill(think,face(cat),h('div.thought'+(waiting?'.sweat':''),{},h('small',{},nameOf(cat)+(label?' · '+label:'')),h('p',{},s.frozen&&s.choice?'(얼었다. 겁쟁이 행동을 대신 뒀다)':s.think||(waiting?'…':''))),
      s.shout&&ev.k==='choose'?h('div.whistle',{},h('img',{src:pictures.refCat,alt:''}),'“'+s.shout+'”'):null,tactic?h('p.tactic',{},h('b',{},'작전 '),tactic):null);
    const g=s.gauge;
    const risk=Math.min(5,1+Math.floor((Math.max(1,s.round)-1)/2));
    if(!g)fill(meter,h('span',{},(s.game==='sea'?'배를 놓치면':'꼴찌를 하면')+' 전멸할 확률'),h('b',{},pct(risk/6)),h('div.gauge.risk',{role:'img','aria-label':pct(risk/6)},h('i',{style:{width:risk/6*100+'%'}})));
    else{const p=g.kind==='home'||g.kind==='bid'?g.p:1-g.p;
      fill(meter,h('span',{},g.kind==='bid'?'앞사람 말이 진짜일 확률 (내 컵만 보고)':g.kind==='home'?'지금 곧장 가면 배에 탈 확률':'전력 질주해도 안 넘어질 확률'),h('b',{},pct(p)),h('div.gauge',{role:'img','aria-label':pct(p)},h('i',{style:{width:p*100+'%'}})))}
    caption.textContent=caps[i]??'';
    seek.value=i;seek.max=beats.length-1;
  }
  function next(){
    clearTimeout(timer);timer=0;
    if(!playing)return;
    if(at>=beats.length-1){
      if(live&&beats.at(-1)?.ev.k!=='end'){if(rested!==beats.length){rested=beats.length;onIdle(beats.at(-1))}return}
      pause();onEnd();return;
    }
    show(at+1);timer=setTimeout(next,times[at]/+speed.value);
  }
  function play(){if(!beats.length)return;if(at>=beats.length-1&&!live)at=-1;playing=true;playBtn.textContent='❚❚';next()}
  function pause(){playing=false;clearTimeout(timer);playBtn.textContent='▶'}
  function load(list){beats=list;times=pace(list);caps=captions(list,seed);seek.max=beats.length-1}
  // 생중계와 직접 하기: 새 장면이 오면 이어서 튼다.
  function follow(list){live=true;bar.hidden=true;beats=list;caps=captions(list,seed);times=pace(list,0,Infinity).map(t=>hide?t*.8:t);if(!playing){playing=true;next()}else if(at>=0&&!timer)next()}
  const wake=()=>{if(playing){clearTimeout(timer);next()}};
  return {root,load,follow,play,pause,show,wake,kindAt:i=>beats[i]?.ev.k,get at(){return at},get playing(){return playing},stop(){pause();cancelAnimationFrame(raf)},toggle:()=>playing?pause():play(),step:d=>{pause();show(at+d,true)}};
}
