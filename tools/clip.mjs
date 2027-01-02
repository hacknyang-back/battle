// 경기 하나를 움직이는 PNG로 만든다. 사용: node tools/clip.mjs <링크 글자 파일> <나갈 파일> [뒤에서 몇 장면]
import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {crc32} from 'node:zlib';
const [src,out,tail='26']=process.argv.slice(2),link=readFileSync(src,'utf8').trim();
const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:900,height:860},reducedMotion:'reduce'});
await p.goto(pathToFileURL('dist/Arena.html').href+'#r='+link);await p.waitForFunction(()=>document.querySelector('arena-night').screen==='watch');
const n=await p.evaluate(()=>{const a=document.querySelector('arena-night');a.show.pause();a.shadowRoot.querySelector('.player').style.display='none';return +a.shadowRoot.querySelector('input[type=range]').max});
const frames=[];
for(let i=Math.max(0,n-tail);i<=n;i++){
  const kind=await p.evaluate(i=>{const t=document.querySelector('arena-night').show;t.show(i,true);return t.kindAt(i)},i);
  frames.push({png:await p.locator('.theater').screenshot({scale:'css'}),ms:{doom:2600,end:3600,liar:2000,choose:1500,pay:1700}[kind]??1000});
}
await b.close();
const chunks=f=>{const r=[];for(let i=8;i<f.length;){const n=f.readUInt32BE(i);r.push([f.toString('latin1',i+4,i+8),f.subarray(i+8,i+8+n)]);i+=12+n}return r};
const pack=(t,d)=>{const h=Buffer.alloc(4),body=Buffer.concat([Buffer.from(t,'latin1'),d]),c=Buffer.alloc(4);h.writeUInt32BE(d.length);c.writeUInt32BE(crc32(body));return Buffer.concat([h,body,c])};
const size=frames.map(f=>[f.png.readUInt32BE(16),f.png.readUInt32BE(20)]),W=size[0][0],H=Math.min(...size.map(s=>s[1]));
const ok=frames.filter((_,i)=>size[i][0]===W&&size[i][1]===H);let seq=0;const u32=x=>{const b=Buffer.alloc(4);b.writeUInt32BE(x);return b};
const ctl=ms=>{const d=Buffer.alloc(26);d.writeUInt32BE(seq++,0);d.writeUInt32BE(W,4);d.writeUInt32BE(H,8);d.writeUInt16BE(ms,20);d.writeUInt16BE(1000,22);return pack('fcTL',d)};
const parts=[Buffer.from('89504e470d0a1a0a','hex'),pack('IHDR',chunks(ok[0].png).find(c=>c[0]==='IHDR')[1]),pack('acTL',Buffer.concat([u32(ok.length),u32(0)]))];
ok.forEach((f,i)=>{parts.push(ctl(f.ms));for(const [t,d] of chunks(f.png))if(t==='IDAT')parts.push(i?pack('fdAT',Buffer.concat([u32(seq++),d])):pack('IDAT',d))});
parts.push(pack('IEND',Buffer.alloc(0)));const all=Buffer.concat(parts);writeFileSync(out,all);
console.log(out,W+'x'+H,ok.length+'/'+frames.length+'장면',(all.length/1e6).toFixed(2)+'MB',(ok.reduce((a,f)=>a+f.ms,0)/1000).toFixed(0)+'초');
