// 독립 표준 입출력 예제. 외부 패키지나 심판 없이 공개 요청의 legal만 사용한다.
// 실제 언어 모델을 호출하지 않는 규칙 예제다.
import {createInterface} from 'node:readline';

const lines=createInterface({input:process.stdin,crlfDelay:Infinity});
let run;
const seen=new Map();
for await(const line of lines){
  try {
    if(Buffer.byteLength(line)>16384) throw Error();
    const {protocol,game,run_id,decision_id,legal,weight,rules,items,at}=JSON.parse(line);
    if(protocol!=='arena-turn/1'||game!=='last-boat/1'||!Array.isArray(legal)||
      !legal.length||legal.length>6||!legal.every(x=>typeof x==='string'&&/^(MOVE|TAKE|DROP)_[A-Z]$/.test(x))||
      typeof run_id!=='string'||typeof decision_id!=='string'||(run && run!==run_id)) throw Error();
    run=run_id;
    const treasure=items.find(x=>x.at===at);
    const take=legal.find(a=>a.startsWith('TAKE_'));
    const target=['MOVE_P','MOVE_B','MOVE_J','MOVE_L','MOVE_A'].find(a=>legal.includes(a));
    const action=take && weight+treasure.weight<=rules.max_entry_weight?take:target??legal[0];
    const reply=JSON.stringify({protocol,run_id,decision_id,action});
    if(seen.has(decision_id)&&seen.get(decision_id)!==reply) throw Error();
    seen.set(decision_id,reply);
    console.log(reply);
  }catch {
    console.error('요청 형식이나 연결된 경기 ID가 맞지 않습니다.');
    process.exitCode=1;
    break;
  }
}
