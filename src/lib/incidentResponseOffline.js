import {validateIncidentResponseContext} from '../../lib/incident-form-responses';

export const INCIDENT_RESPONSE_CACHE_DB='geofield-incident-response-captures-v1';
export const INCIDENT_CAPTURE_MAX_AGE=7*86400000;
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const pick=(value,keys)=>Object.fromEntries(keys.map(k=>[k,value[k]]));
function scope(org,user,incident){if(![org,user,incident].every(uuid))throw Error('identity_changed');return JSON.stringify([org,user,incident]);}
async function transaction(mode,work){
 const db=await new Promise((resolve,reject)=>{let r;try{r=indexedDB.open(INCIDENT_RESPONSE_CACHE_DB,1);}catch{reject(Error('storage_failed'));return;}r.onupgradeneeded=()=>r.result.createObjectStore('captures',{keyPath:'scope'});r.onsuccess=()=>resolve(r.result);r.onerror=r.onblocked=()=>reject(Error('storage_failed'));});
 try{return await new Promise((resolve,reject)=>{const tx=db.transaction('captures',mode);let value;tx.oncomplete=()=>resolve(value);tx.onerror=tx.onabort=()=>reject(Error('storage_failed'));work(tx.objectStore('captures'),v=>{value=v;});});}finally{db.close();}
}
// This cache contains a prepared definition, never credentials, private links or photo bytes.
// It authorizes local drafting only. The server rechecks membership, status and revisions.
export async function storeIncidentCapture(org,user,incident,value){
 validateIncidentResponseContext(value,{org,incident});
 const context={incident:pick(value.incident,['id','version','status']),binding:pick(value.binding,['id','org_id','category_id','subcategory_id','form_id','form_version_id','schema_hash','revision','active']),version:pick(value.version,['id','org_id','form_id','version_number','status','schema_hash','definition']),photos_supported:value.photos_supported};
 const prepared={scope:scope(org,user,incident),id:crypto.randomUUID(),prepared_at:new Date().toISOString(),context:structuredClone(context)};
 await transaction('readwrite',s=>s.put(prepared));return structuredClone(prepared);
}
export async function readIncidentCapture(org,user,incident){
 const key=scope(org,user,incident),row=await transaction('readonly',(s,done)=>{const r=s.get(key);r.onsuccess=()=>done(r.result||null);});
 if(!row)return null;
 if(row.scope!==key||!uuid(row.id))throw Error('invalid_local_command');
 const age=Date.now()-Date.parse(row.prepared_at);
 if(!Number.isFinite(age)||age<0||age>INCIDENT_CAPTURE_MAX_AGE)throw Error('offline_capture_expired');
 validateIncidentResponseContext(row.context,{org,incident});return row;
}
export const clearIncidentCaptures=()=>transaction('readwrite',s=>s.clear());
export async function listIncidentCaptures(org,user){
 scope(org,user,'00000000-0000-4000-8000-000000000001');
 const rows=await transaction('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>done(r.result.filter(row=>{try{const parts=JSON.parse(row.scope);return parts.length===3&&parts[0]===org&&parts[1]===user&&uuid(parts[2]);}catch{return false;}}));});
 for(const row of rows){if(!uuid(row.id)||typeof row.prepared_at!=='string')throw Error('invalid_local_command');validateIncidentResponseContext(row.context,{org,incident:JSON.parse(row.scope)[2]});}return rows.sort((a,b)=>b.prepared_at.localeCompare(a.prepared_at));
}
