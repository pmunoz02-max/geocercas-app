import {templateAutomationPlan} from './automation-template-request.js';
const id=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const fail=()=>{throw Error('invalid_request');};
export function templateAutomationBody(b){
 if(!b||Array.isArray(b)||Object.keys(b).length!==3||!['org_id','operation_id','plan'].every(k=>Object.hasOwn(b,k))||!id(b.org_id)||!id(b.operation_id))fail();
 return {org:b.org_id,operation:b.operation_id,plan:templateAutomationPlan(b.plan,b.org_id,b.plan?.actor_id)};
}
export function templateAutomationQuery(q){
 if(!q||Object.keys(q).some(k=>!['route','org_id','operation_id'].includes(k))||q.route!==undefined&&q.route!=='automation-templates'||!id(q.org_id)||!id(q.operation_id))fail();
 return {org:q.org_id,operation:q.operation_id};
}
