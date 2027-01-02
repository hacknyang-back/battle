import roster from '../fixtures/roster.json' with {type:'json'};
import {game,R01,lineUp,randomCourse,raceView,runLeg,finish,options,surfaces} from './sprint.mjs';

export const key='arena.last-sprint.v1';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const bytes=s=>new TextEncoder().encode(s).length;
function check(ok,msg){if(!ok)throw Error(msg)}
const pack=JSON.stringify;
export function enter({cat,course=randomCourse(),kind='direct',label='',id=crypto.randomUUID(),parent=null,after=0}){
  check(roster.cats.some(c=>c.id===cat)&&uuid(id),'선수나 경기 번호 오류');
  check(['direct','guide','ai','branch','demo','bot','retry'].includes(kind),'참가 방식 오류');
  check(typeof label==='string'&&/^[\p{L}\p{N} .()+_-]{0,48}$/u.test(label)&&!/(sk-|ghp_|AKIA|github_pat_|api[_-]?key)/i.test(label),'이름은 개인 정보 없이 48자 이내로 적으세요.');
  check(kind==='branch'?uuid(parent)&&parent!==id&&Number.isInteger(after)&&after>=0&&after<6:parent===null&&after===0,'분기 정보 오류');
  check(!['guide','demo'].includes(kind)||course===R01,'첫 경기와 시범은 R01 코스만 가능해요.');
  const race=lineUp(course);
  return {race,record:{format:'sprint-log/1',game,id,cat,course,kind,label,parent,after,steps:[],errors:[],paused:false,end:null}};
}
function active(r){
  check(!r.end&&!r.paused,'진행 중인 경기가 아니에요.');
}
export function pauseRace(a,paused){
  const r=a.record;
  check(!r.end&&paused!==r.paused&&typeof paused==='boolean','중단 상태 오류');
  return {...a,record:{...r,paused}};
}
export function reject(a,code){
  const r=a.record;active(r);
  check(r.kind==='ai'&&r.errors.length<2&&['format','session','illegal'].includes(code),'거절 기록 오류');
  return {...a,record:{...r,errors:[...r.errors,code]}};
}
export function commit(a,move,source=a.record.kind){
  const r=a.record;active(r);
  const i=r.steps.length;
  check(i<r.after?source==='prefix':source===r.kind||r.kind==='ai'&&source==='human','입력 출처 오류');
  check(source!=='ai'||r.errors.length<2,'두 번 거절됐어요. 중단하거나 직접 선택하세요.');
  const race=runLeg(a.race,move);
  const step={leg:i+1,move,source,errors:r.errors,rows:race.frames.at(-1)};
  return {race,record:{...r,steps:[...r.steps,step],errors:[],end:finish(race)}};
}
export function forkRace(a,after){
  const r=a.record;
  check(r.end,'결승 뒤에 선택을 바꿀 수 있어요.');
  let b=enter({course:r.course,cat:r.cat,kind:'branch',parent:r.id,after});
  for(const s of r.steps.slice(0,after))b=commit(b,s.move,'prefix');
  return b;
}
export function restoreRace(raw){
  check(typeof raw==='string'&&bytes(raw)<=16384,'개인 기록은 16 KiB까지예요.');
  let r;
  try{r=JSON.parse(raw)}catch{throw Error('JSON이 끊겼거나 잘못됐어요.')}
  check(r?.format==='sprint-log/1'&&r.game===game,'알 수 없는 기록 버전이에요.');
  check(Array.isArray(r.steps)&&r.steps.length<=6&&r.steps.length>=r.after,'구간 수 오류');
  let a=enter(r);
  function errors(list){
    check(Array.isArray(list)&&list.length<=2,'오류 횟수 초과');
    for(const code of list)a=reject(a,code);
  }
  for(const [i,s] of r.steps.entries()){
    try{
      errors(s.errors);a=commit(a,s.move,s.source);
      check(pack(a.record.steps[i])===pack(s),'거리·체력·순위 또는 행동 불일치');
    }catch(e){throw Error((i+1)+'구간 · '+e.message)}
  }
  errors(r.errors);
  if(r.paused)a=pauseRace(a,true);
  check(r.end||!['bot','demo'].includes(r.kind),'미완료 관전 기록');
  check(pack(a.record)===raw,'결과나 기록 형식이 다릅니다.');
  return a;
}
export function library(db){
  let rows=[],snapshot=null,warning='',volatile=false;
  function protect(reason){volatile=true;warning=reason+' 원본을 유지하고 이 창에서만 진행해요. 개인 파일로 저장하세요.'}
  try{
    snapshot=db.getItem(key);
    if(snapshot!==null){
      check(bytes(snapshot)<=350000,'기록 용량 초과');
      const list=JSON.parse(snapshot);
      check(Array.isArray(list)&&list.length<=20&&pack(list)===snapshot,'저장 형식 오류');
      const bad=[];
      for(const data of list)try{
        const r=restoreRace(pack(data)).record;
        check(!rows.some(o=>o.id===r.id),'같은 경기 번호 중복');rows.push(r);
      }catch(e){bad.push(e.message)}
      if(bad.length)protect('복구 불일치 '+bad.length+'건 · '+bad[0]);
    }
  }catch{protect('저장소 차단 또는 저장 형식 오류.')}
  return {
    get rows(){return rows.slice()},get warning(){return warning},
    save(a){
      const r=a.record,updated=[r,...rows.filter(v=>v.id!==r.id)];
      if(updated.length>20){
        const i=updated.findLastIndex((v,k)=>k>0&&v.end);
        check(i>0,'미완료 경기가 20개예요. 먼저 한 판을 마쳐 주세요.');
        updated.splice(i,1);
      }
      if(!volatile){
        let conflict=false;
        try{
          conflict=db.getItem(key)!==snapshot;
          if(!conflict){
            const raw=pack(updated);
            db.setItem(key,raw);snapshot=raw;
          }
        }catch{protect('저장하지 못했어요.')}
        check(!conflict,'다른 창에서 일지가 바뀌었어요. 새로고침하세요.');
      }
      rows=updated;return a;
    }
  };
}
const decision=leg=>'d0'+leg;
export function requestRace(a){
  const r=a.record;active(r);
  check(r.kind==='ai','AI 경기 전용입니다.');
  const v=raceView(a.race);
  return {protocol:game,run_id:r.id,decision_id:decision(v.leg),...v,
    rules:{goal:'6구간 누적 거리 최대, 동점 공동',max_energy:6,energy_delta:{C:2,P:-1,D:-3},
      roads:{...surfaces},meters:Object.fromEntries(Object.keys(surfaces).map(road=>[road,options(road,6).map(x=>x.meters)])),order:'CPD'}};
}

