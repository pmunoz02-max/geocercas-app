import {readFileSync} from 'node:fs';
import {triggerQuery,triggerResponse} from '../../../lib/automation-trigger.js';
import {settingsDetail} from '../../../lib/automation-policy.js';
const v=JSON.parse(readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
for(const mode of ['status','history']){
 const r=v[mode];triggerResponse(r,triggerQuery({org_id:r.org_id,mode}),r.user_id);
}
settingsDetail(v.policy,v.status.org_id,v.status.user_id);
console.log(JSON.stringify({status:true,history:true,policy:true,source:'Local real pg_cron installation, disabled controls'}));
