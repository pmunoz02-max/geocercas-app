import {validateExecutionRead} from './execution-read.js';
export async function cancelAutomation(db,{org,actor,job,operation},step){
 const rpc=async(name,args)=>{const r=await step(()=>{const c=db.rpc(name,args);return typeof c.abortSignal==='function'?c.abortSignal(step.signal):c;});if(r.error)throw r.error;if(JSON.stringify(r.data??null).length>1000000)throw Error('invalid_source');return r.data;};
 const receipt=await rpc('control_operation_automation',{p_org:org,p_actor:actor,p_job:job,p_operation:operation,p_command:{action:'cancel',worker_id:null,lease_id:null,fence:null,failure_code:null}});
 if(!receipt||Object.keys(receipt).sort().join(',')!=='action,artifact_execution_enabled,execution,kind,operation_id,org_id,schema_version,user_id'||receipt.schema_version!==1||receipt.kind!=='automation_control_receipt'||receipt.org_id!==org||receipt.user_id!==actor||receipt.operation_id!==operation||receipt.action!=='cancel'||receipt.artifact_execution_enabled!==false)throw Error('invalid_source');
 const value=validateExecutionRead(await rpc('read_operation_automation_execution',{p_org:org,p_actor:actor,p_job:job}),org,actor,job),e=value.execution,r=receipt.execution;
 if(!e||e.state!=='cancelled'||!r||Object.keys(r).length!==Object.keys(e).length+1||r.lease_id!==null||!Object.keys(e).every(k=>e[k]===r[k]))throw Error('invalid_source');
 return {schema_version:1,kind:'automation_cancel',org_id:org,user_id:actor,job_id:job,operation_id:operation,state:'cancelled',result:value};
}
