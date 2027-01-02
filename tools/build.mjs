import {build} from 'esbuild';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import faces from '../assets/faces.json' with {type:'json'};
import roster from '../fixtures/roster.json' with {type:'json'};
import assert from 'node:assert/strict';

const pictures={};
for (const {id} of roster.cats) {
  const file=readFileSync('assets/faces/'+id+'.webp');
  const digest=createHash('sha1').update('blob '+file.length+'\0').update(file).digest('hex');
  assert.equal(digest,faces[id].blob,id);
  pictures[id]='data:image/webp;base64,'+file.toString('base64');
}
for(const [id,f] of [['refCat','cat'],['refSofa','sofa']])pictures[id]='data:image/webp;base64,'+readFileSync('assets/referee/'+f+'.webp').toString('base64');
const {outputFiles:[script]}=await build({
  entryPoints:['src/main.mjs'],loader:{'.css':'text'},bundle:true,write:false,minify:true,charset:'utf8',target:'es2022'
});
const read=f=>readFileSync('src/'+f,'utf8');
const css=read('style.css')+read('play.css')+read('ai.css')+read('sea.css')+read('sprint.css');
let html=read('page.html').replace('/*style*/',()=>css)
  .replace('/*pictures*/',()=>JSON.stringify(pictures)).replace('/*viewer*/',()=>script.text);
html=html.replace('</head>', '<!-- '+readFileSync('node_modules/@noble/hashes/LICENSE','utf8')+' -->\n</head>');
const hashes=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([,code])=>
  "'sha256-"+createHash('sha256').update(code.replaceAll('\r\n','\n')).digest('base64')+"'");
assert.equal(hashes.length,2);
const page=html.replace('SCRIPT_HASHES',hashes.join(' ')).replace('connect-src CONNECT',"connect-src 'none'");
// 실행 파일이 내주는 화면만 자기 서버와 이야기한다.
const hosted=html.replace('SCRIPT_HASHES',hashes.join(' ')).replace('connect-src CONNECT',"connect-src 'self'");
mkdirSync('dist',{recursive:true});
writeFileSync('dist/Arena.html',page);
writeFileSync('dist/hosted.html',hosted);
mkdirSync('dist/site',{recursive:true});
writeFileSync('dist/site/index.html',page);
console.log('공식 원본',Object.keys(pictures).length,'개 일치 | JS+CSS gzip',gzipSync(script.text+css).length,'바이트 | HTML 전체',Buffer.byteLength(page),'바이트');
