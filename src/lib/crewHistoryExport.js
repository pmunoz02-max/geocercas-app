import {crewHistoryQuery,validateCrewMembershipHistory,validateUserObservedCrews,validateGpsCrewContext} from '../../lib/crew-observed-context';
import {localReportTime,localTimeZone} from './reportTime';
export const crewExportWords={
 es:{button:'Descargar contexto histórico CSV',help:'Exporta solo este resultado y sus fuentes, sin nueva consulta ni coordenadas. Los estados desconocidos se conservan.',error:'No se pudo exportar el contexto completo. Vuelve a consultar.',field:'Campo',value:'Valor',precision:'Las versiones fuente largas llevan un apóstrofo inicial para preservar su precisión.',scope:'Contextos observados independientes; no acreditan trabajo, asistencia, horas ni superficie de una orden.'},
 en:{button:'Download historical context CSV',help:'Exports only this result and its sources, without a new query or coordinates. Unknown states are retained.',error:'Could not export the complete context. Query again.',field:'Field',value:'Value',precision:'Long decimal source versions carry a leading apostrophe to preserve precision.',scope:'Independent observed contexts; not proof of work, attendance, hours or area for a work order.'},
 fr:{button:'Télécharger le contexte historique CSV',help:'Exporte uniquement ce résultat et ses sources, sans nouvelle requête ni coordonnées. Les états inconnus sont conservés.',error:'Impossible d’exporter le contexte complet. Relancez la consultation.',field:'Champ',value:'Valeur',precision:'Les longues versions sources portent une apostrophe initiale pour préserver leur précision.',scope:'Contextes observés indépendants ; ne certifient ni travail, ni présence, ni heures, ni surface pour un ordre.'}
};
const fail=()=>{throw Error('coverage_export_incomplete');};
export function crewHistoryCsv(value,{orgId,query,language='es',timeZone=localTimeZone()}){try{
 const w=crewExportWords[language]||crewExportWords.es,q=crewHistoryQuery({...query,org_id:orgId});
 if(q.mode==='crew_context')validateUserObservedCrews(value,q);else if(q.mode==='crew_history')validateCrewMembershipHistory(value,q);else if(q.mode==='position_crew_context'){validateGpsCrewContext(value,q);if(q.positionHash!==null&&q.positionHash!==value.gps.position_sha256)fail();}else fail();
 if(new TextEncoder().encode(JSON.stringify(value)).length>2500000)fail();
 const rows=[['report_kind','observed_crew_context_export'],['language',crewExportWords[language]?language:'es'],['local_time_zone',timeZone],['scope',w.scope],['null_value','null'],['empty_array','[]'],['spreadsheet_text',w.precision]];
 function append(path,v){
  if(v!==null&&typeof v==='object'){
   const entries=Object.entries(v);if(!entries.length)rows.push([path,Array.isArray(v)?'[]':'{}']);
   else for(const [key,item] of entries)append(path+'.'+key,item);
  }else{
   rows.push([path,v===null?'null':String(v)]);
   if(typeof v==='string'&&/(?:_at|snapshot_at)$/.test(path)){rows.push([path+'.local',localReportTime(v,language,timeZone)]);}
  }
 }
 append('query',q);append('result',value);
 const cell=(v,path)=>{let text=String(v);if(text.length>32767||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(text))fail();if(/^[\s]*[=+\-@]|^[\t\r\n]/u.test(text)||path?.endsWith('crew_source_version')&&/^[0-9]{16,}$/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
 const csv='\uFEFF'+[[w.field,w.value],...rows].map(([k,v])=>cell(k)+','+cell(v,k)).join('\r\n');if(new TextEncoder().encode(csv).length>8000000)fail();return csv;
}catch{fail();}}
export function downloadCrewHistory(csv){
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
 try{a.href=url;a.download='geofield-crew-history.csv';document.body.append(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
