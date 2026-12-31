import {init,island,step,result} from './island.mjs';
import roster from '../fixtures/roster.json' with {type:'json'};

const format = Object.freeze({format:'arena-replay/1', game:island.game, map:island.map,
  unit:'points', condition_id:'pier-01/fixed', observation:'public/1', randomness:'none'});
const ids = new Set(roster.cats.map(c => c.id));
const id = x => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(x);
function check(test,reason) {
  if (!test) throw Error(reason);
}

export function record(meta,actions,interruption=null) {
  const {run_id,mascot_id,nickname,controller,branch=null} = meta;
  check(id(run_id) && ids.has(mascot_id), '경기 또는 캐릭터 ID 오류');
  check(typeof nickname === 'string' && nickname.length <= 48, '별명 오류');
  check(['design','near/1','return/1','human','relay'].includes(controller), '조종자 오류');
  check(Array.isArray(actions) && actions.length <= island.rules.limit, '행동 수 오류');
  let state = init();
  const frames = [state];
  for (const action of actions) {
    state = step(state, action);
    frames.push(state);
  }
  if (branch !== null) {
    check(id(branch?.parent) && branch.parent !== run_id &&
      ((controller==='design' && branch.source==='rule_search') ||
       (controller==='human' && branch.source==='human_retry')) &&
      Number.isInteger(branch.after) && branch.after >= 0 && branch.after < actions.length &&
      actions[branch.after] === branch.alternative && Object.keys(branch).length === 4, '분기 오류');
  }
  const end = result(state);
  if (end.status === 'playing') {
    check(['cancelled','budget','connection','invalid'].includes(interruption) ||
      (controller==='relay' && interruption==='paused'), '중단 사유 누락');
    end.status = 'incomplete';
  } else check(interruption === null,'종료 후 중단');
  return {...format,run_id,mascot_id,nickname,controller,branch:structuredClone(branch),
    actions:[...actions],frames,interruption,end};
}

// 외부 파일의 상태를 심판에 주지 않는다. 허용한 입력만으로 복원한 뒤 모든 필드를 대조한다.
function match(raw,ref,path) {
  if (raw === ref) return;
  const message = '기록 불일치 ' + path;
  check(ref && raw && typeof ref === 'object' && typeof raw === 'object' &&
    Array.isArray(raw) === Array.isArray(ref),message);
  check(Object.keys(raw).length === Object.keys(ref).length,message);
  for (const k of Object.keys(ref)) match(raw[k],ref[k],path + '.' + k);
}

export function replay(text) {
  check(typeof text === 'string' && text.length <= 262144 &&
    new TextEncoder().encode(text).length <= 262144,'기록 크기 초과');
  let raw;
  try { raw = JSON.parse(text); } catch { throw Error('JSON 형식 오류'); }
  check(raw && typeof raw === 'object', '기록 형식 오류');
  for (const k in format) check(raw[k] === format[k],'지원하지 않는 버전 또는 조건 ' + k);
  const rebuilt = record(raw,raw.actions,raw.interruption);
  match(raw,rebuilt,'경기');
  return rebuilt;
}
