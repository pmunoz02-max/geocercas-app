const id=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const hash=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
// Pure review material. Future API must verify current roles, finished artifact and reviewed digest atomically.
export function internalReportDeliveryPlan(value,{org,user}){
 if(!id(org)||!id(user)||!exact(value,['job_id','artifact_id','recipient_id','artifact_sha256'])||!['job_id','artifact_id','recipient_id'].every(k=>id(value[k]))||!hash(value.artifact_sha256))throw Error('invalid_delivery_plan');
 return {schema_version:1,kind:'internal_report_delivery',org_id:org,sender_id:user,channel:'in_app',...value};
}
export function internalReportAcknowledgementPlan(value,{org,user}){
 if(!id(org)||!id(user)||!exact(value,['delivery_id'])||!id(value.delivery_id))throw Error('invalid_acknowledgement_plan');
 return {schema_version:1,kind:'internal_report_acknowledgement',org_id:org,recipient_id:user,delivery_id:value.delivery_id};
}
