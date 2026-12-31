import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apply,archive,branch,note,restore,start} from '../src/voyage.mjs';
import {init,observe,step} from '../src/archipelago.mjs';
import {createWorld} from '../src/tide.mjs';
import {demo} from '../src/scenes.mjs';

const ai=()=>start({profile:25,cat:'neo',mode:'ai',seed:'journal'});
const read=r=>restore(JSON.stringify(r));
test('승선과 같은 시각에 발효한 사건은 판정과 시야 모두에 미반영',()=>{
  const w=createWorld(25,'test');
  const at=w.ports[0].at,e=w.edges.find(e=>e.a===at||e.b===at);
  w.events=[{id:1,key:e.key,kind:'close',zone:0,start:4,end:7,alert:2,hit:true,prob:70}];
  let s={...init(w),at};
  for(let i=0;i<3;i++)s=step(w,s,'WAIT');
  const ended=step(w,s,'BOARD');
  assert.deepEqual(ended.log,s.log);
  assert.deepEqual(observe(w,ended).known_edges,observe(w,s).known_edges);
  assert(observe(w,step(w,s,'WAIT')).known_edges.some(l=>l.closed));
});
test('다른 버전이 섞여도 정상 기록은 읽고 원본 저장소는 보존',()=>{
  const r=ai().record,raw=JSON.stringify([r,{...ai().record,generator:'future'}]);
  const db={getItem:()=>raw,setItem:()=>assert.fail('저장 금지')};
  const shelf=archive(db);
  assert.deepEqual(shelf.rows,[r]);assert.match(shelf.warning,/1건.*버전/);
  shelf.save(ai());assert.equal(shelf.rows.length,2);
});
test('두 번 거절 뒤 AI 출처로 조작한 복구 파일 거부',()=>{
  const a=note(note(ai(),'bad-format'),'bad-action'),r=apply(a,'WAIT','human').record;
  assert.deepEqual(read(r).record,r);
  assert.throws(()=>read({...r,turns:[{...r.turns[0],source:'ai'}]}));
});
test('거절 3회와 결정 중단 중의 수정 요청을 각각 거부',()=>{
  const a=note(ai(),'bad-format');
  assert.throws(()=>note(note(a,'pause'),'retry'));
  assert.throws(()=>note(note(a,'bad-id'),'bad-action'));
});
test('원본에서 복사한 분기 행동의 출처 검증',()=>{
  const r=branch(demo(3,'neo'),1).record;
  assert.deepEqual(read(r).record,r);
  assert.throws(()=>read({...r,turns:[{...r.turns[0],source:'direct'}]}));
});
test('미완료 시범·봇을 직접 조작 가능한 항해로 불러오지 않음',()=>{
  for(const [mode,attempt] of [['demo','sample'],['bot','first']])assert.throws(()=>read(start({profile:25,cat:'neo',mode,attempt}).record));
});
