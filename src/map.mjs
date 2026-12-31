import {island, result} from './island.mjs';

export const sites = {
  S:[80,224,'출발섬'], A:[210,275,'조개밭'], L:[292,153,'등대'],
  J:[407,222,'갈림길'], R:[440,85,'왕관굴'], B:[558,184,'나무다리'],
  P:[712,136,'막배'], C:[407,349,'산호초'], D:[537,372,'야자숲'],
  E:[655,342,'바위턱'], F:[735,249,'모래톱']
};

const palm = `<g stroke="#244857" stroke-width="2.4" stroke-linejoin="round">
<path fill="#ac683a" d="M-5 5Q3-16-5-39L-1-43Q12-19 4 5Z"/>
<path stroke="#f8bd65" d="M1-4l4-1m-5-8 5-1m-6-9 4-1"/>
<path fill="#098264" d="M-3-38Q-28-58-37-28L-24-34 -23-30Q-12-37-3-38M-3-38Q21-61 30-30L20-35 17-33Z"/>
<path fill="#59ce63" d="M-3-38Q-18-71-33-48L-20-47 -20-43ZM-3-38Q-3-65 19-59L13-52 14-49Z"/>
<path fill="#3bb550" d="M-3-38Q-25-39-21-13L-13-23 -11-20ZM-3-38Q17-45 19-16L10-24 9-21Z"/>
<circle cx="-5" cy="-35" r="4" fill="#ad6439"/><circle cx="2" cy="-34" r="4" fill="#d48a3d"/></g>`;
const rock=`<path fill="#56748a" d="M-20 0-16-18-5-26 9-24 20-8 17 0Z"/><path fill="#a4b9bd" d="M-20 0-16-18-5-26 9-24-5-17-12 0Z"/>`;
const ground=`<ellipse cy="6" rx="59" ry="31" fill="#cbfff2" opacity=".35"/>
<ellipse cy="7" rx="51" ry="24" fill="none" stroke="#e6fff4" stroke-width="3" stroke-dasharray="83 8 40 9"/>
<path fill="#a95a2d" d="M-45-2V8Q-43 20-18 21Q0 30 25 20Q46 18 45 1Z"/>
<ellipse cy="3" rx="46" ry="19" fill="#efa650"/>
<ellipse cy="-2" rx="46" ry="19" fill="#ffe391" stroke="#fff6ca" stroke-width="2"/>
<path fill="#db9d54" d="M-32 3h6l-2 3h-4zm55 4 5-1-1 3h-4z"/>`;
const grass=`<ellipse cy="-6" rx="36" ry="14" fill="#338147"/><ellipse cy="-10" rx="36" ry="13" fill="#95d944"/><path fill="#48af44" d="M-29-5l-6-10 8 4 3-6 3 11M21-9l4-9 3 6 8-4-6 9"/>`;
const sparkle=`<path fill="#fffbd2" d="M0-10 2-2 9 0 2 2 0 10-2 2-9 0-2-2Z"/>`;
const tokens={
  A:`<path fill="#f489a4" d="M-22-6Q-34-27-20-24Q-17-35-8-30Q0-42 8-30Q17-35 20-24Q34-27 22-6Q0 11-22-6Z"/>
  <path fill="#ffd2d6" d="M-21-23 0-5 21-23 0-1ZM-9-29 0-9 9-29 0-5Z"/><circle cy="-11" r="12" fill="#fff"/><path d="M-9-6Q5 0 10-15Q11 3-9-6" fill="#b6a8f9" stroke="none"/>`,
  L:`<path fill="#ffb522" d="M-23-4-16-20 11-20 22-13 17 0-12 0Z"/><path fill="#ffec5e" d="m-16-20 10 6 28 1-11-7Z"/><path d="M-6-14-12 0"/>`,
  R:`<path fill="#ffc025" d="m-18-3-6-27 14 12L0-35 10-18 24-30 18-3Z"/><path fill="#fff17d" d="M-18-9H18V-2H-18Z"/><path fill="#ff5363" d="M0-23 5-17 0-12-5-17Z"/>`,
  C:`<path stroke="#a63a3a" stroke-width="12" d="M0 0v-35M0-12Q-20-12-20-28M0-8Q19-8 19-20M0-23Q10-23 10-32"/><path stroke="#ff7366" stroke-width="7" d="M0 0v-35M0-12Q-20-12-20-28M0-8Q19-8 19-20M0-23Q10-23 10-32"/>`
};
const ship=`<g stroke="#243951" stroke-width="3" stroke-linejoin="round">
<path d="M-7 4V-86" stroke-width="5"/><path fill="#ff5948" d="M-6-87 28-80-6-72Z"/>
<path fill="#fff5ce" d="M-12-66Q-22-31-43-19L-12-17ZM0-67Q37-51 42-20H0Z"/>
<path fill="#ff7554" stroke="none" d="M2-58Q21-47 28-39L32-32 2-43Z"/>
<path fill="#af562e" d="M-54-15Q-10-6 55-15L40 7Q17 17-35 9Z"/>
<path fill="#ffc352" d="M-53-15Q0-7 55-15L50-7Q0 0-47-8Z"/>
<circle cx="-21" r="3"/><circle r="3"/><circle cx="21" r="3"/></g>
<path d="M-62 6q16 8 31 5t36 1 39-3 19-6" fill="none" stroke="white" stroke-width="4"/>`;
const decor={
  S:`<g transform="translate(-21 -9) scale(.8)">${palm}</g><path d="M20-5v-40" stroke="#774b2b" stroke-width="4"/><path d="M20-46v20l27-12Z" fill="#fc6847"/>`,
  L:`<g transform="translate(-17 -8)" stroke="#253d52" stroke-width="2.5"><path fill="ivory" d="M-14 0-9-50H9L14 0Z"/><path fill="#f65647" stroke="none" d="M-10-37H10L11-24H-11ZM-13-12H13L14 0H-14Z"/><path fill="#ffda49" d="M-10-50v-15H10v15Z"/><path fill="#f65647" d="M-16-65 0-78 16-65Z"/><path d="M-16-49h32" stroke-width="6"/></g>`,
  J:`<path d="M0-3v-47" stroke="#73472c" stroke-width="7"/><path fill="#ffbd67" stroke="#7c462d" stroke-width="3" d="M-21-48H17L28-40 17-32H-21ZM20-28H-17L-27-21-17-15H20Z"/>`,
  R:`<path fill="#485470" stroke="#32445c" stroke-width="3" d="M-42-3-31-36-12-49 16-47 35-28 41-3Z"/><path fill="#9094a8" d="M-41-6-30-35-11-48 16-46-15-32Z"/><path fill="#1b2941" d="M-24-4Q-24-43 0-41Q24-43 24-4Z"/>`,
  D:`<g transform="translate(-13 -9)">${palm}</g><g transform="translate(22 -4) scale(.68)">${palm}</g>`,
  E:`<g transform="translate(-9 -5) scale(1.3)">${rock}</g><g transform="translate(17 -2) scale(.7)">${rock}</g>`,
  F:`<path fill="#ff7752" d="M-10-18-5-9 5-12 0-4 4 4-6 1-14 7-13-3-23-9-12-10Z"/>`
};
const at=(x,y,body)=>`<g transform="translate(${x} ${y})">${body}</g>`;
const path=edge=>edge.split('').map(id=>sites[id].slice(0,2).join(',')).join(' L');
export function drawMap() {
  const water=`<defs>
  <linearGradient id="sea" x2=".15" y2="1"><stop stop-color="#147eac"/><stop offset=".55" stop-color="#14b5c2"/><stop offset="1" stop-color="#087dae"/></linearGradient>
  <pattern id="waves" width="133" height="87" patternUnits="userSpaceOnUse">
  <path d="M19 24q6 6 12 0q6 6 12 0M79 65q8 6 16 0M84 15h5M6 70h6" stroke="#d4fffc" stroke-linecap="round" opacity=".36" stroke-width="3" fill="none"/>
  </pattern></defs>
  <rect width="800" height="450" fill="url(#sea)"/>
  <path d="M0 114Q80 91 130 140T244 107 370 99 555 110 800 38V309Q583 487 441 414T140 360 0 344Z" fill="#49e0cd" opacity=".28"/>
  <rect width="800" height="450" fill="url(#waves)"/>
  <g transform="translate(45 418) scale(1.9)">${ground}${grass}${palm}</g>
  <g transform="translate(800 411) scale(1.55)">${ground}${palm}</g>
  <g transform="translate(611 31) scale(.39)">${ground}${palm}</g>
  <path d="M112 101q11-7 21 3 6-13 18-13M170 73q7-5 14 2 5-9 13-8" stroke="#f7fffd" stroke-width="4" stroke-linecap="round" fill="none"/>
  <g fill="#fff"><text x="23" y="38" font-weight="bold" font-size="21">⚑ 막배섬</text></g>`;
  const roads=island.edges.map(e=>`<path id="road${e}" class="road" d="M${path(e)}"/>`).join('');
  const nodes=Object.entries(sites).map(([id,[x,y,name]])=>{
    const bridge=`<g transform="rotate(-16)" stroke="#67492e" stroke-width="3">
      <path d="M-63-12H63 M-63 12H63"/>${Array.from({length:9},(_,i)=>`<rect x="${i*14-63}" y="-17" width="13" height="34" rx="3" fill="#f4b566"/>`).join('')}</g>`;
    const base=id==='P'?'<g id="boat">'+ship+'</g>':id==='B'?bridge:ground+('SLJD'.includes(id)?grass:'')+(decor[id]||'');
    const token=tokens[id]?`<g id="item${id}" transform="translate(${id==='L'?14:0} -3)" stroke-linejoin="round" stroke-linecap="round" stroke="#583048" stroke-width="2.3" fill="none">${tokens[id]}<g stroke="none">${at(24,-34,sparkle)}</g></g>`:'';
    const w=name.length*19+20;
    return at(x,y,base+token+`<g class="site" id="site${id}"><rect x="${-w/2}" y="19" width="${w}" height="29" rx="11"/><text y="40" text-anchor="middle">${name}</text></g>`);
  }).join('');
  return `<svg aria-hidden="true" viewBox="0 0 800 450">${water}${roads}${nodes}<path id="tide" stroke="#ff6655" stroke-width="6" d="M0 447H800"/></svg><div id="marker"></div>`;
}

export function paintMap(frames,turn) {
  const s=frames[turn];
  const [x,y]=sites[s.at];
  const marker=document.querySelector('#marker');
  const offset={S:[0,-42],A:[0,-32],L:[65,-3],R:[-67,0],P:[-73,7],
    C:[-61,1],D:[-58,0],F:[-7,19]}[s.at]??[0,0];
  marker.style.left=(x+offset[0])/8+'%';
  marker.style.top=(y+offset[1])/4.5+'%';
  marker.dataset.at=s.at;
  const walked=new Set(frames.slice(1,turn+1).map((f,i)=>frames[i].at+f.at));
  for(const e of island.edges) document.querySelector('#road'+e).classList.toggle('walked',walked.has(e)||walked.has(e[1]+e[0]));
  for(const id of Object.keys(sites)) document.querySelector('#site'+id).classList.toggle('here',s.at===id);
  for(const [i,item] of island.items.entries()) document.querySelector('#item'+item.at).style.display=(s.bag|s.discarded)&(1<<i)?'none':'';
  document.querySelector('#tide').style.transform='scaleX('+s.t/island.rules.limit+')';
  document.querySelector('#map').setAttribute('aria-label','현재 위치 '+sites[s.at][2]+' · '+result(s).t+'수');
}
