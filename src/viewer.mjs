import {island, result, bridgeBlocks} from './island.mjs';
import {record,replay} from './replay.mjs';
import {sites,drawMap,paintMap} from './map.mjs';
import {botActions} from './bots.mjs';
import golden from '../fixtures/golden.json' with {type:'json'};
import roster from '../fixtures/roster.json' with {type:'json'};
import faces from '../assets/faces.json' with {type:'json'};

const $=id=>document.getElementById(id);
const set=(id,t)=>$(id).textContent=t;
const money=n=>n.toLocaleString('ko-KR');
const icon=(path,fill='none')=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const icons={
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9q0-3 3-3t3 3q0 2-3 3v1m0 4h.01',
  reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  prev:'M6 5v14M18 5 9 12l9 7Z', next:'M18 5v14M6 5l9 7-9 7Z',
  clockIcon:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  bagIcon:'M9 7 6 2l6 1 6-1-3 5M8 7h8Q28 21 15 21H9Q-4 21 8 7ZM12 12v5m-2-3h4',
  scaleIcon:'M10 7a3 3 0 1 1 4 0ZM6 8h12l3 13H3Z'
};
for(const [id,d] of Object.entries(icons)) $(id).innerHTML=icon(d,id==='bagIcon'?'#ffca40':'none')+$(id).innerHTML;
$('map').innerHTML=drawMap();
$('map').role='img';
const storageKey='arena.mascot.v1';
function stored() { try {return localStorage.getItem(storageKey)} catch {return null} }
const find=id=>roster.cats.find(c=>c.id===id);
let cat=find(stored())??roster.cats[0], pending=cat;
let match,turn=0,timer=null;
function face(c) {
  const img=new Image();
  img.alt=c.name;
  img.onerror=()=>{
    const badge=document.createElement('span');
    badge.className='fallback';
    badge.textContent=c.name;
    badge.style.setProperty('--badge',c.color);
    img.replaceWith(badge);
  };
  img.src=pictures[c.id];
  return img;
}
function listCats() {
  const query=$('search').value.trim().toLowerCase();
  const grid=$('grid');
  grid.replaceChildren();
  for (const c of roster.cats) {
    if(!(c.name+' '+c.code+' '+c.id).toLowerCase().includes(query)) continue;
    const btn=document.createElement('button');
    btn.append(face(c),c.name);
    btn.setAttribute('aria-label',c.name+' '+c.code);
    btn.setAttribute('aria-pressed',String(pending===c));
    btn.onclick=()=>{pending=c; showProduct();};
    btn.dataset.id=c.id;
    grid.append(btn);
  }
  if(!grid.childElementCount) grid.textContent='검색 결과가 없어요.';
}
function showProduct() {
  for(const btn of $('grid').children) btn.setAttribute('aria-pressed',String(btn.dataset.id===pending.id));
  const box=$('product');
  box.querySelector('strong').textContent=pending.name+' · '+pending.product+' ('+pending.code+')';
  box.querySelector('p').textContent=faces[pending.id].line;
  const [product,github]=box.querySelectorAll('a');
  product.href=pending.product_url;
  github.href=pending.github_url;
  github.textContent=pending.github_kind==='owner'?'공식 GitHub 계정 ↗':'GitHub 저장소 ↗';
  set('save',pending.name+' 선택');
}
$('search').oninput=listCats;
$('pick').onclick=()=>{
  stop(); pending=cat; $('search').value=''; listCats(); showProduct(); $('chooser').showModal();
};
function save(clear) {
  cat=clear?roster.cats[0]:pending;
  try { if(clear) localStorage.removeItem(storageKey); else localStorage.setItem(storageKey,cat.id); } catch {}
  $('chooser').close();
  loadGame();
}
$('save').onclick=()=>save(false);
$('clear').onclick=()=>save(true);
$('help').onclick=()=>{stop();$('rules').showModal()};
for(const button of document.querySelectorAll('.close')) button.onclick=()=>button.closest('dialog').close();

function loadGame() {
  stop();
  const id=$('game').value;
  const sample=golden.cases.find(c=>c.id===id);
  const actions=sample?.actions??botActions(id);
  const raw=record({run_id:sample?.id??'bot',mascot_id:cat.id,nickname:cat.name,
    controller:sample?'design':id,branch:sample?.branch},actions);
  match=replay(JSON.stringify(raw));
  $('seek').max=match.actions.length;
  $('portrait').replaceChildren(face(cat));
  $('marker').replaceChildren(face(cat));
  set('name',cat.name);
  show(0);
}

