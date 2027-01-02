import roster from '../fixtures/roster.json' with {type:'json'};
import {tactics} from './sprint.mjs';

export function lineup(cat){
  return [roster.cats.find(c=>c.id===cat),...roster.cats.filter(c=>c.id!==cat).slice(0,5)];
}
const coats=['#d98242','#596278','#f6deb9','#984d35','#ebad63','#e6eaf1'];
const silks=['#ffce46','#40d5c8','#fa796b','#89bdfa','#cc9aea','#a9df70'];
export function horse(i){
  const legs=[[24,34,13,46,5,51],[46,33,55,45,65,42],[27,34,23,43,29,52],[49,34,47,45,44,52]];
  const leg=([x,y,k,l,a,b],j)=>'<path class="hoof h'+j+'" style="transform-origin:'+x+'px '+y+'px" d="M'+x+' '+y+' L'+k+' '+l+' '+a+' '+b+'" fill="none" stroke="'+(j<2?'#422b2b':'#6c3d2c')+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="4"/>';
  return '<svg aria-hidden="true" viewBox="0 0 78 57"><ellipse fill="#143a36" opacity=".25" cx="36" cy="52" rx="27" ry="3"/>'+
    legs.slice(0,2).map(leg).join('')+
    '<path d="M22 26 Q10 16 2 35 Q8 31 10 34 Q14 27 24 32 M42 24 Q48 8 62 14 L55 27" fill="#46292b"/>'+
    legs.slice(2).map((l,i)=>leg(l,i+2)).join('')+
    '<path d="M19 35 Q12 20 30 23 L44 25 Q52 25 55 15 L54 8 L61 13 L65 8 L66 16 L75 24 Q75 31 68 30 L60 27 Q57 42 42 40 L27 39 Z" fill="'+coats[i]+'" stroke="#543638" stroke-width="1.5"/>'+
    '<path d="M65 17 L62 27 M73 23 Q59 34 39 22" fill="none" stroke="#55312d" stroke-width="1.6"/><circle cx="64" cy="19" r="1.6"/>'+
    '<path d="M26 24 L46 24 L45 34 L29 34 Z" fill="'+silks[i]+'" stroke="#47333c" stroke-width="1.6"/><path d="M32 18 L24 26 L43 26 L43 19" fill="'+silks[i]+'"/></svg>';
}
const panorama=`<svg aria-hidden="true" viewBox="0 0 880 100" preserveAspectRatio="none">
  <circle cx="680" cy="58" r="40" fill="#ffdf86"/>
  <path fill="#bee2d5" d="M0 77Q100 12 194 68 Q282 0 435 70 Q499 40 540 60 Q660 6 760 68Q828 25 880 45V100H0"/>
  <path fill="#76b8a0" d="M0 89 Q80 50 204 74 Q350 42 505 86 Q660 39 760 81 Q805 67 880 63V100H0"/>
  <path fill="#348674" d="M0 96Q20 58 65 82Q124 66 166 99Q273 54 370 97Q417 76 455 87Q486 61 536 87Q616 68 645 93Q689 67 750 92Q840 54 880 80V100H0"/>
  <path fill="#fffdf2" d="M186 31q4-15 25-13q13-20 38 0q18-2 23 13zM480 47q4-14 18-8q17-23 36 0q16-2 21 8z"/>
  <path stroke="#3a675e" stroke-width="2" stroke-dasharray="2 15" d="M0 91H880"/>
  <path stroke="#fff5d7" stroke-width="5" d="M0 91H880M0 99H880"/>
</svg>`;
export function track(root){
  // Only constant artwork and scalar seat indexes are interpolated into this markup.
  const scale=Array.from({length:7},(_,k)=>'<i style="left:'+k*100/6+'%">'+k*10+'</i>').join('');
  root.innerHTML='<div class="rSky">'+panorama+'<b>HACKNYANG <em>ARENA</em></b><span>⚑</span></div>'+
    '<div class="rRuler"><b>순위 · 기수</b><div><div class="rScale">'+scale+'</div></div><b>거리 · 체력</b></div>'+
    silks.map((color,i)=>'<div class="rLane" style="--silk:'+color+'"><div class="rLabel"><strong></strong><div><b></b><small></small></div></div>'+
      '<div class="rGrass"><div class="rScale"><div class="rFinish" hidden></div><div class="rRunner">'+horse(i)+'<img alt=""></div></div></div>'+
      '<div class="rNumbers"><b></b><small></small></div></div>').join('');
  const refs=[...root.querySelectorAll('.rLane')].map(row=>{
    const get=s=>row.querySelector(s);
    return {row,runner:get('.rRunner'),img:get('img'),name:get('.rLabel b'),strategy:get('.rLabel small'),
      place:get('strong'),distance:get('.rNumbers b'),power:get('.rNumbers small'),line:get('.rFinish')};
  });
  function prepare(cat){
    const names=lineup(cat);
    refs.forEach(({name,img,strategy},i)=>{
      name.textContent=names[i].name;img.src=pictures[names[i].id];
      strategy.textContent=i?tactics[i-1]:'내 기수';
    });
  }
  // Same 0–60m scale in every lane. The horse's nose marks its position.
  function paint(rows,previous=rows,fraction=1,final=false){
    const moving=fraction<1;
    root.classList.toggle('running',moving);
    const positions=rows.map((r,k)=>previous[k].m+r.gain*(moving?fraction:0));
    if(!moving)rows.forEach((r,k)=>positions[k]=r.m);
    const lead=Math.max(...positions);
    refs.forEach(({row,runner,place,distance,power,line},i)=>{
      const value=positions[i],rank=1+positions.filter(v=>v>value).length;
      const jump=previous[i].rank-rank;
      const gap=lead-value,show=n=>moving?n.toFixed(1):String(n);
      row.dataset.rank=rank;
      row.dataset.meters=value;
      place.textContent=rank+'위';
      runner.style.left=value/60*100+'%';
      line.hidden=!final||moving;
      if(!line.hidden)line.style.left=lead/60*100+'%';
      distance.textContent=show(value)+'m'+(gap>0?' · −'+show(gap):' · 선두');
      const energy=moving?previous[i].e:rows[i].e;
      power.textContent='체력 '+energy+(jump?('  '+(jump>0?'▲':'▼')+Math.abs(jump)):'');
      row.setAttribute('aria-label',place.textContent+' '+refs[i].name.textContent+' '+distance.textContent+' '+power.textContent);
    });
  }
  return {prepare,paint};
}
