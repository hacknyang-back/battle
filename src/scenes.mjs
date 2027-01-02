import {start,apply} from './voyage.mjs';
import {fork} from './tide.mjs';
const time=n=>Array(n).fill('.');
const loaded=[3,'+',0,1,'+',2,5,9,'+',...time(3)];
const common=[1,'+',2,5,9,'+'];
export const scenes=[
  ['진주를 지나친 이유',8,'X',['A','J','+','C','+','D','Q','!'],'Y',['A','J','+','B','P','!'],3],
  ['1만 점은 지키겠다',8,'X',['A','+','J','C','+','D','Q','!'],'Y',['A','+','J','+','B','P','!'],3],
  ['금괴 앞의 1시간',8,'X',['A','+','J','+','C','D','Q','!'],'X',['A','+','J','+','C','.','D','Q'],3],
  ['파도 너머 왕관굴',25,'Beacon',[...common,'?','-1',11,'+',12,'!']],
  ['별빛항의 마지막 짐',50,'Beacon',[47,'?',46,'+',39,'+',38,'!']],
  ['다리 경보가 풀릴까?',25,'scene-close-1',[1,'+',2,5,9,'+',11,12,'!'],'scene-close-0',[1,'+',2,5,6,'+',19,'+',18,'!'],4],
  ['한 시간 늦어지면',25,'scene-wave-1',[...common,...time(7),5,6,19,18,'!'],'scene-wave-0',[...common,...time(7),11,12,'!'],13],
  ['다리 앞에서 짐 줄이기',25,'Beacon',[3,'+',0,1,'+',2,5,...time(8),'-1',6,19,18,'!'],'Beacon',[3,'+',0,1,'+',2,5,...time(8),9,11,12,15],15],
  ['금괴 대신 루비',8,'X',['A','+','J','C','+','D','Q','!'],'X',['A','+','J','+','C','D','Q','!'],3],
  ['금괴를 챙긴다면',8,'Y',['A','+','J','+','B','P','!'],'Y',['A','+','J','B','P','!'],3],
  ['정찰할 틈이 있을까?',25,'scene-scout-1',[...loaded,'?',11,12,'!'],'scene-scout-1',[...loaded,'.','?',...time(3),11,12,'.'],12],
  ['지금 바로 건너면?',25,'scene-scout-1',[...loaded,'.',11,12,'!'],'scene-scout-1',[...loaded,'.','?',...time(3),11,12,'.'],13]
];
export function demo(index,cat,side=0) {
  const row=scenes[index],seed=row[2+side*2],script=row[3+side*2];
  let run=start({profile:row[1],seed,cat,mode:'demo',attempt:'sample'});
  const ids=Object.keys(run.w.nodes);
  const item=p=>Object.values(run.w.items).find(i=>i.at===p).id;
  for(const a of script) {
    const {w,s}=run;
    const id=a==='!'?(w.game===fork?'BOARD_'+s.at:'BOARD'):a==='?'?'SCOUT':a==='.'?'WAIT':
      a==='+'?'TAKE_'+item(s.at):String(a).startsWith('-')?'DROP_'+item(ids[-a]):'MOVE_'+(ids[a]??a);
    run=apply(run,id);
  }
  return run;
}
