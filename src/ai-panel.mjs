import {createRun,desk,request,promptText,division,currentEvents,restoreRun,checkSize} from './relay.mjs';

const $=id=>document.getElementById(id);
const set=(id,text)=>$(id).textContent=text;
const storageKey='arena.relay.pier-01.v1';
const verify=row=>restoreRun(JSON.stringify(row));
let memory=[],volatile=false;
function history(){
  if(volatile) return memory;
  let raw;
  try {raw=localStorage.getItem(storageKey)} catch {volatile=true;return memory}
  if(!raw) return [];
  if(raw.length>2621440) throw Error('기록 크기 초과');
  const list=JSON.parse(raw);
  if(!Array.isArray(list)||list.length>10) throw Error('기록 형식 오류');
  return list.map(verify);
}
function persist(row,previous){
  const rows=history();
  const id=row.game.run_id;
  const current=rows.find(r=>r.game.run_id===id);
  if(JSON.stringify(current)!==JSON.stringify(previous))
    throw Error('다른 창에서 기록이 바뀌었어요. 새로고침 후 내 AI에서 이어가세요.');
  const finished=rows.filter(r=>r.game.run_id!==id && r.game.end.score!==null);
  const pending=rows.filter(r=>r.game.run_id!==id && r.game.end.score===null);
  if(pending.length>=10) throw Error('중단한 경기부터 마쳐 주세요.');
  memory=[row,...pending,...finished].slice(0,10);
  try { if(!volatile) localStorage.setItem(storageKey,JSON.stringify(memory)) }
  catch {volatile=true}
}

