import {validateManagementReportPage} from '../../lib/incident-management-report.js';
export const noIncidentResponsible='__none__';
export const incidentResponsibleName=row=>{const m=row.management;return m?.responsible_id?([m.responsible_snapshot?.nombre,m.responsible_snapshot?.apellido].filter(Boolean).join(' ').trim()||m.responsible_id):null;};
export function incidentResponsibleOptions(rows){
 const values=new Map();for(const row of rows){const id=row.management?.responsible_id;if(id){if(!values.has(id))values.set(id,new Set());values.get(id).add(incidentResponsibleName(row));}}
 const entries=[...values].map(([id,names])=>[id,[...names].sort().join(' / ')]);
 return entries.map(([id,label])=>[id,entries.filter(([,name])=>name===label).length>1?label+' ['+id+']':label]);
}
export async function loadManagementIncidentReport(request,org,user,signal){
 const items=[],ids=new Set();let cursor=null,first=null,last=null,pages=0;
 do{
  if(signal.aborted)throw Error('cancelled');
  const controller=new AbortController(),cancel=()=>controller.abort();signal.addEventListener('abort',cancel,{once:true});const timer=setTimeout(cancel,30000);
  let page;
  try{
   const response=await request('/api/incident-triage?'+new URLSearchParams({org_id:org,mode:'report',...(cursor||{})}),{signal:controller.signal,headers:{'x-incident-triage-user':user}});
   page=await response.json();if(!response.ok)throw Error('report_failed');if(controller.signal.aborted||signal.aborted)throw Error('cancelled');
   validateManagementReportPage(page,org,user,cursor);
  }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
  pages++;first=first||page.generated_at;last=page.generated_at;
  for(const row of page.items){const id=row.id.toLowerCase();if(ids.has(id))throw Error('invalid_report_response');ids.add(id);items.push({...row,report_page_generated_at:page.generated_at});}
  if(items.length>10000||(items.length===10000&&page.has_more))throw Error('report_limit');
  cursor=page.has_more?page.next:null;
 }while(cursor);
 return {items,pages,generated_from:first,generated_to:last};
}
export function managementCsvHeaders(words,zone){return [words.priority,'Priority code',words.person,'Responsible ID',words.version,words.updated+' (UTC)',words.updated+' ('+zone+')','Management actor ID','Page read (UTC)','Report read start (UTC)','Report read end (UTC)'];}
export function managementCsvValues(row,words,language,meta){const m=row.management;return [words.priorities[m.priority],m.priority,incidentResponsibleName(row)||words.none,m.responsible_id,m.version,m.updated_at,m.updated_at?new Date(m.updated_at).toLocaleString(language):'',m.updated_by,row.report_page_generated_at,meta.generated_from,meta.generated_to];}
export const managementReportWords={
 es:{priority:'Prioridad',person:'Responsable',none:'Sin responsable',version:'Versión de gestión',updated:'Gestión actualizada',scope:'Prioridad y responsable reflejan los datos consultados durante esta carga y pueden cambiar después. Se conservan los nombres guardados al asignar.'},
 en:{priority:'Priority',person:'Responsible person',none:'No responsible person',version:'Management version',updated:'Management updated',scope:'Priority and responsibility reflect the data read during this retrieval and may change afterwards. Names saved at assignment are retained.'},
 fr:{priority:'Priorité',person:'Responsable',none:'Sans responsable',version:'Version de gestion',updated:'Gestion actualisée',scope:'La priorité et le responsable reflètent les données consultées pendant ce chargement et peuvent évoluer ensuite. Les noms enregistrés lors de l’attribution sont conservés.'}
};
