import {validateFormDefinition,validateFormAnswers} from './dynamic-forms.js';
import {reportReceipt} from './incident-management-report.js';
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const revision=v=>Number.isSafeInteger(v)&&v>0&&v<=999999999999999;
const hash=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const fail=()=>{throw Error('invalid_request');};
const dateSchema={schema_version:1,title:{es:'Time'},fields:[{id:'at',type:'datetime',label:{es:'Time'},required:true}]};
export function incidentResponseCommand(d){
 const keys=['id','incident_id','incident_version','binding_id','binding_revision','form_id','form_version_id','schema_hash','answers','captured_at'];
 if(!object(d)||Object.keys(d).length!==keys.length||keys.some(k=>!Object.hasOwn(d,k))||!['id','incident_id','binding_id','form_id','form_version_id'].every(k=>uuid(d[k]))||
  !revision(d.incident_version)||!revision(d.binding_revision)||!hash(d.schema_hash)||!object(d.answers)||new TextEncoder().encode(JSON.stringify(d.answers)).length>48000||
  !validateFormAnswers(dateSchema,{at:d.captured_at}).ok)fail();
 return {...d,...Object.fromEntries(['id','incident_id','binding_id','form_id','form_version_id'].map(k=>[k,d[k].toLowerCase()])),captured_at:new Date(d.captured_at).toISOString()};
}
export function incidentResponseRead(q){
 if(!object(q)||Object.keys(q).some(k=>!['route','org_id','mode','incident_id','id','before','before_id'].includes(k))||!uuid(q.incident_id))fail();
 const {mode='list',id=null,before=null,before_id=null}=q;
 if(!['capture','list','detail'].includes(mode)||(mode==='detail'?!uuid(id)||before!==null||before_id!==null:id!==null))fail();
 if((before===null)!==(before_id===null)||mode!=='list'&&before!==null||before_id!==null&&!uuid(before_id))fail();
 if(before!==null){try{reportReceipt(before);}catch{fail();}}
 return {mode,params:{p_incident:q.incident_id.toLowerCase(),...(mode==='capture'?{}:{p_id:id?.toLowerCase()??null,p_before:before,p_before_id:before_id?.toLowerCase()??null})}};
}
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function canonical(v){return Array.isArray(v)?v.map(canonical):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;}
export function validateIncidentResponseContext(v,{org,incident,command}){
 const invalid=()=>{throw Error('invalid_capture_response');};
 const b=v?.binding,version=v?.version;
 if(!object(v)||v.incident?.id!==incident||!revision(v.incident?.version)||!['detected','treating','controlled'].includes(v.incident?.status)||
  !object(b)||b.org_id!==org||!uuid(b.id)||!uuid(b.category_id)||!(b.subcategory_id===null||uuid(b.subcategory_id))||!revision(b.revision)||b.active!==true||
  !uuid(b.form_id)||!uuid(b.form_version_id)||!hash(b.schema_hash)||!object(version)||version.org_id!==org||version.id!==b.form_version_id||version.form_id!==b.form_id||version.schema_hash!==b.schema_hash||
  version.status!=='published'||!revision(version.version_number)||!validateFormDefinition(version.definition).ok||typeof v.photos_supported!=='boolean')invalid();
 if(command&&(command.incident_version!==v.incident.version||command.binding_id!==b.id||command.binding_revision!==b.revision||command.form_id!==b.form_id||command.form_version_id!==version.id||command.schema_hash!==version.schema_hash))invalid();
 return v;
}
export function validateIncidentResponseRow(r,{org,incident,summary=false}){
 const invalid=()=>{throw Error('invalid_capture_response');};
 if(!object(r)||r.org_id!==org||r.incident_id!==incident||!['id','binding_id','form_id','form_version_id','actor_id','operation_id'].every(k=>uuid(r[k]))||
  !revision(r.incident_version)||!revision(r.binding_revision)||!revision(r.form_version_number)||!hash(r.schema_hash)||!hash(r.answers_hash))invalid();
 try{reportReceipt(r.received_at);reportReceipt(r.captured_at);}catch{invalid();}
 if(!summary){const b=r.binding_snapshot,c=r.classification_snapshot;
  if(!object(r.answers)||!object(b)||b.org_id!==org||b.id!==r.binding_id||b.revision!==r.binding_revision||b.form_id!==r.form_id||b.form_version_id!==r.form_version_id||b.schema_hash!==r.schema_hash||
   !object(c)||!uuid(c.category_id)||b.category_id!==c.category_id||c.category_snapshot?.id!==c.category_id||!(c.subcategory_id===null||uuid(c.subcategory_id)&&c.subcategory_snapshot?.id===c.subcategory_id)||b.subcategory_id!==null&&b.subcategory_id!==c.subcategory_id)invalid();
 }
}
export function validateIncidentResponseResult(v,{org,incident,command,operation,user,read}){
 const invalid=()=>{throw Error('invalid_capture_response');};
 if(command){
  if(v?.ok!==true||v.operation_id!==operation)invalid();validateIncidentResponseRow(v.response,{org,incident});const r=v.response;
  if(r.actor_id!==user||r.operation_id!==operation||['id','incident_version','binding_id','binding_revision','form_id','form_version_id','schema_hash'].some(k=>r[k]!==command[k])||Date.parse(r.captured_at)!==Date.parse(command.captured_at)||!same(r.answers,command.answers))invalid();return;
 }
 if(read.mode==='capture'){validateIncidentResponseContext(v,{org,incident});return;}
 if(read.mode==='detail'){
  validateIncidentResponseRow(v?.response,{org,incident});const r=v.response,version=v.version;
  if(r.id!==read.params.p_id||version?.org_id!==org||version.id!==r.form_version_id||version.form_id!==r.form_id||version.schema_hash!==r.schema_hash||version.version_number!==r.form_version_number||!validateFormDefinition(version.definition).ok)invalid();return;
 }
 if(!Array.isArray(v?.items)||v.items.length>100||typeof v.has_more!=='boolean'||(v.has_more?(v.items.length!==100||v.next?.before!==v.items.at(-1)?.received_at||v.next?.before_id!==v.items.at(-1)?.id):v.next!==null))invalid();
 let previous=read.params.p_before?[reportReceipt(read.params.p_before),read.params.p_before_id]:null;const ids=new Set();
 for(const r of v.items){validateIncidentResponseRow(r,{org,incident,summary:true});const time=reportReceipt(r.received_at);if(ids.has(r.id)||previous&&(time>previous[0]||time===previous[0]&&r.id>=previous[1]))invalid();ids.add(r.id);previous=[time,r.id];}
}