export function parseRace(raw,q,chat=false){
  check(typeof raw==='string'&&bytes(raw)<=2048&&/^[ -~]+$/.test(raw),'format');
  let data;
  if(chat)data={protocol:game,run_id:q.run_id,decision_id:q.decision_id,action:raw.trim()};
  else{
    check(!raw.includes('\\')&&(raw.match(/"/g)||[]).length===16,'format');
    try{data=JSON.parse(raw)}catch{throw Error('format')}
    check(data&&Object.keys(data).sort().join()==='action,decision_id,protocol,run_id'&&
      Object.values(data).every(v=>typeof v==='string'),'format');
  }
  check(data.protocol===game&&data.run_id===q.run_id&&data.decision_id===q.decision_id,'session');
  check(/^[CPD]$/.test(data.action),'format');
  check(q.legal.some(l=>l.id===data.action),'illegal');
  return data;
}
export function submitRace(a,packet){
  const r=a.record;
  check(r.kind==='ai'&&packet.run_id===r.id&&packet.protocol===game,'session');
  const old=r.steps.find(s=>decision(s.leg)===packet.decision_id);
  if(old){
    check(old.source==='ai'&&old.move===packet.action&&Object.keys(packet).length===4,'이미 승인한 결정과 충돌합니다.');
    return {run:a,receipt:old};
  }
  const run=commit(a,parseRace(pack(packet),requestRace(a)).action);
  return {run,receipt:run.record.steps.at(-1)};
}
