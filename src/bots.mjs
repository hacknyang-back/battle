import {init,observe,step} from './island.mjs';

// 입력은 선수에게 공개된 관찰 하나뿐이다. 같은 거리라면 간선 표 순서를 따른다.
function direction(view,targets) {
  const queue = [[view.at,null]];
  const visited = new Set([view.at]);
  for (const [from,first] of queue) {
    if (targets.includes(from) && first) return first;
    for (const edge of view.edges) {
      if (!edge.includes(from)) continue;
      const to = edge.replace(from,'');
      if (visited.has(to)) continue;
      if (to===view.rules.bridge && (view.weight>view.rules.max_entry_weight ||
        view.t+1>view.rules.enter_by)) continue;
      visited.add(to);
      queue.push([to, first ?? 'MOVE_'+to]);
    }
  }
}
export function choose(view,policy) {
  const take=view.legal.find(a=>a.startsWith('TAKE_'));
  if (policy==='near/1') {
    if(take) return take;
    const candidates=view.items.filter(i=>view.remaining_items.includes(i.at) &&
      view.weight+i.weight<=view.rules.capacity);
    const target=direction(view,candidates.map(i=>i.at));
    if(target) return target;
  } else if (policy==='return/1') {
    if (take && view.weight+view.items.find(i=>i.at===view.at).weight <= view.rules.max_entry_weight) return take;
  } else throw Error('알 수 없는 전략');
  return direction(view,[view.rules.port]);
}

export function botActions(policy) {
  const history=[];
  let state=init();
  for (;;) {
    const view=observe(state,history);
    if(!view.legal.length) return history;
    const action=choose(view,policy);
    state=step(state,action);
    history.push(action);
  }
}
