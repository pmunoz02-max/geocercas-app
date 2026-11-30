import {triageCommand} from '../../lib/incident-triage.js';
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const validVersion=value=>Number.isSafeInteger(value)&&value>=0&&value<=999999999999999;
const priorities=['unassigned','low','normal','high','urgent'];
const person=(value,id)=>id===null?value===null:value?.id===id&&typeof value.nombre==='string'&&(value.apellido===null||typeof value.apellido==='string');
export const triageScope=(org,user,id)=>[org,user,id].every(uuid)?JSON.stringify([org,user,id]):null;
function database(){return new Promise((resolve,reject)=>{let request;try{request=indexedDB.open('geofield-incident-triage-v1',1);}catch{reject(Error('storage_failed'));return;}request.onupgradeneeded=()=>{request.result.createObjectStore('pending',{keyPath:'scope'});request.result.createObjectStore('archive',{keyPath:'key'});};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('storage_failed'));request.onblocked=()=>reject(Error('storage_failed'));});}
async function transaction(stores,mode,work){const db=await database();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(stores,mode);let result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(Error('storage_failed'));tx.onabort=()=>reject(Error('storage_failed'));work(tx,value=>{result=value;});});}finally{db.close();}}
export function pendingTriage(scope){if(!scope)throw Error('invalid_scope');return transaction(['pending'],'readonly',(tx,done)=>{const request=tx.objectStore('pending').get(scope);request.onsuccess=()=>done(request.result||null);});}
export function preserveTriage(scope,command){return transaction(['pending'],'readwrite',(tx,done)=>{
 const store=tx.objectStore('pending'),request=store.get(scope);
 request.onsuccess=()=>{if(request.result){done(request.result);return;}const entry={scope,command,created_at:new Date().toISOString()};store.add(entry);done(entry);};
});}
export function settleTriage(scope,operation,archive=false){return transaction(['pending','archive'],'readwrite',(tx,done)=>{
 const store=tx.objectStore('pending'),request=store.get(scope);request.onsuccess=()=>{const row=request.result;if(!row||row.command.operation_id!==operation){done(false);return;}if(archive)tx.objectStore('archive').put({...row,key:scope+':'+operation,archived_at:new Date().toISOString()});store.delete(scope);done(true);};
});}
export function archivedTriage(scope){return transaction(['archive'],'readonly',(tx,done)=>{const request=tx.objectStore('archive').getAll();request.onsuccess=()=>done(request.result.filter(row=>row.scope===scope));});}
export function validatePendingTriage(entry,org,user,id){
 if(!entry||entry.scope!==triageScope(org,user,id)||entry.command?.org_id!==org||entry.command?.action!=='set'||!uuid(entry.command?.operation_id)||entry.command?.data?.id!==id)throw Error('invalid_local_command');
 triageCommand(entry.command.data);return entry;
}
export async function triageRequest(request,org,user,query,command,signal){
 const response=await request('/api/incident-triage'+(command?'':'?'+new URLSearchParams({org_id:org,...query})),{
  signal,headers:{'x-incident-triage-user':user,...(command?{'Content-Type':'application/json'}:{})},
  ...(command?{method:'POST',body:JSON.stringify(command)}:{})
 });
 let data;try{data=await response.json();}catch{throw Object.assign(Error('invalid_response'),{status:response.status>=400?response.status:502});}
 if(!response.ok)throw Object.assign(Error(data?.error||'request_failed'),{status:response.status});
 if(data?.schema_version!==1||data.kind!=='incident_triage'||data.org_id!==org||data.user_id!==user)throw Object.assign(Error('invalid_response'),{status:502});
 if(command){
  if(data.ok!==true||data.id!==command.data.id||data.operation_id!==command.operation_id||data.version!==command.data.expected_version+1||data.incident_version!==command.data.expected_incident_version||data.priority!==command.data.priority||data.responsible_id!==command.data.responsible_id||!person(data.responsible_snapshot,data.responsible_id)||data.updated_by!==user||!Number.isFinite(Date.parse(data.updated_at)))throw Object.assign(Error('invalid_response'),{status:502});
 }else if(query.mode==='responsibles'){
  if(!Array.isArray(data.items)||data.items.length>100||typeof data.has_more!=='boolean'||(data.has_more?!uuid(data.next_id):data.next_id!==null)||data.items.some(row=>!uuid(row.id)||typeof row.nombre!=='string'||(row.apellido!==null&&typeof row.apellido!=='string')))throw Error('invalid_response');
  if(new Set(data.items.map(row=>row.id)).size!==data.items.length||data.items.some((row,index)=>row.id<=(index?data.items[index-1].id:query.after||''))||(data.has_more&&data.next_id!==data.items.at(-1)?.id))throw Error('invalid_response');
 }else{
  if(data.state?.org_id!==org||data.state.incident_id!==query.id||!validVersion(data.state.version)||!['unassigned','low','normal','high','urgent'].includes(data.state.priority)||!(data.state.responsible_id===null||uuid(data.state.responsible_id))||!Array.isArray(data.events)||data.events.length>100||typeof data.has_more!=='boolean'||(data.has_more? !validVersion(data.next_version)||data.next_version<1:data.next_version!==null)||data.events.some(row=>row.org_id!==org||row.incident_id!==query.id||!validVersion(row.version)||row.version<1))throw Error('invalid_response');
  if(!person(data.state.responsible_snapshot,data.state.responsible_id)||data.events.some((row,index)=>
   row.version>data.state.version||row.version>=(index?data.events[index-1].version:Number(query.before_version||data.state.version+1))||
   row.before_state?.version!==row.version-1||row.after_state?.version!==row.version||!priorities.includes(row.before_state.priority)||!priorities.includes(row.after_state.priority)||
   !person(row.before_state.responsible_snapshot,row.before_state.responsible_id)||!person(row.after_state.responsible_snapshot,row.after_state.responsible_id)||
   !uuid(row.actor_id)||!uuid(row.operation_id)||typeof row.reason!=='string'||!Number.isFinite(Date.parse(row.received_at)))||
   (data.has_more&&data.next_version!==data.events.at(-1)?.version))throw Error('invalid_response');
 }
 return data;
}
