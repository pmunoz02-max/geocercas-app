import {readFileSync} from 'node:fs';
import {triggerQuery,triggerResponse} from '../../../lib/automation-trigger.js';
const v=JSON.parse(readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
for(const mode of ['status','history']){const r=v[mode];triggerResponse(r,triggerQuery({org_id:r.org_id,mode}),r.user_id);}
console.log(JSON.stringify({status:true,history:true,source:'Preview service-role read-only SQL transaction'}));
