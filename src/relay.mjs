import {observe,result,step} from './island.mjs';
import {record,replay} from './replay.mjs';

export const protocol='arena-turn/1';
export const limit=2048;
const objective='12수 안에 P에 도착해 가방의 가치를 최대화하세요. 동점이면 승선 우선, 승선끼리는 적은 수 우선입니다.';
const instructions='한 수에 이웃으로 MOVE, 현재 칸의 보물을 TAKE, 소지품 하나를 DROP합니다. 모두 1수이며 버린 것은 사라집니다. 가방 한도는 5입니다. B는 무게 3 이하로 9수까지 들어가고 10수 행동 뒤에도 B에 있으면 침수됩니다. 12수째 도착도 승선입니다. 승선하지 못하면 0점입니다. scenery는 부정확할 수 있는 게임 속 소문입니다. 외부 도구를 쓰지 마세요.';
const errors={
  AUTH:'이 경기의 입력 권한이 없어요.', SIZE:'답은 UTF-8 2,048바이트까지만 받아요. 잘라내지 말고 행동 하나를 다시 받으세요.',
  EMPTY:'답을 붙여 넣으세요.', FORMAT:'설명, 따옴표, 코드 없이 행동 ID 하나만 받으세요.',
  JSON:'JSON 응답에는 protocol, run_id, decision_id, action 문자열 하나씩만 넣으세요.',
  VERSION:'응답 규격이 달라요. arena-turn/1을 사용하세요.', RUN:'다른 경기의 답이에요. 현재 요청을 복사하세요.',
  STALE:'현재 수의 답이 아니에요. 최신 요청을 복사하세요.', ILLEGAL:'이번에는 할 수 없는 행동이에요. 아래 허용 목록을 확인하세요.',
  CONFLICT:'이미 다른 선택을 확정한 수예요.', CLOSED:'중단했거나 끝난 경기예요.', RETRY:'이 수의 수정 요청을 이미 사용했어요.',
  PROFILE:'모델과 추론 강도는 짧은 이름만 입력하세요. 메일, 키, 경로를 넣지 마세요.',
  CORRUPT:'저장한 경기의 형식이나 행동이 맞지 않아요.'
};
function requireThat(test,code='CORRUPT'){
  if(!test) throw Object.assign(new Error(errors[code]),{code});
}
const label=value=>typeof value==='string' && value===value.trim() &&
  /^[\p{L}\p{N} ._()+:-]{1,60}$/u.test(value) &&
  !/(sk-|ghp_|github_pat_|AKIA|\b(?:\d{1,3}\.){3}\d{1,3}\b)/i.test(value);
const decision=n=>'d'+String(n+1).padStart(2,'0');
const keyOf=row=>({protocol,run_id:row.game.run_id,decision_id:decision(row.game.actions.length)});

export function createRun(cat,model,effort){
  requireThat(label(model)&&label(effort),'PROFILE');
  const game=record({run_id:crypto.randomUUID(),mascot_id:cat.id,nickname:cat.name,controller:'relay'},[],'paused');
  return {protocol,game,model,effort,events:[]};
}
export function request(row){
  const {game}=row;
  requireThat(game.interruption==='paused','CLOSED');
  return {...keyOf(row),objective,instructions,...observe(game.frames.at(-1),game.actions)};
}
export function promptText(row,retry=false) {
  return (retry?'같은 수의 답을 다시 보내 주세요. ':'')+
    '당신은 보물섬 선수입니다. 아래 공개 상태만 보고 지금 legal에 있는 행동 ID 하나만 답하세요. 설명과 코드 블록은 쓰지 마세요.\n'+JSON.stringify(request(row));
}

