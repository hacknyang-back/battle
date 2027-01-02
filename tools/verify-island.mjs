// ARENA 01 전용 검산. 제품 모듈과 전이 코드나 판정 결과를 공유하지 않는다.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = name => JSON.parse(readFileSync(new URL('../fixtures/' + name + '.json', import.meta.url), 'utf8'));
const island = read('pier-01');
const golden = read('golden');
const roster = read('roster');
const { rules, edges, items } = island;
const graphOnly = process.argv.includes('--graph');
const print = graphOnly ? () => {} : console.log;

// 두 풀이의 비교용 표기만 공통이다. 집합은 정렬된 문자열로 표시한다.
const key = (t, at, held, seen) => [t, at, [...held].sort().join(''), [...seen].sort().join('')].join('/');
const initial = key(0, 'S', '', '');

// A. 지도 파일의 간선과 집합을 따라 재귀. 같은 상태에서 끝까지 가는
// 행동열을 (종료 사유, 점수)별로 세고, 각 부모에서 그 분포를 다시 합산한다.
function recursiveSearch() {
  const memo = new Map();
  function visit(t, at, held, seen) {
    const id = key(t, at, held, seen);
    if (memo.has(id)) return memo.get(id);
    const bag = items.filter(item => held.has(item.at));
    const weight = bag.reduce((n, item) => n + item.weight, 0);
    const value = bag.reduce((n, item) => n + item.value, 0);
    let status = 'playing';
    if (at === rules.port) status = 'boarded';
    else if (at === rules.bridge && t >= rules.flood_after_action) status = 'flooded';
    else if (t === rules.limit) status = 'missed';

    const next = new Map();
    const totals = new Map();
    const score = status === 'playing' ? null : status === 'boarded' ? value : 0;
    function follow(action, destination, contents = held, taken = seen) {
      assert(!next.has(action), `중복 행동 ${id} ${action}`);
      const child = visit(t + rules.cost_each, destination, contents, taken);
      next.set(action, child.id);
      for (const [outcome, count] of child.totals) {
        totals.set(outcome, (totals.get(outcome) ?? 0) + count);
      }
    }

    if (score !== null) {
      totals.set(status + '/' + score, 1);
    } else {
      for (const edge of edges) {
        if (!edge.includes(at)) continue;
        const target = edge.replace(at, '');
        if (target === rules.bridge &&
            (t + rules.cost_each > rules.enter_by || weight > rules.max_entry_weight)) continue;
        follow('MOVE_' + target, target);
      }
      const item = items.find(x => x.at === at);
      if (item && !seen.has(at) && weight + item.weight <= rules.capacity) {
        follow('TAKE_' + at, at, new Set(held).add(at), new Set(seen).add(at));
      }
      for (const {at:drop} of bag) {
        const copy = new Set(held);
        copy.delete(drop);
        follow('DROP_' + drop, at, copy);
      }
      assert(next.size > 0, `진행 불가 ${id}`);
    }

    const outcomes = [...totals.keys()];
    const canBoard = outcomes.some(x => x.startsWith('boarded/'));
    const best = Math.max(...outcomes.map(x => Number(x.split('/')[1])));
    const end = { status, t, at, weight, unbanked: value, score };
    const node = { id, end, next, totals, canBoard, best };
    memo.set(id, node);
    return node;
  }
  visit(0, rules.start, new Set(), new Set());
  return memo;
}