function describe(i) {
  const s=match.frames[i];
  const {status,score,unbanked,weight}=result(s);
  const place=sites[s.at][2];
  if(status==='missed') return ['막배를 놓쳤어요!', '배까지 한 칸, 남은 수는 0. 가방 속 '+money(unbanked)+'점은 섬에 남았어요.'];
  if(status==='boarded') return ['승선 성공! '+money(score)+'점', match.run_id==='F04'?'마지막 12수째에 도착! 막배섬의 최고 점수예요.':'가방 속 보물이 모두 점수가 됐어요.'];
  if(status==='flooded') return ['다리가 잠겼어요','10수째 다리에 남아 0점이에요.'];
  if(!i) return [cat.name+', 출발 준비!',match.branch?'F01의 6수까지 같은 가상 경기예요. 왕관 앞에서 길이 달라져요.':'먼저 조개밭으로! 이동과 보물 줍기는 각각 1수예요.'];
  const action=match.actions[i-1];
  if(action.startsWith('TAKE_')) {
    const item=island.items.find(x=>x.at===s.at);
    const title=item.name+' 획득! +'+money(item.value);
    if(weight>3) return [title, s.at==='R' && i===7?'무게 5라 다리는 못 건너요. 해안길은 6수, 남은 건 5수예요.':'무게가 3을 넘었어요. 다리 대신 해안길을 따라가요.'];
    return [title,weight===3?'다리의 무게 한도에 딱 맞아요. 더 주우면 건널 수 없어요.':'아직은 가방 속 보물이에요. 배에 타야 점수로 바뀌어요.'];
  }
  if(s.at==='R') return ['왕관이 눈앞에!',weight===3?'9,000점짜리 왕관의 무게는 2. 지금 주우면 다리 한도를 넘어요.':'진주를 지나쳐 한 수를 아꼈어요. 왕관을 들면 무게가 4가 돼요.'];
  if(s.at==='J' && match.frames[i-1].at==='R' && weight<=3) return ['왕관을 두고 돌아왔어요','무게 3을 지켰어요. 다리를 건너면 두 수 만에 배에 닿아요.'];
  if(s.at==='J' && !bridgeBlocks(s).length) return ['어느 길로 갈까요?','다리로는 2수, 해안길로는 5수예요. 왕관굴은 막다른 길이에요.'];
  if(s.at==='B') return ['다리를 건너요','이제 막배까지 한 칸! 10수째에는 다리에서 나와야 해요.'];
  if(s.at==='L' && i===2) return ['진주를 지나쳤어요','줍는 데 쓸 한 수를 아끼고 금괴가 있는 등대로 왔어요.'];
  if(s.at==='A') return ['조개밭에 도착했어요','진주는 3,000점, 무게는 1이에요. 줍는 데 한 수가 들어요.'];
  if(s.at==='L') return ['등대에 도착했어요','금괴는 7,000점이에요. 무게가 2만큼 늘어나요.'];
  const distance={J:5,C:4,D:3,E:2,F:1}[s.at];
  return [place+' 도착', '해안길로 막배까지 '+distance+'수. '+(12-i<distance?'시간이 한 수 모자라요.':12-i===distance?'한 수라도 더 쓰면 늦어요.':'아직 한 수 여유가 있어요.')];
}

function show(i) {
  turn=Math.min(match.actions.length,Math.max(0,i));
  const s=match.frames[turn];
  const {weight,unbanked,score,status}=result(s);
  const blocks=bridgeBlocks(s);
  const over=blocks.includes('weight');
  const left=12-turn;
  document.body.dataset.status=status;
  $('seek').value=turn;
  $('seek').style.setProperty('--progress',turn/match.actions.length*100+'%');
  set('turn',turn+'수');
  set('left',left+'수');
  set('value',money(unbanked)+'점');
  set('weight',weight+' / 5');
  set('score',score===null?'미확정':money(score)+'점');
  $('meter').replaceChildren(...Array.from({length:5},(_,i)=>{
    const pip=document.createElement('i');
    if(i<weight) pip.className=i>=3?'excess':'full';
    return pip;
  }));
  $('weight').classList.toggle('red',over);
  $('left').classList.toggle('red',left<=3);
  const ending={missed:'막배 출항 · 승선 실패',boarded:'승선 완료',flooded:'다리 침수'};
  set('bridge',ending[status]??(blocks.includes('late')?'다리 진입 마감':over?'다리 불가 · 무게 '+weight+'/3':'다리 · 9수까지, 무게 3 이하'));
  $('bridge').classList.toggle('red',status!=='boarded' && blocks.length>0);
  $('prev').disabled=!turn;
  $('next').disabled=turn===match.actions.length;
  const [title,detail]=describe(turn);
  set('where',(match.branch?'가상 분기 · ':'')+turn+'수  ·  '+sites[s.at][2]);
  set('headline',title); set('detail',detail);
  document.querySelector('#log ol').replaceChildren(...match.frames.slice(0,turn+1).map((f,n)=>{
    const li=document.createElement('li');
    li.textContent=n+'수 · '+sites[f.at][2]+' · '+describe(n).join(' ');
    return li;
  }));
  paintMap(match.frames,turn);
  if(turn===match.actions.length) stop();
  playLabel();
}

function playLabel() {
  const label=timer?'일시정지':turn===match?.actions.length?'다시 보기':'재생';
  const glyph=timer?'M6 5h3v14H6ZM15 5h3v14h-3Z':'M6 4v16l13-8Z';
  $('play').innerHTML=icon(glyph,'currentColor')+label;
}
function stop() { clearInterval(timer);timer=null;playLabel(); }
function start() {
  if(turn===match.actions.length) show(0);
  timer=setInterval(()=>show(turn+1),1600/Number($('speed').value));
  playLabel();
}
function jump(n) { stop(); show(n); }
$('play').onclick=()=>timer?stop():start();
$('prev').onclick=()=>jump(turn-1);
$('next').onclick=()=>jump(turn+1);
$('reset').onclick=()=>jump(0);
$('seek').oninput=e=>jump(Number(e.target.value));
$('game').onchange=loadGame;
$('speed').onchange=()=>{if(timer){stop();start()}};
$('motion').checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
$('motion').onchange=()=>document.body.classList.toggle('still',$('motion').checked);
$('motion').onchange();
document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()});
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||
     e.target.closest('input,select,summary,a')) return;
  if(e.key==='ArrowLeft') jump(turn-1);
  else if(e.key==='ArrowRight') jump(turn+1);
  else if(e.key===' '&&!e.target.closest('button')) $('play').click();
  else return;
  e.preventDefault();
});
loadGame();
window.readyAt=performance.now();
