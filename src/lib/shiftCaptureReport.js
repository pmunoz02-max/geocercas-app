import {captureResponse} from '../../lib/shift-capture-responses.js';
import {uuid} from '../../lib/automation-primitives.js';
import {csvDocument} from './csvDocument';
import {localReportTime} from './reportTime';
import {shiftCaptureReportWords} from './shiftCaptureReportWords';
export function shiftCaptureReport(plan,response,org,user){
 captureResponse(response,org,user,{shift:plan?.id});
 const snap=plan?.published_context;
 if(!uuid(plan?.id)||plan.org_id!==org||!uuid(plan.personal_id)||!snap||snap.org_id!==org||snap.personal_id!==plan.personal_id||!Number.isInteger(snap.late_grace_minutes)||snap.late_grace_minutes<0||snap.late_grace_minutes>180)throw Error('invalid_response');
 const rows=[...response.items];
 for(const c of rows){if(c.personal_id!==plan.personal_id||c.actor_id!==snap.capture_user_id||c.plan_time_zone!==snap.time_zone||Date.parse(c.planned_start)!==Date.parse(snap.planned_start)||Date.parse(c.planned_end)!==Date.parse(snap.planned_end)||c.plan_version>plan.version)throw Error('invalid_response');try{new Intl.DateTimeFormat('en',{timeZone:c.plan_time_zone}).format(0);}catch{throw Error('invalid_response');}}
 const entry=rows.find(c=>c.capture_kind==='check_in'),exit=rows.find(c=>c.capture_kind==='check_out'),notices=[];
 if(!entry)notices.push('missingIn');if(!exit)notices.push('missingOut');
 if(entry&&exit&&Date.parse(exit.declared_at)<Date.parse(entry.declared_at))notices.push('reversed');
 if(entry&&Date.parse(entry.declared_at)>Date.parse(entry.planned_start)+snap.late_grace_minutes*60000)notices.push('entryAfter');
 if(exit&&Date.parse(exit.declared_at)<Date.parse(exit.planned_end))notices.push('exitBefore');
 if(rows.some(c=>Date.parse(c.declared_at)>Date.parse(c.received_at)))notices.push('future');
 rows.sort((a,b)=>Date.parse(b.declared_at)-Date.parse(a.declared_at)||b.id.localeCompare(a.id));
 return {rows,notices};
}
export function shiftCaptureReportCsv(plan,report,language='es',zone='UTC'){
 const w=shiftCaptureReportWords[language]||shiftCaptureReportWords.es;
 return csvDocument([[w.plan,w.planTitle,w.status,w.record,w.operation,w.person,w.actor,w.kind,w.version,w.planZone,w.start,w.end,w.declaredUtc,w.declared,w.receivedUtc,w.received,w.localZone,w.location,w.note],...report.rows.map(c=>[plan.id,plan.title,plan.status,c.id,c.operation_id,c.personal_id,c.actor_id,w[c.capture_kind],c.plan_version,c.plan_time_zone,c.planned_start,c.planned_end,c.declared_at,localReportTime(c.declared_at,language,zone),c.received_at,localReportTime(c.received_at,language,zone),zone,w[c.location_status],w.scope])]);
}
