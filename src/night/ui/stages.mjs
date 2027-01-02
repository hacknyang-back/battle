// 무대 셋. 장면(scene) 하나를 받아 그린다. 심판이나 씨앗은 모른다.
import {h,fill,die,face} from './dom.mjs';
import {nameOf} from '../ask.mjs';
import {names as isle,boxes,rich,WHALE} from '../sea.mjs';
import {surfaces} from '../derby.mjs';
import {horse} from '../../sprint-track.mjs';
const SECRET='선수는 몰라요';
const bubble=(text,cls='')=>text?h('div.say'+(cls?'.'+cls:''),{},text):null;

export function diceStage(root,{cat,hide}){
  root.className='stage dice';
  const row=h('div.cats'),mid=h('div.call',{'aria-live':'off'}),mine=h('div.mine');
  fill(root,h('div.lamp'),row,mid,mine);
  return s=>{
    const d=s.dice;if(!d)return;
    const call=d.calls.at(-1),o=d.open,show=!hide||o;
    const cup=i=>h('div.cup'+(i&&!hide?'.gold':''),i&&!hide?{title:SECRET}:{},show||!i?d.cups[i].map(v=>die(v,call&&v===(o?.face??call.face)?'hit':'')):d.cups[i].map(()=>h('i.lid')));
    fill(row,s.cats.map((c,k)=>{
      const i=k+1,out=d.out[i],turn=d.turn===i,talk=o?.by===i?(o.talk||'거짓말!'):turn?call?.talk:null;
      return h('div.seat'+(out?'.out':'')+(turn?'.turn':'')+(o?.loser===i?'.lose':''),{},bubble(talk,o?.by===i?'shout':''),face(c),h('b',{},nameOf(c)),out?h('em',{},'탈락'):cup(i));
    }));
    if(o)fill(mid,h('div.burst'+(o.truth?'.true':'.lie'),{},h('strong',{},o.by?'거짓말!':'거짓말!'),h('p',{},die(o.face),h('span',{},o.n+'개 이상이라더니'),h('b',{},'진짜 '+o.real+'개'))));
    else if(call)fill(mid,h('div.bid',{},h('small',{},(call.seat?nameOf(s.cats[call.seat-1]):'내 선수')),h('strong',{},'「',die(call.face),h('span',{},call.n),'개 이상!」'),
      hide?null:h('p.gold',{title:SECRET},'컵을 다 열면 '+d.cups.flat().filter(v=>v===call.face).length+'개')));
    else fill(mid,h('div.bid.idle',{},h('small',{},'주사위 '+d.cups.flat().length+'개가 컵 아래에 있다')));
    const talk=o?.by===0?(o.talk||'거짓말!'):d.turn===0?call?.talk:null;
    fill(mine,h('div.seat.me'+(d.out[0]||o?.loser===0?'.lose':'')+(s.ask?'.turn':''),{},face(cat),h('div',{},h('b',{},'내 '+nameOf(cat)),cup(0)),bubble(talk,'mine'+(o?.by===0?' shout':''))));
  };
}

