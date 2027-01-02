// Arena.exe 만들기. 공식 Node.js 실행 파일에 아레나 한 묶음을 넣는다.
import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {writeFileSync,readFileSync,mkdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
const {version}=JSON.parse(readFileSync('package.json')),direct=process.argv.includes('--direct');
mkdirSync('dist/app',{recursive:true});
await build({entryPoints:['src/host/arena.mjs'],bundle:true,platform:'node',format:'cjs',target:'node26',minify:true,charset:'utf8',outfile:'dist/app/arena.cjs',define:{ARENA_VERSION:JSON.stringify(version),ARENA_DIRECT:String(direct)},logOverride:{'empty-import-meta':'silent'}});
writeFileSync('dist/app/sea.json',JSON.stringify({main:'dist/app/arena.cjs',output:'dist/app/Arena.exe',disableExperimentalSEAWarning:true,useCodeCache:false,useSnapshot:false,execArgvExtension:'none',assets:{page:'dist/hosted.html'}}));
execFileSync(process.execPath,['--build-sea','dist/app/sea.json'],{stdio:'inherit'});
const f=readFileSync('dist/app/Arena.exe');
// 공개판에 구독 프로그램을 부르는 길이 섞이지 않았는지 본다.
if(!direct&&/no-session-persistence|anthropic-ai/.test(readFileSync('dist/app/arena.cjs','utf8')))throw Error('직접 부르는 길이 남아 있다');
console.log('Arena.exe',(statSync('dist/app/Arena.exe').size/1e6).toFixed(1)+'MB','SHA-256',createHash('sha256').update(f).digest('hex'),'| Node',process.version);
