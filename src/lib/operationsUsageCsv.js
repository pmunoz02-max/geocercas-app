import {usageResponse,usageMetrics} from '../../lib/operations-usage.js';
import {usageWords} from './operationsUsageWords';
import {csvDocument} from './csvDocument';
import {localReportTime,localTimeZone} from './reportTime';

export function operationsUsageCsv(data,org,user,language='es',zone=localTimeZone()){
 const v=usageResponse(data,{org,days:data?.days},user),w=usageWords[language]||usageWords.es;
 const rows=[['operations_usage',1],['organization_id',org],['rolling_days',v.days],['time_zone',zone],
 ['queried_at_utc',v.queried_at],['queried_at_local',localReportTime(v.queried_at,language,zone)],
 ['from_inclusive_utc',v.from],['from_inclusive_local',localReportTime(v.from,language,zone)],
 ['to_exclusive_utc',v.to],['to_exclusive_local',localReportTime(v.to,language,zone)],
 ['cost_status',v.cost_status],['cost_amount',''],['currency',''],['scope',w.intro],['limitations',w.note],['cost_note',w.cost],
 ['metric','label','value'],...usageMetrics.map(k=>[k,w.metrics[k],v.counts[k]])];
 return csvDocument(rows);
}
export function downloadUsageCsv(data,org,user,language){
 const csv=operationsUsageCsv(data,org,user,language),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=`operations-usage-${org}-${data.days}d-${data.queried_at.slice(0,10)}.csv`;
 try{document.body.appendChild(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
