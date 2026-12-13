import {automationRequest} from './automation-request.js';
import {sharedProductivityDefinition} from './productivity-shared-template.js';
const id=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[0-9a-f]{12}$/.test(v);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const bad=()=>{throw Error('invalid_template_export_plan');};
// Pure review material only; freshness and permission must be rechecked by the future writer.
export function sharedTemplateExportPlan(item,sources,{org,user}){
 if(!id(org)||!id(user)||!exact(item,['version','orders_available','usable'])||item.orders_available!==true||item.usable!==true)bad();
 const v=item.version;
 if(!v||v.org_id!==org||v.status!=='active'||!id(v.id)||!id(v.template_id)||typeof v.version!=='string'||! /^[1-9][0-9]{0,17}$/.test(v.version)||typeof v.definition_sha256!=='string'||! /^[0-9a-f]{64}$/.test(v.definition_sha256))bad();
 let d;try{d=sharedProductivityDefinition(v.definition,org);}catch{bad();}
 if(d.kind!=='summary'||!['csv','xlsx'].includes(d.output.format))throw Error('template_export_unsupported');
 let request;try{request=automationRequest({schema_version:1,format:d.output.format,group_by:d.query.group_by,language:d.output.language,time_zone:d.output.time_zone,from:d.query.period?.from??null,to:d.query.period?.to??null,orders:sources});}catch{bad();}
 if(JSON.stringify(request.orders.map(o=>o.id))!==JSON.stringify(d.query.order_ids))bad();
 return {schema_version:1,kind:'shared_template_export_plan',org_id:org,actor_id:user,template:{id:v.template_id,version_id:v.id,version:v.version,definition_sha256:v.definition_sha256},request};
}