// B. 지도 파일에 의존하지 않는 수별 전진 누적. 각 보물에 3진수 한 자리씩
// 배정한다. 0은 원위치, 1은 소지, 2는 폐기다. 경로 수는 도착 시 더한다.
function layerSearch() {
  const roads = { S:'A', A:'SL', L:'AJ', J:'LRBC', B:'JP', P:'BF',
                  R:'J', C:'JD', D:'CE', E:'DF', F:'EP' };
  const objects = [['A',1,3000], ['L',2,7000], ['R',2,9000], ['C',1,3500]];
  const bags = Array.from({length: 3 ** objects.length}, (_, code) => {
    let held = '', seen = '', mass = 0, amount = 0;
    const changes = [];
    for (const [i, [letter, w, v]] of objects.entries()) {
      const place = 3 ** i;
      const digit = Math.floor(code / place) % 3;
      if (digit > 0) seen += letter;
      if (digit === 1) {
        held += letter;
        mass += w;
        amount += v;
        changes.push(['DROP_' + letter, code + place]);
      } else if (digit === 0) {
        changes.push(['TAKE_' + letter, code + place, letter]);
      }
    }
    return {held, seen, mass, amount, changes};
  });
  const layers = Array.from({length: 13}, () => new Map());
  const byId = new Map();
  const totals = new Map();
  function arrive(t, at, code, count, path) {
    const local = at + code;
    const layer = layers[t];
    if (layer.has(local)) {
      const prior = layer.get(local);
      prior.count += count;
      return prior.id;
    }
    const {held, seen, mass, amount} = bags[code];
    const id = key(t, at, held, seen);
    const node = {id, code, at, path, count, next: new Map(),
      end: {t, at, weight: mass, unbanked: amount, status: 'playing', score: null}};
    layer.set(local, node);
    byId.set(id, node);
    return id;
  }

  arrive(0, 'S', 0, 1, []);
  for (const [t, layer] of layers.entries()) {
    for (const node of layer.values()) {
      const {at, code, path, count, next, end} = node;
      if (t === 12 || at === 'P' || (at === 'B' && t > 9)) {
        end.status = at === 'P' ? 'boarded' : at === 'B' ? 'flooded' : 'missed';
        end.score = at === 'P' ? end.unbanked : 0;
        const outcome = [end.status, end.score].join('/');
        totals.set(outcome, count + (totals.get(outcome) ?? 0));
        continue;
      }
      for (const dest of roads[at]) {
        if (dest !== 'B' || (t < 9 && end.weight < 4)) {
          const move = 'MOVE_' + dest;
          next.set(move, arrive(t + 1, dest, code, count, path.concat(move)));
        }
      }
      for (const [action, changed, source] of bags[code].changes) {
        if (source && (source !== at || bags[changed].mass >= 6)) continue;
        next.set(action, arrive(t + 1, at, changed, count, path.concat(action)));
      }
    }
  }

  // A의 종료 분포와 별개로 층을 거꾸로 훑어 각 상태의 구조 가능성과 상한을 계산한다.
  for (const layer of layers.slice().reverse()) {
    for (const node of layer.values()) {
      const children = [...node.next.values()].map(id => byId.get(id));
      node.canBoard = node.end.status === 'boarded' || children.some(x => x.canBoard);
      node.best = node.end.score ?? Math.max(...children.map(x => x.best));
    }
  }
  return {byId, layers, totals};
}

// 손으로 옮긴 경로 표기와 기계 입력이 독립적으로 일치해야 한다.
const examples = {
  F01: 'A + L + J R + J C D E F',
  F02: 'A + L + J B P',
  F03: 'A + L + J C + D E F P',
  F04: 'A L + J R + J C D E F P',
  F05: 'A + L + J R J B P'
};
function expand(route) {
  let at = 'S';
  return route.split(' ').map(token => {
    if (token === '+') return 'TAKE_' + at;
    if (token.startsWith('-')) return 'DROP_' + token.slice(1);
    at = token;
    return 'MOVE_' + token;
  });
}

