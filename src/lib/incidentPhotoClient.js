import {assertIncidentDeviceIdentity} from './incidentResponseTransport';
import {incidentPhotoCommand,incidentPhotoPath,validateIncidentPhoto,publicIncidentPhoto} from '../../lib/incident-form-photos';
import {prepareFormPhoto} from './formsEvidence';
export async function packIncidentPhotos(org,incident,response,photos){
 const result=[];
 for(const photo of photos){const blob=await prepareFormPhoto(photo.blob),bytes=new Uint8Array(await blob.arrayBuffer());
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  result.push({org_id:org,operation_id:crypto.randomUUID(),action:'upload',data:{id:photo.id,incident_id:incident,response_id:response,field_id:photo.field_id,mime_type:blob.type,sha256,base64:btoa(binary)}});
 }return result;
}
export function validatePhotoCommand(body,org,incident,response){
 if(body?.org_id!==org||body.action!=='upload'||Object.keys(body).sort().join(',')!=='action,data,operation_id,org_id'||!String(body.operation_id).match(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i))throw Error('invalid_local_command');
 const {base64,...d}=body.data||{};if(typeof base64!=='string'||base64.length>2796204||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw Error('invalid_local_command');
 const meta=incidentPhotoCommand({...d,byte_size:atob(base64).length});
 if(meta.incident_id!==incident||meta.response_id!==response)throw Error('identity_changed');return meta;
}
export function incidentPhotoClient(org,user,incident,fetcher,storageOrigin=import.meta.env.VITE_SUPABASE_URL){
 async function request(query,body,signal){
  assertIncidentDeviceIdentity(org,user);
  const c=new AbortController(),stop=()=>c.abort();if(signal?.aborted)stop();signal?.addEventListener('abort',stop,{once:true});let timer;
  try{return await Promise.race([(async()=>{const r=await fetcher('/api/incident-form-photos'+(body?'':'?'+new URLSearchParams({org_id:org,incident_id:incident,...query})),{signal:c.signal,headers:{'Content-Type':'application/json','x-incident-form-photos-user':user},...(body?{method:'POST',body:JSON.stringify(body)}:{})});const v=await r.json();if(!r.ok)throw Object.assign(Error(v.error||'request_failed'),{status:r.status});if(v.schema_version!==1||v.kind!=='incident_form_photos'||v.org_id!==org||v.user_id!==user)throw Error('identity_changed');return v;})(),new Promise((_,reject)=>{timer=setTimeout(()=>{c.abort();reject(Error('uncertain_result'));},body?55000:30000);})]);}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
 }
 function publicCheck(p,context){if(Object.keys(p).some(k=>!Object.hasOwn(publicIncidentPhoto(p),k)))throw Error('invalid_photo_response');validateIncidentPhoto({...p,object_path:incidentPhotoPath(org,incident,context.response.id,p.field_id,p.id)},{org,incident,response:context.response.id,context});return p;}
 return {
  upload:async(body,signal)=>{const meta=validatePhotoCommand(body,org,incident,body.data.response_id),v=await request(null,body,signal),p=v.photo;if(v.ok!==true||v.operation_id!==body.operation_id||!p||p.org_id!==org||p.actor_id!==user||p.state!=='ready'||!Number.isFinite(Date.parse(p.confirmed_at))||Object.entries(meta).some(([k,x])=>k!=='incident_id'&&p[k]!==x))throw Error('invalid_photo_response');return p;},
  list:async(context,signal)=>{const v=await request({mode:'list',response_id:context.response.id},null,signal);if(!Array.isArray(v.items)||v.items.length>150||new Set(v.items.map(p=>p.id)).size!==v.items.length)throw Error('invalid_photo_response');return v.items.map(p=>publicCheck(p,context));},
  url:async(context,photo,signal)=>{publicCheck(photo,context);if(photo.state!=='ready')throw Error('photo_unavailable');const v=await request({mode:'photo',response_id:context.response.id,id:photo.id},null,signal),url=new URL(v.url);if(v.id!==photo.id||v.expires_in!==120||url.protocol!=='https:'||url.origin!==new URL(storageOrigin).origin||url.pathname!==`/storage/v1/object/sign/incident-form-evidence-preview/${incidentPhotoPath(org,incident,context.response.id,photo.field_id,photo.id)}`||!url.searchParams.get('token')||url.username||url.password)throw Error('invalid_photo_response');return url.href;}
 };
}
