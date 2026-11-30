import {authFetch} from './authFetch';
import {createCommandJournal} from './commandJournal';
import {incidentFormCommand,incidentFormRead,validateIncidentFormResponse} from '../../lib/incident-forms.js';
import {incidentCatalogClient} from './incidentCatalogClient';
const journal=createCommandJournal('geofield-incident-forms-web-v1');
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function incidentFormsClient(org,user,fetcher=authFetch){
 if(!uuid(org)||!uuid(user))throw Error('identity_changed');
 const scope=JSON.stringify([org,user]),catalog=incidentCatalogClient(org,user,fetcher);
 function validate(entry){
  if(entry?.scope!==scope||entry.body?.org_id!==org||entry.body?.action!=='save'||!uuid(entry.body?.operation_id)||Object.keys(entry.body).some(k=>!['org_id','operation_id','action','data'].includes(k)))throw Error('identity_changed');
  const normalized=incidentFormCommand(entry.body.data);
  if(Object.keys(normalized).some(k=>normalized[k]!==entry.body.data[k]))throw Error('invalid_local_command');
  return entry;
 }
 async function request(path,query={},body=null,signal){
  if(window.Android||window.AndroidBridge||window.GeoFieldIncidents)throw Error('forbidden');
  const abort=new AbortController(),stop=()=>abort.abort();signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();let timer;
  try{return await Promise.race([(async()=>{
   const r=await fetcher(path+(body?'':'?'+new URLSearchParams({org_id:org,...query})),{signal:abort.signal,headers:{'Content-Type':'application/json','x-incident-forms-user':user,'x-forms-user':user},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   let value;try{value=await r.json();}catch{throw Error('invalid_response');}
   if(!r.ok)throw Object.assign(Error(value?.error||'request_failed'),{status:r.status});return value;
  })(),new Promise((_,reject)=>{timer=setTimeout(()=>{abort.abort();reject(Error(body?'uncertain_result':'read_timeout'));},35000);})]);}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
 }
 async function read(query,signal){
  const spec=incidentFormRead(query),v=await request('/api/incident-forms',query,null,signal);
  if(v?.schema_version!==1||v.kind!=='incident_form_bindings'||v.org_id!==org||v.user_id!==user)throw Error('identity_changed');
  validateIncidentFormResponse(v,{org,read:spec});return v;
 }
 async function send(entry,signal){
  validate(entry);const v=await request('/api/incident-forms',{},entry.body,signal);
  if(v?.schema_version!==1||v.kind!=='incident_form_bindings'||v.org_id!==org||v.user_id!==user)throw Error('identity_changed');
  validateIncidentFormResponse(v,{org,command:entry.body.data,operation:entry.body.operation_id});
  if(entry.body.data.expected_revision===0&&v.binding.created_by!==user)throw Error('invalid_response');
  await journal.confirm(scope,entry.body.operation_id);return v.binding;
 }
 async function all(fetchPage){
  const rows=[],seen=new Set(),cursors=new Set();let cursor=null;
  do{const page=await fetchPage(cursor);for(const r of page.items){if(seen.has(r.id)||rows.length>=10000)throw Error('incomplete');seen.add(r.id);rows.push(r);}cursor=page.next_cursor?.after??page.next_cursor??null;if(cursor){if(cursors.has(cursor))throw Error('incomplete');cursors.add(cursor);}}while(cursor);return rows;
 }
 async function formsPage(mode,id,cursor,signal){
  const p=await request('/api/forms',{mode,...(id?{id}:{}),...(cursor?{cursor}:{})},null,signal);
  if(!Array.isArray(p?.items)||p.items.length>100||!(p.next_cursor===null||uuid(p.next_cursor)))throw Error('invalid_response');
  let previous=cursor;
  for(const r of p.items){
   if(!uuid(r.id)||(previous&&r.id>=previous))throw Error('invalid_response');previous=r.id;
   if(mode==='catalog'?(r.org_id!==org||typeof r.code!=='string'||typeof r.active!=='boolean'):(r.form_id!==id||!['draft','published','retired'].includes(r.status)||!Number.isSafeInteger(r.version_number)||r.version_number<1||!/^[0-9a-f]{64}$/.test(r.schema_hash)))throw Error('invalid_response');
  }
  if(p.next_cursor&&(p.items.length!==100||p.next_cursor!==p.items.at(-1).id))throw Error('incomplete');return p;
 }
 return {
  pending:async()=>{const p=await journal.pending(scope);return p?validate(p):null;},archives:()=>journal.archives(scope),archive:()=>journal.archive(scope),
  list:(after,signal)=>read({...(after?{after}:{})},signal),detail:(id,before,signal)=>read({mode:'detail',id,...(before?{before_revision:String(before)}:{})},signal),
  categories:signal=>all(cursor=>catalog.list('category',null,cursor,signal)),children:(category,signal)=>all(cursor=>catalog.list('subcategory',category,cursor,signal)),
  forms:signal=>all(cursor=>formsPage('catalog',null,cursor,signal)),versions:(form,signal)=>all(cursor=>formsPage('versions',form,cursor,signal)),
  write:async(data,signal)=>{if(navigator.onLine===false)throw Error('offline');const body={org_id:org,operation_id:crypto.randomUUID(),action:'save',data:incidentFormCommand(data)},r=await journal.reserve(scope,body);if(r.existing)throw Error('pending_command');return send(r.command,signal);},
  resume:async(entry,signal)=>{if(navigator.onLine===false)throw Error('offline');return send(entry,signal);}
 };
}