function checkInputs() {
  for (const input of [island, golden]) {
    assert.deepEqual([input.game, input.map], ['last-boat/1', 'pier-01']);
  }
  assert.equal(island.randomness, 'none');
  assert.deepEqual(rules, {
    start:'S', port:'P', limit:12, cost_each:1, capacity:5, discard_forever:true,
    edges_undirected:true, bridge:'B', enter_by:9, max_entry_weight:3, flood_after_action:10
  });
  assert.deepEqual(edges, 'SA AL LJ JR JB BP JC CD DE EF FP'.split(' '));
  const vertices = new Set(edges.join(''));
  assert.equal(vertices.size, 11);
  assert.deepEqual(items.map(x => [x.at,x.name,x.weight,x.value]), [
    ['A','진주',1,3000], ['L','금괴',2,7000], ['R','왕관',2,9000], ['C','산호',1,3500]
  ]);
  const sum = field => items.reduce((n, x) => n + x[field], 0);
  assert.deepEqual([sum('value'), sum('weight')], [22500,6]);
  assert.deepEqual(island.scenery, {at:'J',id:'rumor-five',kind:'rumor',text:'왕관까지 챙겨도 막배까지 딱 5수!'});
  assert.equal(golden.source, 'design');
  assert.deepEqual(golden.cases.map(x => x.id), Object.keys(examples));
  for (const c of golden.cases) assert.deepEqual(c.actions, expand(examples[c.id]), c.id);
  assert.deepEqual(golden.cases.filter(x => x.branch).map(x => [x.id,x.branch]),
    [['F05',{parent:'F01',after:6,alternative:'MOVE_J',source:'rule_search'}]]);
  print(`T01 PASS | 시작 ${rules.start} | 지점 ${vertices.size} | 간선 ${edges.length} | 보물 ${sum('value')}점, 무게 ${sum('weight')} | 경로 ${golden.cases.length}개 일치`);
}

function checkRoster() {
  const {cats} = roster;
  const expected = [
    'archon 아르콘 MAO', 'neo 네오 HKC', 'prompt 프롬프트 LAC', 'dock 독 DAC',
    'cube 큐브 KAC', 'maestro 마에스트로 DBOC', 'aegis 이지스 FAC', 'scout 스카우트 KSC',
    'sentinel 센티넬 SOC', 'prism 프리즘 SAC', 'loupe 루페 DFC', 'trace 트레이스 MFC',
    'rescue 레스큐 FRC', 'noah 노아 DRC', 'atlas 아틀라스 ITOC', 'access 액세스 TAC',
    'vault 볼트 PVC', 'snap 스냅 SCC', 'flow 플로우 WFC',
    // 2027-01-02에 더한 공식 다섯
    'dot 도트 ATC', 'arena 아레나 AAC', 'finder 파인더 FFC', 'changer 체인저 MCC', 'boost 부스트 PBC'
  ];
  assert.deepEqual(cats.map(x => [x.id,x.name,x.code].join(' ')), expected);
  for (const field of ['id','code','name','product_url','github_url','color']) {
    assert.equal(new Set(cats.map(x => x[field])).size, 24, field);
  }
  assert.equal(roster.blob, '7d3edabaa131fa4b15b289b6e48cb26b9cbe0bed');
  const design = readFileSync(new URL('../docs/01-design.md', import.meta.url), 'utf8');
  for (const cat of cats) {
    const {id,code,name,product,product_url,github_kind,github_url} = cat;
    assert.deepEqual(Object.keys(cat).sort(),
      'code color face_source face_status github_kind github_url id name product product_url'.split(' '));
    assert.equal(cat.face_status, 'not_downloaded');
    assert.equal(cat.face_source, `src/img/face/${id}.webp`);
    assert.equal(product_url, `https://hacknyang-back.github.io/${code.toLowerCase()}/`);
    assert.equal(github_kind, id === 'neo' ? 'owner' : 'product');
    if (github_kind === 'owner') assert.equal(github_url, 'https://github.com/hacknyang-back');
    else assert.match(github_url, /^https:\/\/github\.com\/hacknyang-back\/[\w-]+$/);
    const label = github_kind === 'owner' ? '공식 계정' : '저장소';
    assert(design.includes(`| ${name} | ${code} | [${product}](${product_url}) | [${label}](${github_url}) |`), id);
  }
  // evidence/01은 2026-12-31의 증거다. 검사는 24마리 모두 하고, 그 줄은 처음 19마리로 그대로 둔다.
  const first = cats.slice(0, 19);
  print(`\nV01 PASS | 공식 명단 ${first.length} | 별명·능력치 필드 없음 | 얼굴 미수집 ${first.length} | 제품 소개 ${first.length}, 저장소 ${first.filter(c => c.github_kind === 'product').length}, 공식 계정 1 (문서와 대조, 오프라인)`);
}