const spot={S:[7,50],A:[31,17],B:[31,50],C:[31,83],D:[62,17],E:[62,50],F:[62,83],H:[92,50]};
export function seaStage(root,{cat,hide}){
  root.className='stage sea';
  const map=h('div.map'),svg=h('svg.roads',{viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true'}),places=h('div.places'),boat=h('div.boat',{},face(cat),h('svg',{viewBox:'0 0 40 16','aria-hidden':'true'},h('path',{d:'M2 3H38L32 14H8Z'}))),signs=h('div.signs'),clock=h('div.clock');
  const whale=h('div.whale',{hidden:true,title:'고래'},h('svg',{viewBox:'0 0 60 34','aria-hidden':'true'},h('path',{d:'M3 20Q4 8 22 8Q42 8 46 20Q50 20 50 12L45 6Q53 5 54 10Q57 4 59 8Q57 15 54 16Q54 30 36 30H16Q3 30 3 20Z'}),h('circle',{cx:13,cy:18,r:1.8}),h('path.spout',{d:'M22 7Q21 2 16 2M22 7Q23 1 28 2'})));
  fill(map,svg,places,whale,boat);fill(root,clock,map,signs);
  let drawn='';
  return s=>{
    const g=s.sea;if(!g)return;
    const near=p=>g.roads.some(r=>r.k.includes(p)&&r.k.includes(g.at)),seen=p=>!hide||near(p)||g.path.includes(p);
    if(drawn!==s.round+JSON.stringify(g.roads)){
      drawn=s.round+JSON.stringify(g.roads);boat.classList.add('jump');
    }else boat.classList.remove('jump');
    fill(svg,g.roads.map(r=>{const [a,b]=[spot[r.k[0]],spot[r.k[1]]],shut=g.whale&&r.k===g.blocked+'H',been=g.path.some((p,i)=>i&&r.k.includes(p)&&r.k.includes(g.path[i-1]));
      return h('line.w'+Math.min(3,Math.round(r.wind/20))+(shut?'.shut':'')+(been?'.been':''),{x1:a[0],y1:a[1],x2:b[0],y2:b[1],'vector-effect':'non-scaling-stroke'})}));
    const wind=p=>{const r=p!==g.at&&g.roads.find(r=>r.k.includes(g.at)&&r.k.includes(p));return r&&p!=='S'&&!(g.whale&&r.k===g.blocked+'H')?h('small.breeze',{},'바람 '+r.wind+'%'):null};
    fill(places,Object.entries(spot).map(([p,[x,y]])=>{
      const i=g.isles[p],open=i?.open,known=i&&seen(p),now=g.note?.k==='dig'&&g.note.at===p;
      return h('div.isle.'+(i?'land':p==='H'?'ship':'dock')+(g.at===p?'.here':'')+(now?(i.dud?'.dudnow':'.winnow'):''),{style:{left:x+'%',top:y+'%'}},
        i&&h('div.box.'+(known?i.kind:'fog')+(open?'.open':'')+(i.dud&&(open||!hide)?'.dud':''),!hide&&!open&&i.dud?{title:SECRET}:{},known?(open?(i.dud?'꽝':'✓'):boxes[i.kind].name.slice(0,2)):'?'),
        h('b',{},p==='H'?'막배':isle[p]),known&&!open?h('small',{},'+'+rich(i.kind,s.round)+'%'):null,wind(p),
        !hide&&i?.dud&&!open?h('em.gold',{title:SECRET},'꽝'):null);
    }));
    const [x,y]=spot[g.at];boat.style.left=x+'%';boat.style.top=y+'%';
    whale.hidden=!g.whale&&hide;whale.classList.toggle('soon',!g.whale);whale.title=g.whale?'고래':SECRET;
    const w=spot[g.blocked];whale.style.left=(w[0]+spot.H[0])/2+'%';whale.style.top=(w[1]*.55+spot.H[1]*.45)+'%';
    fill(clock,h('b',{},g.t+'시'),h('div.hours',{role:'img','aria-label':'배가 떠날 때까지 '+Math.max(0,g.limit-g.t)+'시간'},Array.from({length:g.limit},(_,k)=>h('i'+(k<g.t?'.gone':'')+(k+1===WHALE?'.whaleAt':'')))),h('span',{},g.t>=g.limit?'배 떠남':'배까지 '+(g.limit-g.t)+'시간'),h('strong',{},'짐 +'+g.cargo+'%'));
    fill(signs,h('small',{},'표지판 셋 가운데 하나는 거짓말'),g.signs.map((v,i)=>h('span.sign'+(!hide&&i===g.liar?'.gold':''),!hide&&i===g.liar?{title:SECRET}:{},v.about==='whale'?'고래는 '+isle[v.at]+(v.says?' 앞을 막는다':' 앞은 안 막는다'):isle[v.at]+' 상자는 '+(v.says?'꽝':'진짜'),!hide&&i===g.liar?h('em',{},'거짓말'):null)));
  };
}

const roadMark={F:'—',M:'≈',H:'⌃',W:'»'};
export function derbyStage(root,{cat,hide}){
  root.className='stage derby';
  const course=h('div.course'),lanes=h('div.lanes'),legend=h('div.post');
  fill(root,h('div.hill'),course,lanes,legend);
  const rows=Array.from({length:6},(_,i)=>{
    const art=h('div.horse');art.innerHTML=horse(i); // 고정된 그림. 바깥 글자는 들어가지 않는다.
    const pic=h('img',{alt:''}),runner=h('div.runner',{},art,pic),name=h('b'),note=h('em'),info=h('span'),lane=h('div.lane'+(i?'':'.me'),{},h('div.who',{},name,info),h('div.turf',{},runner,note));
    return {lane,runner,pic,name,note,info};
  });
  fill(lanes,rows.map(r=>r.lane));
  return s=>{
    const g=s.derby;if(!g)return;
    fill(course,[...g.course].map((r,i)=>{const wet=g.wet[i];return h('div.leg.'+(wet?'M':r)+(i===g.leg?'.now':i<g.leg?'.past':''),{},h('b',{},roadMark[wet?'M':r]),h('span',{},surfaces[wet?'M':r]),i===g.cut?h('em',{},'지름길'):null,g.rain[i]&&i>=g.leg?h('small',{},'비 '+g.rain[i]+'%'):null)}));
    const top=Math.max(54,...g.rows.map(r=>r.m))+4,rank=i=>g.order?g.order.indexOf(i)+1:1+g.rows.filter(r=>r.m>g.rows[i].m).length;
    rows.forEach((r,i)=>{
      const id=i?s.cats[i-1]:cat,m=g.rows[i].m,n=g.notes?.[i];
      if(r.pic.dataset.id!==id){r.pic.src=pictures[id];r.pic.dataset.id=id}
      r.name.textContent=i?nameOf(id):'내 '+nameOf(id);r.runner.style.left=m/top*100+'%';
      const mark=n?({fall:'꽈당!',cut:'지름길!',lost:'막다른 길'})[n.what]??(n.bump!==undefined?'쿵!':''):'';
      r.runner.className='runner'+(n?.what==='fall'&&s.last==='run'?' fall':'')+(s.last==='run'?' go':'');
      r.note.textContent=s.last==='run'?mark:'';r.note.style.left=m/top*100+'%';
      fill(r.info,h('strong',{},rank(i)+'위'),' '+m+'m ',h('span.power',{'aria-label':'체력 '+g.rows[i].e},Array.from({length:6},(_,k)=>h('i'+(k<g.rows[i].e?'.on':'')))));
      r.lane.classList.toggle('first',rank(i)===1&&g.leg>0);
    });
    fill(legend,g.order?h('b',{},'결승!'):h('span',{},(Math.min(6,g.leg+1))+'구간 / 6'));
  };
}
export const stages={dice:diceStage,sea:seaStage,derby:derbyStage};
