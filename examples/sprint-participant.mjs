// Independent participant. Only stdin provides race information.
import {createInterface} from 'node:readline';
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  const {protocol,run_id,decision_id,road,next,legal}=JSON.parse(line);
  const order=road==='W'?'DPC':next==='W'?'CPD':'PCD';
  const action=[...order].find(c=>legal.some(x=>x.id===c));
  console.log(JSON.stringify({protocol,run_id,decision_id,action}));
}
