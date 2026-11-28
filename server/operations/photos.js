import {uuid} from '../api-lib/visits.js';
import {incidentPhoto} from '../incidents/photos.js';
const bucket='operations-evidence';
export async function attachOperationsPhoto(db,{org,actor,runtime,operation,data}){
 if(!data||Object.keys(data).some(k=>!['id','progress_id','photo'].includes(k))||!uuid(data.id)||!uuid(data.progress_id))throw {code:'22023',message:'invalid_request'};
 const {bytes,meta}=incidentPhoto(data.photo);
 const payload={id:data.id,progress_id:data.progress_id,...meta};
 const read=await db.rpc('read_work_photos',{p_org:org,p_actor:actor,p_runtime:runtime,p_entry:data.progress_id,p_write:false});if(read.error)throw read.error;
 const existing=read.data.items.find(p=>p.id===data.id);
 const save=()=>db.rpc('attach_work_photo',{p_org:org,p_actor:actor,p_runtime:runtime,p_operation:operation,p_data:payload});
 if(existing)return save();
 const permission=await db.rpc('read_work_photos',{p_org:org,p_actor:actor,p_runtime:runtime,p_entry:data.progress_id,p_write:true});if(permission.error)throw permission.error;
 if(permission.data.items.some(p=>p.sha256===meta.sha256))throw {code:'PT409',message:'operation_conflict'};
 if(permission.data.items.length>=3)throw {code:'22023',message:'photo_limit'};
 const path=`${org}/${data.progress_id}/${data.id}/${meta.sha256}.${meta.mime_type==='image/png'?'png':'jpg'}`;
 const uploaded=await db.storage.from(bucket).upload(path,bytes,{contentType:meta.mime_type,upsert:false});
 if(uploaded.error&&!['409','Duplicate','23505'].some(code=>[uploaded.error.statusCode,uploaded.error.error,uploaded.error.code].map(String).includes(code))&&!/already exists/i.test(uploaded.error.message||''))throw {code:'57014'};
 // Keep an uncertain upload for idempotent retry; never delete evidence on an ambiguous RPC timeout.
 return save();
}
export async function readOperationsPhotos(db,{org,actor,runtime,id}){
 const result=await db.rpc('read_work_photos',{p_org:org,p_actor:actor,p_runtime:runtime,p_entry:id,p_write:false});if(result.error)return result;
 const items=[];for(const p of result.data.items){const signed=await db.storage.from(bucket).createSignedUrl(p.storage_path,120);if(signed.error)throw {code:'57014'};items.push({id:p.id,attached_at:p.attached_at,received_at:p.received_at,location:p.location,url:signed.data.signedUrl});}
 return {data:{items}};
}
