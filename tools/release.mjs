// 릴리스 ZIP 만들기: 실행 파일, 한 파일 화면, 라이선스와 부품 고지.
import {mkdirSync,rmSync,copyFileSync,readFileSync,writeFileSync,existsSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const {version}=JSON.parse(readFileSync('package.json')),name='HackNyang-Arena-v'+version+'-windows-x64',dir='dist/release/'+name;
rmSync('dist/release',{recursive:true,force:true});mkdirSync(dir,{recursive:true});
const cache='dist/node-license-'+process.version+'.txt';
if(!existsSync(cache)){const r=await fetch('https://raw.githubusercontent.com/nodejs/node/'+process.version+'/LICENSE');if(!r.ok)throw Error('Node.js 고지를 받지 못했다');writeFileSync(cache,await r.text())}
copyFileSync('dist/app/Arena.exe',dir+'/Arena.exe');copyFileSync('dist/Arena.html',dir+'/Arena.html');copyFileSync('LICENSE',dir+'/LICENSE.txt');
writeFileSync(dir+'/THIRD-PARTY.txt','HackNyang Arena '+version+'에 들어 있는 부품\n\n- @noble/hashes 2.0.1 (MIT): Arena.html, Arena.exe\n- Node.js '+process.version+' (아래 라이선스 전문): Arena.exe. 공식 실행 파일에 아레나 코드를 넣었다.\n- 냥이 그림은 HackNyang의 그림이며 Apache-2.0에 들어가지 않는다.\n\n==== @noble/hashes ====\n\n'+readFileSync('node_modules/@noble/hashes/LICENSE','utf8')+'\n==== Node.js ====\n\n'+readFileSync(cache,'utf8'));
writeFileSync(dir+'/READ-ME.txt','\ufeffHackNyang Arena '+version+'\r\n\r\nArena.exe   두 번 누르면 브라우저에 아레나가 열려요. 내 AI가 스스로 뛸 수 있어요.\r\nArena.html  브라우저로 여는 한 파일이에요. 구경, 직접 하기, 손으로 참가가 돼요.\r\n\r\n서명이 없는 개인 제작 프로그램이라 Windows가 경고할 수 있어요. 보안 기능은 끄지 마세요.\r\n설명과 확인 방법: https://github.com/hacknyang-back/Arena\r\n');
// Git의 tar는 ZIP을 만들지 못한다. Windows에 있는 것을 부른다.
execFileSync(process.env.SystemRoot+'\\System32\\tar.exe',['-a','-c','-f',name+'.zip',name],{cwd:'dist/release'});
const sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const sums=[[name+'.zip','dist/release/'+name+'.zip'],['Arena.exe',dir+'/Arena.exe'],['Arena.html',dir+'/Arena.html']].map(([n,f])=>sha(f)+'  '+n).join('\n')+'\n';
writeFileSync('dist/release/SHA256SUMS.txt',sums);console.log(sums+(statSync('dist/release/'+name+'.zip').size/1e6).toFixed(1)+'MB');
if(!readFileSync('dist/release/'+name+'.zip').subarray(0,2).equals(Buffer.from('PK')))throw Error('ZIP이 아니다');
