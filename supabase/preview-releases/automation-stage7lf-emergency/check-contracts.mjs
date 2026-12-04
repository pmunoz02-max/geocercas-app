import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {triggerQuery,triggerResponse} from '../../../lib/automation-trigger.js';
import {settingsDetail} from '../../../lib/automation-policy.js';
const v=JSON.parse(readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
for(const key of ['status','history','cut','detail']){
 const mode=key==='cut'?'detail':key,r=v[key];
 triggerResponse(r,triggerQuery({org_id:r.org_id,mode,...(mode==='detail'?{id:r.tick.id}:{})}),r.user_id);
}
settingsDetail(v.policy,v.status.org_id,v.status.user_id);
assert.equal(v.cut.tick.settings_version,'29');assert.equal(v.detail.tick.settings_version,'30');
for(const t of [v.cut.tick,v.detail.tick]){
 assert.equal(t.status,'skipped');assert.equal(t.result_code,'policy_disabled');assert.equal(t.cycle_id,null);
 assert.equal(t.accepted_cycles,0);assert.equal(t.materializations,0);
}
assert.equal(v.status.state.scheduler_active,false);
console.log(JSON.stringify({status:true,history:true,cut_detail:true,cleared_detail:true,policy:true,source:'Local real pg_cron cut/clear-disabled pilot; not Preview/browser evidence'}));
