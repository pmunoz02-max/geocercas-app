import {coverageWords} from './coverageWords';
import {localReportTime,localTimeZone} from './reportTime';
import {validateCoverageActivityResult} from '../../lib/coverage-activity';

export const coverageExportWords={
 es:{scope:'Presencia GPS observada; no acredita superficie trabajada, asistencia, horas trabajadas ni avance aprobado. La actividad asignada actual no es atribución histórica. Las celdas no están recortadas a las geocercas.',button:'Descargar resumen CSV',help:'Exporta el resultado consultado y sus filtros, sin otra consulta. No incluye coordenadas ni trayectorias. Los decimales usan punto.',field:'Campo',value:'Valor',error:'No se pudo exportar el resumen completo. Vuelve a consultar e inténtalo otra vez.'},
 en:{scope:'Observed GPS presence; not worked area, attendance, worked hours or approved progress. Current assignment activity is not historical attribution. Grid cells are not clipped to geofences.',button:'Download summary CSV',help:'Exports the queried result and filters without another query. Coordinates and routes are not included. Decimals use a dot.',field:'Field',value:'Value',error:'Could not export the complete summary. Query again and retry.'},
 fr:{scope:'Présence GPS observée ; ne prouve ni surface travaillée, ni présence, ni heures travaillées, ni avancement approuvé. L’activité affectée actuelle ne constitue pas une attribution historique. Les cellules ne sont pas découpées aux géofences.',button:'Télécharger le résumé CSV',help:'Exporte le résultat consulté et ses filtres sans nouvelle requête. Coordonnées et trajets exclus. Les décimales utilisent un point.',field:'Champ',value:'Valeur',error:'Impossible d’exporter le résumé complet. Relancez la consultation puis réessayez.'}
};
const count=n=>Number.isSafeInteger(n)&&n>=0;
export function coverageSummaryCsv(result,{orgId,query,language='es',timeZone=localTimeZone(),grid}){
 const s=result?.summary,lang=coverageWords[language]?language:'es',w=coverageWords[lang],e=coverageExportWords[lang];
 if(result?.complete!==true||result.org_id!==orgId||s?.kind!=='observed_gps_presence'||!query||query.mode!=='analyze'||Date.parse(s.window_from)!==Date.parse(query.from)||Date.parse(s.window_to)!==Date.parse(query.to)||!Number.isFinite(Date.parse(s.snapshot_at))||!s.context_hash||![s.received,s.accepted,s.rejected,s.unknown_mock_state,...Object.values(s.breaks||{}),...Object.values(s.excluded||{})].every(count)||s.received!==s.accepted+s.rejected||!Number.isFinite(s.estimated_point_distance_m)||s.estimated_point_distance_m<0||!s.breaks||!s.excluded)throw Error('coverage_export_incomplete');
 validateCoverageActivityResult(result,query.activity||null);
 if(!s.quality_options||s.quality_options.maxAccuracyM!==Number(query.accuracy)||s.quality_options.maxGapSeconds!==Number(query.gap)||s.quality_options.maxSpeedKmh!==Number(query.speed))throw Error('coverage_export_incomplete');
 if(!result.activity_filter&&!count(s.excluded_without_receipt))throw Error('coverage_export_incomplete');
 const rows=[['report_kind',s.kind],['org_id',orgId],['context_hash',s.context_hash],['query_json',JSON.stringify(query)],['quality_options_json',JSON.stringify(s.quality_options)],['window_from_utc',s.window_from],['window_to_utc',s.window_to],['snapshot_at_utc',s.snapshot_at],[w.zone,timeZone],[w.from,localReportTime(s.window_from,lang,timeZone)],[w.to,localReportTime(s.window_to,lang,timeZone)],[w.receipt,localReportTime(s.snapshot_at,lang,timeZone)],[w.person,query.user||w.all],[w.fence,query.geofence||w.all],[w.activity,query.activity||w.all],[w.accuracy,query.accuracy],[w.gap,query.gap],[w.speed,query.speed],[w.points,s.received],[w.accepted,s.accepted],[w.rejected,s.rejected],[w.distance,s.estimated_point_distance_m],[w.unknownMock,s.unknown_mock_state],['geometry_assignment_scope',w.scope],['activity_scope',w.activityHelp]];
 for(const [key,n] of Object.entries(s.breaks))rows.push(['breaks.'+key,n]);
 for(const [key,n] of Object.entries(s.excluded))rows.push(['excluded.'+key,n]);
 if(result.activity_filter){for(const [key,v] of Object.entries(result.activity_filter))rows.push(['activity_filter.'+key,v===null?'unknown':v]);}
 else rows.push([w.unknownReceipt,s.excluded_without_receipt]);
 if(grid){if(![50,100,250].includes(grid.size)||!count(grid.cell_count)||!count(grid.observation_count)||grid.observation_count!==s.accepted)throw Error('coverage_export_incomplete');rows.push(['grid_resolution_m',grid.size],['grid_cell_count',grid.cell_count],['grid_observation_count',grid.observation_count]);}
 rows.push(['scope',e.scope]);
 const cell=v=>{let text=String(v);if(text.length>32767||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(text))throw Error('coverage_export_incomplete');if(/^[\s]*[=+\-@]|^[\t\r\n]/u.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
 return '\uFEFF'+[[e.field,e.value],...rows].map(row=>row.map(cell).join(',')).join('\r\n');
}

export function downloadCoverageSummary(csv){
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
 try{a.href=url;a.download='geofield-coverage-summary.csv';document.body.append(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
