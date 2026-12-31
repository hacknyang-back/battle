import {createWorld,generator,legacy,versionFor,fog,pad,fork,game} from './tide.mjs';
import {init,step,result,observe} from './archipelago.mjs';
import roster from '../fixtures/roster.json' with {type:'json'};

export const size=s=>new TextEncoder().encode(s).length;
export const decision=d=>'d'+pad(d+1);
export const storageKey='arena.archipelago.v1';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export function check(ok,msg){if(!ok)throw Error(msg)}
export const freshSeed=()=>crypto.randomUUID().replaceAll('-','');
const text=v=>typeof v==='string'&&/^[\p{L}\p{N} ._()+-]{1,48}$/u.test(v)&&v.trim()===v;
export function start({profile,seed=freshSeed(),generator:version=versionFor(profile,seed),id=crypto.randomUUID(),cat,mode='direct',model='미확인',effort='미확인',
  attempt='first',parent=null,after=0}) {
  check(typeof id==='string'&&uuid.test(id)&&roster.cats.some(c=>c.id===cat),'경기 또는 냥이 오류');
  check(['demo','direct','ai','bot'].includes(mode)&&['first','retry','branch','sample'].includes(attempt),'참가 부문 오류');
  check(text(model)&&text(effort)&&!/(sk-|ghp_|github_pat_|AKIA|api[_-]?key)/i.test(model+' '+effort),'모델과 강도는 개인 정보 없이 1~48자로 적어 주세요.');
  check((mode==='demo')===(attempt==='sample')&&Number.isSafeInteger(after)&&after>=0&&after<profile&&
    (attempt==='branch'?typeof parent==='string'&&uuid.test(parent)&&id!==parent:parent===null&&after===0),'분기 정보 오류');
  const w=createWorld(profile,seed,false,version),s=init(w);
  const record={format:'voyage/1',game:w.game,generator:version,observation:fog,profile,seed,id,cat,mode,model,effort,attempt,parent,after,
    turns:[],notes:[],paused:false,end:result(w,s)};
  return {w,s,record,frames:[s]};
}
export function apply(run,action,source=run.record.mode) {
  const {w,s,record:r,frames}=run;
  check(!r.paused,'중단된 경기');
  const prefix=s.d<r.after;
  check(prefix?source==='prefix':source===r.mode||r.mode==='ai'&&source==='human'||r.attempt==='branch'&&source==='direct','입력 출처 오류');
  if(source==='ai')check(notesAt(run).filter(c=>c.startsWith('bad')).length<2,'사람 선택 또는 중단 필요');
  const next=step(w,s,action);
  const receipt={decision:decision(s.d),action,source,t:next.t,at:next.at,bag:next.bag,lost:next.lost,
    events:next.log.slice(s.log.length),intel:next.intel};
  return {w,s:next,frames:[...frames,next],record:{...r,turns:[...r.turns,receipt],end:result(w,next)}};
}
export const intervention=r=>r.turns.some(v=>v.source==='human');
export const notesAt=({s,record})=>record.notes.filter(v=>v.d===s.d).map(v=>v.code);
export function note(run,code) {
  const {s,record:r}=run;
  check(r.end.score===null,'종료된 경기');
  const list=notesAt(run);
  if(code!=='resume')check(!r.paused,'중단된 경기');
  if(code.startsWith('bad'))check(list.filter(c=>c.startsWith('bad')).length<2,'거절 횟수 초과');
  if(code==='retry')check(!list.includes('retry')&&list.filter(c=>c.startsWith('bad')).length===1,'수정은 첫 거절 뒤 한 번만 가능해요.');
  if(code==='pause'||code==='resume')check((code==='resume')===r.paused,'중단 상태 오류');
  else check(!r.paused&&r.mode==='ai'&&['bad-format','bad-action','bad-id','retry'].includes(code),'거절 이력 오류');
  let notes=[...r.notes,{d:s.d,code}];
  if(list.filter(c=>c===code).length>=2) {
    if(code==='pause')notes=notes.filter((v,i)=>v.d!==s.d||i===notes.length-1||!['pause','resume'].includes(v.code));
    else notes=r.notes;
  }
  return {...run,record:{...r,paused:code==='pause',notes}};
}
export function restore(raw) {
  check(typeof raw==='string'&&size(raw)<=65536,'개인 파일은 64 KiB까지예요.');
  let r;
  try{r=JSON.parse(raw)}catch{throw Error('파일이 끊겼거나 JSON이 아니에요.')}
  check(r?.format==='voyage/1'&&r.observation===fog&&[legacy,generator].includes(r.generator)&&r.game===(r.profile===8?fork:game),'알 수 없는 기록 버전입니다. 원본을 보관하세요.');
  check(typeof r.seed==='string'&&typeof r.id==='string'&&typeof r.cat==='string','경기 식별 필드 오류');
  check(Array.isArray(r.turns)&&r.turns.length<=30&&Array.isArray(r.notes)&&r.notes.length<=270,'기록 길이 오류');
  let run=start(r),i=0;
  for(let d=0;d<=r.turns.length;d++) {
    try{
      while(i<r.notes.length&&r.notes[i].d===d)run=note(run,r.notes[i++].code);
      if(d===r.turns.length)break;
      const a=r.turns[d];
      run=apply(run,a.action,a.source);
      check(JSON.stringify(a)===JSON.stringify(run.record.turns[d]),'행동·시각·가방·사건 불일치');
    }catch(e){throw Error((d+1)+'번째 결정 오류 · '+e.message)}
  }
  check(run.record.end.score!==null||!['bot','demo'].includes(r.mode),'시범·봇 항해가 끝나지 않았어요.');
  check(run.s.d>=r.after&&JSON.stringify(run.record)===raw,'최종 결과·필드·기록 형식 불일치');
  return run;
}
export function branch(run,after) {
  const r=run.record;
  check(r.end.score!==null&&after>=0&&after<run.s.d,'결말 뒤에 선택을 바꾸세요.');
  let b=start({profile:r.profile,seed:r.seed,generator:r.generator,cat:r.cat,attempt:'branch',parent:r.id,after});
  for(const a of r.turns.slice(0,after))b=apply(b,a.action,'prefix');
  return b;
}
// Never evict a live game. A failed write keeps the user's old archive intact.
export function archive(storage) {
  let snapshot=null,rows=[],warning='',memory=false;
  try{
    snapshot=storage.getItem(storageKey);
    if(snapshot!==null) {
      check(size(snapshot)<=1500000,'기록 용량 초과');
      const a=JSON.parse(snapshot);
      check(Array.isArray(a)&&a.length<=20&&JSON.stringify(a)===snapshot,'기록 형식 오류');
      const rejected=[];
      for(const r of a) {
        try{
          check(!rows.some(saved=>saved.id===r?.id),'경기 식별자 중복');
          rows.push(restore(JSON.stringify(r)).record);
        }catch(e){rejected.push(e.message)}
      }
      if(rejected.length) {
        memory=true;
        warning='복구 불일치 '+rejected.length+'건 · '+rejected[0]+' 원본을 유지하고 이 창에서만 진행해요. 개인 복구 파일을 저장하세요.';
      }
    }
  }catch{memory=true;warning='저장소 차단 또는 지원하지 않는 기록입니다. 원본은 유지하고 이 창에서만 진행해요.'}
  return {
    get rows(){return rows.slice()},get warning(){return warning},
    save(run) {
      const r=run.record;
      check(size(JSON.stringify(r))<=65536,'기록 크기 초과');
      const a=[r,...rows.filter(x=>x.id!==r.id)];
      if(a.length>20){
        const index=a.findLastIndex((x,i)=>i>0&&x.end.score!==null);
        check(index>0,'미완료 20판을 먼저 마쳐 주세요.');
        a.splice(index,1);
      }
      const raw=JSON.stringify(a);
      if(!memory){
        let conflict=false;
        try{
          conflict=storage.getItem(storageKey)!==snapshot;
          if(!conflict){storage.setItem(storageKey,raw);snapshot=raw}
        }catch{memory=true;warning='저장 실패 · 이 창에서만 진행합니다. 개인 복구 파일을 저장하세요.'}
        check(!conflict,'다른 창의 변경을 보호했습니다. 새로고침하세요.');
      }
      rows=a;
      return run;
    }
  };
}
export const protocol='arena-turn/2';
export function request(run) {
  const {w,s,record:r}=run;
  check(r.end.score===null&&!r.paused,'현재 결정 없음');
  const data={protocol,run_id:r.id,decision_id:decision(s.d),objective:'배에 올린 보물 점수 최대화',...observe(w,s)};
  check(size(JSON.stringify(data))<=16384,'관찰 크기 초과');
  return data;
}
export function reply(raw,q,chat=false) {
  check(typeof raw==='string'&&size(raw)<=2048&&!/[\x00-\x1f\x7f]/.test(raw),'bad-format');
  let id=raw.trim();
  if(!chat) {
    check(/^[\x20-\x7e]+$/.test(raw)&&!raw.includes('\\')&&(raw.match(/"/g)||[]).length===16,'bad-format');
    let data;
    try{data=JSON.parse(raw)}catch{throw Error('bad-format')}
    check(data&&Object.keys(data).sort().join() === 'action,decision_id,protocol,run_id'&&
      Object.values(data).every(v=>typeof v==='string'),'bad-format');
    check(data.protocol===protocol&&data.run_id===q.run_id&&data.decision_id===q.decision_id,'bad-id');
    id=data.action;
  }
  check(/^(?:MOVE_(?:N\d\d|[SAJBCDPQ])|(?:TAKE|DROP)_(?:I\d\d|[AJC])|BOARD(?:_[PQ])?|SCOUT|WAIT)$/.test(id),'bad-format');
  check(q.legal.some(a=>a.id===id),'bad-action');
  return id;
}
export function authorize(run,token) {
  const id=run.record.id;
  return (current,credential,packet)=>{
    check(credential===token&&current.record.id===id&&packet.run_id===id&&packet.protocol===protocol,'권한 없음');
    check(Object.keys(packet).sort().join()==='action,decision_id,protocol,run_id','응답 필드 오류');
    const old=current.record.turns.find(a=>a.decision===packet.decision_id);
    if(old) {
      check(old.action===packet.action,'이미 승인된 결정과 충돌');
      return {run:current,receipt:old};
    }
    check(notesAt(current).filter(c=>c.startsWith('bad')).length<2,'사람 선택 또는 중단 필요');
    const action=reply(JSON.stringify(packet),request(current));
    const next=apply(current,action);
    return {run:next,receipt:next.record.turns.at(-1)};
  };
}
