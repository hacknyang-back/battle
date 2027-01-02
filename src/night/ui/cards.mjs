// 결과 카드. 캔버스에 글자로만 그린다. 서버로 보내지 않는다.
import {gameNames} from './theater.mjs';
import {nameOf} from '../ask.mjs';
import {big} from './dom.mjs';
import {verdict} from '../words.mjs';
import {markOf} from '../score.mjs';
export const shapes={tall:[1080,1350],wide:[1200,630]};
export const kinds={brag:'자랑',grudge:'억울',tactic:'작전 성공'};
// 작전 성공은 작전을 쓰고 시작보다 높이 끝났을 때만 고를 수 있다.
export const fits=(rec,f)=>Object.keys(kinds).filter(k=>k!=='tactic'||rec.tactic&&f.end.score>5);
const ink='#12172b',cream='#fff3d9';
const skins={brag:{bg:['#ffb52e','#ff7a3d'],tag:'오늘의 자랑',accent:'#12172b'},grudge:{bg:['#3b4a8c','#161d40'],tag:'오늘 제일 억울한 판',accent:'#ff6a4d'},tactic:{bg:['#2fbf9b','#0f6f78'],tag:'작전 성공',accent:'#12172b'}};
const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
export function wrap(x,text,width,max){
  const lines=[];let line='';
  for(const word of text.split(' ')){
    const next=line?line+' '+word:word;
    if(x.measureText(next).width<=width){line=next;continue}
    if(line)lines.push(line);line='';
    for(const c of word){if(x.measureText(line+c).width>width){lines.push(line);line=''}line+=c}
  }
  if(line)lines.push(line);
  if(lines.length>max){lines.length=max;while(x.measureText(lines[max-1]+'…').width>width)lines[max-1]=lines[max-1].slice(0,-1);lines[max-1]+='…'}
  return lines;
}
function slab(x,a,b,w,h,r,fill,line=8){x.beginPath();x.roundRect(a+10,b+12,w,h,r);x.fillStyle=ink;x.fill();x.beginPath();x.roundRect(a,b,w,h,r);x.fillStyle=fill;x.fill();x.lineWidth=line;x.strokeStyle=ink;x.stroke()}
export async function card(rec,f,{kind='brag',shape='tall',tactic=true}={}){
  const [W,H]=shapes[shape],c=document.createElement('canvas');c.width=W;c.height=H;
  const x=c.getContext('2d'),s=skins[kind],tall=shape==='tall',v=verdict(rec,f),game=gameNames[rec.season.split('/')[0]];
  const font=(size,weight=900)=>x.font=weight+' '+size+'px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  const g=x.createLinearGradient(0,0,W*.4,H);g.addColorStop(0,s.bg[0]);g.addColorStop(1,s.bg[1]);x.fillStyle=g;x.fillRect(0,0,W,H);
  // 햇살처럼 퍼지는 줄무늬
  x.save();x.translate(tall?W*.5:W*.2,tall?H*.36:H*.5);x.fillStyle='#ffffff18';for(let i=0;i<14;i++){x.rotate(Math.PI/7);x.beginPath();x.moveTo(0,0);x.lineTo(1600,-120);x.lineTo(1600,120);x.fill()}x.restore();
  const pic=await load(pictures[rec.cat]),ref=await load(kind==='grudge'?pictures.refSofa:pictures.refCat);
  x.textBaseline='alphabetic';
  const P=tall?70:54;
  // 머리띠
  font(tall?40:32);const tag=s.tag,tw=x.measureText(tag).width+56;slab(x,P,P,tw,tall?78:62,20,cream,6);x.fillStyle=ink;x.fillText(tag,P+28,P+(tall?54:43));
  font(tall?36:28);x.fillStyle=cream;x.textAlign='right';x.fillText(game,W-P,P+(tall?52:42));x.textAlign='left';
  // 얼굴
  const R=tall?190:128,cx=tall?W/2:P+R+8,cy=tall?410:H/2+28;
  x.beginPath();x.arc(cx+10,cy+12,R,0,7);x.fillStyle=ink;x.fill();x.beginPath();x.arc(cx,cy,R,0,7);x.fillStyle=cream;x.fill();x.lineWidth=10;x.strokeStyle=ink;x.stroke();
  x.save();x.beginPath();x.arc(cx,cy,R-6,0,7);x.clip();const k=Math.max(2*R/pic.width,2*R/pic.height);x.drawImage(pic,cx-pic.width*k/2,cy-pic.height*k/2,pic.width*k,pic.height*k);x.restore();
  const rh=tall?250:170,rw=ref.width*rh/ref.height;x.drawImage(ref,tall?W-P-rw+20:cx+R-rw*.62,tall?cy+R-rh+40:cy+R-rh+34,rw,rh);
  // 점수와 한 문장
  const left=tall?P:cx+R+84,width=W-left-P;let y=tall?cy+R+70:P+(tall?0:118);
  const sentence=kind==='grudge'?v.sad:v.glad;
  slab(x,left,y,width,tall?470:H-y-P-44,30,cream);
  const ip=tall?48:34;y+=tall?140:96;
  font(tall?130:88);x.fillStyle=ink;const sc=f.end.score.toFixed(1);x.fillText(sc,left+ip,y);const sw=x.measureText(sc).width;
  font(tall?46:34);x.fillText('점',left+ip+sw+10,y);
  const mark=markOf(f.end.score);font(tall?32:24);x.textAlign='right';x.fillStyle=kind==='grudge'?'#c8371c':'#0b7a68';x.fillText(f.end.why==='wiped'?'전멸':mark??'물고기 '+big(f.end.fish),left+width-ip,y-(tall?44:30));
  x.fillStyle='#5b5f73';x.fillText(f.end.round+'라운드',left+width-ip,y);x.textAlign='left';
  font(tall?54:37);x.fillStyle=ink;y+=tall?84:56;
  for(const l of wrap(x,sentence,width-ip*2,2)){x.fillText(l,left+ip,y);y+=tall?68:47}
  const say=tactic&&rec.tactic?'작전: '+rec.tactic:!rec.tactic&&rec.who.kind==='ai'?'작전 없이 맨몸 출전':'';
  if(say){font(tall?32:23,700);x.fillStyle='#4a4f66';y+=tall?6:2;for(const l of wrap(x,say,width-ip*2,tall?2:1)){x.fillText(l,left+ip,y);y+=tall?44:32}}
  // 남은 자리에 점수가 지나온 길을 그린다
  const bottom=tall?cy+R+70+470:H-P-44,room=bottom-y-(tall?30:20);
  if(room>60){
    const s=f.beats.map(b=>b.scene.score),top=Math.max(8,...s),a=y-(tall?34:22),h=room,w=width-ip*2,at=(v,i)=>[left+ip+i/Math.max(1,s.length-1)*w,a+h-v/top*h];
    x.strokeStyle='#b9a98a';x.lineWidth=3;x.setLineDash([10,12]);x.beginPath();x.moveTo(...at(5,0));x.lineTo(...at(5,s.length-1));x.stroke();x.setLineDash([]);
    x.strokeStyle=kind==='grudge'?'#e8452c':'#0b7a68';x.lineWidth=tall?12:9;x.lineJoin='round';x.lineCap='round';x.beginPath();s.forEach((v,i)=>i?x.lineTo(...at(v,i)):x.moveTo(...at(v,i)));x.stroke();
  }
  // 아래줄
  font(tall?34:25);x.fillStyle=cream;const who=nameOf(rec.cat)+(rec.who.kind==='human'?', 사람이 직접':rec.who.kind==='bot'?', 연습 선수':rec.who.model?', '+rec.who.model+(rec.who.via==='self'||rec.who.kind==='hand'?' (본인이 적음)':''):'');
  x.fillText(wrap(x,who,W*.62,1)[0]??'',P,H-(tall?64:34));
  x.textAlign='right';x.fillText('해커냥이 아레나',W-P,H-(tall?64:34));
  return c;
}
export const blobOf=c=>new Promise(ok=>c.toBlob(ok,'image/png'));
export function save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
