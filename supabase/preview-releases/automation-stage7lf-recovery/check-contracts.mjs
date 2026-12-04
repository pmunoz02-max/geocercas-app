import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {triggerQuery,triggerResponse} from '../../../lib/automation-trigger.js';
import {settingsDetail} from '../../../lib/automation-policy.js';
const v=JSON.parse(readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
for(const key of ['status','history','failure','detail']){
 const mode=key==='failure'?'detail':key,r=v[key];
 triggerResponse(r,triggerQuery({org_id:r.org_id,mode,...(mode==='detail'?{id:r.tick.id}:{})}),r.user_id);
}
settingsDetail(v.policy,v.status.org_id,v.status.user_id);
assert.equal(v.failure.tick.status,'retry_later');assert.equal(v.failure.tick.result_code,'transient_lock');
assert.equal(v.failure.tick.cycle_id,null);assert.equal(v.failure.tick.accepted_cycles,0);
assert.equal(v.detail.tick.status,'completed');assert.equal(v.detail.tick.accepted_cycles,1);
assert.equal(v.failure.tick.materializations,0);assert.equal(v.detail.tick.materializations,0);
assert.equal(v.status.state.scheduler_active,false);
console.log(JSON.stringify({status:true,history:true,failure_recovery:true,completed_recovery:true,policy:true,source:'Local real pg_cron transient lock and supervised recovery, not remote/browser evidence'}));
