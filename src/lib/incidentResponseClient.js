import {incidentResponseTransport,assertIncidentDeviceIdentity} from './incidentResponseTransport';
import {incidentPhotoClient,packIncidentPhotos,validatePhotoCommand} from './incidentPhotoClient';
import {createCommandJournal} from './commandJournal';
import {storeIncidentCapture,readIncidentCapture} from './incidentResponseOffline';
import {incidentResponseCommand,incidentResponseRead,validateIncidentResponseResult} from '../../lib/incident-form-responses';
import {validateFormAnswers} from '../../lib/dynamic-forms';
// The standalone offline entry must not initialize auth or contact the network.
const authFetch=(...args)=>import('./authFetch').then(m=>m.authFetch(...args));
export const INCIDENT_RESPONSE_DB='geofield-incident-responses-web-v1';
const journal=createCommandJournal(INCIDENT_RESPONSE_DB);
export const retainIncidentResponsesOnLogout=()=>journal.hasRecords();
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function incidentResponseClient(org,user,incident,fetcher=authFetch){
 if(![org,user,incident].every(uuid))throw Error('identity_changed');
 const deviceFetch=incidentResponseTransport(org,user,fetcher);
 const scope=JSON.stringify([org,user,incident]),photosApi=incidentPhotoClient(org,user,incident,deviceFetch);
 function validate(entry){
  if(entry?.scope!==scope||entry.body?.org_id!==org||entry.body?.action!=='submit'||!uuid(entry.body?.operation_id)||entry.body.data?.incident_id!==incident||Object.keys(entry.body).some(k=>!['org_id','operation_id','action','data'].includes(k)))throw Error('identity_changed');
  const d=incidentResponseCommand(entry.body.data);if(Object.keys(d).some(k=>d[k]!==entry.body.data[k]))throw Error('invalid_local_command');const photos=entry.photos||[];if(!Array.isArray(photos)||photos.length>150)throw Error('invalid_local_command');
  const ids=new Set();for(const p of photos){const m=validatePhotoCommand(p,org,incident,d.id);if(ids.has(m.id)||!d.answers[m.field_id]?.includes(m.id))throw Error('invalid_local_command');ids.add(m.id);}const refs=Object.entries(d.answers).flatMap(([field,values])=>Array.isArray(values)?values.filter(uuid).map(id=>({field,id})):[]);if(refs.length!==photos.length||refs.some(r=>!photos.some(p=>p.data.id===r.id&&p.data.field_id===r.field)))throw Error('invalid_local_command');return entry;
 }
 async function request(query={},body=null,signal){
  assertIncidentDeviceIdentity(org,user);
  const c=new AbortController(),stop=()=>c.abort();signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();let timer;
  try{return await Promise.race([(async()=>{
   const r=await deviceFetch('/api/incident-form-responses'+(body?'':'?'+new URLSearchParams({org_id:org,incident_id:incident,...query})),{signal:c.signal,headers:{'Content-Type':'application/json','x-incident-form-responses-user':user},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   let v;try{v=await r.json();}catch{throw Error('invalid_capture_response');}
   if(!r.ok){const issues=Array.isArray(v?.issues)?v.issues.filter(e=>typeof e?.path==='string'&&typeof e?.code==='string'&&e.path.length<200&&e.code.length<100).slice(0,100):[];throw Object.assign(Error(v?.error||'request_failed'),{status:r.status,issues});}
   if(v?.schema_version!==1||v.kind!=='incident_form_responses'||v.org_id!==org||v.user_id!==user)throw Error('identity_changed');
   validateIncidentResponseResult(v,{org,incident,user,command:body?.data,operation:body?.operation_id,read:body?null:incidentResponseRead({incident_id:incident,...query})});return v;
  })(),new Promise((_,reject)=>{timer=setTimeout(()=>{c.abort();reject(Error(body?'uncertain_result':'read_timeout'));},35000);})]);}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
 }
 async function send(entry,signal){validate(entry);const result=await request({},entry.body,signal);try{for(const photo of entry.photos||[])await photosApi.upload(photo,signal);}catch(e){e.responseConfirmed=true;e.photosPending=true;throw e;}
  try{await journal.confirm(scope,entry.body.operation_id);}catch(e){e.responseConfirmed=true;e.photosPending=false;throw e;}return result.response;}
 async function reserve(context,answers,selectedPhotos=[],extra={}){
   assertIncidentDeviceIdentity(org,user);
   const validation=validateFormAnswers(context.version.definition,answers);if(!validation.ok)throw Object.assign(Error('invalid_form_data'),{issues:validation.errors});
   const refs=context.version.definition.fields.filter(f=>f.type==='photo').flatMap(f=>(answers[f.id]||[]).map(id=>({id,field:f.id})));
   if(refs.length&&context.photos_supported!==true)throw Error('form_photos_not_supported');
   if(refs.length!==selectedPhotos.length||refs.some(r=>!selectedPhotos.some(p=>p.id===r.id&&p.field_id===r.field)))throw Error('photo_bytes_required');
   const d=incidentResponseCommand({id:crypto.randomUUID(),incident_id:incident,incident_version:context.incident.version,binding_id:context.binding.id,binding_revision:context.binding.revision,form_id:context.binding.form_id,form_version_id:context.version.id,schema_hash:context.version.schema_hash,answers:structuredClone(answers),captured_at:new Date().toISOString()});
   const photos=await packIncidentPhotos(org,incident,d.id,selectedPhotos);assertIncidentDeviceIdentity(org,user);const body={org_id:org,operation_id:crypto.randomUUID(),action:'submit',data:d},reserved=await journal.reserve(scope,body,{...extra,photos});if(reserved.existing)throw Error('pending_command');return reserved.command;
 }
 return {
  // Foundation only: the offline shell/UI and native transport are separate stages.
  prepareOffline:async signal=>{if(navigator.onLine===false)throw Error('offline');const value=await request({mode:'capture'},null,signal);return storeIncidentCapture(org,user,incident,value);},
  preparedOffline:()=>readIncidentCapture(org,user,incident),
  queueOffline:async(preparedId,answers,selectedPhotos=[])=>{
   assertIncidentDeviceIdentity(org,user);
   const prepared=await readIncidentCapture(org,user,incident);if(!prepared||prepared.id!==preparedId)throw Error('offline_capture_required');
   return reserve(prepared.context,answers,selectedPhotos,{prepared_id:prepared.id,prepared_at:prepared.prepared_at,context:prepared.context,origin:'prepared-offline'});
  },
  pending:async()=>{const p=await journal.pending(scope);return p?validate(p):null;},archives:()=>journal.archives(scope),archive:()=>journal.archive(scope),
  photoList:photosApi.list,photoUrl:photosApi.url,
  list:(cursor,signal)=>request({mode:'list',...(cursor||{})},null,signal),capture:signal=>request({mode:'capture'},null,signal),detail:(id,signal)=>request({mode:'detail',id},null,signal),
  write:async(context,answers,signal,selectedPhotos=[])=>{
   if(navigator.onLine===false)throw Error('offline');
   return send(await reserve(context,answers,selectedPhotos),signal);
  },
  resume:async(entry,signal)=>{if(navigator.onLine===false)throw Error('offline');return send(entry,signal);}
 };
}
