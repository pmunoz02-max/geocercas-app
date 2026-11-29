import {validateFormDefinition,validateFormAnswers} from '../../lib/dynamic-forms';
export const FORMS_DB='geofield-forms-v2';
const DATABASE=FORMS_DB;
export function formsScope(org,user){if(!org||!user)throw Error('identity_required');return org+':'+user;}
async function transaction(mode,run){const d=await new Promise((resolve,reject)=>{const r=indexedDB.open(DATABASE,1);r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});try{return await new Promise((resolve,reject)=>{const t=d.transaction('records',mode);let result;run(t.objectStore('records'),v=>{result=v;},t);t.oncomplete=()=>resolve(result);t.onabort=()=>reject(t.error||Error('storage_failed'));t.onerror=()=>reject(t.error);});}finally{d.close();}}
const sameScope=(scope,context)=>context?.assignment?.org_id===scope.split(':')[0]&&context?.version?.id===context?.assignment?.form_version_id;
export async function cacheFormsCapture(scope,context,labels={}){
 if(!sameScope(scope,context)||!context.can_submit||!validateFormDefinition(context.version.definition).ok||!/^[a-f0-9]{64}$/.test(context.version.schema_hash))throw Error('invalid_context');
 const value=structuredClone(context),key=scope+':capture:'+context.assignment.id;
 return transaction('readwrite',(s,done,t)=>{const r=s.get(key);r.onsuccess=()=>{if(r.result&&r.result.value.version.schema_hash!==value.version.schema_hash){t.abort();return;}s.put({key,scope,type:'capture',value,labels:{orgLabel:labels.orgLabel||null},cached_at:new Date().toISOString()});};});
}
export async function formsOfflineRecords(scope){return transaction('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>done(r.result.filter(r=>r.scope===scope).sort((a,b)=>a.created-b.created||a.key.localeCompare(b.key)));});}
// Account-scoped metadata only; never enumerate another user's rows.
export async function formsOfflineScopes(user){if(!user)throw Error('identity_required');return transaction('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>{const scopes=new Map();for(const row of r.result){const parts=String(row.scope||'').split(':');if(parts.length!==2||parts[1]!==user)continue;const [org]=parts;let item=scopes.get(org);if(!item){item={org,orgLabel:null,title:null,pending:0,cached:0};scopes.set(org,item);}if(row.type==='operation')item.pending++;if(row.type==='capture')item.cached++;item.orgLabel=item.orgLabel||row.labels?.orgLabel||null;const ctx=row.type==='capture'?row.value:row.context;item.title=item.title||ctx?.order?.title||null;}done([...scopes.values()].sort((a,b)=>b.pending-a.pending||a.org.localeCompare(b.org)));};});}
export async function retainFormsOnLogout(){return transaction('readwrite',(s,done)=>{let retained=false;const r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(!c){done(retained);return;}if(['operation','archive'].includes(c.value.type))retained=true;else c.delete();c.continue();};});}
export async function cachedFormsCapture(scope,assignment){return transaction('readonly',(s,done)=>{const r=s.get(scope+':capture:'+assignment);r.onsuccess=()=>done(r.result?.value||null);});}
export async function removeCachedFormsCapture(scope,assignment){return transaction('readwrite',s=>s.delete(scope+':capture:'+assignment));}
export async function queueFormsResponse(scope,context,answers,photos=[],capturedAt=new Date().toISOString()){
 if(!sameScope(scope,context)||!context.can_submit)throw Error('identity_changed');
 const valid=validateFormAnswers(context.version.definition,answers);if(!valid.ok)throw Error('invalid_form_data');
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(capturedAt)||!Number.isFinite(Date.parse(capturedAt))||new Date(capturedAt).toISOString().slice(0,19)!==capturedAt.slice(0,19))throw Error('invalid_capture_time');
 const manifests=context.version.definition.fields.filter(f=>f.type==='photo').flatMap(f=>(answers[f.id]||[]).map(id=>({id,field_id:f.id})));
 if(photos.length!==manifests.length||photos.length>6||new Set(photos.map(p=>p.id)).size!==photos.length)throw Error('invalid_photo');
 const safePhotos=[];
 for(const m of manifests){const p=photos.find(p=>p.id===m.id&&p.field_id===m.field_id);if(!p||!(p.blob instanceof Blob)||!['image/jpeg','image/png'].includes(p.blob.type)||p.blob.size<1||p.blob.size>2097152)throw Error('invalid_photo');
  // Bytes, not file names or URLs, are stored atomically with the original payload.
  const bytes=new Uint8Array(await p.blob.arrayBuffer()),sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  safePhotos.push({...m,operation_id:crypto.randomUUID(),mime_type:p.blob.type,byte_size:bytes.length,sha256,bytes});
 }
 const body={org_id:context.assignment.org_id,operation_id:crypto.randomUUID(),action:'submit_form_response',data:{id:crypto.randomUUID(),assignment_id:context.assignment.id,schema_hash:context.version.schema_hash,answers:structuredClone(answers),captured_at:capturedAt}};
 const row={key:scope+':operation:'+body.operation_id,scope,type:'operation',state:'pending',created:Date.now(),revision:crypto.randomUUID(),body,context:structuredClone(context),photos:safePhotos};
 await transaction('readwrite',s=>s.add(row));return structuredClone(row);
}
async function update(row,fn){return transaction('readwrite',s=>{const r=s.get(row.key);r.onsuccess=()=>{if(r.result?.revision===row.revision&&r.result.type==='operation')s.put(fn(r.result));};});}
export async function archiveFormsResponse(scope,operation){return transaction('readwrite',s=>{const r=s.get(scope+':operation:'+operation);r.onsuccess=()=>{if(r.result?.scope===scope&&r.result.type==='operation')s.put({...r.result,type:'archive',state:'archived',revision:crypto.randomUUID(),archived_at:new Date().toISOString()});};});}
export async function retryFormsResponse(scope,operation){return transaction('readwrite',s=>{const r=s.get(scope+':operation:'+operation);r.onsuccess=()=>{if(r.result?.scope===scope&&r.result.type==='operation')s.put({...r.result,state:r.result.receipt?'photos':'pending',error:null});};});}
export async function exportFormsResponse(row){const data=structuredClone(row);data.photos=data.photos.map(p=>{let base64='';for(let i=0;i<p.bytes.length;i+=32768)base64+=String.fromCharCode(...p.bytes.slice(i,i+32768));return {...p,bytes:undefined,base64:btoa(base64)};});return JSON.stringify(data,null,2);}
export async function flushFormsResponses(scope,api,isCurrent=()=>true){
 const active=async row=>(await formsOfflineRecords(scope)).some(r=>r.key===row.key&&r.revision===row.revision&&r.type==='operation');
 const run=async()=>{for(const row of (await formsOfflineRecords(scope)).filter(r=>r.type==='operation')){
  if(!isCurrent()||!await active(row))return;
  if(['denied','conflict'].includes(row.state))continue;
  try{
   if(row.state==='pending'){
    const receipt=await api(row.body);if(!isCurrent()||!await active(row))return;
    if(receipt?.ok!==true||receipt.operation_id!==row.body.operation_id||receipt.data?.id!==row.body.data.id)throw Error('invalid_response');
    await update(row,r=>({...r,state:'photos',receipt}));
   }
   for(const p of row.photos){
    if(!isCurrent()||!await active(row))return;
    const ack=await api({org_id:row.body.org_id,operation_id:p.operation_id,action:'attach_form_photo',data:{id:p.id,response_id:row.body.data.id,field_id:p.field_id,mime_type:p.mime_type,sha256:p.sha256,bytes:p.bytes}});
    if(ack?.ok!==true||ack.operation_id!==p.operation_id||ack.data?.id!==p.id)throw Error('invalid_response');
    if(!isCurrent()||!await active(row))return;
    await update(row,r=>({...r,photos:r.photos.filter(x=>x.id!==p.id)}));
   }
   if(isCurrent())await update(row,r=>({...r,type:'confirmed',state:'confirmed',confirmed_at:new Date().toISOString()}));
  }catch(e){if(isCurrent()&&[400,403,404,409,422].includes(e.status))await update(row,r=>({...r,state:e.status===409?'conflict':'denied',error:e.code||e.message}));throw e;}
 }};
 return globalThis.navigator?.locks?navigator.locks.request('forms:'+scope,run):run();
}
