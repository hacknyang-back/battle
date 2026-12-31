import {result,legal,step} from './island.mjs';

// 종료 뒤에만 호출한다. 빈손 승선과 실패는 점수만으로 구별할 수 없다.
const memo=new Map();
export function potential(state) {
  const {t,at,bag,discarded}=state;
  const key=[t,at,bag,discarded].join('/');
  if (!memo.has(key)) {
    const end=result(state);
    let best=end.score, canBoard=end.status==='boarded';
    if (best===null) {
      const children=legal(state).map(action=>potential(step(state,action)));
      canBoard=children.some(child=>child.canBoard);
      best=Math.max(...children.map(child=>child.best));
    }
    memo.set(key,Object.freeze({best,canBoard}));
  }
  return memo.get(key);
}

export function review(match) {
  if(match.end?.score==null) throw Error('경기가 끝난 뒤 확인하세요.');
  const values=match.frames.map(potential);
  const points=values.map(({best,canBoard},i)=>({
    t:i, best, canBoard, bag:result(match.frames[i]).unbanked,
    loss:i?values[i-1].best-best:0,
    cutoff:i>0 && values[i-1].canBoard && !canBoard
  }));
  const cutoff=points.find(x=>x.cutoff)?.t;
  const peak=points.reduce((a,b)=>a.loss>=b.loss?a:b);
  return {points,cutoff,peak};
}
