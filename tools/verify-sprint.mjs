// G02 설계 검산 전용. 브라우저와 제품 심판에서 가져다 쓰지 않는다.
import assert from 'node:assert/strict';

// A. 같은 노면도 번호를 붙여 6!개 배치와 3^6개 문자열을 직접 센다.
const sample='FMHWFW';
const freq=new Map();
function permute(prefix,rest) {
  if(!rest.length) freq.set(prefix,(freq.get(prefix)??0)+1);
  for(let i=0;i<rest.length;i++) permute(prefix+rest[i],rest.slice(0,i)+rest.slice(i+1));
}
permute('',sample);
assert.equal(freq.size,180);
for(const count of freq.values()) assert.equal(count,4);
const runs=new Map();
for(let k=0;k<3**6;k++){
  let energy=5, path='';
  for(const digit of k.toString(3).padStart(6,'0')){
    energy=Math.min(6,energy+[2,-1,-3][digit]);
    if(energy<0) break;
    path+='CPD'[digit];
  }
  if(path.length===6) runs.set(path,energy);
}
function distances(course,path) {
  const table={F:[6,8,11],M:[5,7,7],H:[4,7,9],W:[7,10,15]};
  let sum=0;
  return [...course].map((s,i)=>sum+=table[s]['CPD'.indexOf(path[i])]);
}
const policies=[
  e=>e>=3?'D':'C',
  e=>e?'P':'C',
  (e,s)=>s==='W'&&e>=3?'D':e<=3?'C':'P',
  (e,s,n,i)=>i<3?(e?'P':'C'):(e>=3?'D':'C'),
  (e,s,n)=>s==='W'&&e>=3?'D':n==='W'&&e<3?'C':e?'P':'C'
];
function cpu(course,policy){
  let e=5,path='';
  for(let i=0;i<6;i++){
    const a=policy(e,course[i],course[i+1],i);
    e=Math.min(6,e+({C:2,P:-1,D:-3})[a]);
    path+=a;
  }
  assert.equal(runs.get(path),e);
  return path;
}

// B. 진흙, 오르막, 뒷바람 두 칸을 직접 고른다. 체력별로 가능한 다음 체력을 표로 둔다.
const courses=new Set();
for(let m=0;m<6;m++) for(let h=0;h<6;h++)
  for(let w=0;w<6;w++) for(let v=w+1;v<6;v++){
    if(new Set([m,h,w,v]).size!==4) continue;
    const row=Array(6).fill('F');
    row[m]='M'; row[h]='H'; row[w]=row[v]='W';
    courses.add(row.join(''));
  }
assert.deepEqual(courses,new Set(freq.keys()));
const transitions=[{C:2},{C:3,P:0},{C:4,P:1},{C:5,P:2,D:0},
  {C:6,P:3,D:1},{C:6,P:4,D:2},{C:6,P:5,D:3}];
const gain={C:{F:6,M:5,H:4,W:7},P:{F:8,M:7,H:7,W:10},D:{F:11,M:7,H:9,W:15}};
function distribution(course){
  let layer=new Map([[5,1]]);
  for(const road of course){
    const next=new Map();
    for(const [key,count] of layer){
      const meters=Math.floor(key/10);
      for(const [action,e] of Object.entries(transitions[key%10])){
        const dest=(meters+gain[action][road])*10+e;
        next.set(dest,(next.get(dest)??0)+count);
      }
    }
    layer=next;
  }
  return layer;
}
// CPU도 별도 우선순위와 표로 다시 판정한다. 숨겨진 나머지 구간은 받지 않는다.
function verifySeat(path,course){
  let e=5,m=0;
  const moves=Array(5).fill('');
  const sums=Array(5).fill(0);
  const energies=Array(5).fill(5);
  for(let i=0;i<6;i++){
    const road=course[i];
    const wind=road==='W';
    const forecast=course[i+1];
    const batch=energies.map((value,j)=>{
      const choices=['DC','PC',(wind?'D':'')+(value>3?'PC':'C'),
        i<3?'PC':'DC',(wind?'D':'')+(forecast==='W'&&value<3?'C':'PC')];
      return [...choices[j]].find(a=>a in transitions[value]);
    });
    for(const [j,a] of batch.entries()){
      moves[j]+=a;
      sums[j]+=gain[a][road];
      energies[j]=transitions[energies[j]][a];
    }
    m+=gain[path[i]][road];
    e=transitions[e][path[i]];
  }
  return {moves,sums,m,e};
}
const gaps=new Map();
let reversals=0;
for(const course of courses){
  const counts=new Map();
  let max=-1,min=Infinity,top=[];
  for(const [path,e] of runs){
    const total=distances(course,path).at(-1);
    const id=10*total+e;
    counts.set(id,(counts.get(id)??0)+1);
    if(total>max){max=total;top=[]}
    if(total===max) top.push(path);
    min=Math.min(total,min);
  }
  assert.deepEqual(counts,distribution(course),course);
  const moves=policies.map(f=>cpu(course,f));
  const tracks=moves.map(p=>distances(course,p));
  const scores=tracks.map(d=>d.at(-1));
  const check=verifySeat(top[0],course);
  assert.deepEqual(check,{moves,sums:scores,m:max,e:runs.get(top[0])},course);
  const gap=max-Math.max(...scores);
  gaps.set(gap,1+(gaps.get(gap)??0));
  const leader=Math.max(...tracks.map(d=>d[4]));
  if(gap>0 && top.some(p=>distances(course,p)[4]<leader)) reversals++;
  if(course!==sample) continue;
  assert.equal(runs.size,338);
  assert.deepEqual([min,max],[35,56]);
  assert.deepEqual(top.sort(),['CPPDCD','DCCDCD','PCPDCD']);
  assert.deepEqual(top.map(p=>runs.get(p)),[0,2,1]);
  assert.deepEqual(scores,[50,47,55,47,53]);
  assert.deepEqual(moves,['DCDCDC','PPPPPC','PPCDCD','PPPCDC','PPPPCD']);
  const highlight=distances(course,'PCPDCD');
  assert.deepEqual(highlight,[8,13,20,35,41,56]);
  assert.equal(leader-highlight[4],2);
  assert.equal(gap,1);
  console.log('R01 | 주행법',runs.size,'| 최저',min,'| 최고',max,'| 최고 경로',top.length);
  console.log('주행법 / 구간별 누적 거리(m) / 남은 체력');
  for(const path of top.concat(moves))
    console.log(path,'/',distances(course,path).join(' '),'/',runs.get(path));
}
assert.deepEqual(gaps,new Map([[0,75],[1,38],[2,13],[3,44],[4,10]]));
console.log('고유 코스',courses.size,'| 배치별 중복 4 | 대조한 조합',courses.size*runs.size);
console.log('최고점과 선두 CPU 차이별 코스 수', [...gaps].sort().map(([d,n])=>d+'m '+n+'개').join(', '));
console.log('5구간에 CPU 선두보다 뒤진 뒤 최고점으로 단독 역전 가능한 코스',reversals);
console.log('전 코스 거리·체력 분포 및 CPU 5개 정책 교차 확인 PASS');
