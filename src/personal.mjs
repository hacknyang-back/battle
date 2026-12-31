import {init,step,legal,result} from './island.mjs';
import {record,replay} from './replay.mjs';

export function begin(cat,parent=null,after=0) {
  const actions=parent ? parent.actions.slice(0,after) : [];
  const frames=[init()];
  for(const a of actions) frames.push(step(frames.at(-1),a));
  return {actions,frames,parent,after,controller:'human',nickname:cat.name,
    mascot_id:cat.id,run_id:crypto.randomUUID()};
}

export function advance(game,action) {
  const next=step(game.frames.at(-1),action);
  const actions=game.actions.concat(action);
  const {parent,after}=game;
  const branch=parent ? {parent:parent.run_id,after,alternative:actions[after],source:'human_retry'}:null;
  const changed={...game,branch,actions,frames:game.frames.concat(next)};
  if(result(next).status==='playing') return changed;
  return replay(JSON.stringify(record(changed,actions)));
}

export function choices(game) {
  return legal(game.frames.at(-1));
}

const key='arena.human.last-boat.1.pier-01';
export function stats() {
  try {
    const row=JSON.parse(localStorage.getItem(key));
    if(!Number.isSafeInteger(row?.attempts)||row.attempts<0) throw Error();
    const last=row.last?replay(JSON.stringify(row.last)):null;
    if(last && (last.controller!=='human'||last.branch||last.end.score===null)) throw Error();
    if(row.best!==null && (!Number.isSafeInteger(row.best)||row.best<0||row.best>16000)) throw Error();
    return {attempts:row.attempts,best:row.best,last};
  } catch {return {attempts:0,best:null,last:null}}
}
export function saveStats(row) {
  try {localStorage.setItem(key,JSON.stringify(row));return true} catch {return false}
}