export function aiPanel({getCat,stop,enter,exit,actionName}){
  const owner=Symbol();
  let channel,preview,revision=0;
  function feedback(message,bad=false) {
    set('aiFeedback',message);
    $('aiFeedback').classList.toggle('red',bad);
  }
  function clearPreview(){
    preview=null;
    $('accept').disabled=true;
    revision++;
  }
  function clearInput(){
    clearPreview();
    $('answer').value='';
    $('replyFile').value='';
    $('manualCopy').hidden=true;
    $('override').hidden=true;
    $('alternatives').replaceChildren();
  }
  function update(row){
    const live=row.game.end.score===null;
    set('division',division(row));
    set('pilot','사용자 입력 · '+row.model+' / 추론 '+row.effort);
    const changes=row.events.filter(e=>e.type==='human').map(e=>e.at+1);
    const summary=['수정 요청 '+row.events.filter(e=>e.type==='retry').length+'회',
      '인계 시도 '+row.events.filter(e=>e.type==='handoff').length+'회'];
    if(changes.length) summary.push('사람 선택 '+changes.join(', ')+'수');
    if(volatile) summary.push('저장 불가 · 이 창에서만 유지');
    set('proof',(live?'수동 전달':'✓ 행동 재현 확인')+' · '+summary.join(' · '));
    if(live){
      const input=request(row);
      set('allowed',(input.t+1)+'수 허용 · '+input.legal.join('  '));
      $('retryTurn').disabled=currentEvents(row).some(e=>e.type==='retry');
    }
  }
  function render(row,startAt){
    clearInput();
    update(row);
    feedback('관찰을 복사해 채팅에 붙여넣으세요. 답은 확인 후에만 적용돼요.');
    enter(row.game,startAt);
  }
  function connect(row,resume){
    let previous=row;
    channel=desk(row,owner,next=>{persist(next,previous);previous=next});
    if(resume) channel.note(owner,'resume');
    $('aiSetup').close();
    const saved=channel.snapshot();
    render(saved,saved.game.end.score===null?saved.game.actions.length:0);
  }
  $('aiMenu').onclick=()=>{
    stop();
    $('aiList').replaceChildren();
    set('setupMessage','');
    $('launchAI').disabled=false;
    try {
      for(const row of history()){
        const b=document.createElement('button');
        const {game}=row;
        const pending=game.end.score===null;
        b.textContent=(pending?'이어하기':'다시 보기')+' · '+row.model+' / '+row.effort+' · '+game.nickname+
          ' · '+game.actions.length+'수 · '+(pending?'미완료':game.end.score.toLocaleString('ko-KR')+'점')+' · '+division(row);
        b.onclick=()=>{
          try {connect(row,pending)}
          catch(e){set('setupMessage',e.message)}
        };
        $('aiList').append(b);
      }
    } catch {
      $('launchAI').disabled=true;
      set('setupMessage','저장한 AI 기록이 손상되어 열지 못했어요. 기존 기록은 그대로 두었어요.');
    }
    $('aiSetup').showModal();
  };
  $('newAI').onsubmit=e=>{
    e.preventDefault();
    try{
      const row=createRun(getCat(),$('model').value.trim(),$('effort').value.trim());
      persist(row,undefined);
      connect(row,false);
    }catch(err){set('setupMessage',err.message)}
  };

  async function copy(retry){
    clearPreview();
    const version=revision;
    try {
      if(retry) channel.note(owner,'retry');
      const row=channel.snapshot();
      update(row);
      const text=promptText(row,retry);
      try {
        await navigator.clipboard.writeText(text);
        if(version===revision) feedback('복사했어요. 채팅에 붙여넣고 답을 옮기세요.');
      } catch {
        if(version!==revision) return;
        $('manualCopy').hidden=false;
        const box=$('manualCopy').querySelector('textarea');
        box.value=text;
        box.select();
        feedback('자동 복사가 막혀 있어요. 선택된 내용을 직접 복사하세요.');
      }
    }catch(err){feedback(err.message,true)}
  }
  $('copyTurn').onclick=()=>copy(false);
  $('retryTurn').onclick=()=>copy(true);
  function reject(err){
    clearPreview();
    if(err.code) {
      try { channel.note(owner,'reject',err.code) }
      catch {feedback('저장 상태가 달라졌어요. 다시 열어 주세요.',true);return}
    }
    feedback(err.message,true);
  }
  function inspect(text,file=false,human=false){
    clearPreview();
    try{
      const msg=channel.preview(owner,text,file);
      preview={msg,source:human?'human':'relay'};
      feedback((human?'사람이 선택 · ':'AI 답 · ')+actionName(msg.action)+' ('+msg.action+') · 맞으면 확정하세요.');
      $('accept').disabled=false;
    } catch(err){reject(err)}
  }
  $('answer').oninput=()=>{
    clearPreview();
    $('replyFile').value='';
    feedback('답 확인을 눌러 이번 수의 행동인지 확인하세요.');
  };
  $('checkAnswer').onclick=()=>inspect($('answer').value);
  $('accept').onclick=()=>{
    if(!preview) return;
    try {
      const {msg,source}=preview;
      clearPreview();
      const receipt=channel.submit(owner,msg,source);
      render(channel.snapshot(),receipt.t);
    }catch(e){feedback(e.message,true)}
  };
  $('pauseAI').onclick=()=>{
    try{
      channel.note(owner,'pause');
      clearInput();
      exit();
    } catch(err){feedback(err.message,true)}
  };
  $('handoff').onclick=()=>{
    clearInput();
    try{
      channel.note(owner,'handoff');
      const row=channel.snapshot();
      update(row);
      $('override').hidden=false;
      for(const action of request(row).legal) {
        const b=document.createElement('button');
        b.textContent=actionName(action);
        b.onclick=()=>{ $('answer').value='';inspect(action,false,true) };
        $('alternatives').append(b);
      }
    }catch(err){feedback(err.message,true)}
  };
  $('downloadTurn').onclick=()=>{
    const data=request(channel.snapshot());
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
    link.download='turn-'+data.decision_id+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  $('replyFile').onchange=async()=>{
    const file=$('replyFile').files[0];
    clearInput();
    if(!file) return;
    const version=revision;
    try {checkSize(file.size)} catch(err){reject(err);return}
    try {
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(version===revision) inspect(text,true);
    } catch {if(version===revision) feedback('UTF-8 JSON 파일을 골라 주세요.',true)}
  };
  return {
    byTurn(i){
      const e=channel.snapshot().events.find(e=>e.at===i-1&&(e.type==='relay'||e.type==='human'));
      return e?.type==='human'?'사람 선택':'AI 전달';
    }
  };
}