function summarize(size, totals) {
  const byScore = new Map();
  const reasons = {boarded:0, flooded:0, missed:0};
  for (const [outcome, count] of totals) {
    const [status, value] = outcome.split('/');
    reasons[status] += count;
    const score = Number(value);
    byScore.set(score, count + (byScore.get(score) ?? 0));
  }
  const scores = [...byScore.keys()].sort((a,b) => a-b);
  const failed = reasons.flooded + reasons.missed;
  const paths = reasons.boarded + failed;
  return { states:size, paths, boarded:reasons.boarded, failed, scores, maxPaths:byScore.get(scores.at(-1)) };
}

function crossCheck(memo, {byId, layers, totals}) {
  // B는 너비 우선으로 삽입했다. 자식 목록이 다르면 가장 이른 부모와 도달 경로를 남긴다.
  let transitions = 0, maxLegal = 0, zeroRescues = 0;
  for (const [id,b] of byId) {
    const a = memo.get(id);
    const witness = `첫 불일치 ${id} 경로 S ${b.path.join(' ')}`;
    assert(a, witness);
    assert.deepEqual(a.end, b.end, witness);
    assert.deepEqual(a.next, b.next, witness);
    transitions += b.next.size;
    maxLegal = Math.max(maxLegal, b.next.size);
    assert.equal(b.next.size === 0, b.end.score !== null, witness);
    for (const action of b.next.keys()) assert.match(action, /^(MOVE|TAKE|DROP)_[SALJRBPCDEF]$/);
    if (b.canBoard && b.best === 0 && b.next.size) zeroRescues++;
  }
  for (const [id,b] of byId) {
    const a = memo.get(id);
    assert.deepEqual([a.canBoard,a.best], [b.canBoard,b.best], `구조/상한 ${id} ${b.path}`);
  }
  assert.equal(memo.size, byId.size);
  assert.deepEqual(memo.get(initial).totals, totals);
  const a = summarize(memo.size, memo.get(initial).totals);
  const b = summarize(byId.size, totals);
  const {best, ...target} = golden.expected;
  print('\n## T02 전수 검산\n');
  print('| 항목 | 기대 | A 재귀 | B 수별 누적 |');
  print('|---|---|---|---|');
  for (const field of Object.keys(target)) print(`| ${field} | ${target[field]} | ${a[field]} | ${b[field]} |`);
  assert.deepEqual(a, target);
  assert.deepEqual(b, target);
  const winners = [...byId.values()].filter(n => n.end.score === b.scores.at(-1));
  const bestPath = winners[0].path;
  assert.equal(winners.length, 1);
  assert.equal(winners[0].count, 1);
  assert.equal(best, 'F04');
  assert.deepEqual(bestPath, expand(examples[best]));
  print(`\n최고 ${best} | ${bestPath.join(' ')}`);
  print(`\n전이 ${transitions}건, 상태별 최대 선택지 ${maxLegal}개. 진행 중 V=0이지만 승선 가능한 상태 ${zeroRescues}개.`);
  assert(zeroRescues > 0);
  print('\n| 사용 수 | 다른 상태 | 도착 경로 | 승선 | 침수 | 놓침 |');
  print('|---:|---:|---:|---:|---:|---:|');
  for (const [t,layer] of layers.entries()) {
    const counts = {playing:0, boarded:0, flooded:0, missed:0};
    for (const n of layer.values()) counts[n.end.status] += n.count;
    print(`| ${t} | ${layer.size} | ${Object.values(counts).reduce((n,x)=>n+x,0)} | ${counts.boarded} | ${counts.flooded} | ${counts.missed} |`);
  }
  print('\n종료별 행동열 수 (경로 구성비는 AI 승률이 아님)\n');
  for (const [outcome,count] of [...totals].sort(([x],[y]) => {
    const [sx, vx] = x.split('/');
    const [sy, vy] = y.split('/');
    return sx === sy ? Number(vx) - Number(vy) : sx < sy ? -1 : 1;
  })) print(`- ${outcome} → ${count}`);
  print('\nT02 PASS | 전 상태 판정·합법 행동·다음 상태·구조·상한 및 전체 종료 분포 일치');
}