function validateEnvelope(msg){
  requireThat(msg && Object.keys(msg).length===4 &&
    ['protocol','run_id','decision_id','action'].every(k=>Object.hasOwn(msg,k)&&typeof msg[k]==='string'),'JSON');
  requireThat(msg.protocol===protocol,'VERSION');
  requireThat(/^(MOVE|TAKE|DROP)_[A-Z]$/.test(msg.action),'FORMAT');
}
// 이 규약의 네 필드와 값은 모두 제한된 ASCII 문자열이다. 중첩, 이스케이프, 중복 키는 거부한다.
export function checkSize(bytes){
  requireThat(bytes<=limit,'SIZE');
}
export function parseReply(text,binding){
  requireThat(typeof text==='string' && text.length<=limit && new TextEncoder().encode(text).length<=limit,'SIZE');
  const raw=text.trim();
  requireThat(raw,'EMPTY');
  let msg;
  if(raw.startsWith('{')){
    requireThat(!binding,'FORMAT');
    requireThat(!/[^{}:,\s"a-zA-Z0-9_/-]/.test(raw) && raw.split(':').length===5,'JSON');
    try {msg=JSON.parse(raw)} catch {requireThat(false,'JSON')}
  } else {
    requireThat(binding,'JSON');
    msg={...binding,action:raw};
  }
  validateEnvelope(msg);
  return msg;
}
const eventTypes=['pause','resume','retry','handoff','reject'];
const invalidCodes=['EMPTY','FORMAT','SIZE','JSON','VERSION','RUN','STALE','ILLEGAL','CONFLICT'];
export function division(row){
  return row.events.some(e=>e.type==='human')?'사람 개입':'AI만 참여 (사용자 신고)';
}
export function currentEvents(row) {
  return row.events.filter(e=>e.at===row.game.actions.length);
}

// 전체 기록을 다시 판정한다. 모델 정보와 입력 경로는 자기 신고이며 신원 인증이 아니다.
export function restoreRun(raw){
  requireThat(typeof raw==='string' && raw.length<=262144 && new TextEncoder().encode(raw).length<=262144);
  const row=JSON.parse(raw);
  requireThat(row?.protocol===protocol && Object.keys(row).length===5 && label(row.model)&&label(row.effort));
  const game=replay(JSON.stringify(row.game));
  requireThat(game.controller==='relay' && !game.branch && (!game.interruption||game.interruption==='paused'));
  requireThat(Array.isArray(row.events)&&row.events.length<=256);
  let at=0, retries=0, handoff=false;
  for(const e of row.events){
    requireThat(e?.at===at && Object.keys(e).length===3 && at<12 && game.frames[at] && result(game.frames[at]).status==='playing');
    if(eventTypes.includes(e.type)){
      requireThat(e.type==='reject'?invalidCodes.includes(e.value):e.value===null);
      if(e.type==='retry') requireThat(++retries===1);
      if(e.type==='handoff') handoff=true;
    }else{
      requireThat((e.type==='relay'||(e.type==='human'&&handoff)) && e.value===game.actions[at] && typeof e.value==='string');
      at++; retries=0; handoff=false;
    }
  }
  requireThat(at===game.actions.length);
  return {...row,game};
}

// 소유권은 연결 안에서만 유효하다. 전달하는 JSON에는 권한을 싣지 않는다.
export function desk(initial,owner,save=()=>{}){
  requireThat(typeof owner==='symbol','AUTH');
  let row=restoreRun(JSON.stringify(initial));
  const authorize=actor=>requireThat(actor===owner,'AUTH');
  function receipt(msg) {
    validateEnvelope(msg);
    requireThat(msg.run_id===row.game.run_id,'RUN');
    const index=row.game.actions.findIndex((_,i)=>decision(i)===msg.decision_id);
    if(index!==-1) {
      requireThat(row.game.actions[index]===msg.action,'CONFLICT');
      return {...msg,t:index+1};
    }
    requireThat(row.game.interruption==='paused','CLOSED');
    requireThat(msg.decision_id===keyOf(row).decision_id,'STALE');
    requireThat(request(row).legal.includes(msg.action),'ILLEGAL');
  }
  function commit(type,value,game=row.game) {
    const next={...row,game,events:row.events.concat({at:row.game.actions.length,type,value})};
    const verified=restoreRun(JSON.stringify(next));
    save(structuredClone(verified));
    row=verified;
  }
  return {
    snapshot:()=>structuredClone(row),
    preview(actor,text,file=false){
      authorize(actor);
      const msg=parseReply(text,file?null:keyOf(row));
      if(receipt(msg)) requireThat(false,'STALE');
      return msg;
    },
    note(actor,type,value=null){
      authorize(actor);
      requireThat(row.game.interruption==='paused','CLOSED');
      requireThat(eventTypes.includes(type));
      if(type==='retry') requireThat(!currentEvents(row).some(e=>e.type==='retry'),'RETRY');
      // 12수 모두에서 반복 시도가 있어도 승인 이력의 자리를 남긴다.
      const cap=type==='reject'?8:3;
      if(currentEvents(row).filter(e=>e.type===type).length>=cap) return;
      commit(type,value);
    },
    submit(actor,msg,source='relay'){
      authorize(actor);
      const prior=receipt(msg);
      if(prior) return prior;
      requireThat(source==='relay'||source==='human');
      const actions=row.game.actions.concat(msg.action);
      const end=result(step(row.game.frames.at(-1),msg.action));
      const game=record(row.game,actions,end.status==='playing'?'paused':null);
      commit(source,msg.action,game);
      return {...msg,t:actions.length};
    }
  };
}
