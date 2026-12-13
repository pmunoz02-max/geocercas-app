import {automationRequest,validateDocument} from './automation-request.js';
import {sharedTemplateExportPlan} from './automation-template-plan.js';
import {productivityTemplateResponse} from './productivity-template-api.js';
import {instant} from './automation-primitives.js';
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const equal=(a,b)=>a===b||a!==null&&b!==null&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
const fail=()=>{throw Error('invalid_template_request');};
export function templateAutomationPlan(p,org,user){
 if(!id(org)||!id(user)||!exact(p,['schema_version','kind','org_id','actor_id','template','request'])||p.schema_version!==1||p.kind!=='shared_template_export_plan'||p.org_id!==org||p.actor_id!==user)fail();
 const t=p.template;if(!exact(t,['id','version_id','version','definition_sha256'])||!id(t.id)||!id(t.version_id)||typeof t.version!=='string'||!/^[1-9][0-9]{0,17}$/.test(t.version)||!hash(t.definition_sha256))fail();
 let r;try{r=automationRequest(p.request);}catch{fail();}if(!equal(r,p.request))fail();return {...p,template:{...t},request:r};
}
// No HTTP endpoint in 7M-B. These contracts are used by the following authenticated adapter.
export function templateAutomationReceipt(value,{org,user,operation,plan=null}){try{
 if(!id(operation)||!exact(value,['schema_version','kind','org_id','actor_id','execution_enabled','origin','template_version','request_receipt'])||value.schema_version!==1||value.kind!=='template_automation_receipt'||value.org_id!==org||value.actor_id!==user||value.execution_enabled!==false)fail();
 const o=value.origin;
 if(!exact(o,['id','org_id','job_id','operation_id','actor_id','template_id','template_version_id','template_version','definition_sha256','request_sha256','binding_sha256','linked_at'])||!['id','org_id','job_id','operation_id','actor_id','template_id','template_version_id'].every(k=>id(o[k]))||o.org_id!==org||o.actor_id!==user||o.operation_id!==operation||!hash(o.definition_sha256)||!hash(o.request_sha256)||!hash(o.binding_sha256)||instant(o.linked_at).text!==o.linked_at)fail();
 const v=value.template_version;
 // Reuse the full immutable template-row contract without asserting that its author is the requester.
 productivityTemplateResponse({schema_version:1,kind:'productivity_shared_template_receipt',org_id:org,actor_id:v.actor_id,version:v},{org,mode:'operation',id:v.operation_id},v.actor_id);
 const d=validateDocument(value.request_receipt,org,user,{operation,write:true});
 const derived=sharedTemplateExportPlan({version:v,orders_available:true,usable:true},d.job.request.orders,{org,user});
 if(o.job_id!==d.job.id||o.request_sha256!==d.job.request_sha256||o.template_id!==v.template_id||o.template_version_id!==v.id||o.template_version!==v.version||o.definition_sha256!==v.definition_sha256||!equal(derived.request,d.job.request)||instant(o.linked_at).micro<instant(v.received_at).micro||instant(o.linked_at).micro<instant(d.job.requested_at).micro)fail();
 if(plan&&!equal(templateAutomationPlan(plan,org,user),derived))fail();return value;
}catch{throw Error('invalid_response');}}
