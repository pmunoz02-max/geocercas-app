import crypto from 'node:crypto';
import {incidentPhoto} from '../incidents/photos.js';
import {uuid} from '../api-lib/visits.js';
const bucket='dynamic-form-evidence-preview';
async function rpc(db,name,args){const r=await db.rpc(name,args);if(r.error)throw r.error;if(!r.data)throw {code:'PGRST202'};return r.data;}
export async function attachFormPhoto(db,{org,actor,operation,data}){
 if(!data||Object.keys(data).some(k=>!['id','response_id','field_id','mime_type','sha256','base64'].includes(k))||!uuid(data.id)||!uuid(data.response_id)||!/^[a-z][a-z0-9_]{0,39}$/.test(data.field_id)||!/^[a-f0-9]{64}$/.test(data.sha256))throw {code:'22023',message:'invalid_photo'};
 const {bytes,meta}=incidentPhoto({type:data.mime_type,base64:data.base64,attached_at:new Date().toISOString(),location:null});
 if(meta.sha256!==data.sha256)throw {code:'PT409',message:'operation_conflict'};
 const payload={id:data.id,response_id:data.response_id,field_id:data.field_id,mime_type:meta.mime_type,byte_size:meta.byte_size,sha256:meta.sha256};
 const args={p_org:org,p_actor:actor,p_data:payload};
 const reserved=await rpc(db,'reserve_dynamic_form_photo',args);
 const expected=`${org}/${data.response_id}/${data.field_id}/${data.id}`;
 if(reserved.object_path!==expected||reserved.sha256!==meta.sha256)throw {code:'PT409',message:'operation_conflict'};
 const store=db.storage.from(bucket);
 if(reserved.state!=='ready'){
  const uploaded=await store.upload(expected,bytes,{contentType:meta.mime_type,upsert:false});
  if(uploaded.error&&!['409','Duplicate','23505'].some(code=>[uploaded.error.statusCode,uploaded.error.error,uploaded.error.code].map(String).includes(code))&&!/already exists/i.test(uploaded.error.message||''))throw {code:'57014'};
 }
 // A duplicate/uncertain upload is not confirmation. Verify the stored original bytes.
 const object=await store.download(expected);if(object.error)throw {code:'57014'};
 const actual=Buffer.from(await object.data.arrayBuffer());
 if(actual.length!==meta.byte_size||crypto.createHash('sha256').update(actual).digest('hex')!==meta.sha256)throw {code:'PT409',message:'operation_conflict'};
 return rpc(db,'confirm_dynamic_form_photo',{...args,p_operation:operation});
}
export async function formPhotos(db,{org,actor,response,id=null}){
 const r=await rpc(db,'read_dynamic_form_photos',{p_org:org,p_actor:actor,p_response:response});
 if(!id)return {items:r.items.map(p=>({id:p.id,field_id:p.field_id,state:p.state,mime_type:p.mime_type,confirmed_at:p.confirmed_at}))};
 const photo=r.items.find(p=>p.id===id&&p.state==='ready');if(!photo)throw {code:'P0002',message:'not_found'};
 const signed=await db.storage.from(bucket).createSignedUrl(photo.object_path,120);if(signed.error)throw {code:'57014'};
 return {id:photo.id,url:signed.data.signedUrl};
}