// G01 공개 연습 관찰의 충분성 검사. 통신이나 참가자 구현 없이
// 보이는 현재 정보만 묶었을 때 서로 다른 판정 상태가 충돌하는지 확인한다.
function checkPublicState({byId}) {
  const projections = new Set();
  let merged = 0;
  for (const n of byId.values()) {
    const {t,at,weight,unbanked} = n.end;
    const [,,held,seen] = n.id.split('/');
    const remaining = items.filter(x => !seen.includes(x.at)).map(x => x.at);
    const visible = JSON.stringify([t,at,held,remaining]);
    assert(!projections.has(visible), n.id);
    projections.add(visible);
    if (n.count > 1) merged++;
    assert([...held].every(x => seen.includes(x)), n.id);
    assert(weight >= 0 && weight <= 5 && Number.isSafeInteger(unbanked), n.id);
    for (const [action,id] of n.next) {
      const child = byId.get(id);
      const [,,after,taken] = id.split('/');
      assert.equal(child.end.t, t + 1, n.id);
      assert([...seen].every(x => taken.includes(x)), n.id);
      assert([...after].every(x => held.includes(x) || remaining.includes(x)), n.id);
      assert(child.best <= n.best && (!child.canBoard || n.canBoard), n.id);
      if (!action.startsWith('TAKE_')) assert.equal(taken,seen,n.id);
    }
  }
  print(`\n공개 정보 (수, 칸, 소지, 남은 보물)로 구별되는 상태 ${projections.size}개. 여러 경로가 합류하는 상태 ${merged}개. 모든 전이에서 1수 증가, 폐기 복원 없음.`);
}

