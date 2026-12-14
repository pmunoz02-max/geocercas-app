import {validateFormDefinition,validateFormAnswers,formFieldVisibility,formLabel} from '../../lib/dynamic-forms';
import {instant} from '../../lib/automation-primitives';
import {csvImportId as uuid} from '../../lib/operations-external-import';
import {csvDocument} from './csvDocument';
import {localReportTime,localTimeZone} from './reportTime';
const summaryKeys=['id','assignment_id','form_version_id','actor_id','captured_at','received_at','schema_hash','answers_hash'];
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const fail=(code='invalid_response')=>{throw Error(code);};
function summary(r){if(!r||!['id','assignment_id','form_version_id','actor_id'].every(k=>uuid(r[k]))||!hash(r.schema_hash)||!hash(r.answers_hash))fail();instant(r.captured_at);instant(r.received_at);return Object.fromEntries(summaryKeys.map(k=>[k,r[k]]));}
const signature=rows=>JSON.stringify(rows.map(summary));
export function formsResponseFilter(value={version_id:null,from:null,to:null}){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3||!['version_id','from','to'].every(k=>Object.hasOwn(value,k))||value.version_id!==null&&!uuid(value.version_id)||(value.from===null)!==(value.to===null))fail('invalid_filter');
 if(value.from!==null){try{if(instant(value.from).text!==value.from||instant(value.to).text!==value.to||value.from>=value.to)fail('invalid_filter');}catch{fail('invalid_filter');}}
 return {...value};
}
const selected=(row,f)=>(f.version_id===null||row.form_version_id===f.version_id)&&(f.from===null||(instant(row.received_at).text>=f.from&&instant(row.received_at).text<f.to));
export async function collectFormsOrderExport(api,org,order,isCurrent=()=>true,filter={version_id:null,from:null,to:null}){
 if(!uuid(org)||!uuid(order))fail('invalid_request');const selection=formsResponseFilter(filter);
 const check=()=>{if(!isCurrent())fail('cancelled');};
 async function read(q){check();const v=await api(null,q);check();return v;}
 async function list(){let cursor=null,prior=null;const rows=[],seen=new Set();do{const p=await read({mode:'responses',id:order,...(cursor?{cursor}:{})});if(p?.manager!==true)fail('forbidden');if(!Array.isArray(p.items)||p.items.length>100||!(p.next_cursor===null||uuid(p.next_cursor)))fail();for(const row of p.items){summary(row);if(seen.has(row.id)||prior&&row.id>=prior)fail();seen.add(row.id);prior=row.id;rows.push(row);if(rows.length>1000)fail('export_limit');}if(p.next_cursor!==null&&(p.items.length!==100||p.next_cursor!==prior||rows.length>=1000))fail('export_limit');cursor=p.next_cursor;}while(cursor);return rows;}
 const scanned=await list(),rows=scanned.filter(r=>selected(r,selection)),details=[];if(rows.length>200)fail('export_limit');let size=0;
 for(const row of rows){const d=await read({mode:'response',id:row.id}),r=d?.response,v=d?.version;
  if(d?.order?.id!==order||r?.org_id!==org||v?.org_id!==org||v?.id!==r?.form_version_id||!uuid(v?.form_id)||!Number.isInteger(v.version_number)||v.version_number<1||!['published','retired'].includes(v.status)||v.schema_hash!==r.schema_hash||!validateFormDefinition(v.definition).ok||!validateFormAnswers(v.definition,r.answers).ok||JSON.stringify(summary(r))!==JSON.stringify(summary(row)))fail();
  size+=new TextEncoder().encode(JSON.stringify(d)).length;if(size>8000000)fail('export_limit');details.push(d);
 }
 // Detect response additions/removals or permission changes during collection; no partial file.
 if(signature(scanned)!==signature(await list()))fail('source_changed');check();
 details.sort((a,b)=>{const x=instant(a.response.received_at).text,y=instant(b.response.received_at).text;return y.localeCompare(x)||b.response.id.localeCompare(a.response.id);});
 return {org_id:org,order_id:order,details,filter:selection,scanned_responses:scanned.length};
}
export function formsOrderCsv(collection,language='es',zone=localTimeZone()){
 const {org_id:org,order_id:order,details}=collection;const filter=formsResponseFilter(collection.filter||{version_id:null,from:null,to:null});if(!uuid(org)||!uuid(order)||!Array.isArray(details)||details.length>200)fail();const scanned=collection.scanned_responses??details.length;if(!Number.isInteger(scanned)||scanned<details.length||scanned>1000)fail();
 const headers=['export_schema','organization_id','order_id','response_id','assignment_id','actor_id','form_id','form_version_id','version_number','schema_sha256','answers_sha256','captured_at_declared_utc','captured_at_declared_local','received_at_utc','received_at_local','time_zone','field_id','field_label','field_type','answer_status','answer_json','unit_id','unit_symbol','filter_version_id','received_from_inclusive_utc','received_to_exclusive_utc','scanned_responses'];
 const rows=[headers],seen=new Set();for(const d of details){const r=d.response,v=d.version;summary(r);if(r.org_id!==org||d.order?.id!==order||v.org_id!==org||v.id!==r.form_version_id||v.schema_hash!==r.schema_hash||!uuid(v.form_id)||!Number.isInteger(v.version_number)||v.version_number<1||!['published','retired'].includes(v.status)||seen.has(r.id)||!selected(r,filter)||!validateFormAnswers(v.definition,r.answers).ok)fail();seen.add(r.id);const visible=formFieldVisibility(v.definition,r.answers);for(const field of v.definition.fields){const present=Object.hasOwn(r.answers,field.id),value=r.answers[field.id];rows.push(['forms_order_responses_v2',org,order,r.id,r.assignment_id,r.actor_id,v.form_id,v.id,String(v.version_number),r.schema_hash,r.answers_hash,instant(r.captured_at).text,localReportTime(r.captured_at,language,zone),instant(r.received_at).text,localReportTime(r.received_at,language,zone),zone,field.id,formLabel(field.label,language),field.type,!visible[field.id]?'hidden':!present?'missing':value===null?'null':'present',present?JSON.stringify(value):'',field.type==='quantity'?field.unit.id:'',field.type==='quantity'?field.unit.symbol:'',filter.version_id||'',filter.from||'',filter.to||'',String(scanned)]);}}
 const safe=v=>/^[\s]*[=+\-@]/u.test(v)?"'"+v:v;const csv=csvDocument(rows.map(row=>row.map(safe)));if(new TextEncoder().encode(csv).length>8000000)fail('export_limit');return csv;
}
export function downloadFormsOrderCsv(collection,language){const csv=formsOrderCsv(collection,language),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`form-responses-${collection.order_id}.csv`;try{document.body.appendChild(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}}
