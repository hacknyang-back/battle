import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {courses,lineUp,runLeg,raceView,finish} from '../src/sprint.mjs';
import {watch,strategies} from '../src/sprint-watch.mjs';

// The upper bound may inspect all six surfaces. Select the first tied path in C,P,D order.
function oracle(race) {
  if(finish(race))return race;
  return raceView(race).legal.map(a=>oracle(runLeg(race,a.id)))
    .reduce((a,b)=>finish(b).meters>finish(a).meters?b:a);
}
const names=[...strategies,'사후 상한'];
const rows=names.map(strategy=>({strategy,meters:0,solo:0,joint:0,last:0,sharedLast:0,reversal:0,energySpent:0,left:0,atMax:0}));
const maps=courses();
for(const course of maps){
  const best=oracle(lineUp(course));
  rows.forEach((row,k)=>{
    const race=k===strategies.length?best:watch('neo',k,true,course).race;
    const r=finish(race),last=race.frames[6],min=Math.min(...last.map(v=>v.m));
    assert(r.meters<=finish(best).meters);
    row.meters+=r.meters;
    if(r.rank===1){
      if(r.winners.length===1)row.solo++;else row.joint++;
      if(r.comeback)row.reversal++;
    }
    if(r.meters===min){
      row.last++;
      if(last.filter(v=>v.m===min).length>1)row.sharedLast++;
    }
    row.left+=last[0].e;
    row.energySpent+=race.frames.slice(1).reduce((n,f)=>n+({C:0,P:1,D:3})[f[0].move],0);
    if(r.meters===finish(best).meters)row.atMax++;
  });
}
const mean=v=>+(v/maps.length).toFixed(3);
for(const row of rows){
  for(const k of ['meters','left','energySpent'])row[k]=mean(row[k]);
  for(const k of ['solo','joint','last','reversal'])row[k+'Pct']=+(100*row[k]/maps.length).toFixed(2);
}
assert.equal(rows.at(-1).joint,75);
assert.equal(rows.at(-1).solo,105);
assert(rows.slice(0,-1).every(row=>row.atMax<180));
console.table(rows);
mkdirSync('dist/regression',{recursive:true});
writeFileSync('dist/regression/sprint-balance.json',JSON.stringify({courses:maps.length,rows},null,2)+'\n');
