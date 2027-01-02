import {bestFound,showBot,finishByBot} from './sea-analysis.mjs';
import {names as botNames} from './sea-bots.mjs';
import {titles,other} from './tide.mjs';
import {observe,result} from './archipelago.mjs';
import {archive,apply,branch,start,restore,note,intervention,request,authorize,reply,notesAt} from './voyage.mjs';
import {reviewSea} from './rescue.mjs';
import {demo,scenes} from './scenes.mjs';
import {chart,zone,bulletin,routes,label} from './sea-chart.mjs';

const $=id=>document.getElementById(id);
const money=n=>n===null?'미확정':n.toLocaleString('ko-KR')+'점';
const modeName={demo:'설계 시범',bot:'규칙 봇',direct:'직접',ai:'내 AI'};
const attempts={first:'첫 도전',retry:'같은 조건 재도전',branch:'가상 분기',sample:'연습'};
function el(tag,text='',cls='') {
  const x=document.createElement(tag);
  x.textContent=text;x.className=cls;
  return x;
}
function btn(name,fn,cls='') {
  const x=el('button',name,cls);x.type='button';x.onclick=fn;return x;
}
function select(aria,rows,selected,fn) {
  const x=el('select');x.setAttribute('aria-label',aria);
  for(const [id,name] of rows)x.add(new Option(name,id));
  x.value=selected;x.onchange=()=>fn(x.value);return x;
}
function info(title,...children) {
  const d=el('details');d.append(el('summary',title),...children);return d;
}
function download(name,data) {
  const a=el('a'),url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function summary(r) {
  const a=r.turns.at(-1);
  return [modeName[r.mode],attempts[r.attempt],a?.at??'출발', (a?.t??0)+'시',
    r.end.score===null?'미완료':(r.end.status==='boarded'?'승선 ':'놓침 ')+money(r.end.score)].join(' · ');
}
export function installSea({getCat,find,face,stop,live}) {
  let store,run,idx,playing=false,timer,scene=-1,twin,origin,view,profile=25;
  let resetAnswer,returnView;
  let overview=false,speed=1,revision=0,hand=false,seenEnd=false,report,prediction='',lastTap=-Infinity;
  const sea=$('seaApp'),old=document.querySelector('main.wrap'),head=document.querySelector('header'),panel=$('seaPanel');
  const modal=$('seaDialog'),deck=$('seaDeck'),map=$('seaMap'),events=$('seaEvents');
  const active=()=>!sea.hidden;
  const ongoing=()=>run.record.end.score===null&&!run.record.paused;
  const frame=()=>run.frames[idx];
  const current=()=>observe(run.w,frame(),overview&&!ongoing());
  const say=t=>$('seaMessage').textContent=t;
  function guard(fn) {
    try{return fn()}catch(e){say(e.message);return null}
  }
  function pause() {
    clearTimeout(timer);playing=false;
    if($('seaPlay'))$('seaPlay').textContent='▶ 재생';
  }
  function closeMenu(){modal.close();modal.replaceChildren()}
  function popup(title,...body) {
    pause();
    const top=el('div','','seaLine');
    top.append(el('h2',title),btn('닫기',closeMenu));
    modal.replaceChildren(top,...body);
    if(!modal.open)modal.showModal();
  }
  function newView(z,id){return {zone:z,center:id,x:0,y:0,zoom:1}}
  function focus(z,id) {
    view=newView(z,id);paint();
  }
  function own() {
    const s=frame();focus(run.w.nodes[s.at],s.at);
  }
  function paint() {
    resetAnswer?.();
    const v=current();
    const trail=run.frames.slice(0,idx+1).map(s=>({at:s.at,zone:run.w.nodes[s.at]}));
    chart(map,v,trail,pictures[run.record.cat],focus,view);
    $('seaZone').textContent=v.profile===8?'갈라진 물길':view.zone===null?'군도 전역':zone(view.zone)+' 구역';
    $('seaZones').value=view.zone??'';
  }
  function load(next,{index=0,example=-1,sibling=null,parent=null}={}) {
    pause();revision++;closeMenu();say('');
    run=next;idx=index;scene=example;twin=sibling;origin=parent;hand=false;
    overview=false;report=null;seenEnd=false;prediction='';profile=run.w.profile;
    speed=1;lastTap=-Infinity;
    view=newView(run.w.nodes[frame().at],frame().at);
    $('seaZones').replaceChildren(new Option('전체 지도',''));
    for(let i=0;i<observe(run.w,frame()).rules.zones;i++)$('seaZones').add(new Option(zone(i)+' 구역',i));
    $('seaZones').hidden=profile===8;
    $('seaModes').value=profile;
    render();
    window.scrollTo(0,0);
  }
  function showDemo(i,side=0) {
    const cat=getCat().id;
    load(demo(i,cat,side),{example:i,sibling:scenes[i][4]?demo(i,cat,1-side):null});
  }
  function persist(n) {
    if(n.record.attempt!=='branch'||store.rows.some(row=>row.id===n.record.id))store.save(n);
    return n;
  }
  function begin(mode,same=false,model='미확인',effort='미확인') {
    const r=run.record;
    const n=start({profile,cat:getCat().id,mode,model,effort,seed:same?r.seed:undefined,generator:same?r.generator:undefined,attempt:same?'retry':'first'});
    load(persist(n));
  }
  function resume(n) {
    if(n.record.paused)n=persist(note(n,'resume'));
    load(n,{index:n.record.end.score===null?n.s.d:0});
  }
  function depart() {
    if(ongoing()&&!origin)run=persist(note(run,'pause'));
    pause();revision++;sea.hidden=true;head.hidden=false;old.hidden=false;
    $('toSea').focus();
  }
  $('toSea').onclick=()=>{
    if(live())return;
    stop();head.hidden=true;old.hidden=true;sea.hidden=false;
    if(!store){let db;try{db=localStorage}catch{}store=archive(db)}
    showDemo(3);
  };
  $('seaExit').onclick=()=>guard(depart);
  $('seaModes').onchange=e=>showDemo(({8:0,25:3,50:4})[e.target.value]);
  $('seaShow').onclick=()=>{
    popup('설계 시범',el('p','두 갈래의 시계와 선택을 나란히 비교해 보세요. 자유 경기 기록에 합산하지 않아요.'),
      ...scenes.map(([name,n],i)=>btn(titles[n]+' · '+name,()=>showDemo(i),'seaWide')),
      ...(profile===8?[]:Object.entries(botNames).map(([id,name])=>{
        const b=btn(titles[profile]+' · 규칙 봇 · '+name,()=>load(showBot(profile,getCat().id,id)),'seaWide');
        b.dataset.policy=id;return b;
      })));
  };
  $('seaStart').onclick=()=>guard(()=>begin('direct'));
  $('seaHome').onclick=own;
  $('seaZones').onchange=e=>focus(e.target.value===''?null:Number(e.target.value));
  $('seaPorts').onclick=()=>focus(null);
  $('seaZoom').onclick=()=>{view.zoom=Math.min(2.5,view.zoom+.25);paint()};
  $('seaMinus').onclick=()=>{view.zoom=Math.max(.75,view.zoom-.25);paint()};
  for(const [name,dx,dy] of [['←',-1,0],['→',1,0],['↑',0,-1],['↓',0,1]])
    $('seaPan').append(btn(name,()=>{view.x=Math.max(-230,Math.min(230,view.x+dx*55));view.y=Math.max(-120,Math.min(120,view.y+dy*45));paint()}));
  $('seaHelp').onclick=()=>popup('배에 오르기까지 한 시간',
    el('p','보물을 챙겨 배가 떠나기 전에 오르세요. 놓치면 0점이에요. 이동은 길에 따라 1~2시간, 줍기와 영구 버리기, 기다리기와 승선은 1시간씩 써요.'),
    el('p','군도에서는 안개 속 길에 가까이 가거나 지점당 한 번 정찰하세요. 두 걸음 안을 살피고, 한 시간 뒤에도 남은 현지 예보의 결과를 확인해요. 새 정보가 없을 수도 있어요. ⚑ 표시는 안전 뱃길이에요.'),
    el('p','길은 출발 때의 비용으로 건너요. 경보는 두 시간 전, 강함 70%와 약함 30%예요. 점선은 예보, 끊긴 선은 폐쇄, 굵은 선은 이동 기록이에요. 파도와 폐쇄는 3시간, 순풍은 4시간이에요.'),
    el('p','갈라진 물길은 모든 지형이 보여요. 3시 행동 뒤 J–B 또는 J–C가 반반 확률로 닫혀요. 정찰은 없어요.'),
    el('p','냥이는 막배섬에서 변경하세요. 번호 키로 행동을 고르고, 좌우 방향키로 다시 봐요. 개인 저장소와 HTML 내부는 열어볼 수 있어요. 기록은 인증 자료가 아니에요.'));
  function backup(r){download('voyage-private-'+r.id+'.json',JSON.stringify(r))}
  $('seaHistory').onclick=()=>{
    const input=el('input');input.type='file';input.accept='.json';input.setAttribute('aria-label','개인 복구 파일');
    const message=el('p');message.role='status';
    input.onchange=async()=>{
      try{
        const f=input.files[0];if(!f)return;
        if(f.size>65536)throw Error('64 KiB 초과');
        const n=restore(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
        const existing=store.rows.find(r=>r.id===n.record.id);
        if(existing&&JSON.stringify(existing)!==JSON.stringify(n.record))throw Error('같은 경기의 다른 기록이 있어 덮어쓰지 않았어요.');
        if(!modal.open||!input.isConnected)return;
        if(!existing)store.save(n);
        resume(n);
      }catch(e){message.textContent=e.message}
    };
    popup('개인 항해 일지',el('p','이 브라우저에 20판까지, 미완료 우선. 복구 파일에는 결말과 비공개 조건이 있어요. 참가용으로 보내지 마세요.'),input,message,
      ...store.rows.map(r=>btn(titles[r.profile]+' · '+find(r.cat).name+' · '+summary(r),()=>{try{resume(restore(JSON.stringify(r)))}catch(e){message.textContent=e.message}},'seaWide')));
  };
  function autoBranch() {
    const next={...run,record:{...run.record,mode:'bot',model:botNames.react}};
    const played=finishByBot(next,'react');
    load(played,{index:idx,parent:origin});
    toggle();
  }
  function change(n) {
    persist(n);run=n;idx=n.s.d;revision++;hand=false;
    view=newView(n.w.nodes[n.s.at],n.s.at);say('');render();
  }
  function choose(a,expected) {
    if(!ongoing()||revision!==expected||performance.now()-lastTap<290)return;
    lastTap=performance.now();
    guard(()=>change(apply(run,a,hand?'human':run.record.mode)));
  }
  function jump(i,auto=false) {
    if(ongoing())return;
    if(!auto)pause();
    idx=Math.max(0,Math.min(run.s.d,i));
    if(idx===run.s.d)pause();
    view=newView(run.w.nodes[frame().at],frame().at);
    render();
  }
  function schedule() {
    timer=setTimeout(()=>{jump(idx+1,true);if(playing)schedule()},(scene>=0?20000/run.s.d:1250)/speed);
  }
  function toggle(){
    if(playing)return pause();
    if(idx===run.s.d)jump(0);
    playing=true;render();schedule();
  }
  function replayControls(v) {
    // Keep the native range attached while Chrome is dragging its thumb.
    const controls=el('div','','seaLine'),bar=$('seaSeek')??el('input');
    if(!bar.isConnected) {
      deck.replaceChildren(el('b'),bar,el('div'));
      bar.id='seaSeek';
    }
    const commands=deck.lastElementChild;
    bar.type='range';bar.min=0;bar.max=run.s.d;bar.value=idx;
    bar.setAttribute('aria-valuetext',idx+'번째 결정 · '+v.t+'시');bar.setAttribute('aria-label','결정 이동');
    bar.oninput=()=>jump(Number(bar.value));
    const play=btn(playing?'Ⅱ 정지':'▶ 재생',toggle,'strong');play.id='seaPlay';
    const prev=btn('이전',()=>jump(idx-1)),next=btn('다음',()=>jump(idx+1));
    prev.id='seaPrev';next.id='seaNext';
    prev.disabled=!idx;next.disabled=idx===run.s.d;
    controls.append(btn('처음',()=>jump(0)),prev,play,next,select('배속',[.5,1,2,4].map(x=>[x,x+'×']),speed,x=>{
      speed=Number(x);if(playing){clearTimeout(timer);schedule()}
    }));
    const lens=btn(overview?'냥이 시야로':'관객 전경',()=>{overview=!overview;render()});
    const clip=btn('변화 직전',()=>{
      const time=run.w.events[0]?.start;
      jump(Math.max(0,run.frames.findIndex(s=>s.t>=time)-1));
    });
    deck.firstElementChild.textContent=idx+' / '+run.s.d+' 결정 · '+(overview?'관객 전경':'당시 냥이 시야');
    commands.replaceChildren(controls,lens,clip);
    if(twin)commands.append(btn('다른 쪽 재생',()=>load(twin,{example:scene,sibling:run})));
  }
  function compare(a,i) {
    const s=a.frames[Math.min(i,a.s.d)],v=observe(a.w,s),end=result(a.w,s);
    return v.at+' · '+s.t+'시 · 남은 '+v.left+'시간 · 짐 '+v.weight+'칸 · 가방 '+money(v.unbanked)+' · '+(end.score===null?'진행 중':end.status==='boarded'?'승선 '+money(end.score):'놓침 0점');
  }
  function analyse() {
    const version=++revision;
    say('사후 전경 계산 중 ');
    $('seaMessage').append(btn('분석 취소',()=>{revision++;say('분석을 취소했어요.')}));
    const cancel=()=>revision!==version;
    reviewSea(run,cancel).then(async r=>{
      if(cancel())return;
      r.best=await bestFound(run.w,run.frames,cancel);
      if(cancel())return;
      report=r;say('');render();
    }).catch(e=>say(e.message));
  }
  function retry(i) {
    const parent=run;
    returnView={index:parent.s.d,example:scene,sibling:twin};
    load(branch(parent,i),{index:i,parent});
  }
  function finish() {
    const r=run.record;
    panel.append(el('h2',(r.end.status==='boarded'?'승선 성공':'배를 놓쳤어요')+' · '+money(r.end.score)),
      el('p','행동 재현 확인 · '+(r.mode==='ai'?(intervention(r)?'사람 개입':'AI만 참여')+' (사용자 신고) · '+r.model+' / '+r.effort:modeName[r.mode])));
    if(origin)panel.append(btn('원경기로 복귀',()=>load(origin,returnView)));
    else {
      panel.append(btn('다른 선택',()=>retry(report?.before??Math.max(0,idx-1)),'strong'),
        btn('같은 조건 재도전',()=>guard(()=>begin('direct',true))),
        btn('새 바다',()=>guard(()=>begin('direct'))));
      if(r.mode==='ai')panel.append(btn('내 AI로 재도전',()=>guard(()=>begin('ai',true,r.model,r.effort))));
      if(r.mode==='direct'||r.mode==='ai'){
        const group=store.rows.filter(t=>t.profile===r.profile&&t.seed===r.seed&&t.generator===r.generator&&t.mode===r.mode&&intervention(t)===intervention(r)&&t.attempt===r.attempt);
        panel.append(el('p','같은 지도·부문·도전 유형의 보관 기록 '+group.length+'회 · 최고 '+money(Math.max(0,...group.map(x=>x.end.score??0)))));
      }
      if(!report)panel.append(btn('사후 전경 분석',analyse));
      else {
        const {loss,keep,rescue,before}=report;
        panel.append(el('p','미래까지 본 사후 전경 · 추가 줍기 제외'),
          el('strong',loss?'마지막 승선 기회 · '+(before+1)+'번째 선택':'승선 직전'),
          el('p','짐 유지 '+(keep?keep.time+'시 승선':'불가')+' · 버리기 허용 '+(rescue?money(rescue.score)+' / '+rescue.time+'시':'승선 불가')),
          el('p','당시 미공개 정보가 포함될 수 있어요. 가능한 길 '+(rescue?.actions.join(' → ')??'없음')));
      }
      if(report?.best)panel.append(info((report.best.small?'전경 최고점':'찾은 경로 중 최고')+' · '+money(report.best.score),
          el('p','새 보물 획득 포함 · '+report.best.actions.join(' → '))));
      const highlights=new Set([report?.before??Math.max(0,idx-1)]);
      for(const a of run.record.turns)if(a.events.length||a.action.startsWith('TAKE'))highlights.add(Number(a.decision.slice(1))-1);
      for(const i of [...highlights].slice(0,3))panel.append(btn((i+1)+'번째 선택 전',()=>jump(i)));
    }
  }
  function direct(v) {
    const grid=el('div','','seaChoices'),expected=revision;
    for(const [i,a] of v.legal.entries()) {
      const [verb,id]=a.id.split('_');
      const item=v.known_items.find(i=>verb==='MOVE'?i.at===id&&i.status==='here':i.id===id);
      const road=verb==='MOVE'&&v.known_edges.find(e=>other(e,v.at)===id);
      const port=verb==='MOVE'&&v.ports.find(p=>p.at===id);
      const b=btn((i+1)+' '+label(v,a.id)+' · '+a.cost+'h',()=>choose(a.id,expected),
        a.id.startsWith('TAKE')||a.id.startsWith('BOARD')?'gold':'');
      const hint=verb==='DROP'?'영구 소실 −'+money(item.value)+' · '+item.weight+'칸':
        verb==='MOVE'?[road.safe?'⚑ 안전':road.cap<v.capacity?'다리 '+road.cap+'칸':'',
          port?port.name:item?item.name+' '+item.weight+'칸':''].filter(Boolean).join(' · '):'';
      if(hint)b.append(el('span',hint));
      b.dataset.action=a.id;grid.append(b);
    }
    panel.append(grid);
  }
  $('seaAI').onclick=()=>{
    const name=el('input'),effort=el('input'),feedback=el('p');
    function field(title,input,value){
      const label=el('label',title);
      input.value=value;input.maxLength=48;input.autocomplete='off';label.append(input);return label;
    }
    popup('내 AI · 수동 전달',
      el('p','한 번에 한 행동만 복사해 주세요. 최대 '+run.w.limit+'번 결정하며 한 결정당 수정 요청은 1회입니다. 자동 호출은 없어요. 외부 채팅의 요금과 한도는 별도예요.'),
      el('p','사용자 신고로 저장해요. 키와 개인 정보는 적지 마세요. 사람이 고른 답은 사람이 선택으로 남겨 주세요.'),
      field('모델 이름',name,''),field('추론 강도',effort,'미확인'),feedback,
      btn('선택한 냥이로 시작',()=>{try{begin('ai',false,name.value.trim(),effort.value.trim())}catch(e){feedback.textContent=e.message}},'strong'));
  };
  function aiControls(v) {
    const q=request(run),version=revision,token=Symbol(),accept=authorize(run,token);
    const box=el('div'),input=el('textarea'),message=el('p'),file=el('input');
    let preview=null,serial=0;
    const valid=()=>box.isConnected&&version===revision;
    const invalid=()=>{serial++;preview=null;approve.disabled=true;message.textContent=''};
    // Map navigation invalidates a pending confirmation or file read, not the draft or refusal.
    resetAnswer=()=>{if(preview)invalid();else serial++};
    const failures=()=>notesAt(run).filter(s=>s.startsWith('bad')).length;
    function reject(code) {
      const errors={'bad-format':'형식 또는 크기를 확인하세요.','bad-id':'다른 경기 또는 지난 결정입니다.','bad-action':'현재 허용되지 않은 행동입니다.'};
      invalid();
      guard(()=>{run=persist(note(run,errors[code]?code:'bad-format'))});
      message.textContent=(errors[code]??errors['bad-format'])+(failures()>=2?' 두 번 거절됐어요. 중단하거나 사람이 선택하세요.':'');
      update();
    }
    function checkAnswer(raw,chat) {
      if(!valid()||failures()>=2)return;
      invalid();
      try{
        const action=reply(raw,q,chat);
        preview={protocol:q.protocol,run_id:q.run_id,decision_id:q.decision_id,action};
        message.textContent=q.decision_id+' · '+action+' · '+label(v,action)+' / '+q.legal.find(a=>a.id===action).cost+'시간';
        approve.disabled=false;
      }catch(e){reject(e.message)}
    }
    async function copy(retry) {
      invalid();
      if(retry) {
        if(!guard(()=>run=persist(note(run,'retry'))))return;
        update();
      }
      const prompt=(retry?'이전 답을 고쳐 주세요. ':'')+'승선한 보물만 점수입니다. 외부 도구 없이 legal의 id 하나만 출력하세요.\n'+JSON.stringify(q);
      try{
        await navigator.clipboard.writeText(prompt);
        if(valid())message.textContent='현재 관찰을 복사했어요.';
      }catch{
        if(valid()){
          fallback.hidden=false;fallback.value=prompt;fallback.focus();fallback.select();
          message.textContent='선택된 관찰을 직접 복사하세요.';
        }
      }
    }
    const approve=btn('확정',()=>{
      if(!valid()||!preview)return;
      guard(()=>{const next=accept(run,token,preview).run;invalid();change(next)});
    },'strong');
    const retry=btn('수정 요청 복사',()=>copy(true));
    const checkButton=btn('답 확인',()=>checkAnswer(input.value,true));
    const fallback=el('textarea');
    fallback.hidden=true;fallback.readOnly=true;fallback.setAttribute('aria-label','직접 복사할 군도 관찰');
    message.role='status';
    const handoff=btn('사람이 선택',()=>{invalid();hand=true;render()});
    input.rows=1;input.placeholder='행동 ID 하나';input.setAttribute('aria-label','군도 AI 답');
    input.oninput=invalid;
    file.type='file';file.accept='.json';file.setAttribute('aria-label','군도 응답 파일');
    file.onchange=async()=>{
      invalid();const n=serial,f=file.files[0];if(!f)return;
      file.value='';input.value='';
      if(f.size>2048)return reject('bad-format');
      try{
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        if(valid()&&serial===n)checkAnswer(text,false);
      }catch{if(valid()&&serial===n)reject('bad-format')}
    };
    function update(){
      retry.disabled=failures()!==1||notesAt(run).includes('retry');
      input.disabled=checkButton.disabled=file.disabled=failures()>=2;
      if(input.disabled)message.textContent='두 번 거절됐어요. 중단하거나 사람이 선택하세요.';
    }
    if(hand) {
      panel.append(el('p','사람 개입으로 기록합니다. 선택 뒤에는 다시 AI에게 전달하세요.'),btn('입력으로 돌아가기',()=>{hand=false;render()}));
      direct(v);return;
    }
    box.append(el('b',q.decision_id+' · '+run.record.model+' / '+run.record.effort+' · 사용자 신고'),
      el('p',q.legal.map(a=>a.id+' '+a.cost+'h').join(' · ')),btn('관찰 복사',()=>copy(false)),fallback,input,
      checkButton,approve,message,retry,handoff,
      info('참가용 JSON 교환',btn('요청 저장',()=>download('turn-'+q.decision_id+'.json',JSON.stringify(q))),file));
    panel.append(box);approve.disabled=true;update();
  }
  function render() {
    resetAnswer=null;
    const s=frame(),v=current(),r=run.record,cat=find(r.cat),isLive=ongoing(),end=result(run.w,s);
    if(end.score!==null)seenEnd=true;
    const focusId=document.activeElement.id;
    for(const id of ['seaModes','seaShow','seaStart','seaAI','seaHistory'])$(id).disabled=isLive;
    $('seaExit').textContent=isLive?'중단 후 막배섬':'← 막배섬';
    $('seaCat').replaceChildren(face(cat),el('b',cat.name));
    $('seaClock').textContent=v.left+'시간';
    $('seaBag').textContent=money(v.unbanked);
    $('seaLoad').textContent=v.weight+' / '+v.capacity;
    $('seaTitle').textContent=(scene>=0?'설계 시범 · '+scenes[scene][0]:modeName[r.mode]+' · '+(r.mode==='bot'?r.model:attempts[r.attempt]))+'  /  '+v.t+'시';
    $('seaWarning').textContent=store.warning;
    const ports=$('seaDeadlines');ports.replaceChildren();
    for(const p of v.ports)ports.append(btn(p.name+' '+p.at+' · '+(s.boarded&&p.at===s.at?'승선 완료':p.due<=v.t?'출항':p.due+'시'),()=>focus(p.zone,p.at)));
    const z=run.w.nodes[v.at],here=v.known_items.find(i=>i.at===v.at&&i.status==='here');
    const recent=v.observed_events.filter(e=>e.time>(run.frames[idx-1]?.t??-1));
    const news=recent.at(-1)??v.forecasts.at(-1);
    panel.replaceChildren(el('small',zone(z)+' · '+v.at+'   /   '+(idx?label(v,s.actions.at(-1)):'출발 준비')));
    if(end.score!==null)finish();
    else {
      const overload=here&&here.weight+v.weight>v.capacity;
      if(overload)panel.append(el('p','가방이 '+(here.weight+v.weight-v.capacity)+'칸 부족해요.','seaAlert'));
      panel.append(el('h2',here?here.name+' · '+money(here.value)+' / '+here.weight+'칸':
        v.ports.some(p=>p.at===v.at)?(v.legal.some(a=>a.id.startsWith('BOARD'))?(v.ports.some(p=>p.at===v.at&&p.due===v.t+1)?'이 배에 오를 마지막 1시간이에요':'배에 오를 수 있어요'):'승선 시간이 모자라요'):
          idx?'무엇을 선택할까요?':'배에 올라야 점수를 얻어요'));
      if(news)panel.append(el('p',bulletin(v,news),'seaAlert'));
      const nearby=routes(v).filter((_,i)=>other(v.known_edges[i],v.at));
      for(const line of nearby.filter(l=>/폐쇄|불가|부족/.test(l)))panel.append(el('p',line,'seaAlert'));
      if(isLive) {
        if(r.mode==='ai')aiControls(v);
        else direct(v);
        if(origin&&profile!==8&&s.d>r.after)panel.append(btn('상황 반응 봇에게 남은 수 맡기기',autoBranch));
        if(origin)panel.append(btn('분기 그만하기',()=>load(origin,returnView)));
        else panel.append(btn('중단 · 기록 보기',()=>guard(()=>{run=persist(note(run,'pause'));showDemo(({8:0,25:3,50:4})[profile]);$('seaHistory').click()})));
      } else {
        panel.append(el('p',idx?'확인한 길 '+v.known_edges.length+'개 · 물건은 한 번만 주워요.':profile===8?'모든 길이 보여요. 세 번째 행동 직후 물길 하나가 닫혀요.':'안개 속 길은 가까이 가야 보여요. 항구에 도착해도 승선에 한 시간이 필요해요.'));
        if(seenEnd&&!origin)panel.append(btn('여기서 다른 선택',()=>retry(idx),'strong'));
        if(v.legal.length>1&&!seenEnd) {
          panel.append(el('p','나라면? · 경기에는 영향이 없어요.'));
          for(const a of v.legal.slice(0,2))panel.append(btn((prediction===idx+a.id?'✓ ':'')+label(v,a.id),()=>{prediction=idx+a.id;render()}));
        }
      }
    }
    const deadlines=v.ports.filter(p=>v.known_edges.some(e=>other(e,v.at)===p.at&&v.legal.some(l=>l.id==='MOVE_'+p.at&&l.cost+v.t+1>p.due)));
    if(isLive&&deadlines.length)panel.prepend(el('p',deadlines.map(p=>p.name).join(', ')+'에 도착해도 승선할 1시간이 모자라요.','seaAlert'));
    if(!isLive)replayControls(v);
    else deck.replaceChildren(el('b','결정 '+(s.d+1)+' · '+v.t+'시 / '+run.w.limit+'시'),
      el('p',profile===8?'세 번째 행동 직후 J–B 또는 J–C가 닫혀요. 지도는 살펴보기 전용이에요.':'지도는 살펴보기 전용이에요. 이동은 출발 때의 비용을 써요. 정찰은 두 걸음 안을 살피며 새 정보가 없을 수도 있어요.'));
    if(origin||twin){
      const otherRun=origin??twin;
      $('seaPair').replaceChildren(...[run,otherRun].map((a,k)=>{
        const box=el('div'),f=a.frames[origin&&k||end.score!==null?a.s.d:Math.min(idx,a.s.d)];
        box.append(el('b',origin?k?'원경기':'가상 분기 · '+(a.record.mode==='bot'?'직접 → 상황 반응 봇':'직접'):k?'두 번째 항해':'첫 번째 항해'),el('p',compare(a,origin&&k||end.score!==null?a.s.d:idx)),
          el('p',f.d?label(observe(a.w,f),f.actions.at(-1)):'출발'));
        const atTime=observe(a.w,f);
        const change=atTime.observed_events.at(-1);
        if(change)box.append(el('p',bulletin(atTime,change),'seaAlert'));
        return box;
      }));
    }
    $('seaPair').hidden=!origin&&!twin;
    if(!origin&&!twin)$('seaPair').replaceChildren();
    const timeline=el('div','','seaTimeline');
    const deadlinesRow=el('div','','seaLine');
    for(const p of v.ports){
      const badge=el('span','⚑ '+p.name+' '+p.due+'시 마감');
      badge.dataset.due=p.due;deadlinesRow.append(badge);
    }
    for(const f of run.frames.slice(1,idx+1)){
      const turn=btn(f.t+'시 '+label(v,f.actions.at(-1)),()=>jump(f.d));
      const markers=v.observed_events.filter(e=>e.time>run.frames[f.d-1].t&&e.time<=f.t);
      function marker(e) {
        const b=btn((e.mid?'이동 중 ':'')+e.time+'시 '+({alert:'◷ 예보',hit:'◆ 발생',clear:'✓ 해제',expire:'✓ 복구'})[e.type],()=>jump(f.d));
        b.dataset.event=e.time;b.title=bulletin(v,e);timeline.append(b);
      }
      markers.filter(e=>e.mid).forEach(marker);
      timeline.append(turn);
      markers.filter(e=>!e.mid).forEach(marker);
    }
    if(isLive)for(const b of timeline.children)b.disabled=true;
    const notes=v.observed_events.map(e=>el('p',bulletin(v,e)));
    events.replaceChildren(el('b','항해 기록 · 행동과 방송'),deadlinesRow,timeline,...notes,
      info('길과 보물 목록 · '+v.known_nodes.length+'곳 확인',...routes(v).map(t=>el('p',t)),...v.known_nodes.map(n=>{
        const item=v.known_items.find(i=>i.at===n.id);
        return el('p',zone(n.zone)+' '+n.id+' · '+(!n.checked?'미확인':item?item.name+' '+item.id+' / '+item.weight+'칸 '+money(item.value)+' '+({bag:'소지',lost:'소실',here:'남음'})[item.status]:'없음'));
      })),btn('개인 복구 저장 · 결말 포함',()=>backup(r)));
    paint();
    if(focusId&&$(focusId))$(focusId).focus({preventScroll:true});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('resize',()=>{if(active())paint()});
  document.addEventListener('keydown',e=>{
    if(!active()||modal.open||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('textarea,input,select,summary,a'))return;
    if(e.repeat){if(['Enter',' '].includes(e.key))e.preventDefault();return}
    if(ongoing()){
      if(/^[1-9]$/.test(e.key))panel.querySelectorAll('[data-action]')[Number(e.key)-1]?.click();
    }else if(e.key==='ArrowRight'||e.key==='ArrowLeft')jump(idx+(e.key==='ArrowRight'?1:-1));
  });
}
