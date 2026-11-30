import {reportReceipt} from './incident-management-report.js';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const ver=(v,min)=>Number.isSafeInteger(v)&&v>=min&&v<=999999999999999;
const text=(v,max,min=0)=>typeof v==='string'&&!v.includes('\0')&&[...v].length>=min&&[...v].length<=max;
const invalid=()=>{throw Error('invalid_request');};
const lower=v=>v===null?null:v.toLowerCase();
export const actionStates=['pending','in_progress','completed','cancelled'];
export function correctiveActionCommand(d){
 const keys=['id','incident_id','expected_version','expected_incident_version','title','description','status','responsible_id','due_at','due_timezone','resolution_note','reason'];
 if(!object(d)||Object.keys(d).length!==keys.length||keys.some(k=>!Object.hasOwn(d,k))||!uuid(d.id)||!uuid(d.incident_id)||
  !ver(d.expected_version,0)||!ver(d.expected_incident_version,1)||!text(d.title,200,1)||!d.title.trim()||!text(d.description,4000)||
  !actionStates.includes(d.status)||!(d.responsible_id===null||uuid(d.responsible_id))||!text(d.resolution_note,4000))invalid();
 if(!text(d.reason,2000,1)||!d.reason.trim())throw Error('reason_required');
 if(d.expected_version===0&&d.status!=='pending')invalid();
 if(['completed','cancelled'].includes(d.status)?!d.resolution_note.trim():d.resolution_note!=='')throw Error('resolution_required');
 if((d.due_at===null)!==(d.due_timezone===null))invalid();
 if(d.due_at!==null){
  try{reportReceipt(d.due_at);if(!text(d.due_timezone,100,1))invalid();new Intl.DateTimeFormat('en',{timeZone:d.due_timezone});}catch{invalid();}
 }
 return {...d,id:lower(d.id),incident_id:lower(d.incident_id),responsible_id:lower(d.responsible_id),title:d.title.trim(),reason:d.reason.trim()};
}
export function correctiveActionRead(q){
 if(!object(q)||Object.keys(q).some(k=>!['route','org_id','mode','incident_id','id','after','before_version'].includes(k)))invalid();
 const {mode='list',incident_id=null,id=null,after=null,before_version=null}=q;
 if(mode==='responsibles'){
  if(incident_id!==null||id!==null||before_version!==null||!(after===null||uuid(after)))invalid();
  return {mode,params:{p_after:lower(after)}};
 }
 if(!uuid(incident_id))invalid();
 if(mode==='list'){
  if(id!==null||before_version!==null||!(after===null||uuid(after)))invalid();
  return {mode,params:{p_incident:lower(incident_id),p_after:lower(after)}};
 }
 if(mode!=='detail'||!uuid(id)||after!==null||(before_version!==null&&(typeof before_version!=='string'||!/^[1-9][0-9]{0,14}$/.test(before_version))))invalid();
 return {mode,params:{p_incident:lower(incident_id),p_id:lower(id),p_before_version:before_version===null?null:Number(before_version)}};
}
export function validateCorrectiveActionResponse(v,{org,incident,id,operation,mode,after,before,expectedVersion,expectedIncidentVersion}){
 const fail=()=>{throw Error('invalid_action_response');};
 const row=r=>{
  if(!object(r)||r.org_id!==org||r.incident_id!==incident||!uuid(r.id)||!ver(r.version,1)||!actionStates.includes(r.status)||
   !text(r.title,200,1)||!text(r.description,4000)||!text(r.resolution_note,4000)||!uuid(r.created_by)||!uuid(r.updated_by)||
   !(r.responsible_id===null||uuid(r.responsible_id)))fail();
  if(r.responsible_id===null?r.responsible_snapshot!==null:!object(r.responsible_snapshot)||r.responsible_snapshot.id!==r.responsible_id||
   !(r.responsible_snapshot.nombre===null||typeof r.responsible_snapshot.nombre==='string')||!(r.responsible_snapshot.apellido===null||typeof r.responsible_snapshot.apellido==='string'))fail();
  try{reportReceipt(r.created_at);reportReceipt(r.updated_at);if(r.due_at!==null)reportReceipt(r.due_at);}catch{fail();}
  if((r.due_at===null)!==(r.due_timezone===null)||r.due_at!==null&&!text(r.due_timezone,100,1)||reportReceipt(r.updated_at)<reportReceipt(r.created_at))fail();
  if(['completed','cancelled'].includes(r.status)){try{reportReceipt(r.finished_at);}catch{fail();}if(!r.resolution_note.trim())fail();}
  else if(r.finished_at!==null||r.resolution_note!=='')fail();
 };
 if(!object(v))fail();
 if(operation){if(v.ok!==true||v.operation_id!==operation||!ver(v.incident_version,1)||v.action?.id!==id||
  expectedVersion!==undefined&&v.action?.version!==expectedVersion+1||expectedIncidentVersion!==undefined&&v.incident_version!==expectedIncidentVersion)fail();row(v.action);return;}
 if(mode==='responsibles'){
  if(!Array.isArray(v.items)||v.items.length>100||typeof v.has_more!=='boolean'||(v.has_more?(v.items.length!==100||v.next_id!==v.items.at(-1)?.id):v.next_id!==null))fail();
  let prev=after;for(const p of v.items){if(!uuid(p.id)||(prev&&p.id.toLowerCase()<=prev.toLowerCase())||!(p.nombre===null||typeof p.nombre==='string')||!(p.apellido===null||typeof p.apellido==='string'))fail();prev=p.id;}return;
 }
 if(mode==='list'){
  if(v.incident_id!==incident||!Array.isArray(v.items)||v.items.length>100||typeof v.has_more!=='boolean'||(v.has_more?(v.items.length!==100||v.next_id!==v.items.at(-1)?.id):v.next_id!==null))fail();
  let prev=after;for(const r of v.items){row(r);if(prev&&r.id.toLowerCase()<=prev.toLowerCase())fail();prev=r.id;}return;
 }
 if(v.state?.id!==id||!Array.isArray(v.events)||v.events.length>100||typeof v.has_more!=='boolean'||
  (v.has_more?(v.events.length!==100||v.next_version!==v.events.at(-1)?.version):v.next_version!==null))fail();row(v.state);
 let prev=before??(v.state.version+1);for(const e of v.events){
  if(!object(e)||e.org_id!==org||e.incident_id!==incident||e.action_id!==id||!ver(e.version,1)||e.version>=prev||e.version>v.state.version||
   !uuid(e.actor_id)||!uuid(e.operation_id)||!object(e.before_state)||!text(e.reason,2000,1)||e.after_state?.id!==id||e.after_state?.version!==e.version)fail();
  row(e.after_state);try{reportReceipt(e.received_at);}catch{fail();}prev=e.version;
 }
}
