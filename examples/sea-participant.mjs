// A separate one-game process. No world, file access or engine imports.
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';

let session,decision=0;
const visited=new Set();
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})) {
  assert(Buffer.byteLength(line)<=16384,'요청 크기 초과');
  const v=JSON.parse(line);
  const {protocol,run_id,decision_id,at,known_edges,legal}=v;
  session??=run_id;
  assert(protocol==='arena-turn/2'&&session===run_id&&v.game==='archipelago/1');
  assert(decision_id==='d'+String(++decision).padStart(2,'0')&&decision<=30);
  assert(Array.isArray(legal)&&legal.length>0&&legal.length<=18);
  const ok=a=>legal.some(l=>l.id===a);
  visited.add(at);
  const route=known_edges.filter(e=>e.safe&&(e.a===at||e.b===at))
    .map(e=>e.a===at?e.b:e.a).find(p=>!visited.has(p)&&ok('MOVE_'+p));
  const take=legal.find(l=>l.id.startsWith('TAKE_'));
  const action=process.argv.includes('--wait')?'WAIT':ok('BOARD')?'BOARD':take?.id??(route?'MOVE_'+route:'WAIT');
  assert(ok(action)&&/^(?:BOARD|WAIT|MOVE_N\d\d|TAKE_I\d\d)$/.test(action));
  const raw=JSON.stringify({protocol,run_id,decision_id,action});
  assert(Buffer.byteLength(raw)<=2048);
  console.log(raw);
}
