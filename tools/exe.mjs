// Arena.exe 만들기. 공식 Node.js 실행 파일에 아레나 한 묶음을 넣는다.
import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {writeFileSync,readFileSync,mkdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
mkdirSync('dist/app',{recursive:true});
await build({entryPoints:['src/host/arena.mjs'],bundle:true,platform:'node',format:'cjs',target:'node26',minify:true,charset:'utf8',outfile:'dist/app/arena.cjs',logOverride:{'empty-import-meta':'silent'}});
writeFileSync('dist/app/sea.json',JSON.stringify({main:'dist/app/arena.cjs',output:'dist/app/Arena.exe',disableExperimentalSEAWarning:true,useCodeCache:false,useSnapshot:false,execArgvExtension:'none',assets:{page:'dist/hosted.html'}}));
execFileSync(process.execPath,['--build-sea','dist/app/sea.json'],{stdio:'inherit'});
// 까만 명령 창이 뜨지 않도록 창 프로그램으로 표시한다(PE 머리말의 종류 한 칸).
const f=readFileSync('dist/app/Arena.exe'),pe=f.readUInt32LE(0x3c);
if(f.toString('latin1',pe,pe+2)!=='PE')throw Error('실행 파일 형식');
f.writeUInt16LE(2,pe+24+68);
writeFileSync('dist/app/Arena.exe',f);
console.log('Arena.exe',(statSync('dist/app/Arena.exe').size/1e6).toFixed(1)+'MB','SHA-256',createHash('sha256').update(f).digest('hex'),'| Node',process.version);
