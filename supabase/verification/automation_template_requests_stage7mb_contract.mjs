import fs from 'node:fs/promises';
import {templateAutomationPlan,templateAutomationReceipt} from '../../lib/automation-template-request.js';
const f=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
for(const prefix of ['', 'micro_']){
 const p=f[prefix+'plan'],r=f[prefix+'receipt'],op=f[prefix+'operation'];
 templateAutomationPlan(p,f.org,f.actor);templateAutomationReceipt(r,{org:f.org,user:f.actor,operation:op,plan:p});
 templateAutomationReceipt(r,{org:f.org,user:f.actor,operation:op});
}
process.stdout.write(JSON.stringify({checks:6,passed:true,scope:'Actual local native SQL receipts validated against JavaScript contract; no remote writes'}));