function checkExamples(memo) {
  function walk(actions) {
    const sequence = [memo.get(initial)];
    for (const action of actions) {
      const node = sequence.at(-1);
      assert(node.next.has(action), `불법 경로 ${node.id} ${action}`);
      sequence.push(memo.get(node.next.get(action)));
    }
    return sequence;
  }
  const paths = {};
  for (const {id,actions,end,branch} of golden.cases) {
    const sequence = walk(actions);
    paths[id] = sequence;
    print(`\n## ${id} ${branch ? '가상 분기' : '설계 예시'}\n`);
    print('| 수 | 행동 | 칸 | 소지 | 획득 이력 | 무게 | 가방 | 확정 | 판정 | 승선 가능 | V | 기회 손실 |');
    print('|---:|---|---|---|---|---:|---:|---:|---|---|---:|---:|');
    for (const [i,n] of sequence.entries()) {
      const {t,at,weight,unbanked,score,status} = n.end;
      const [,,held,seen] = n.id.split('/');
      const loss = i ? sequence[i-1].best - n.best : 0;
      assert.equal(t, i);
      assert(loss >= 0);
      print(`| ${t} | ${actions[i-1] ?? '시작'} | ${at} | ${held || '-'} | ${seen || '-'} | ${weight} | ${unbanked} | ${score ?? 'null'} | ${status} | ${n.canBoard ? '가능' : '불가'} | ${n.best} | ${loss} |`);
    }
    const actual = sequence.at(-1).end;
    const format = x => [x.t,x.at,x.weight,x.unbanked,x.status,x.score].join('/');
    print(`\n수/칸/무게/가방/판정/확정 | 기대 ${format(end)} | 실제 ${format(actual)}`);
    assert.deepEqual(actual, end, id);
  }
  const {F01,F04,F05} = paths;
  const reached = route => walk(expand(route)).at(-1);
  const trueSign = reached('A L J R + J B P');
  assert.equal(trueSign.end.status, 'boarded');
  assert.equal(trueSign.end.score, 9000);
  const atJ = F01[5];
  assert.deepEqual([...atJ.next.keys()], ['MOVE_L','MOVE_R','MOVE_B','MOVE_C','DROP_A','DROP_L']);
  const choices = ['MOVE_B','MOVE_C','MOVE_R'].map(action => memo.get(atJ.next.get(action)).best);
  assert.deepEqual(choices,[10000,13500,10000]);
  assert.deepEqual([0,2,6,7].map(i => F01[i].best),[16000,13500,10000,0]);
  assert.deepEqual(F01.filter((n,i) => i && F01[i-1].canBoard && !n.canBoard).map(n=>n.end.t),[7]);
  assert.deepEqual(F01.slice(0,7).map(n => n.id), F05.slice(0,7).map(n => n.id));
  assert.equal(F01[6].next.get('MOVE_J'), F05[7].id);
  assert.equal(F01[6].next.get('TAKE_R'), F01[7].id);
  assert.equal(F01.findIndex((x,i) => x.id !== F04[i].id), 2);
  assert.deepEqual([F01[2].end.at, F04[2].end.at, F04[2].best], ['A','L',16000]);
  print(`\nT03 PASS | 빈손 J에서 왕관 경유 5수 뒤 승선 ${trueSign.end.score}점. F01의 J에서 B/C/R 선택 후 V = ${choices.join('/')}`);
  print(`\nT04 PASS | F01 6수까지 F05와 동일, 7수째 구조 불가. 직전 V ${F01[6].best}. F04는 2수째 L로 이동해 V ${F04[2].best} 유지.`);

  const checks = [
    ['9수 진입 후 10수 승선','A + L J L J L J B P','boarded',3000],
    ['9수 진입 후 10수 이탈','A + L J L J L J B J','playing',null],
    ['9수 진입 후 다리 위 폐기','A + L J L J L J B -A','flooded',0],
    ['무게 4에서 일찍 버려 구조','A L + J R + J -L B P','boarded',9000],
    ['빈손 승선','A L J B P','boarded',0],
    ['12수 정시','A L + J R + J C D E F P','boarded',16000],
    ['12수 놓침',examples.F01,'missed',0]
  ];
  print('\n## 경계 증인\n');
  for (const [label,route,status,score] of checks) {
    const end = reached(route).end;
    assert.deepEqual([end.status,end.score], [status,score], label);
    print(`- ${label} | ${route} → ${end.t}수 ${end.at} ${end.status} ${end.score}`);
  }
  const refused = [
    ['A','MOVE_J'], ['A','TAKE_L'], ['A','DROP_A'], ['A +','TAKE_A'],
    ['A + -A','TAKE_A'], ['A + L + J R + J C','TAKE_C'],
    ['A + L + J C + J','MOVE_B'], ['A L J L J L J L J','MOVE_B'],
    ['A + L + J R + -L J','MOVE_B'], ['A + L + J R + J -R','MOVE_B'],
    ['A L J B P','MOVE_F'], ['A','WAIT'], ['A','MOVE_L TAKE_L']
  ];
  for (const [route,action] of refused) {
    const n = reached(route);
    assert(!n.next.has(action), `예상 밖 허용 ${route} ${action}`);
    print(`- 거부 | ${route} → ${n.end.t}수 ${n.end.at} 무게 ${n.end.weight} | ${action}`);
  }
  const boundary = [...memo.values()].filter(n=>n.end.at === 'J' && n.end.t === 8);
  const weights = [...new Set(boundary.map(n=>n.end.weight))].sort();
  print(`- 도달 가능한 8수 J의 무게 집합 {${weights}}. 인공 단위 상태는 도달 수에서 제외.`);
}

print('# ARENA 01 · 막배섬 독립 검산 기록\n');
print('재현 명령 `node tools/verify-island.mjs` · 가방과 획득 이력은 위치 ID의 집합 · V는 해당 상태부터 가능한 최고 확정 점수\n');
checkInputs();
checkRoster();
const recursive = recursiveSearch();
const forward = layerSearch();
crossCheck(recursive, forward);
checkPublicState(forward);
checkExamples(recursive);
print('\nARENA 01 자동 검산 PASS | T01~T04, V01 및 경계 증인');
if (graphOnly) {
  console.log(JSON.stringify([...forward.byId.values()].map(n => [n.id,n.end,[...n.next]])));
}
