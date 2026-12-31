// Two independent fork oracles. Only the reporting key and assertions are shared.
import assert from 'node:assert/strict';
export const key=(t,p,b,d,z)=>[t,p,[...b].sort().join(''),[...d].sort().join(''),+z].join('/');
export function recursive(x) {
  const graph=new Map(), weights={A:1,J:2,C:3}, prices={A:3000,J:7000,C:9000};
  function visit(t,p,b,d,z=false) {
    const id=key(t,p,b,d,z);
    if(graph.has(id))return id;
    const next={}, r={next,total:0,board:0,best:0,wins:0};
    graph.set(id,r);
    if(z||t===8) {
      r.total=1;
      if(z) {r.board=r.wins=1;for(const i of b) r.best+=prices[i]}
      return id;
    }
    const move=(a,q=p,u=b,v=d,end=false)=>next[a]=visit(t+1,q,u,v,end);
    let load=0;
    for(const i of b) {
      load+=weights[i];
      move('DROP_'+i,p,new Set([...b].filter(y=>y!==i)),new Set([...d,i]));
    }
    if(weights[p]+load<=5&&!b.has(p)&&!d.has(p))move('TAKE_'+p,p,new Set([...b,p]));
    if(({P:7,Q:8})[p]>t)move('BOARD_'+p,p,b,d,true);
    move('WAIT');
    for(const edge of ['SA','AJ','JB','BP','JC','CD','DQ']) {
      if(!edge.includes(p)||edge==='JB'&&load>3||t>=3&&edge===(x?'JB':'JC'))continue;
      const dest=edge.replace(p,'');
      move('MOVE_'+dest,dest);
    }
    for(const n of Object.values(next)) {
      const a=graph.get(n);
      r.total+=a.total;r.board+=a.board;
      if(a.best>r.best){r.best=a.best;r.wins=0}
      if(a.best===r.best)r.wins+=a.wins;
    }
    return id;
  }
  const root=visit(0,'S',new Set(),new Set()),r=graph.get(root);
  return {root,graph,stats:[graph.size,r.total,r.board,r.best,r.wins]};
}
export function forward(x) {
  const adj=['A','SJ','ABC','JP','B','JD','CQ','D'], names='SAJBPCDQ';
  const items=m=>[...'AJC'].filter((_,i)=>m>>i&1);
  const graph=new Map();
  let total=0,board=0,best=0,wins=0;
  function add(t,i,held,lost,end,count) {
    const id=key(t,names[i],items(held),items(lost),end);
    if(!graph.has(id))graph.set(id,{t,i,held,lost,end,count:0,next:{}});
    graph.get(id).count+=count;
    return id;
  }
  const root=add(0,0,0,0,false,1);
  for(const {t,i,held:h,lost:l,end,count:c,next} of graph.values()) {
    if(end||t>=8) {
      total+=c;
      if(end) {
        board+=c;
        const value=(h&1?3000:0)+(h&2?7000:0)+(h&4?9000:0);
        if(value>best){wins=0;best=value}
        if(value===best)wins+=c;
      }
      continue;
    }
    const w=[0,1,2,3,3,4,5,6][h],u=t+1;
    for(const dest of adj[i]) {
      const j=names.indexOf(dest), pair=Math.min(i,j)*10+Math.max(i,j);
      if(pair===23&&(w>=4||x&&u>=4)||pair===25&&!x&&u>=4)continue;
      next['MOVE_'+dest]=add(u,j,h,l,false,c);
    }
    next.WAIT=add(u,i,h,l,false,c);
    if(i===4&&u<8||i===7)next['BOARD_'+names[i]]=add(u,i,h,l,true,c);
    for(let a=0;a<3;a++) {
      const mask=1<<a;
      if(h&mask)next['DROP_'+'AJC'[a]]=add(u,i,h^mask,l|mask,false,c);
      if(i===[1,2,5][a]&&!((h|l)&mask)&&w+a<5)next['TAKE_'+names[i]]=add(u,i,h|mask,l,false,c);
    }
  }
  return {root,graph,stats:[graph.size,total,board,best,wins]};
}
export function terrain(R) {
  const g=Array.from({length:5*R},()=>[]);
  function link(i,j){g[i].push(j);g[j].push(i)}
  for(let a=0;a<g.length;a+=5) {
    for(let j=0;j<5;j++)link(a+j,a+(j+1)%5);
    link(a+1,a+3);link(a+2,(a+5)%g.length);link(a+4,(a+R+1)%g.length);
  }
  function distances(i) {
    const q=[i],d=[];d[i]=0;
    for(const a of q)for(const b of g[a])if(d[b]==null){d[b]=d[a]+1;q.push(b)}
    return d;
  }
  const paths=[];
  function walk(a,seen) {
    const k=seen.length;
    paths[k]=(paths[k]??0)+1;
    if(k<10)for(const b of g[a])if(!seen.includes(b))walk(b,[...seen,a]);
  }
  walk(0,[]);
  const d=distances(0);
  return [g.length,g.flat().length/2,...[3,4].map(k=>g.filter(a=>a.length===k).length),
    Math.max(...g.flatMap((_,i)=>distances(i))),...[5,8,10].map(i=>paths[i]),
    ...(R===5?[12,18]:[18,27,38]).map(i=>d[i])];
}
export function verify() {
  const policies=new Map(),worlds=[];
  for(const x of [true,false]) {
    const a=recursive(x),b=forward(x);
    assert.deepEqual(a.stats,b.stats);
    assert.deepEqual(a.stats,x?[354,14198,79,16000,1]:[237,11788,67,10000,1]);
    for(const [k,r] of a.graph)assert.deepEqual(r.next,b.graph.get(k).next,k);
    const line=[];
    let r=a.graph.get(a.root);
    while(Object.keys(r.next).length) {
      const action=Object.keys(r.next).find(v=>a.graph.get(r.next[v]).best===r.best);
      line.push(action);r=a.graph.get(r.next[action]);
    }
    console.log(x?'X':'Y',a.stats,line.join(' '));
    function prefix(k,h) {
      const r=a.graph.get(k);
      if(h.length===3){
        const p=h.join(' ');
        if(x)policies.set(p,[r.best]);else policies.get(p).push(r.best);
      } else for(const [act,n] of Object.entries(r.next))prefix(n,[...h,act]);
    }
    prefix(a.root,[]);worlds.push(a);
  }
  const pairs=[...policies.values()];
  const values=[Math.max(...pairs.map(([a,b])=>(a+b)/2)),Math.max(...pairs.map(p=>Math.min(...p))),
    worlds.reduce((s,w)=>s+w.stats[3]/2,0)];
  assert.deepEqual(values,[11500,10000,13000]);
  const [u,v,w]=['MOVE_A MOVE_J TAKE_J','MOVE_A TAKE_A MOVE_J','MOVE_A MOVE_J MOVE_C'].map(p=>policies.get(p));
  assert.deepEqual([u,v,w],[[16000,7000],[12000,10000],[9000,9000]]);
  const cross=(v[1]-u[1])/(u[0]-u[1]-v[0]+v[1]);
  assert.equal(cross,3/7);
  console.log('공통 접두어',pairs.length,'평균·최저 보장·전경',values,'정보 가치',values[2]-values[0],'교차',cross);
  for(const R of [5,10]) {
    const t=terrain(R);
    assert.deepEqual(t,R===5?[25,40,20,5,6,54,330,1081,5,4]:[50,80,40,10,7,56,443,1656,6,7,4]);
    console.log('기본 지형',t.join(' '));
  }
  return worlds;
}
if(import.meta.main)verify();
