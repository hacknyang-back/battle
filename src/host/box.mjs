// 이 PC의 아레나 폴더. 기록 상자와 오늘 부른 횟수만 둔다.
import {mkdirSync,readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {join} from 'node:path';
export const home=()=>process.env.ARENA_HOME||join(process.env.LOCALAPPDATA||join(process.env.HOME??'.','.local/share'),'HackNyang Arena');
const day=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
export function openBox(dir=home()){
  mkdirSync(dir,{recursive:true});
  const get=(f,d)=>{try{return readFileSync(join(dir,f),'utf8')}catch{return d}},put=(f,x)=>{const t=join(dir,f+'.tmp');writeFileSync(t,x);renameSync(t,join(dir,f))};
  const calls=()=>{let c={};try{c=JSON.parse(get('calls.json','{}'))}catch{}
    const limit=Number.isInteger(c.limit)&&c.limit>=0&&c.limit<=5000?c.limit:200;return {limit,day:day(),used:c.day===day()&&Number.isInteger(c.used)?c.used:0}};
  return {
    dir,
    // arena 명령이 켜져 있는 아레나를 찾는 쪽지. 선수 열쇠만 들어 있다.
    live:x=>put('live.json',JSON.stringify(x)),unlive(){try{if(JSON.parse(get('live.json','{}')).pid===process.pid)rmSync(join(dir,'live.json'))}catch{}},
    read:()=>get('records.json',''),write:x=>put('records.json',x),
    today(){const {limit,used}=calls();return {limit,used}},
    limit(n){put('calls.json',JSON.stringify({...calls(),limit:n}))},
    // 부르기 전에 먼저 센다. 못 세면 부르지 않는다.
    spend(){const c=calls();if(c.used>=c.limit)return false;c.used++;try{put('calls.json',JSON.stringify(c));return true}catch{return false}}
  };
}
