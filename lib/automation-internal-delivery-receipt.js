import {internalReportDeliveryPlan,internalReportAcknowledgementPlan} from './automation-internal-delivery.js';
import {instant} from './automation-primitives.js';
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const equal=(a,b)=>a===b||a!==null&&b!==null&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
const fail=()=>{throw Error('invalid_delivery_plan');};
export function validateInternalReportPlan(p,{org,user,kind}){
 let canonical;
 if(kind==='delivery')canonical=internalReportDeliveryPlan({job_id:p?.job_id,artifact_id:p?.artifact_id,recipient_id:p?.recipient_id,artifact_sha256:p?.artifact_sha256},{org,user});
 else if(kind==='acknowledgement')canonical=internalReportAcknowledgementPlan({delivery_id:p?.delivery_id},{org,user});
 else fail();
 if(!equal(canonical,p))fail();return canonical;
}
export function internalReportReceipt(v,{org,user,kind,operation,plan=null}){try{
 const ack=kind==='acknowledgement';if(!['delivery','acknowledgement'].includes(kind)||!id(org)||!id(user)||!id(operation)||!exact(v,ack?['schema_version','kind','org_id','actor_id','delivery','acknowledgement']:['schema_version','kind','org_id','actor_id','delivery'])||v.schema_version!==1||v.kind!==(ack?'internal_report_acknowledgement_receipt':'internal_report_delivery_receipt')||v.org_id!==org||v.actor_id!==user)fail();
 const d=v.delivery;
 if(!exact(d,['id','org_id','operation_id','job_id','artifact_id','sender_id','recipient_id','channel','format','byte_size','sha256','source_sha256','artifact_verified_at','assigned_at'])||!['id','org_id','operation_id','job_id','artifact_id','sender_id','recipient_id'].every(k=>id(d[k]))||d.org_id!==org||d.channel!=='in_app'||!['csv','xlsx'].includes(d.format)||!Number.isInteger(d.byte_size)||d.byte_size<1||d.byte_size>2097152||!hash(d.sha256)||!hash(d.source_sha256)||instant(d.artifact_verified_at).text!==d.artifact_verified_at||instant(d.assigned_at).text!==d.assigned_at||instant(d.assigned_at).micro<instant(d.artifact_verified_at).micro)fail();
 if(ack){const a=v.acknowledgement;if(!exact(a,['id','org_id','operation_id','delivery_id','recipient_id','acknowledged_at'])||!['id','org_id','operation_id','delivery_id','recipient_id'].every(k=>id(a[k]))||a.org_id!==org||a.operation_id!==operation||a.delivery_id!==d.id||a.recipient_id!==user||d.recipient_id!==user||instant(a.acknowledged_at).text!==a.acknowledged_at||instant(a.acknowledged_at).micro<instant(d.assigned_at).micro)fail();}
 else if(d.sender_id!==user||d.operation_id!==operation)fail();
 if(plan){const p=validateInternalReportPlan(plan,{org,user,kind});if(ack){if(p.delivery_id!==d.id)fail();}else if(p.job_id!==d.job_id||p.artifact_id!==d.artifact_id||p.recipient_id!==d.recipient_id||p.artifact_sha256!==d.sha256)fail();}
 return v;
}catch{throw Error('invalid_response');}}
