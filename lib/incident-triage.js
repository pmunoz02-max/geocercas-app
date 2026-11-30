import {reportReceipt} from './incident-management-report.js';
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const version = (value, minimum) => Number.isSafeInteger(value) && value >= minimum && value <= 999999999999999;
const invalid = () => { throw Error('invalid_request'); };
export const incidentPriorities = ['unassigned', 'low', 'normal', 'high', 'urgent'];

export function triageCommand(data) {
 const keys = ['id', 'expected_version', 'expected_incident_version', 'priority', 'responsible_id', 'reason'];
 if (!object(data) || Object.keys(data).length !== keys.length || keys.some(key => !Object.hasOwn(data, key)) ||
  !uuid(data.id) || !version(data.expected_version, 0) || !version(data.expected_incident_version, 1) ||
  !incidentPriorities.includes(data.priority) || !(data.responsible_id === null || uuid(data.responsible_id))) return invalid();
 if (typeof data.reason !== 'string' || !data.reason.trim() || [...data.reason.trim()].length > 2000 || data.reason.includes('\0')) throw Error('reason_required');
 return {id:data.id, expected_version:data.expected_version, expected_incident_version:data.expected_incident_version,
  priority:data.priority, responsible_id:data.responsible_id, reason:data.reason.trim()};
}

export function triageRead(query) {
 if (!object(query) || Object.keys(query).some(key => !['route','org_id','mode','id','after','before_version','before','before_id'].includes(key))) return invalid();
 const {mode='detail', id=null, after=null, before_version=null, before=null, before_id=null} = query;
 if (mode === 'report') {
  if(id!==null||after!==null||before_version!==null||(before===null)!==(before_id===null)||
   (before!==null&&(typeof before!=='string'||!Number.isFinite(Date.parse(before))||!uuid(before_id))))return invalid();
  if(before!==null){try{reportReceipt(before);}catch{return invalid();}}
  return {mode,params:{p_before:before,p_before_id:before_id}};
 }
 if(before!==null||before_id!==null)return invalid();
 if (mode === 'responsibles') {
  if (id !== null || before_version !== null || !(after === null || uuid(after))) return invalid();
  return {mode, params:{p_after:after}};
 }
 if (mode !== 'detail' || !uuid(id) || after !== null || (before_version !== null &&
  (typeof before_version !== 'string' || !/^[1-9][0-9]{0,14}$/.test(before_version) || !version(Number(before_version),1)))) return invalid();
 return {mode, params:{p_id:id, p_before_version:before_version === null ? null : Number(before_version)}};
}
