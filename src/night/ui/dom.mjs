// 글자는 언제나 textContent로만 넣는다. 남의 작전과 말이 태그가 되는 일은 없다.
const svgTags=new Set(['svg','path','circle','ellipse','rect','g','line','text','polygon']);
export function h(tag,props={},...kids){
  const [name,...cls]=tag.split('.');
  const e=svgTags.has(name)?document.createElementNS('http://www.w3.org/2000/svg',name):document.createElement(name);
  if(cls.length)e.setAttribute('class',cls.join(' '));
  for(const [k,v] of Object.entries(props??{})){
    if(v===undefined||v===null||v===false)continue;
    if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
    else if(k==='value'||k==='checked'||k==='disabled'||k==='open')e[k]=v;
    else if(k==='style'&&typeof v==='object')for(const [p,x] of Object.entries(v))e.style.setProperty(p,x);
    else e.setAttribute(k,v===true?'':String(v));
  }
  put(e,kids);
  return e;
}
export function put(e,kids){for(const k of [kids].flat(9))if(k!==null&&k!==undefined&&k!==false&&k!=='')e.append(k instanceof Node?k:String(k));return e}
export const fill=(e,...kids)=>{e.replaceChildren();return put(e,kids)};
const pips={1:[[5,5]],2:[[3,3],[7,7]],3:[[2.6,2.6],[5,5],[7.4,7.4]],4:[[3,3],[7,3],[3,7],[7,7]],5:[[2.8,2.8],[7.2,2.8],[5,5],[2.8,7.2],[7.2,7.2]],6:[[3,2.5],[7,2.5],[3,5],[7,5],[3,7.5],[7,7.5]]};
export const die=(n,cls='')=>h('svg.die'+(cls?'.'+cls:''),{viewBox:'0 0 10 10','aria-hidden':'true'},h('rect',{x:.4,y:.4,width:9.2,height:9.2,rx:2}),pips[n].map(([x,y])=>h('circle',{cx:x,cy:y,r:n===1?1.5:1})));
export const fish=(cls='')=>h('svg.fish'+(cls?'.'+cls:''),{viewBox:'0 0 24 14','aria-hidden':'true'},h('path',{d:'M1 7Q7 0 15 3Q18 5 19 6L23 2V12L19 8Q18 9 15 11Q7 14 1 7Z'}),h('circle',{cx:6,cy:6,r:1.1}));
export const num=n=>n.toLocaleString('en-US');
export const big=n=>n<1e6?num(n):n<1e8?num(Math.round(n/1e3)/10).replace(/\.0$/,'')+'만':n<1e12?num(Math.round(n/1e7)/10)+'억':num(Math.round(n/1e11)/10)+'조';
export const face=(id,cls='face')=>h('img.'+cls,{src:pictures[id],alt:'',draggable:'false'});
