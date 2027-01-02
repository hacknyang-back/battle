// 공개할 것에 비밀, 개인 정보, 공개하지 않을 묶음이 섞이지 않았는지 본다.
// 사용: node tools/public-check.mjs [더 볼 폴더나 파일 …]
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {homedir,userInfo,hostname} from 'node:os';
const b64=s=>Buffer.from(s,'base64').toString('utf8');
// 이 파일 자신이 걸리지 않게 접어 둔 낱말: 별도 묶음의 이름과 게임들
const hidden=b64('66Oo66CbfO2ZgOuNpHzrsJTsubTrnbx867iU656Z7J6tfOy5tOyngOuFuHxob2xkZW18cm91bGV0dGV8YmxhY2tqYWNrfGJhY2NhcmF0fGNhc2lub3xsb2NhbC9jYXNpbm8=');
const rules=[[new RegExp(hidden,'i'),'별도 묶음'],[/\b(sk-ant-|sk-proj-|ghp_|gho_|github_pat_|AKIA[0-9A-Z]{16}|xox[abp]-)[\w-]{8,}/,'열쇠'],[/-----BEGIN [A-Z ]*PRIVATE KEY/,'개인 키']];
const me=[homedir(),homedir().replaceAll('\\','/'),hostname()].filter(x=>x.length>4);
const listed=execFileSync('git',['ls-files','-co','--exclude-standard'],{encoding:'utf8'}).trim().split('\n').filter(f=>existsSync(f));
const walk=p=>statSync(p).isDirectory()?readdirSync(p).flatMap(f=>walk(join(p,f))):[p];
const extra=process.argv.slice(2).flatMap(walk);let bad=0;
for(const f of [...listed,...extra]){
  if(/\.(webp|png|pdf|exe|zip)$/.test(f))continue;
  const t=readFileSync(f,'utf8');
  for(const [re,why] of rules){const m=re.exec(t);if(m&&f!=='tools/public-check.mjs'){bad++;console.log('걸림',why,f,why==='별도 묶음'?'':'(내용은 적지 않음)')}}
  for(const x of me)if(t.includes(x)){bad++;console.log('걸림 PC 정보',f)}
}
if(userInfo().username.length>5)for(const f of extra)if(!/\.(webp|png|pdf|exe|zip)$/.test(f)&&readFileSync(f,'utf8').includes(userInfo().username)){bad++;console.log('걸림 계정',f)}
console.log(bad?'공개하면 안 되는 것 '+bad+'개':'공개 검사 PASS | 파일 '+(listed.length+extra.length)+'개');
process.exitCode=bad?1:0;
