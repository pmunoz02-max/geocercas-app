import {reportReceipt} from './incident-management-report.js';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const revision=(v,min=1)=>Number.isSafeInteger(v)&&v>=min&&v<=999999999999999;
const hash=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const keys=['id','category_id','subcategory_id','form_id','form_version_id','schema_hash','expected_revision','active','reason'];
const invalid=()=>{throw Error('invalid_request');};
const lower=v=>v===null?null:v.toLowerCase();
export function incidentFormCommand(d){
 if(!object(d)||Object.keys(d).length!==keys.length||keys.some(k=>!Object.hasOwn(d,k))||
  !['id','category_id','form_id','form_version_id'].every(k=>uuid(d[k]))||!(d.subcategory_id===null||uuid(d.subcategory_id))||
  !hash(d.schema_hash)||!revision(d.expected_revision,0)||typeof d.active!=='boolean')invalid();
 if(typeof d.reason!=='string'||d.reason.includes('\0')||![...d.reason.trim()].length||[...d.reason.trim()].length>2000)throw Error('reason_required');
 return {...d,...Object.fromEntries(['id','category_id','subcategory_id','form_id','form_version_id'].map(k=>[k,lower(d[k])])),reason:d.reason.trim()};
}
export function incidentFormRead(q){
 if(!object(q)||Object.keys(q).some(k=>!['org_id','route','mode','id','after','before_revision'].includes(k)))invalid();
 const {mode='list',id=null,after=null,before_revision=null}=q;
 if(mode==='list'){
  if(id!==null||before_revision!==null||!(after===null||uuid(after)))invalid();
 }else if(mode==='detail'){
  if(!uuid(id)||after!==null||!(before_revision===null||typeof before_revision==='string'&&/^[1-9][0-9]{0,14}$/.test(before_revision)))invalid();
 }else invalid();
 return {mode,params:{p_mode:mode,p_id:lower(id),p_after:lower(after),p_before_revision:before_revision===null?null:Number(before_revision)}};
}
export function validateIncidentFormResponse(v,{org,operation,command,read}){
 const fail=()=>{throw Error('invalid_binding_response');};
 const row=r=>{
  if(!object(r)||r.org_id!==org||!['id','category_id','form_id','form_version_id','created_by'].every(k=>uuid(r[k]))||
   !(r.subcategory_id===null||uuid(r.subcategory_id))||!hash(r.schema_hash)||!revision(r.revision)||typeof r.active!=='boolean')fail();
  try{if(reportReceipt(r.updated_at)<reportReceipt(r.created_at))fail();}catch{fail();}
 };
 if(!object(v))fail();
 if(command){
  if(v.ok!==true||v.operation_id!==operation||v.binding?.revision!==command.expected_revision+1||v.binding?.active!==command.active||
   ['id','category_id','subcategory_id','form_id','form_version_id','schema_hash'].some(k=>v.binding?.[k]!==command[k]))fail();
  row(v.binding);return;
 }
 const list=read.mode==='list',items=list?v.items:v.events,cursor=list?v.next_id:v.next_revision;
 if(!Array.isArray(items)||items.length>100||typeof v.has_more!=='boolean'||(v.has_more?(items.length!==100||cursor!==(list?items.at(-1)?.id:items.at(-1)?.revision)):cursor!==null))fail();
 if(list){
  let prev=read.params.p_after;
  for(const r of items){row(r);if(prev&&r.id.toLowerCase()<=prev.toLowerCase())fail();prev=r.id;}
 }else{
  row(v.state);if(v.state.id!==read.params.p_id)fail();
  let prev=read.params.p_before_revision??(v.state.revision+1);
  for(const e of items){
   if(!object(e)||e.org_id!==org||e.binding_id!==v.state.id||!revision(e.revision)||e.revision>=prev||e.revision>v.state.revision||
    !uuid(e.actor_id)||!uuid(e.operation_id)||typeof e.reason!=='string'||!e.reason.trim()||[...e.reason].length>2000||!object(e.before_state)||
    e.after_state?.id!==v.state.id||e.after_state?.revision!==e.revision)fail();
   row(e.after_state);try{reportReceipt(e.received_at);}catch{fail();}prev=e.revision;
  }
 }
}
