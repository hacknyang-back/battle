import {sha256} from '@noble/hashes/sha2.js';

export const game='archipelago/1', generator='tide/2', legacy='tide/1', fog='fog/1', fork='fork-test/1';
export const versionFor=(profile,seed)=>profile===8||seed==='Beacon'||/^scene-/.test(seed)?legacy:generator;
export const titles={8:'갈라진 물길',25:'미지의 군도',50:'폭풍의 군도'};
export const goods=[['진주',1,3000],['금괴',2,7000],['루비',3,9000],['왕관',4,15000]];
export const sequence=n=>Array.from({length:n},(_,i)=>i);
export const pad=n=>String(n).padStart(2,'0');
const bytes=new TextEncoder();
export function draw(parts,n) {
  if(!Number.isSafeInteger(n)||n<1||n>2**32)throw Error('추첨 범위');
  for(let k=0;;k++) {
    const digest=sha256(bytes.encode(JSON.stringify([...parts,k])));
    const v=new DataView(digest.buffer,digest.byteOffset).getUint32(0);
    if(v<Math.floor(2**32/n)*n)return v%n;
  }
}
function stream(key,domain) {
  let i=0;
  return n=>draw([...key,domain,i++],n);
}
function shuffle(list,rand) {
  const a=list.slice();
  for(let i=a.length-1;i>0;i--) {
    const j=rand(i+1);
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
export const edgeKey=(a,b)=>a<b?a+'-'+b:b+'-'+a;
export const other=(e,p)=>e.a===p?e.b:e.b===p?e.a:null;
export function connect(w,a,b,zone=w.nodes[a],cost=1,cap=w.capacity) {
  const e={a,b,key:edgeKey(a,b),zone,cost,cap,safe:false};
  w.edges.push(e);
  return e;
}
export function addItem(w,id,at,kind) {
  const [name,weight,value]=goods[kind];
  w.items[id]={id,at,name,weight,value};
}
export function waterway(x) {
  const w={game:fork,profile:8,limit:8,capacity:5,start:'S',nodes:{S:0,A:0,J:0,B:1,P:1,C:2,D:2,Q:2},
    ports:[{at:'P',name:'북항',zone:1,due:7},{at:'Q',name:'남항',zone:2,due:8}],edges:[],items:{},
    events:[{id:1,start:3,end:9,alert:2,key:x?'B-J':'C-J',zone:0,kind:'close',prob:50,hit:true}]};
  for(const [a,b] of ['SA','AJ','JB','BP','JC','CD','DQ'])connect(w,a,b,w.nodes[a],1,a==='J'&&b==='B'?3:5);
  [...'AJC'].forEach((p,i)=>addItem(w,p,p,i));
  return w;
}
export function paths(w,start,avoid=null) {
  const q=[start],routes=new Map([[start,[]]]);
  for(const a of q)for(const e of w.edges) {
    const b=other(e,a);
    if(b&&b!==avoid&&!routes.has(b)) {
      routes.set(b,[...routes.get(a),e]);q.push(b);
    }
  }
  return routes;
}
function terrain(w,ids,R,rand,fixed) {
  const to=sequence(R).map(r=>(r+R/5)%R);
  if(!fixed) {
    // A swap must change the pair of regions without making a local link.
    const pairs=sequence(R).flatMap(i=>sequence(i).filter(j=>to[i]!==j&&to[j]!==i).map(j=>[i,j]));
    const [i,j]=pairs[rand(pairs.length)];
    [to[i],to[j]]=[to[j],to[i]];
  }
  for(let r=0;r<R;r++) {
    const node=i=>ids[r*5+i];
    for(let j=0;j<5;j++)connect(w,node(j),node((j+1)%5));
    const a=fixed?1:[0,2,3,4][rand(4)];
    connect(w,node(a),node((a+2)%5));
    connect(w,node(2),ids[(r+1)%R*5]);
    connect(w,node(4),ids[to[r]*5+1]);
  }
}
function cargo(w,ids,R,rand) {
  const tags=shuffle(sequence(100),rand), portSet=new Set(w.ports.map(p=>p.at));
  for(let offset=0;offset<R;offset+=5) {
    const crown=shuffle([1,2,3,4],rand).slice(0,2);
    const rest=shuffle([0,0,1,1,1,2,2],rand);
    for(let i=0;i<5;i++) {
      const row=ids.slice((i+offset)*5,(i+offset+1)*5);
      const slots=shuffle(row.filter(p=>!portSet.has(p)&&p!==w.start),rand);
      if(!i&&!offset) {
        const easy=row[rand(2)?1:4];
        slots.splice(slots.indexOf(easy),1);slots.unshift(easy);
      }
      const first=i===0?0:crown.includes(i)?3:rest.pop();
      for(const [j,k] of [first,rest.pop()].entries())addItem(w,'I'+pad(tags.pop()),slots[j],k);
    }
  }
}
// Static traffic proxy, before any player moves. Count treasure-to-port paths.
function traffic(w) {
  const counts=new Map(w.edges.map(e=>[e,0]));
  for(const p of w.ports) {
    const routes=paths(w,p.at);
    for(const item of Object.values(w.items))
      for(const edge of routes.get(item.at))counts.set(edge,counts.get(edge)+1);
  }
  return counts;
}
function weather(w,R,key) {
  const counts=key[1]===generator?traffic(w):null;
  const first=sequence(R).filter(r=>r===0||w.edges.some(e=>[w.nodes[e.a],w.nodes[e.b]].includes(r)&&[w.nodes[e.a],w.nodes[e.b]].includes(0)));
  const near=(e,p)=>!!other(e,p);
  const targets=stream(key,'target'), strength=stream(key,'strength'), fate=stream(key,'outcome');
  const schedule=R===5?[4,8,12,16]:[4,7,10,13,16,19,22,25,28];
  for(const [i,start] of schedule.entries()) {
    const kind=['close','wave','wind','close'][i%4],alert=start-2;
    const eligible=w.edges.filter(e=>!e.safe&&(kind==='close'||e.cost===(kind==='wave'?1:2))&&
      !w.events.some(ev=>ev.key===e.key&&alert<ev.end));
    if(!eligible.length)return false;
    const focus=[e=>w.nodes[e.a]!==w.nodes[e.b],e=>w.ports.some(p=>near(e,p.at)),
      e=>Object.values(w.items).some(p=>near(e,p.at))][(i+2)%3];
    const origin=i?targets(R):first[targets(first.length)];
    const favored=i?eligible.filter(focus):eligible.filter(e=>first.includes(e.zone));
    let pool=favored.length?favored:eligible;
    if(counts) {
      const pearl=Object.values(w.items)[0].at;
      const score=e=>i?counts.get(e):Number(near(e,pearl)&&!near(e,w.start))*100+counts.get(e);
      const peak=Math.max(...pool.map(score));
      pool=pool.filter(e=>score(e)===peak);
    }
    let options;
    for(let j=0;j<R;j++) {
      options=pool.filter(e=>e.zone===(origin+j)%R);
      if(options.length)break;
    }
    const edge=options[targets(options.length)],prob=strength(2)?70:30;
    w.events.push({id:i+1,start,alert,end:start+(kind==='wind'?4:3),key:edge.key,zone:edge.zone,kind,prob,hit:fate(100)<prob});
  }
  return true;
}
function candidate(n,seed,index,fixed,version) {
  const R=n/5, key=[game,version,n,seed,index];
  const ids=shuffle(sequence(100),stream(key,'alias')).slice(0,n).map(i=>'N'+pad(i));
  const w={game,profile:n,limit:R===5?20:30,capacity:R===5?6:8,start:ids[0],edges:[],nodes:{},ports:[],items:{},events:[]};
  ids.forEach((p,i)=>w.nodes[p]=Math.floor(i/5));
  terrain(w,ids,R,stream(key,'terrain'),fixed);
  const dest=R===5?[12,18]:[18,27,38];
  w.ports=dest.map((v,i)=>({at:ids[v],name:['달빛항','노을항','별빛항'][i],zone:w.nodes[ids[v]],due:(R===5?[16,20]:[20,25,30])[i]}));
  const routes=paths(w,w.start);
  if(routes.size!==n||new Set(w.edges.map(e=>e.key)).size!==w.edges.length||
    ids.some(a=>![2,3,4,5].includes(w.edges.filter(e=>other(e,a)).length)))return;
  const alternate=paths(w,w.start,w.start);
  if(w.ports.some(p=>!alternate.has(p.at)||!paths(w,w.start,other(routes.get(p.at)[0],w.start)).has(p.at)))return;
  for(const e of routes.get(w.ports.at(-1).at))e.safe=true;
  cargo(w,ids,R,stream(key,'loot'));
  const pearl=Object.values(w.items)[0].at;
  const lanes=shuffle(w.edges.filter(e=>!e.safe&&(version===legacy||other(e,w.start)!==pearl)),stream(key,'lanes'));
  for(const e of lanes.splice(0,6*R/5))e.cost=2;
  for(const e of lanes.splice(0,4*R/5))e.cap=3;
  if(!weather(w,R,key))return;
  return w;
}
export function createWorld(profile,seed,fixed=false,version=versionFor(profile,seed)) {
  if(![legacy,generator].includes(version)||version===generator&&versionFor(profile,seed)===legacy)throw Error('지도 버전 오류');
  if(![8,25,50].includes(profile)||typeof seed!=='string'||!/^[-A-Za-z0-9]{1,64}$/.test(seed))throw Error('지도 조건 오류');
  if(profile===8)return waterway(seed==='X'||seed!=='Y'&&draw([fork,seed],2)===0);
  // Curated tutorials use a public layout and explicitly scripted weather.
  if(profile===25&&/^scene-(close|wave|scout)-[01]$/.test(seed)) {
    const w=createWorld(25,'Beacon');
    const [,scene,bit]=seed.split('-'),ids=Object.keys(w.nodes);
    const [a,b,start,kind]=scene==='close'?[5,6,4,'close']:scene==='wave'?[9,11,13,'wave']:[9,11,14,'close'];
    w.events=[{id:1,key:edgeKey(ids[a],ids[b]),zone:1,kind,start,end:start+3,alert:start-2,prob:70,hit:bit==='1'}];
    return w;
  }
  for(let i=0;i<64;i++) {
    const w=candidate(profile,seed,i,fixed,version);
    if(w)return {...w,attempts:i+1,fallback:null};
  }
  const backup=candidate(profile,'reserve',0,true,version);
  if(!backup)throw Error('예비 지도 오류');
  return {...backup,attempts:64,fallback:'구조 검사 64회 실패'};
}
