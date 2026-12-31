import roster from '../fixtures/roster.json' with {type:'json'};
import {R01,randomCourse,options,moves,surfaces,tactics,passes} from './sprint.mjs';
import {enter,commit,pauseRace,restoreRace,library,requestRace,submitRace,parseRace,reject,forkRace} from './sprint-log.mjs';
import {demos,strategies,watch} from './sprint-watch.mjs';
import {lineup,track} from './sprint-track.mjs';

const $=id=>document.getElementById(id);
const modes={direct:'자유 경기',guide:'첫 경기 R01',ai:'내 AI',branch:'가상 분기',retry:'같은 코스',demo:'시범 R01',bot:'전략 관전'};
const tips=['평지에서 P로 8m 달리며 체력 4를 남겨 보세요.','진흙에서는 P와 D가 모두 7m예요. C로 체력을 채워 볼까요?',
  '다음은 뒷바람이에요. P를 고른 뒤 체력 3이 남는지 보세요.','뒷바람에서 D는 15m예요. 체력 3이 필요해요.',
  '마지막도 뒷바람이에요. C를 쓰면 체력이 얼마나 남을까요?','마지막 구간이에요. 남은 체력은 점수에 더하지 않아요.'];
const codeText={format:'C, P, D 중 한 글자 또는 요청에 맞는 JSON을 사용하세요.',session:'다른 경기 또는 지난 결정이에요.',illegal:'체력이 부족해요.'};
function el(tag,text='',cls=''){
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
}
function btn(text,on,cls=''){
  const b=el('button',text,cls);b.type='button';b.onclick=on;return b;
}
function select(label,items,value){
  const x=el('select');x.setAttribute('aria-label',label);
  for(const [key,name] of items)x.add(new Option(name,key));
  x.value=value;return x;
}
function details(title,...body){
  const d=el('details');d.append(el('summary',title),...body);return d;
}
function download(file,data){
  const a=el('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.href=url;a.download=file+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function upload(label,limit,accept,error){
  const f=el('input');f.type='file';f.accept='.json';f.setAttribute('aria-label',label);
  let version=0;
  function invalidate(){version++}
  f.onchange=async()=>{
    const file=f.files[0];f.value='';
    if(!file)return;
    f.onread?.();
    const k=++version;
    try{
      if(file.size>limit)throw Error('파일 크기 초과');
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(k===version&&f.isConnected)accept(raw);
    }catch(e){if(k===version&&f.isConnected)error(e)}
  };
  f.invalidate=invalidate;return f;
}
function caption(r){
  const player=roster.cats.find(c=>c.id===r.cat);
  return [modes[r.kind],player.name,r.label,r.end?r.end.rank+'위 '+r.end.meters+'m':r.steps.length+'/6 진행 중'].filter(Boolean).join(' · ');
}
export function installSprint({getCat,live,stop}){
  const root=$('race'),main=document.querySelector('main.wrap'),header=document.querySelector('header');
  const side=$('rSide'),dialog=$('raceDialog'),story=$('rStory'),notes=$('rNotes');
  const field=track($('rTrack')),seek=$('rSeek'),speed=$('rSpeed'),still=$('rStill');
  let db,cat,game=null,people,pos=0,seen=false,parent=null,auto=false,hand=false;
  let anim=null,frame,timer,lastTap=-Infinity,revision=0,ratify=null;
  const active=()=>!root.hidden;
  const ongoing=()=>game&&!game.record.end;
  const tell=t=>$('rMsg').textContent=t;
  function guard(fn){
    try{return fn()}catch(e){tell(e.message);return null}
  }
  function save(a){
    const next=db.save(a);$('rWarning').textContent=db.warning;return next;
  }
  function title(){
    $('rPlay').textContent=auto?'정지':pos===6?'다시 재생':'재생';
  }
  function halt(reset=true){
    auto=false;clearTimeout(timer);cancelAnimationFrame(frame);
    if(reset)anim=null;
    $('rTrack').style.setProperty('--run-state','paused');
    title();
  }
  function interrupt(){
    // A direct final decision is already committed even before its animation finishes.
    if(anim&&$('rControls').hidden)jump(game.record.steps.length);
    else halt(false);
  }
  function close(){dialog.close();dialog.replaceChildren()}
  function modal(t,...body){
    interrupt();
    const h=el('div','','rFlex');
    h.append(el('h2',t),btn('닫기',close));
    dialog.replaceChildren(h,...body);dialog.showModal();
  }
  function open(a=null,at=0,original=null){
    halt();close();tell('');revision++;hand=false;parent=original;seen=false;ratify=null;
    game=a;pos=at;lastTap=-Infinity;
    people=lineup(a?.record.cat??cat);
    field.prepare(people[0].id);render();window.scrollTo(0,0);
  }
  function leave(exit=false){
    if(ongoing())game=save(pauseRace(game,true));
    open();
    if(exit){
      root.hidden=true;main.hidden=false;header.hidden=false;
      document.title='보물섬 대탈출 · HackNyang Arena';$('toSprint').focus();
    }
  }
  $('toSprint').onclick=()=>{
    if(live())return;
    stop();main.hidden=header.hidden=true;root.hidden=false;
    document.title='막판 질주 · HackNyang Arena';
    let storage;try{storage=localStorage}catch{}
    db=library(storage);cat=getCat().id;still.checked=$('motion').checked;
    open();
  };
  $('rExit').onclick=()=>guard(()=>leave(true));
  $('rLobby').onclick=()=>guard(()=>leave());
  $('rHelp').onclick=()=>modal('가장 멀리 달리면 우승!',
    el('p','여섯 기수가 같은 노면에서 동시에 선택해요. 체력 5로 출발해 최대 6까지 채워요. 여섯 구간 누적 거리로만 순위를 정해요. 같은 거리는 공동 순위예요.'),
    el('p','지금 노면과 바로 다음 예보만 공개해요. 자유 코스는 평지·뒷바람 각 2번, 진흙·오르막 각 1번을 섞어요.'),
    el('p','아끼기 C +2 · 달리기 P −1 · 전력 질주 D −3'),
    ...Object.entries(surfaces).map(([s,name])=>el('p',name+' · '+options(s,6).map(a=>a.id+' '+a.meters+'m').join(' / '))),
    el('p','말의 코가 거리 눈금을 가리켜요. −숫자는 선두와의 차이, ▲와 ▼는 직전 구간 대비 순위 변화예요. 결승 깃발은 여섯 구간 최장 거리에 서요.'),
    el('p','C·P·D 또는 1·2·3으로 선택해요. 관전은 ← → 한 구간, 스페이스로 재생·정지해요.'));
  $('rHistory').onclick=()=>{
    const status=el('p');status.role='status';
    const resume=a=>{
      if(a.record.paused)a=save(pauseRace(a,false));
      open(a,a.record.end?0:a.record.steps.length);
    };
    const file=upload('개인 경마 기록',16384,raw=>{
      if(!dialog.open)return;
      const a=restoreRace(raw),old=db.rows.find(r=>r.id===a.record.id);
      if(old&&JSON.stringify(old)!==raw)throw Error('같은 경기의 다른 기록이 있어 원본을 유지했어요.');
      if(!old)save(a);
      resume(a);
    },e=>status.textContent=e.message);
    modal('경주 일지 · 복구',el('p','미완료 우선 20판까지 이 브라우저에 남겨요. 개인 파일에는 전체 코스가 있어요. 참가 요청으로 보내지 마세요.'),file,status,
      ...db.rows.map(r=>btn(caption(r),()=>{try{resume(restoreRace(JSON.stringify(r)))}catch(e){status.textContent=e.message}},'rWide')));
  };
  function start(kind,course,label='',who=cat){open(save(enter({cat:who,course,kind,label})))}
  function aiStart(){
    const input=el('input'),msg=el('p');input.maxLength=48;input.placeholder='모델 이름 · 선택 사항';input.setAttribute('aria-label','모델 이름');
    modal('내 AI · 수동 참가',el('p','무작위 코스에서 여섯 번 선택해요. 관찰을 복사하거나 파일로 교환하세요. 자동 호출은 없어요. 외부 서비스 이용 조건은 별도예요.'),
      el('p','이름은 사용자 신고예요. 키나 개인 정보는 입력하지 마세요.'),input,msg,
      btn('내 AI로 출전',()=>{try{start('ai',randomCourse(),input.value.trim()||'미확인')}catch(e){msg.textContent=e.message}},'rPrimary rWide'));
  }
  function lobby(){
    const pick=select('경마 출전 냥이',roster.cats.map(c=>[c.id,c.name]),cat);
    pick.onchange=()=>{cat=pick.value;people=lineup(cat);field.prepare(cat)};
    const guide=btn('첫 경기 배우기 · R01',()=>guard(()=>start('guide',R01)),'rPrimary rWide');
    guide.id='rGuide';
    const free=btn('자유 경기 · 무작위 코스',()=>guard(()=>start('direct',randomCourse())),'rWide');
    free.id='rFree';
    const ai=btn('내 AI 참가',aiStart,'rWide');ai.id='rAI';
    const choose=select('시범 경기',demos.map(([name],i)=>[i,name]),0);
    const tactic=select('관전할 전략',strategies.map((name,i)=>[i,name]),5);
    const observe=btn('시범 관전',()=>{open(watch(cat,+choose.value));toggle()},'rGold');
    observe.id='rDemo';
    const bots=btn('전략 관전',()=>{open(watch(cat,+tactic.value,true,randomCourse()));toggle()});
    bots.id='rBot';
    const pair=(a,b)=>{const d=el('div','','rFlex');d.append(a,b);return d};
    side.append(el('h2','어느 구간에서 힘을 쓸까요?'),el('p','6번 선택해 가장 멀리 달리세요. 진흙에서 아낀 체력을 뒷바람에 쓸 수 있어요.'),
      pair(el('b','출전 냥이'),pick),guide,free,ai,el('b','먼저 한 판 볼까요?'),pair(choose,observe),pair(tactic,bots));
  }
  function jump(i){
    halt();pos=Math.max(0,Math.min(i,game.record.steps.length));render();
  }
  function schedule(){
    if(auto&&pos<6)timer=setTimeout(()=>animate(pos+1),1000/Number(speed.value));
  }
  function tick(time){
    if(!anim)return;
    const x=anim;
    x.value+=Math.max(0,time-x.last)*Number(speed.value)/920;x.last=time;
    if(x.value>=1){
      pos=x.to;anim=null;
      if(pos===6)halt();
      render();schedule();return;
    }
    field.paint(game.race.frames[x.to],game.race.frames[x.to-1],x.value);
    frame=requestAnimationFrame(tick);
  }
  function animate(to){
    if(still.checked){pos=to;if(pos===6)halt();render();schedule();return}
    anim={to,value:0,last:performance.now()};
    $('rTrack').style.setProperty('--run-state','running');
    story.replaceChildren(el('b',to+'구간 · '+surfaces[game.race.course[to-1]]+' 달리는 중'));
    side.querySelectorAll('button,input,textarea').forEach(b=>b.disabled=true);
    frame=requestAnimationFrame(tick);
  }
  function toggle(){
    if(ongoing()||!game)return;
    if(auto){halt(false);return}
    if(pos===6)jump(0);
    auto=true;title();
    if(anim){
      anim.last=performance.now();$('rTrack').style.setProperty('--run-state','running');
      frame=requestAnimationFrame(tick);
    }else animate(pos+1);
  }
  $('rPlay').onclick=toggle;
  $('rNext').onclick=()=>jump(pos+1);
  $('rPrev').onclick=()=>jump(pos-1);
  $('rFirst').onclick=()=>jump(0);
  seek.oninput=()=>jump(+seek.value);
  speed.onchange=()=>{if(auto&&!anim){clearTimeout(timer);schedule()}};
  still.onchange=()=>{if(still.checked&&anim)jump(anim.to)};
  document.addEventListener('visibilitychange',()=>{if(active()&&document.hidden&&game)interrupt()});
  document.addEventListener('keydown',e=>{
    if(!active()||!game||anim&&$('rControls').hidden||dialog.open||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,textarea,summary,a'))return;
    if(e.repeat){if(['Enter',' '].includes(e.key))e.preventDefault();return}
    if(ongoing()){
      const k=e.key.toUpperCase(),id=/^[123]$/.test(k)?'CPD'[Number(k)-1]:k;
      if(/^[CPD]$/.test(id))side.querySelector('[data-move="'+id+'"]')?.click();
    }else if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();jump(pos+(e.key==='ArrowRight'?1:-1))}
    else if(e.key===' '&&!e.target.closest('button')){e.preventDefault();toggle()}
  });

  function advance(next){
    save(next);game=next;hand=false;revision++;ratify=null;tell('');
    animate(pos+1);
  }
  function choices(){
    const {race,record:r}=game,energy=race.frames[pos][0].e,road=r.course[pos],next=r.course[pos+1],v=revision;
    const group=el('div');
    for(const [j,a] of options(road,energy).entries()){
      const b=btn('',()=>{
        if(v!==revision||anim||performance.now()-lastTap<290)return;
        lastTap=performance.now();
        guard(()=>advance(commit(game,a.id,hand?'human':r.kind)));
      },'rMove');
      b.dataset.move=a.id;b.disabled=a.after===null;
      const left=el('span'),right=el('span');
      const cost=a.id==='C'?'+2 · 최대 6':'−'+a.need;
      left.append(el('b',(j+1)+' '+moves[a.id]+' '+a.id),el('small','체력 '+cost));
      right.append(el('b',a.meters+'m · '+(b.disabled?'불가':'체력 '+energy+' → '+a.after)),
        el('small',b.disabled?'체력 '+(a.need-energy)+' 부족':!next?'결승 도착':a.after>=3?'다음 질주 '+options(next,6)[2].meters+'m 가능':a.after?'다음은 C 또는 P':'다음은 C만 가능'));
      b.append(left,right);group.append(b);
    }
    side.append(group);
  }
  function aiTurn(){
    const q=requestRace(game),r=game.record,stage=revision;
    if(hand){
      side.append(el('p','사람 개입으로 기록돼요. 이번 한 구간만 직접 고르세요.'),btn('AI 입력으로 돌아가기',()=>{hand=false;render()}));
      choices();return;
    }
    const msg=el('p'),box=el('input'),fallback=el('textarea');
    msg.role='status';box.placeholder='C, P, D 중 한 글자';box.maxLength=2048;box.setAttribute('aria-label','경마 AI 답');
    fallback.hidden=true;fallback.readOnly=true;fallback.setAttribute('aria-label','직접 복사할 경마 관찰');
    const valid=()=>box.isConnected&&stage===revision&&!anim&&active();
    const approve=btn('확정',()=>{
      if(valid()&&ratify)guard(()=>advance(submitRace(game,ratify).run));
    },'rPrimary');
    function reset(){
      ratify=null;approve.disabled=true;msg.textContent='';file.invalidate();
    }
    function check(raw,chat){
      if(!valid())return;
      reset();
      try{
        ratify=parseRace(raw,q,chat);
        const a=q.legal.find(l=>l.id===ratify.action);
        msg.textContent=q.decision_id+' · '+moves[a.id]+' '+a.meters+'m · 남는 체력 '+a.after;
        approve.disabled=false;
      }catch(e){
        guard(()=>{game=save(reject(game,codeText[e.message]?e.message:'format'));render()});
      }
    }
    const file=upload('경마 응답 파일',2048,raw=>check(raw,false),()=>check('',false));
    file.onread=()=>{box.value='';reset()};
    box.oninput=reset;reset();
    const prompt=(r.errors.length?'이전 답을 수정하세요. ':'')+'6구간 누적 거리가 목표입니다. legal에서 id 하나만 답하세요.\n'+JSON.stringify(q);
    const copy=btn(r.errors.length?'수정 요청 복사':'관찰 복사',async()=>{
      reset();
      try{await navigator.clipboard.writeText(prompt);if(valid()&&!ratify)msg.textContent='관찰을 복사했어요.'}
      catch{if(valid()){fallback.hidden=false;fallback.value=prompt;fallback.focus();fallback.select()}}
    });
    const test=btn('답 확인',()=>check(box.value,true));
    const error=r.errors.length>=2?'두 번 거절됐어요. 중단하거나 직접 선택하세요.':codeText[r.errors[0]];
    side.append(el('small',r.label+' · 사용자 신고 · '+q.decision_id),el('p',q.legal.map(a=>a.id+' '+a.meters+'m').join(' / ')));
    if(error)side.append(el('p',error,'rTip'));
    if(r.errors.length>=2)box.disabled=test.disabled=copy.disabled=file.disabled=true;
    side.append(copy,fallback,box,test,approve,msg,btn('사람이 선택',()=>{hand=true;ratify=null;render()}),
      details('참가용 JSON 교환',btn('요청 저장',()=>download('sprint-turn-'+q.decision_id,q)),file));
  }
  function timing(){
    const t=$('rTiming'),road=game?.record.course??R01;
    const stage=pos===6?'결승':(pos+1)+'구간 · '+surfaces[road[pos]];
    const chips=el('div','','rRoads');
    for(let j=0;j<6;j++){
      const known=j<=pos+1;
      chips.append(el('span',(j+1)+' '+(known?surfaces[road[j]]:'?'),j===pos?'rActive':known?'':'fog'));
    }
    t.replaceChildren(el('b',stage,'rNow'),el('span',pos<5?'다음 '+surfaces[road[pos+1]]:pos===5?'마지막 구간':'6구간 완료'),
      el('span','남은 '+(6-pos)+'구간'),chips);
    $('rTrack').dataset.ground=road[Math.min(5,pos)];
  }
  function commentary(){
    const {frames}=game.race,rows=frames[pos],prev=frames[Math.max(0,pos-1)],me=rows[0];
    const name=i=>people[i].name;
    if(!pos){
      story.replaceChildren(el('b','출발선 · 체력 5 / 6'),el('p','동시에 선택해요. 같은 거리는 공동 순위예요.'));return;
    }
    const leader=Math.max(...rows.map(r=>r.m));
    const road=game.record.course[pos-1],gap=leader-me.m;
    const result=pos===6?game.record.end:null;
    const winners=rows.flatMap((r,i)=>r.rank===1?[i]:[]);
    const title=result?(winners.length>1?'공동 우승':result.comeback?'막판 역전 우승':'단독 우승')+' · '+winners.map(name).join(' · ')+' '+leader+'m':
      pos+'구간 '+surfaces[road]+' · '+name(0)+' '+moves[me.move]+' +'+me.gain+'m · '+(gap?'선두와 '+gap+'m 차이':'현재 선두');
    const changed=passes(prev,rows,0);
    const actor=changed.length?0:winners.find(i=>passes(prev,rows,i).length)??rows.findIndex((r,i)=>passes(prev,rows,i).length);
    let text;
    if(actor>=0){
      const other=passes(prev,rows,actor)[0];
      text=name(actor)+'의 '+moves[rows[actor].move]+' '+rows[actor].gain+'m, '+name(other)+'의 '+moves[rows[other].move]+' '+rows[other].gain+'m. '+
        (prev[other].m-prev[actor].m)+'m 뒤에서 '+(rows[actor].m-rows[other].m)+'m 앞으로 추월!';
    }else text=name(0)+' · '+prev[0].m+' → '+me.m+'m, 체력 '+prev[0].e+' → '+me.e+'. '+(winners.length>1?'선두 '+winners.length+'명이 나란히 달려요.':name(winners[0])+' 선두.');
    if(road==='M'&&me.move==='D')text+=' 진흙에서는 P도 7m예요. 체력을 2 더 썼어요.';
    if(!me.e&&!result)text+=' 체력이 없어 다음엔 아껴야 해요.';
    if(result&&result.comeback&&result.winners[0]===0){
      text='5구간 '+prev[0].m+'m, 선두 '+Math.max(...prev.map(x=>x.m))+'m. '+surfaces[road]+'에서 '+moves[me.move]+'로 '+me.gain+'m 더 달려 2위보다 '+(me.m-Math.max(...rows.slice(1).map(x=>x.m)))+'m 앞섰어요.';
    }
    story.replaceChildren(el('b',title),el('p',text));
  }
  function showNotes(){
    const r=game.record,steps=el('div');steps.id='rSteps';
    for(let i=0;i<pos;i++){
      const s=r.steps[i],b=btn(s.leg+' '+surfaces[r.course[i]]+' · '+s.move+' +'+s.rows[0].gain+'m',()=>jump(i+1));
      b.disabled=!!ongoing();steps.append(b);
    }
    const list=el('div');
    for(const s of r.steps.slice(0,pos)){
      list.append(el('b',s.leg+'구간 · '+surfaces[r.course[s.leg-1]]),
        el('p',s.rows.map((row,i)=>people[i].name+' '+row.move+' +'+row.gain+'m ('+row.m+'m · '+row.rank+'위 · 체력 '+row.e+')').join(' / ')));
    }
    notes.replaceChildren(el('b','구간 기록 · '+pos+' / 6'),steps,
      details('여섯 기수의 공개 선택',list),
      btn('개인 기록 저장 · 전체 코스 포함',()=>download('sprint-private-'+r.id,r)));
  }
  function branchAt(i){
    const original=game;
    guard(()=>open(save(forkRace(original,i)),i,original));
  }
  function playback(){
    const r=game.record,me=game.race.frames[pos][0];
    const close=pos===6;
    const kind=modes[r.kind];
    side.append(el('small',kind+' '+r.label),el('h2',people[0].name+' · '+me.rank+'위 · '+me.m+'m'));
    if(close){
      seen=true;
      const runner=r.steps.map(s=>s.move).join('');
      side.append(el('p',runner+' · 남은 체력 '+me.e),el('p','거리 동점은 공동 순위예요.','rTip'));
      if(r.kind==='ai')side.append(el('p',r.steps.some(s=>s.source==='human')?'사람 개입 · 사용자 신고':'AI만 참여 · 사용자 신고'));
      side.append(btn('마지막 선택 바꾸기',()=>branchAt(5),'rPrimary'),
        btn('같은 코스 다시 달리기',()=>guard(()=>start('retry',r.course,'',r.cat))));
    }else{
      side.append(el('p',pos?'직전 선택 · '+moves[me.move]+' +'+me.gain+'m':'시작하면 동시에 달려요. 시계와 체력은 선택한 구간에서만 바뀌어요.'));
      if(seen)side.append(btn('여기서 다른 선택',()=>branchAt(pos),'rPrimary'));
    }
    if(parent)side.append(el('p','원경기 '+parent.record.end.rank+'위 · '+parent.record.end.meters+'m'),
      btn('원경기로 복귀',()=>open(parent,6)));
    if(r.kind==='branch'&&!parent){
      const original=db.rows.find(s=>s.id===r.parent);
      if(original?.end&&original.course===r.course)side.append(btn('원경기 보기',()=>open(restoreRace(JSON.stringify(original)),6)));
    }
    side.append(details('다섯 CPU는 어떻게 달릴까요?',...tactics.map((t,i)=>el('p',people[i+1].name+' · '+t+' · '+
      ['가능하면 D, 아니면 C','가능하면 P, 아니면 C','뒷바람 D 우선, 체력 3 이하 C, 나머지 P','전반 P, 후반 D, 부족하면 C','뒷바람 D 우선, 다음이 뒷바람이고 체력 3 미만이면 C, 나머지 P 또는 C'][i]))));
  }
  function render(){
    const ongoingNow=ongoing();
    $('rHistory').disabled=!!ongoingNow;$('rLobby').hidden=!game;
    $('rLobby').textContent=ongoingNow?'중단 · 준비로':'경기 준비';
    $('rWarning').textContent=db.warning;
    $('rControls').hidden=!game||!!ongoingNow;notes.hidden=!game;
    side.replaceChildren();notes.replaceChildren();timing();
    if(!game){
      field.paint(people.map(()=>({m:0,e:5,gain:0})));
      story.replaceChildren(el('b','출발 준비 · 첫 코스 R01'),el('p','기수의 외형은 기록에 영향을 주지 않아요. 자유 경기와 AI는 같은 여섯 노면을 새 순서로 달려요.'));
      lobby();return;
    }
    const {race,record:r}=game;
    field.paint(race.frames[pos],race.frames[Math.max(0,pos-1)],1,pos===6);
    commentary();showNotes();seek.value=pos;seek.setAttribute('aria-valuetext',pos+'구간 완료');title();
    if(ongoingNow){
      const me=race.frames[pos][0];
      side.append(el('small',modes[r.kind]+' · '+people[0].name+' · 체력 '+me.e+'/6'),
        el('h2',(pos+1)+'구간 '+surfaces[r.course[pos]]+' · 선택하세요'));
      if(r.kind==='guide')side.append(el('p',tips[pos],'rTip'));
      else if(r.course[pos]==='M')side.append(el('p','진흙은 P와 D가 같은 거리예요.','rTip'));
      if(r.kind==='ai')aiTurn();else choices();
      if(parent)side.append(el('small','원경기 '+parent.record.end.meters+'m · 분기는 따로 보관해요.'));
    }else playback();
  }
}
