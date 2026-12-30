import {effectiveRights,measurementScope} from './planUsageScope';
import {planUsageResponse,planUsageMetrics,recordKinds} from '../../lib/plan-usage.js';
import {proposedPlans} from '../config/planProposal';
import {proposalDetails} from '../config/planProposalCopy';
import {planUsageWords} from './planUsageWords';
import {referenceLimit,usageComparison} from './planUsageComparison';
import {csvDocument} from './csvDocument';
import {localReportTime,localTimeZone} from './reportTime';

export function planUsageCsv(data,org,user,planId,language='es',zone=localTimeZone(),effective=null){
 const v=planUsageResponse(data,{org,includeTrackers:true,includeReports:true,includeStorage:true},user);
 const index=proposedPlans.findIndex(p=>p.id===planId);if(index<0)throw Error('invalid_plan');
 const plan=proposedPlans[index],lang=planUsageWords[language]?language:'es',w=planUsageWords[lang];
 const rights=effectiveRights(effective,org);
 const rows=[['kind','plan_usage_comparison'],['schema_version',2],['organization_id',org],
  ['time_zone',zone],['queried_at_utc',v.queried_at],['queried_at_local',localReportTime(v.queried_at,lang,zone)],
  ['month_start_inclusive_utc',v.from],['month_start_inclusive_local',localReportTime(v.from,lang,zone)],
  ['records_to_exclusive_utc',v.queried_at],['reset_at_utc',v.reset_at],['reset_at_local',localReportTime(v.reset_at,lang,zone)],
  ['proposed_plan_id',plan.id],['proposed_plan_name',proposalDetails[lang].names[index]],
  ['proposed_price_usd_per_organization_month',plan.monthlyUsd],['comparison_only',true],
  ['effective_plan_status',rights?'verified':'unknown'],['effective_plan_code',rights?.plan_code||''],['effective_max_trackers',rights?.max_trackers??''],['effective_max_geofences',rights?.max_geocercas??''],['billing_changed',false],['enforcement_enabled',false],['cost_status','not_measured'],
  ['scope',w.intro],['definitions',w.note],
  ['metric','label','measurement_status','value','proposed_limit','remaining_reference','used_percent','notice_code','notice','observed_at_utc','observed_at_local','coverage_status','measurement_scope'],
 ];
 for(const key of planUsageMetrics){
  const metric=v.metrics[key],cap=referenceLimit(plan,key),c=usageComparison(metric,cap);
  rows.push([key,w.metrics[key],metric.status,c.measured?c.value.toString():'',String(cap),
   c.measured?c.remaining.toString():'',c.percent??'',c.state,c.measured?w.states[c.state]:w.unknown,
   metric.observed_at||'',metric.observed_at?localReportTime(metric.observed_at,lang,zone):'',measurementScope(key,metric).status,measurementScope(key,metric).scope]);
 }
 rows.push([],['record_component','label','confirmed_records']);
 recordKinds.forEach((key,i)=>rows.push([key,w.components[i],v.components[key]]));
 return csvDocument(rows);
}

export function downloadPlanUsageCsv(data,org,user,planId,language,effective=null){
 const csv=planUsageCsv(data,org,user,planId,language,localTimeZone(),effective),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=`plan-usage-${org}-${data.from.slice(0,7)}-${planId}.csv`;
 try{document.body.appendChild(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
