import {actionReportFilters,reportId,reportSummaryKeys,validateActionReport} from '../../lib/incident-action-report';
import {reportReceipt} from '../../lib/incident-management-report';
import {summarizeActionReport} from './incidentActionReportClient';
import {actionReportWords} from './incidentActionReportWords';
import {localTimeZone} from './reportTime';
import {csvDocument} from './csvDocument';
const invalid=()=>{throw Error('invalid_report_export');};
export function sortActionReportItems(items){return [...items].sort((a,b)=>{const x=reportReceipt(a.updated_at),y=reportReceipt(b.updated_at);return x===y?a.id.localeCompare(b.id):x>y?-1:1;});}
export function validateActionReportExport(v,org,user){
 try{
  const keys=['org_id','user_id','filters','items','summary','first_as_of','last_as_of','time_basis'];
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==keys.length||!keys.every(k=>Object.hasOwn(v,k))||!reportId(org)||!reportId(user)||v.org_id!==org||v.user_id!==user||v.time_basis!=='server_statement_time'||!Array.isArray(v.items)||v.items.length>10000||v.summary?.total!==v.items.length||reportReceipt(v.first_as_of)>reportReceipt(v.last_as_of))invalid();
  const filters=actionReportFilters(v.filters);let after=null;
  for(let offset=0;offset<v.items.length||offset===0;offset+=100){
   const items=v.items.slice(offset,offset+100),more=offset+100<v.items.length;
   validateActionReport({schema_version:1,kind:'incident_action_report',org_id:org,user_id:user,manager:true,as_of:v.first_as_of,time_basis:v.time_basis,filters:v.filters,summary:v.summary,items,has_more:more,next_id:more?items.at(-1).id:null},{org,user,filters,after});
   after=items.at(-1)?.id??null;
  }
  const summary=summarizeActionReport(v.items,v.first_as_of);if(reportSummaryKeys.some(k=>summary[k]!==v.summary[k]))invalid();
 }catch{invalid();}return v;
}
export const actionReportCsvHeaders=['record_type','export_schema','language','organization_id','read_by','read_start_utc','read_start_local','read_end_utc','read_end_local','time_zone','time_basis','consistency_basis','filter_incident_id','filter_responsible_id','filter_status','filter_unassigned_only','filter_due_scope',...reportSummaryKeys.map(k=>'summary_'+k),'action_id','action_version','action_title','action_status','action_status_label','incident_id','incident_version','incident_title','incident_status','responsible_id','responsible_name','due_utc','due_local','due_time_zone','finished_utc','finished_local','created_utc','created_local','updated_utc','updated_local'];
export function actionReportCsv(value,{org,user,language='es',zone=localTimeZone()}){
 validateActionReportExport(value,org,user);
 const lang=typeof language==='string'&&Object.hasOwn(actionReportWords,language.slice(0,2))?language.slice(0,2):'es',w=actionReportWords[lang];
 let formatter;try{if(typeof zone!=='string'||!zone||zone.length>100)invalid();formatter=new Intl.DateTimeFormat(lang,{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'});}catch{invalid();}
 const time=v=>v===null?'':formatter.format(new Date(v))+' · '+zone,f=value.filters;
 const context=['incident_action_report_v1',lang,org,user,value.first_as_of,time(value.first_as_of),value.last_as_of,time(value.last_as_of),zone,value.time_basis,'two_equal_complete_reads',f.incident_id??'',f.responsible_id??'',f.status??'',String(f.unassigned_only),f.due_scope,...reportSummaryKeys.map(k=>value.summary[k]??'')];
 const rows=sortActionReportItems(value.items).map(r=>['action',...context,r.id,r.version,r.action_title,r.status,w[r.status],r.incident_id,r.incident_version,r.incident_title,r.incident_status,r.responsible_id??'',r.responsible_snapshot?[r.responsible_snapshot.nombre,r.responsible_snapshot.apellido].filter(Boolean).join(' ')||r.responsible_id:w.unassignedName,r.due_at??'',time(r.due_at),r.due_timezone??'',r.finished_at??'',time(r.finished_at),r.created_at,time(r.created_at),r.updated_at,time(r.updated_at)]);
 if(!rows.length)rows.push(['empty_result',...context,...Array(20).fill('')]);
 // Keep user-controlled titles/names literal even when whitespace precedes a formula marker.
 return csvDocument([actionReportCsvHeaders,...rows].map(row=>row.map(cell=>typeof cell==='string'&&/^[\s\uFEFF]*[=+\-@]/u.test(cell)?"'"+cell:cell)));
}
export function downloadActionReport(value,options){
 const csv=actionReportCsv(value,options),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
 a.href=url;a.download=`incident-actions-${value.org_id}-${value.first_as_of.replaceAll(':','-')}.csv`;
 try{document.body.appendChild(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
