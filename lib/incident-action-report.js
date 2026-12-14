import {reportReceipt} from './incident-management-report.js';
export const reportId=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>obj(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const fail=()=>{throw Error('invalid_report_response');};
const states=['pending','in_progress','completed','cancelled'];
const defaults={incident_id:null,responsible_id:null,status:null,unassigned_only:false,due_scope:'all'};
export function actionReportFilters(v={}){
 if(!obj(v)||Object.keys(v).some(k=>!Object.hasOwn(defaults,k)))throw Error('invalid_request');
 const f={...defaults,...v};
 if(![f.incident_id,f.responsible_id].every(x=>x===null||reportId(x))||!(f.status===null||states.includes(f.status))||typeof f.unassigned_only!=='boolean'||!['all','open_overdue','open_without_due','completed_late'].includes(f.due_scope)||f.unassigned_only&&f.responsible_id!==null)throw Error('invalid_request');
 return f;
}
export const reportSummaryKeys=['total','pending','in_progress','completed','cancelled','open','open_overdue','open_not_overdue','open_without_due','completed_on_time','completed_late','completed_without_due','without_responsible','completion_denominator','completion_percent'];
export function actionReportContext(org,user,filters,summary){return JSON.stringify([org,user,Object.values(actionReportFilters(filters)),reportSummaryKeys.map(k=>summary[k])]);}
export function validateActionReport(v,{org,user,filters,after=null}){
 if(!exact(v,['schema_version','kind','org_id','user_id','manager','as_of','time_basis','filters','summary','items','has_more','next_id'])||v.schema_version!==1||v.kind!=='incident_action_report'||v.org_id!==org||v.user_id!==user||v.manager!==true||v.time_basis!=='server_statement_time')fail();
 let cut;try{cut=reportReceipt(v.as_of);if(!exact(v.filters,Object.keys(defaults))||JSON.stringify(actionReportFilters(v.filters))!==JSON.stringify(filters))fail();}catch{fail();}
 const s=v.summary;
 if(!exact(s,reportSummaryKeys)||reportSummaryKeys.filter(k=>k!=='completion_percent').some(k=>!Number.isInteger(s[k])||s[k]<0||s[k]>10000)||s.total!==s.pending+s.in_progress+s.completed+s.cancelled||s.open!==s.pending+s.in_progress||s.open!==s.open_overdue+s.open_not_overdue+s.open_without_due||s.completed!==s.completed_on_time+s.completed_late+s.completed_without_due||s.without_responsible>s.total||s.completion_denominator!==s.total-s.cancelled||s.completion_percent!==(s.completion_denominator?Math.round(10000*s.completed/s.completion_denominator)/100:null))fail();
 if(filters.status&&s[filters.status]!==s.total||filters.unassigned_only&&s.without_responsible!==s.total||filters.responsible_id&&s.without_responsible!==0||filters.due_scope!=='all'&&s[filters.due_scope]!==s.total)fail();
 if(!Array.isArray(v.items)||v.items.length>100||v.items.length>s.total||typeof v.has_more!=='boolean'||(v.has_more?(v.items.length!==100||v.next_id!==v.items.at(-1)?.id):v.next_id!==null)||!after&&v.items.length!==Math.min(100,s.total)||v.has_more&&s.total<=v.items.length)fail();
 let prev=after;const counts=Object.fromEntries(reportSummaryKeys.filter(k=>k!=='completion_percent').map(k=>[k,0]));
 for(const r of v.items){
  if(!exact(r,['id','incident_id','incident_title','incident_status','incident_version','action_title','status','responsible_id','responsible_snapshot','version','due_at','due_timezone','finished_at','created_at','updated_at'])||!reportId(r.id)||!reportId(r.incident_id)||prev&&r.id<=prev||!states.includes(r.status)||!['detected','treating','controlled','closed'].includes(r.incident_status)||![r.incident_version,r.version].every(x=>typeof x==='string'&&/^[1-9][0-9]{0,18}$/.test(x)&&BigInt(x)<=9223372036854775807n)||![r.incident_title,r.action_title].every(x=>typeof x==='string'&&x.trim()&&[...x].length<=200&&!x.includes('\0'))||!(r.responsible_id===null||reportId(r.responsible_id)))fail();
  if(r.responsible_id===null?r.responsible_snapshot!==null:!exact(r.responsible_snapshot,['id','nombre','apellido'])||r.responsible_snapshot.id!==r.responsible_id||![r.responsible_snapshot.nombre,r.responsible_snapshot.apellido].every(x=>x===null||typeof x==='string'&&x.length<=1000))fail();
  let due,finished;try{if(reportReceipt(r.updated_at)<reportReceipt(r.created_at))fail();due=r.due_at===null?null:reportReceipt(r.due_at);finished=r.finished_at===null?null:reportReceipt(r.finished_at);if((due===null)!==(r.due_timezone===null))fail();if(due!==null){if(typeof r.due_timezone!=='string'||r.due_timezone.length>100)fail();new Intl.DateTimeFormat('en',{timeZone:r.due_timezone});}}catch{fail();}
  const open=['pending','in_progress'].includes(r.status);
  if(open?finished!==null:finished===null)fail();
  const bucket=open?(due===null?'open_without_due':due<cut?'open_overdue':'open_not_overdue'):r.status==='completed'?(due===null?'completed_without_due':finished>due?'completed_late':'completed_on_time'):null;
  if(filters.incident_id&&r.incident_id!==filters.incident_id||filters.responsible_id&&r.responsible_id!==filters.responsible_id||filters.status&&r.status!==filters.status||filters.unassigned_only&&r.responsible_id!==null||filters.due_scope!=='all'&&bucket!==filters.due_scope)fail();
  counts.total++;counts[r.status]++;if(open)counts.open++;if(bucket)counts[bucket]++;if(r.responsible_id===null)counts.without_responsible++;prev=r.id;
 }
 for(const k of Object.keys(counts).filter(k=>k!=='completion_denominator'))if(counts[k]>s[k]||!after&&!v.has_more&&counts[k]!==s[k])fail();
 return v;
}
