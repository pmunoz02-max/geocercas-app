import {comparisonMetrics,productivityComparisonQuery,validateProductivityComparison} from '../../lib/productivity-comparison';
import {productivityWords} from './productivityWords';
import {productivityComparisonWords} from './productivityComparisonWords';
import {localReportTime,localTimeZone} from './reportTime';
export const comparisonExportWords={
 es:{button:'Descargar comparación CSV',help:'Exporta las cinco cantidades de esta comparación y sus versiones, sin volver a consultar. Incluye UTC y hora local. Importa cantidades y versiones como texto para evitar redondeos.',error:'No se pudo exportar la comparación completa. Vuelve a consultar.',scope:'Cantidades absolutas por recepción del servidor, revisión conocida al consultar. Sin tasas, metas repartidas, horas ni costos.',types:'context: metadatos; source_order: versión de orden; quantity: cantidad por unidad y agrupación.'},
 en:{button:'Download comparison CSV',help:'Exports all five quantities and source versions from this comparison without another query. Includes UTC and local time. Import quantities and versions as text to avoid rounding.',error:'Could not export the complete comparison. Query again.',scope:'Absolute quantities by server receipt, review known at query time. No rates, allocated targets, hours or costs.',types:'context: metadata; source_order: order version; quantity: quantity per unit and group.'},
 fr:{button:'Télécharger la comparaison CSV',help:'Exporte les cinq quantités et versions sources de cette comparaison sans nouvelle requête. Inclut UTC et heure locale. Importez quantités et versions comme texte pour éviter les arrondis.',error:'Impossible d’exporter la comparaison complète. Relancez la consultation.',scope:'Quantités absolues par réception du serveur, révision connue à la consultation. Aucun taux, objectif réparti, heures ou coûts.',types:'context : métadonnées ; source_order : version d’ordre ; quantity : quantité par unité et groupe.'}
};
const columns=['record_type','field','value','order_id','source_version','dimension_id','unit_id','unit_symbol','decimal_places','metric','metric_label','a_present','b_present','a','b','delta','approved_change_percent','percentage_reason'];
const fail=()=>{throw Error('comparison_export_incomplete');};
export function comparisonExportRecords(result,{orgId,userId,query,language='es',timeZone=localTimeZone()}){try{
 const q=productivityComparisonQuery({...query,org_id:orgId});validateProductivityComparison(result,q,userId);
 if(new TextEncoder().encode(JSON.stringify(result)).length>4000000)fail();
 const w=comparisonExportWords[language]||comparisonExportWords.es,pw=productivityWords[language]||productivityWords.es,cw=productivityComparisonWords[language]||productivityComparisonWords.es;
 const records=[],context=(field,value)=>records.push({record_type:'context',field,value});
 for(const [k,v] of Object.entries({schema_version:1,report_kind:result.kind,org_id:orgId,user_id:userId,group_by:result.group_by,time_basis:result.time_basis,consistency:result.consistency,language:comparisonExportWords[language]?language:'es',local_time_zone:timeZone,row_count:result.rows.length,quantity_count:result.rows.length*5,null_value:'null',scope:w.scope,record_types:w.types,precision:w.help,review_scope:cw.meaning}))context(k,v);
 for(const [k,t] of [['generated_at',result.generated_at],['a_from',result.a.period.from],['a_to',result.a.period.to],['b_from',result.b.period.from],['b_to',result.b.period.to]]){context(k+'.utc',t);context(k+'.local',localReportTime(t,language,timeZone));}
 for(const s of result.a.source_versions)records.push({record_type:'source_order',order_id:s.order_id,source_version:s.version});
 for(const row of result.rows)for(const metric of comparisonMetrics)records.push({record_type:'quantity',dimension_id:row.dimension_id??'null',unit_id:row.unit_id,unit_symbol:row.unit_symbol,decimal_places:row.decimal_places,metric,metric_label:pw[metric],a_present:row.a_present,b_present:row.b_present,...row.metrics[metric],approved_change_percent:metric==='approved'?(row.approved_change_percent??'null'):'',percentage_reason:metric==='approved'?(row.percentage_reason??'null'):''});
 if(records.length>60000)fail();for(const r of records)for(const v of Object.values(r)){const s=String(v);if(s.length>32767||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/u.test(s)||/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(s))fail();}return records;
}catch{fail();}}
export function productivityComparisonCsv(result,options){try{
 const records=comparisonExportRecords(result,options);const enc=new TextEncoder();let bytes=3;const lines=[];
 const cell=(v,key)=>{let s=String(v??'');if(s.length>32767||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(s))fail();const number=['a','b','delta','approved_change_percent'].includes(key)&&/^-?\d+(?:\.\d{1,6})?$/.test(s);if(!number&&/^[\s]*[=+\-@]|^[\t\r\n]/u.test(s)||key==='source_version'&&/^[0-9]{16,}$/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 for(const row of [Object.fromEntries(columns.map(k=>[k,k])),...records]){const line=columns.map(k=>cell(row[k],k)).join(',');bytes+=enc.encode(line).length+2;if(bytes>8000000)fail();lines.push(line);}
 return '\uFEFF'+lines.join('\r\n');
}catch{fail();}}
export function downloadProductivityComparison(csv){const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');try{a.href=url;a.download='geofield-productivity-comparison.csv';document.body.append(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}}
