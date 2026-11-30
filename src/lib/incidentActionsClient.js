import {correctiveActionCommand,correctiveActionRead,validateCorrectiveActionResponse} from '../../lib/incident-actions.js';
import {shiftTimeOptions,shiftWallInput} from './shiftTime';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export const actionScope=(org,user,id)=>[org,user,id].every(uuid)?JSON.stringify([org,user,id]):null;
function open(){return new Promise((resolve,reject)=>{let r;try{r=indexedDB.open('geofield-incident-actions-v1',1);}catch{reject(Error('storage_failed'));return;}r.onupgradeneeded=()=>{r.result.createObjectStore('pending',{keyPath:'scope'});const a=r.result.createObjectStore('archive',{keyPath:'key'});a.createIndex('scope','scope');};r.onsuccess=()=>resolve(r.result);r.onerror=r.onblocked=()=>reject(Error('storage_failed'));});}
async function tx(stores,mode,work){const db=await open();try{return await new Promise((resolve,reject)=>{let value;const t=db.transaction(stores,mode);t.oncomplete=()=>resolve(value);t.onerror=t.onabort=()=>reject(Error('storage_failed'));work(t,v=>{value=v;});});}finally{db.close();}}
export function pendingAction(scope){if(!scope)throw Error('invalid_scope');return tx(['pending'],'readonly',(t,done)=>{const r=t.objectStore('pending').get(scope);r.onsuccess=()=>done(r.result||null);});}
export function validatePendingAction(entry,org,user,incident){
 if(entry?.scope!==actionScope(org,user,incident)||entry.body?.org_id!==org||entry.body?.action!=='save'||!uuid(entry.body?.operation_id)||entry.body?.data?.incident_id!==incident||
  Object.keys(entry.body).some(k=>!['org_id','operation_id','action','data'].includes(k)))throw Error('invalid_local_command');
 correctiveActionCommand(entry.body.data);return entry;
}
export function reserveAction(scope,body){const [org,user,incident]=JSON.parse(scope||'null')||[];validatePendingAction({scope,body},org,user,incident);return tx(['pending'],'readwrite',(t,done)=>{const s=t.objectStore('pending'),r=s.get(scope);r.onsuccess=()=>{if(r.result){try{validatePendingAction(r.result,org,user,incident);}catch{t.abort();return;}done({existing:true,entry:r.result});return;}const entry={scope,body,created_at:new Date().toISOString()};s.add(entry);done({existing:false,entry});};});}
export function settleAction(scope,operation,archive=false){return tx(['pending','archive'],'readwrite',(t,done)=>{const s=t.objectStore('pending'),r=s.get(scope);r.onsuccess=()=>{const entry=r.result;if(!entry||entry.body.operation_id!==operation){done(false);return;}if(archive)t.objectStore('archive').put({...entry,key:scope+':'+operation,archived_at:new Date().toISOString()});s.delete(scope);done(true);};});}
export function archivedActions(scope){return tx(['archive'],'readonly',(t,done)=>{const r=t.objectStore('archive').index('scope').getAll(scope);r.onsuccess=()=>done(r.result);});}
export async function actionRequest(request,org,user,query,body,signal){
 if(window.AndroidBridge||window.Android||window.GeoFieldIncidents)throw Error('web_manager_required');
 const read=body?null:correctiveActionRead(query);
 const r=await request('/api/incident-actions'+(body?'':'?'+new URLSearchParams({org_id:org,...query})),{signal,headers:{'x-incident-actions-user':user,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 let data;try{data=await r.json();}catch{throw Object.assign(Error('invalid_response'),{status:r.status>=400?r.status:502});}
 if(!r.ok)throw Object.assign(Error(data?.error||'request_failed'),{status:r.status});
 if(data?.schema_version!==1||data.kind!=='incident_corrective_actions'||data.org_id!==org||data.user_id!==user)throw Error('invalid_response');
 validateCorrectiveActionResponse(data,{org,incident:body?.data.incident_id??read.params.p_incident,id:body?.data.id??read?.params.p_id,operation:body?.operation_id,
  expectedVersion:body?.data.expected_version,expectedIncidentVersion:body?.data.expected_incident_version,mode:read?.mode,after:read?.params.p_after,before:read?.params.p_before_version});
 if(body){for(const key of ['title','description','status','responsible_id','due_timezone','resolution_note'])if(data.action[key]!==body.data[key])throw Error('invalid_response');
  if((body.data.due_at===null?data.action.due_at!==null:Date.parse(body.data.due_at)!==Date.parse(data.action.due_at))||data.action.updated_by!==user)throw Error('invalid_response');}
 return data;
}
export const blankAction=zone=>({title:'',description:'',status:'pending',responsible_id:'',due:'',zone,choice:'',resolution_note:'',reason:''});
export function editAction(row,zone){const due=row.due_at?shiftWallInput(row.due_at,row.due_timezone):'';return {title:row.title,description:row.description,status:row.status,responsible_id:row.responsible_id||'',due,zone:row.due_timezone||zone,choice:row.due_at?new Date(row.due_at).toISOString():'',resolution_note:row.resolution_note,reason:'',original_due_at:row.due_at,original_due_wall:due,original_due_zone:row.due_timezone};}
export function actionFormCommand(form,{id,incident,incidentVersion,version}){
 let deadline=null;if(form.due){if(form.due===form.original_due_wall&&form.zone===form.original_due_zone&&form.choice===new Date(form.original_due_at).toISOString())deadline=form.original_due_at;else{let options;try{options=shiftTimeOptions(form.due,form.zone);}catch{throw Error('invalid_due_time');}if(!options.length)throw Error('invalid_due_time');const option=options.length===1?options[0]:options.find(o=>o.instant===form.choice);if(!option)throw Error('ambiguous_due_time');deadline=option.instant;}}
 return correctiveActionCommand({id,incident_id:incident,expected_version:version,expected_incident_version:incidentVersion,title:form.title,description:form.description,status:form.status,
  responsible_id:form.responsible_id||null,due_at:deadline,due_timezone:deadline?form.zone:null,resolution_note:form.resolution_note,reason:form.reason});
}
