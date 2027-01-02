import assert from 'node:assert/strict';
import {courses,R01,randomCourse,lineUp,raceView,runLeg,finish,passes} from '../src/sprint.mjs';

// This test constructs an independent tree using explicit transitions and gains.
const transition=[[2],[3,0],[4,1],[5,2,0],[6,3,1],[6,4,2],[6,5,3]];
const table={F:[6,8,11],H:[4,7,9],M:[5,7,7],W:[7,10,15]};
const all=courses();
assert.equal(new Set(all).size,180);
assert.deepEqual(Array.from({length:180},(_,i)=>randomCourse(()=>i)),all);
let draws=[2**32-1,7];
assert.equal(randomCourse(()=>draws.shift()),all[7]);
for(const invalid of ['FFFFFF','FMHWFF','FMHWFWF','',null])assert.throws(()=>lineUp(invalid));
let ties=0,reversals=0,runs=0,combinations=0;
for(const course of all){
  assert.equal([...course].sort().join(''),'FFHMWW');
  let top=-1,cpu=-1,reversal=false,count=0;
  function walk(race,meters,energy,behind=false) {
    const i=race.frames.length-1,v=raceView(race),last=race.frames.at(-1);
    assert.equal(v.road,course[i]??null);assert.equal(v.next,course[i+1]??null);
    if(i===6){
      const r=finish(race);runs++;count++;
      assert.deepEqual(r.winners,meters.flatMap((d,k)=>d===Math.max(...meters)?[k]:[]));
      if(meters[0]>top){top=meters[0];reversal=false}
      if(meters[0]===top&&behind)reversal=true;
      cpu=Math.max(...meters.slice(1));
      return;
    }
    assert.equal(finish(race),null);
    const available=e=>'CPD'.slice(0,transition[e].length);
    assert.equal(v.legal.map(a=>a.id).join(''),available(energy[0]));
    const wind=course[i]==='W',tail=course[i+1]==='W';
    const pref=['DC','PC',(wind?'D':'')+(energy[3]<4?'C':'PC'),i<3?'PC':'DC',
      (wind?'D':'')+(tail&&energy[5]<3?'C':'PC')];
    const cpus=pref.map((p,j)=>[...p].find(c=>available(energy[j+1]).includes(c)));
    for(const a of available(energy[0])){
      const next=runLeg(race,a),batch=[a,...cpus],row=next.frames.at(-1);
      const keys=batch.map(c=>'CPD'.indexOf(c)),m=keys.map((k,s)=>meters[s]+table[course[i]][k]);
      const e=keys.map((k,s)=>transition[energy[s]][k]),order=m.slice().sort((a,b)=>b-a);
      for(let j=0;j<6;j++){
        assert.equal(row[j].move,batch[j]);assert.equal(row[j].rank,order.indexOf(m[j])+1);
        assert.equal(row[j].m,m[j]);assert.equal(row[j].e,e[j]);
      }
      combinations++;
      walk(next,m,e,last[0].rank>1);
    }
  }
  walk(lineUp(course),Array(6).fill(0),Array(6).fill(5));
  assert.equal(count,338);assert(top>=cpu);
  if(top===cpu)ties++;else if(reversal)reversals++;
}
assert.deepEqual([runs,ties,reversals],[60840,75,55]);
const play=path=>[...path].reduce(runLeg,lineUp(R01));
const highlight=play('PCPDCD'),[a,b]=highlight.frames.slice(5);
assert.deepEqual([a[0].m,Math.max(...a.map(r=>r.m)),b[0].m,Math.max(...b.slice(1).map(r=>r.m))],[41,43,56,55]);
assert.deepEqual(passes(a,b,0),[1]);assert(finish(highlight).comeback);
assert.throws(()=>runLeg(highlight,'C'));
const tired=play('DPP'),raw=JSON.stringify(tired);
for(const id of ['P','D','d','C P',{},'__proto__'])assert.throws(()=>runLeg(tired,id));
assert.equal(JSON.stringify(tired),raw);
const x=lineUp('FMHWFW'),y=lineUp('FMWHWF');
assert.deepEqual(raceView(x),raceView(y));
assert.deepEqual(runLeg(x,'P').frames,runLeg(y,'P').frames);
assert.notDeepEqual(raceView(runLeg(x,'P')),raceView(runLeg(y,'P')));
console.log('G02 제품 전수 대조 PASS',all.length,'코스',runs,'완주',combinations,'동시 판정, 공동만',ties,'막판 단독 역전',reversals);
