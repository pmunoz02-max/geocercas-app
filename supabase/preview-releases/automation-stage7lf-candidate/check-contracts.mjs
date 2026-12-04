import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {triggerQuery,triggerResponse} from '../../../lib/automation-trigger.js';
import {settingsDetail} from '../../../lib/automation-policy.js';
const v=JSON.parse(readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
for(const mode of ['status','history','detail']){
 const r=v[mode];triggerResponse(r,triggerQuery({org_id:r.org_id,mode,...(mode==='detail'?{id:r.tick.id}:{})}),r.user_id);
}
settingsDetail(v.policy,v.status.org_id,v.status.user_id);
assert.equal(v.detail.tick.status,'completed');assert.equal(v.detail.tick.materializations,1);assert.equal(v.detail.tick.accepted_cycles,1);
assert.equal(v.status.state.scheduler_active,false);
console.log(JSON.stringify({status:true,history:true,detail:true,policy:true,one_materialization:true,source:'Local real pg_cron candidate pilot; not remote or authenticated-browser evidence'}));
