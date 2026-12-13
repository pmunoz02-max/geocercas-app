import {templateAutomationReceipt} from './automation-template-request.js';
const id=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
export function templateOriginQuery(q){
 if(!q||Object.keys(q).some(k=>!['route','org_id','job_id'].includes(k))||q.route!==undefined&&q.route!=='automation-template-origins'||!id(q.org_id)||!id(q.job_id))throw Error('invalid_request');
 return {org:q.org_id,job:q.job_id};
}
export function templateOriginResponse(v,org,user,job){try{
 const keys=['schema_version','kind','org_id','user_id','job_id','receipt'];
 if(!id(org)||!id(user)||!id(job)||!v||Object.keys(v).length!==keys.length||!keys.every(k=>Object.hasOwn(v,k))||v.schema_version!==1||v.kind!=='template_automation_origin'||v.org_id!==org||v.user_id!==user||v.job_id!==job)throw Error();
 if(v.receipt!==null){const r=v.receipt;templateAutomationReceipt(r,{org,user:r.actor_id,operation:r.origin.operation_id});if(r.origin.job_id!==job)throw Error();}
 return v;
}catch{throw Error('invalid_response');}}
