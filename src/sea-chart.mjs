// All map geometry is derived from public aliases and visited positions.
import {edgeKey,other,sequence} from './tide.mjs';
export const zone=i=>['산호','등대','달빛','노을','비취','소라','너울','별빛','유리','바람'][i];
export const eventName={close:'폐쇄',wave:'파도 · 2시간',wind:'순풍 · 1시간'};
export function bulletin(v,e) {
  if(v.profile===8)return e.type==='alert'?'2시 예보 · 3시 행동 뒤 J–B 또는 J–C 영구 폐쇄':'3시 · '+e.road+' 영구 폐쇄';
  return (e.mid?'이동 중 ':'')+e.time+'시 '+zone(e.zone)+' '+(e.road??'구역')+' · '+
    (e.type==='alert'?'◷ 예보 '+e.prob+'% '+(e.start<=v.t||e.outcome===null?'':e.outcome?'정찰 확인 · 발생 ':'정찰 확인 · 해제 '):
      e.type==='expire'?'✓ 복구 ':e.type==='clear'?'✓ 경보 해제 ':'◆ 발생 ')+eventName[e.kind]+' ('+e.start+'~'+e.end+'시)';
}
export function label(v,id) {
  const [a,b]=id.split('_'),i=v.known_items.find(i=>i.id===b);
  switch(a){
    case 'MOVE':return b+' 이동';
    case 'TAKE':return i.name+' 줍기';
    case 'DROP':return i.name+' '+b+' 버리기';
    case 'BOARD':return '배에 오르기';
    case 'SCOUT':return '정찰';
    default:return '기다리기';
  }
}
export function routes(v) {
  return v.known_edges.map(e=>{
    const name=e.a+' ↔ '+e.b,block=e.closed?'폐쇄':e.cap<v.weight?'무게 '+v.weight+'/'+e.cap+' 통행 불가':
      v.left<e.cost?'시간 부족':e.cost+'시간';
    return name+' · '+block+(e.safe?' · 안전 뱃길':e.cap<v.capacity?' · 다리 '+e.cap+'칸':'');
  });
}
const svgNS='http://www.w3.org/2000/svg';
function draw(parent,name,attrs,text) {
  const el=document.createElementNS(svgNS,name);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  if(text!=null)el.textContent=text;
  parent.append(el);
  return el;
}
export function chart(svg,v,trail,portrait,focus,view) {
  svg.replaceChildren();
  const fork=v.profile===8,wide=!fork&&view.zone===null;
  const coords={},nodes=v.known_nodes,at=nodes.find(n=>n.id===v.at);
  const small=svg.clientWidth<520;
  const width=small?480:760,H=400,cx=width/2;
  const angle=(i,n)=>i*2*Math.PI/n-Math.PI/2;
  const pos=(x,y,i,n,r,h=r)=>[x+r*Math.cos(angle(i,n)),y+h*Math.sin(angle(i,n))];
  const bg=draw(svg,'g',{});
  const g=draw(svg,'g',{'font-family':'Malgun Gothic, sans-serif','font-weight':'bold','text-anchor':'middle',fill:'#fffbe5'});
  const text=(x,y,t,size=16,color='#fffbe5')=>draw(g,'text',{x,y,'font-size':size,fill:color},t);
  const line=(a,b,attrs)=>draw(g,'line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],...attrs});
  const tap=(x,y,r,f,name)=>{
    const target=draw(g,'circle',{cx:x,cy:y,r,fill:'transparent',cursor:'pointer'});
    draw(target,'title',{},name);target.onclick=f;
  };
  const zoom=view.zoom;
  svg.setAttribute('viewBox',[width*(1-1/zoom)/2+view.x,200*(1-1/zoom)+view.y,width/zoom,H/zoom].join(' '));
  for(let i=0;i<7;i++)for(let j=0;j<7;j++)draw(bg,'path',{d:'M'+(j*131+i%2*51-16)+' '+(19+i*61)+'q8 8 16 0q8 8 16 0',fill:'none',stroke:'#78d5d4',opacity:0.19,'stroke-width':2});
  const stroke=(a,b,travel=false,closed=false,warning=false)=>line(a,b,{stroke:closed?'#ff9072':travel?'#ffd15f':'#a2ebe4','stroke-width':travel?7:3,
    'stroke-linecap':'round','stroke-dasharray':closed?'8 14':warning?'3 7':'none'});
  function land(x,y,r,here,port) {
    const island=draw(g,'g',{transform:'translate('+x+' '+y+') scale('+r/32+')'});
    draw(island,'ellipse',{cx:0,cy:4,rx:39,ry:30,fill:'#50c7b1',opacity:0.3,stroke:'#8ce5d8','stroke-width':2});
    draw(island,'path',{d:'M-33 2Q-35-13-20-16Q-9-34 9-22Q25-24 28-8Q40 4 25 13Q21 27 2 22Q-16 28-25 16Q-37 14-33 2Z',fill:here?'#ffd361':port?'#ffeec5':'#61cdb1',stroke:'#ffe4a0','stroke-width':4});
    if(port)draw(island,'path',{d:'M-17 4H17L11 13H-10ZM-2 1V-18L-15 1ZM2-13V1H14Z',fill:'#183b50'});
    if(!here&&!port) {
      draw(island,'path',{d:'M-7 10Q-2 3-4-11 M9 9Q5 1 7-6',stroke:'#895635',fill:'none','stroke-width':3});
      draw(island,'path',{d:'M-5-9q-8-4-15 2 1-10 11-9-4-4-9-4 7-6 13 1 4-11 11-9l-5 10q11-3 13 7-9-4-15 0l2 8z M7-5q-6-2-9 1 0-8 8-6l-1-7 5 6q8-3 10 3l-8 1 3 6z',fill:'#0a675b'});
      draw(island,'path',{d:'M-17 11h34',stroke:'#ffe5a9','stroke-width':4,'stroke-linecap':'round'});
    }
    if(here)draw(island,'image',{href:portrait,x:-22,y:-28,width:44,height:44,style:'clip-path:circle(49%)'});
  }
  if(wide) {
    const regions=sequence(v.rules.zones);
    for(const i of regions)coords[i]=pos(cx,200,i,regions.length,cx-76,144);
    for(let i=1;i<trail.length;i++)stroke(coords[trail[i-1].zone],coords[trail[i].zone],true);
    for(const i of regions) {
      const [x,y]=coords[i],p=v.ports.find(p=>p.zone===i);
      const explored=nodes.some(n=>n.zone===i&&n.checked);
      if(explored||p)land(x,y,29,at.zone===i,p);
      else draw(g,'path',{d:'M'+(x-28)+' '+y+'h56m-47 -9h29m-24 18h37',stroke:'#a0ced9','stroke-width':6,'stroke-linecap':'round'});
      text(x,y+42,p?p.name:zone(i)+(explored?'':' · 안개'),small?17:16);
      if(v.forecasts.some(e=>e.zone===i))text(x+30,y-12,'◷',25,'#ffd361');
      if(v.observed_events.some(e=>e.type==='hit'&&e.zone===i&&e.end>v.t))text(x-28,y-10,'!',24,'#ff9072');
      tap(x,y,41,()=>focus(i),zone(i)+' 구역 보기');
    }
    text(cx,192,'구역 선택',small?16:20);text(cx,216,'굵은 선은 이동 기록',small?13:15,'#a2ebe4');
    return;
  }
  if(fork) {
    for(const [i,id] of [...'SAJBPCDQ'].entries()){
      const [x,y]=[[.09,200],[.27,200],[.45,200],[.63,87],[.85,87],[.59,307],[.75,307],[.91,307]][i];
      coords[id]=[width*x,y];
    }
  } else {
    const local=nodes.filter(n=>n.zone===view.zone);
    const hub=local.find(n=>n.id===view.center)??local.find(n=>n.id===v.at)??local[0];
    if(!hub){text(cx,185,'안개 속 '+zone(view.zone)+' 구역',24);text(cx,220,'가까이 가거나 정찰해 보세요.');return}
    const adjacent=v.known_edges.map(e=>other(e,hub.id)).filter(Boolean);
    const order=[...new Set([...adjacent,...local.map(n=>n.id)])].filter(p=>p!==hub.id);
    coords[hub.id]=[cx,195];
    order.forEach((id,i)=>coords[id]=pos(cx,191,i,Math.max(order.length,3),cx-93,128));
  }
  for(const e of v.known_edges) {
    const a=coords[e.a],b=coords[e.b];
    if(!a||!b)continue;
    const key=edgeKey(e.a,e.b),warning=v.forecasts.some(q=>q.road===key);
    const used=trail.some((p,i)=>i&&edgeKey(p.at,trail[i-1].at)===key);
    stroke(a,b,used,e.closed,warning);
    const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
    const t=e.closed?'× 폐쇄':warning?'◷ '+e.cost:e.cap<v.capacity?'≤'+e.cap:e.safe?'⚑':e.cost===2?'2h':'';
    if(t){
      draw(g,'rect',{x:x-23,y:y-12,width:46,height:23,rx:8,fill:'#0e3449'});
      text(x,y+5,t,15,e.closed?'#ffac95':'#ffdf8a');
    }
  }
  for(const [id,[x,y]] of Object.entries(coords)) {
    const p=v.ports.find(p=>p.at===id),n=nodes.find(n=>n.id===id);
    const item=v.known_items.find(i=>i.at===id&&i.status==='here');
    land(x,y,small&&fork?24:31,id===v.at,p);
    if(item)text(x,y-30,'◆ '+item.name,small?18:16,'#ffdb74');
    const name=id+(p?' '+p.name:!n.checked?' ?':'');
    text(x,y+46,name,small?18:16);
    if(!fork)tap(x,y,35,()=>focus(n.zone,id),id+' 중심으로 보기');
  }
}
