import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../api-lib/visits.js';
import {incidentPhoto} from '../incidents/photos.js';
import {incidentResponseError} from '../incident-form-responses/index.js';
import {incidentPhotoCommand,validatePhotoContext,validateIncidentPhoto,publicIncidentPhoto} from '../../lib/incident-form-photos.js';
export const incidentPhotoBucket='incident-form-evidence-preview';
const invalid=()=>{throw Error('invalid_photo_response');};
export function createIncidentPhotoHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview,storageOrigin=process.env.SUPABASE_URL}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
  let body,command,bytes,org,incident,response,id,mode;
  try{
   if(req.method==='POST'){
    if(typeof req.headers?.['content-type']!=='string'||!/^application\/json(?:;|$)/i.test(req.headers['content-type']))return res.status(415).json({error:'json_required'});
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>2900000)return res.status(413).json({error:'request_too_large'});
    body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body||Array.isArray(body)||Object.keys(body).length!==4||!['org_id','operation_id','action','data'].every(k=>Object.hasOwn(body,k))||!['reserve','upload','confirm'].includes(body.action)||!uuid(body.operation_id))throw Error('invalid_request');
    const d=body.data;if(body.action==='upload'){
     if(!d||typeof d!=='object'||Array.isArray(d)||!Object.hasOwn(d,'base64')||Object.hasOwn(d,'byte_size'))throw Error('invalid_request');
     const {base64,...meta}=d,photo=incidentPhoto({type:d.mime_type,base64,attached_at:new Date().toISOString(),location:null});bytes=photo.bytes;
     if(photo.meta.sha256!==d.sha256)throw Object.assign(Error('photo_hash_conflict'),{code:'PT409'});
     command=incidentPhotoCommand({...meta,byte_size:photo.meta.byte_size});
    }else command=incidentPhotoCommand(d);
    body.operation_id=body.operation_id.toLowerCase();org=body.org_id;incident=command.incident_id;response=command.response_id;
   }else{
    const q=req.query||{};if(Object.keys(q).some(k=>!['route','org_id','incident_id','response_id','mode','id'].includes(k)))throw Error('invalid_request');
    ({org_id:org,incident_id:incident,response_id:response,id=null,mode='list'}=q);
    if(!['list','photo'].includes(mode)||(mode==='photo'?!uuid(id):id!==null))throw Error('invalid_request');
   }
   if(!uuid(org)||!uuid(incident)||!uuid(response))throw Error('invalid_request');org=org.toLowerCase();incident=incident.toLowerCase();response=response.toLowerCase();if(id)id=id.toLowerCase();
  }catch(e){return res.status(e?.code==='PT409'?409:400).json({error:e?.code==='PT409'?'photo_hash_conflict':'invalid_request'});}
  const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
  if(!token)return res.status(401).json({error:'authentication_required'});
  const runtimeHeader=req.headers?.['x-tracker-runtime'];
  if(runtimeHeader!==undefined&&runtimeHeader!=='1')return res.status(400).json({error:'invalid_request'});
  const runtime=runtimeHeader==='1';
  const controller=new AbortController(),deadline=Date.now()+45000;
  async function step(fn){if(controller.signal.aborted||Date.now()>=deadline)throw {code:'57014'};let timer;try{return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject({code:'57014'});},Math.min(15000,deadline-Date.now()));})]);}finally{clearTimeout(timer);}}
  try{
   const db=makeDb(controller.signal),actor=await step(()=>identify(db,token,org,runtime));
   if(!actor||!uuid(actor.userId)||(runtime&&actor.manager)||(req.headers?.['x-incident-form-photos-user']&&req.headers['x-incident-form-photos-user']!==actor.userId))return res.status(403).json({error:'forbidden'});
   const rpc=async(name,args)=>{const r=await step(()=>{const call=db.rpc(name,{p_org:org,p_actor:actor.userId,...args});return typeof call.abortSignal==='function'?call.abortSignal(controller.signal):call;});if(r.error)throw r.error;if(Buffer.byteLength(JSON.stringify(r.data??null))>1000000)invalid();return r.data;};
   const context=validatePhotoContext(await rpc('read_incident_form_responses',{p_incident:incident,p_id:response,p_before:null,p_before_id:null}),{org,incident,response,actor:actor.userId,write:!!command});
   const check=p=>validateIncidentPhoto(p,{org,incident,response,context,command});
   const envelope=value=>({...value,schema_version:1,kind:'incident_form_photos',org_id:org,user_id:actor.userId});
   const list=async()=>{const v=await rpc('read_incident_form_photos',{p_incident:incident,p_response:response});if(!Array.isArray(v?.items)||v.items.length>150||new Set(v.items.map(p=>p.id)).size!==v.items.length)invalid();return v.items.map(p=>validateIncidentPhoto(p,{org,incident,response,context}));};
   const storage=db.storage.from(incidentPhotoBucket);
   if(!command){
    const rows=await list();if(mode==='list')return res.status(200).json(envelope({items:rows.map(publicIncidentPhoto)}));
    const photo=rows.find(p=>p.id===id&&p.state==='ready');if(!photo)return res.status(404).json({error:'photo_unavailable'});
    const signed=await step(()=>storage.createSignedUrl(photo.object_path,120));if(signed.error)throw {code:'57014'};
    let url;try{url=new URL(signed.data?.signedUrl);if(url.protocol!=='https:'||url.origin!==new URL(storageOrigin).origin||url.pathname!==`/storage/v1/object/sign/${incidentPhotoBucket}/${photo.object_path}`||url.username||url.password||!url.searchParams.get('token'))invalid();}catch{invalid();}
    return res.status(200).json(envelope({id:photo.id,url:url.href,expires_in:120}));
   }
   const params={p_operation:body.operation_id,p_data:command};
   let photo;
   if(body.action==='confirm'){photo=(await list()).find(p=>p.id===command.id);if(!photo)return res.status(422).json({error:'photo_reservation_required'});check(photo);}
   else {const v=await rpc('reserve_incident_form_photo',params);if(v?.ok!==true||v.operation_id!==body.operation_id)invalid();photo=check(v.photo);}
   if(body.action==='reserve')return res.status(200).json(envelope({ok:true,operation_id:body.operation_id,photo:publicIncidentPhoto(photo)}));
   if(body.action==='upload'&&photo.state==='reserved'){
    const uploaded=await step(()=>storage.upload(photo.object_path,bytes,{contentType:command.mime_type,upsert:false}));
    if(uploaded.error&&!['409','Duplicate','23505'].some(c=>[uploaded.error.statusCode,uploaded.error.error,uploaded.error.code].map(String).includes(c)))throw {code:'57014'};
   }
   const object=await step(()=>storage.download(photo.object_path));if(object.error||!object.data||object.data.size!==command.byte_size)throw Object.assign(Error(object.error?'photo_not_uploaded':'photo_hash_conflict'),{code:object.error?'57014':'PT409'});
   const actual=Buffer.from(await step(()=>object.data.arrayBuffer()));
   let verified;try{verified=incidentPhoto({type:command.mime_type,base64:actual.toString('base64'),attached_at:new Date().toISOString(),location:null});}catch{throw Object.assign(Error('photo_hash_conflict'),{code:'PT409'});}
   if(verified.meta.sha256!==command.sha256||verified.meta.byte_size!==command.byte_size)throw Object.assign(Error('photo_hash_conflict'),{code:'PT409'});
   const result=await rpc('confirm_incident_form_photo',params);if(result?.ok!==true||result.operation_id!==body.operation_id)invalid();photo=check(result.photo);if(photo.state!=='ready')invalid();
   return res.status(200).json(envelope({ok:true,operation_id:body.operation_id,photo:publicIncidentPhoto(photo)}));
  }catch(e){
   const mapped=incidentResponseError(e);const special=['invalid_photo_response','invalid_capture_response'].includes(e?.message)?{status:503,error:'invalid_photo_response'}:e?.message==='photo_hash_conflict'?{status:409,error:'photo_hash_conflict'}:['photo_reservation_required','invalid_photo_manifest','invalid_photo_reference','invalid_photo_path','incident_form_photo_not_uploaded'].includes(e?.message)?{status:422,error:e.message}:mapped;
   return res.status(special.status).json({error:special.error});
  }finally{controller.abort();}
 };
}
export default createIncidentPhotoHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])})}})});
