import data from '../fixtures/pier-01.json' with { type: 'json' };

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export const island = freeze(structuredClone(data));
const {rules:r, items, edges} = island;
const exits = new Map();
for (const [a,b] of edges) {
  for (const [from,to] of [[a,b],[b,a]]) {
    if (!exits.has(from)) exits.set(from, []);
    exits.get(from).push(to);
  }
}

export const init = () => Object.freeze({t:0, at:r.start, bag:0, discarded:0});
const contents = mask => items.filter((_,i) => mask & (1 << i));
const weight = s => contents(s.bag).reduce((sum,x) => sum + x.weight, 0);

export function result(s) {
  const unbanked = contents(s.bag).reduce((sum,x) => sum + x.value, 0);
  const boarded = s.at === r.port;
  const flooded = s.at === r.bridge && s.t >= r.flood_after_action;
  const status = boarded ? 'boarded' : flooded ? 'flooded' : s.t >= r.limit ? 'missed' : 'playing';
  const score = boarded ? unbanked : status === 'playing' ? null : 0;
  return {status, t:s.t, at:s.at, weight:weight(s), unbanked, score};
}

// 낮은 비교값이 앞선다. 미완료 기록은 순위표에 넣을 수 없다.
export function compare(a,b) {
  if (a.score == null || b.score == null) throw Error('미확정 점수');
  const wins = x => x.status === 'boarded';
  return b.score - a.score || Number(wins(b)) - Number(wins(a)) || (wins(a) ? a.t - b.t : 0);
}

export function bridgeBlocks(s) {
  const reasons = [];
  if (weight(s) > r.max_entry_weight) reasons.push('weight');
  if (s.t + r.cost_each > r.enter_by) reasons.push('late');
  return reasons;
}

export function legal(s) {
  if (result(s).status !== 'playing') return [];
  const actions = exits.get(s.at)
    .filter(to => to !== r.bridge || !bridgeBlocks(s).length)
    .map(to => 'MOVE_' + to);
  const index = items.findIndex(x => x.at === s.at);
  if (index >= 0 && !((s.bag | s.discarded) & (1 << index)) &&
      weight(s) + items[index].weight <= r.capacity) actions.push('TAKE_' + s.at);
  return actions.concat(contents(s.bag).map(x => 'DROP_' + x.at));
}

export function step(s, action) {
  if (!legal(s).includes(action)) throw Error('불법 행동 또는 종료 후 입력 (' + (s.t + 1) + '수)');
  const [kind,x] = action.split('_');
  const next = {...s, t:s.t + r.cost_each};
  if (kind === 'MOVE') next.at = x;
  else {
    const bit = 1 << items.findIndex(item => item.at === x);
    if (kind === 'TAKE') next.bag |= bit;
    else {
      next.bag &= ~bit;
      next.discarded |= bit;
    }
  }
  return Object.freeze(next);
}

export function observe(s, history) {
  const {game,map,rules,scenery} = island;
  const {at,t,unbanked,weight} = result(s);
  const ids = mask => contents(mask).map(x => x.at);
  return structuredClone({
    game,map,rules,edges,items,at,t,left:r.limit-t,unbanked,weight,
    bag:ids(s.bag), remaining_items:ids(~(s.bag | s.discarded)),
    history, scenery:at === scenery.at ? scenery : null, legal:legal(s)
  });
}
