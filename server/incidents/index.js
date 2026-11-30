import {incidentPhoto} from './photos.js';
import {createClient} from '@supabase/supabase-js';
import {identifyVisitActor,uuid} from '../api-lib/visits.js';
import {operationsPreview} from '../operations/index.js';
import {incidentCatalogCapture,incidentCaptureError} from '../../lib/incident-capture.js';
const errors=new Set(['invalid_photo','photo_limit','photo_pending','forbidden','module_disabled','invalid_geofence','invalid_visit','assignment_required','invalid_request','invalid_id','invalid_time','gps_required','invalid_note','unsupported_fields','invalid_observation','incident_closed','invalid_transition','reason_required','invalid_cursor','operation_conflict','version_conflict']);
export function incidentError(e){return {status:e?.code==='42501'?403:e?.code==='40001'||e?.code==='23505'?409:String(e?.code||'').startsWith('22')||['23514','23502'].includes(e?.code)?422:500,code:errors.has(e?.message)?e.message:'request_failed'};}
export function createIncidentHandler({makeDb,identify=identifyVisitActor,catalogPreview=operationsPreview,preview=()=> {
  const databases = {preview: "https://mujwsfhkocsuuahlrssn.supabase.co", production: "https://wpaixkvokdkudymgjoua.supabase.co"};
  const expected = databases[process.env.VERCEL_ENV];
  return Boolean(expected && process.env.SUPABASE_URL?.replace(/\/$/, "") === expected);
 }}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'method_not_allowed'});
  let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};}catch{return res.status(400).json({error:'invalid_request'});}
  const catalog=req.method==='GET'?req.query?.catalog!==undefined:body?.data&&Object.hasOwn(body.data,'catalog_selection');
  if(catalog){
   if(!catalogPreview())return res.status(404).json({error:'not_available'});
   if(req.method==='POST'&&Buffer.byteLength(typeof req.body==='string'?req.body:JSON.stringify(body),'utf8')>16384)return res.status(413).json({error:'request_too_large'});
   if(req.method==='POST'&&req.headers?.['content-type']&&!/^application\/json(?:;|$)/i.test(req.headers['content-type']))return res.status(415).json({error:'json_required'});
   try{
    if(req.method==='GET'){
     if(req.query.catalog!=='1'||Object.keys(req.query).some(k=>!['org_id','id','before','before_id','report','catalog','route'].includes(k)))throw Error('invalid_request');
    }else{
     if(body.action!=='create'||Object.keys(body).some(k=>!['org_id','operation_id','action','data'].includes(k)))throw Error('invalid_request');
     incidentCatalogCapture(body.data);
    }
   }catch{return res.status(400).json({error:'invalid_request'});}
  }
  const org=req.method==='GET'?req.query?.org_id:body?.org_id;
  if(!uuid(org))return res.status(400).json({error:'invalid_org'});
  const token=/^Bearer (.+)$/i.exec(req.headers?.authorization||'')?.[1];
  if(!token)return res.status(401).json({error:'authentication_required'});
  try{
   const db=makeDb(), actor=await identify(db,token,org,req.headers?.['x-tracker-runtime']==='1');
   if(actor&&req.headers?.['x-incident-user']&&req.headers['x-incident-user']!==actor.userId)return res.status(403).json({error:'forbidden'});
   if(!actor)return res.status(403).json({error:'forbidden'});
   const check=r=>{if(r.error)throw r.error;return r.data;};
   const requestCore=async(name,params)=>{
    const request=db.rpc(name,params);
    return await (catalog&&typeof request.abortSignal==='function'?request.abortSignal(AbortSignal.timeout(25000)):request);
   };
   if(req.method==='POST'&&body.action==='upload_photo'){
    if(!uuid(body.id)||!uuid(body.observation_id)||!uuid(body.evidence_id))return res.status(400).json({error:'invalid_request'});
    const {bytes,meta}=incidentPhoto(body.photo);
    const reservation=check(await db.rpc('reserve_incident_evidence',{p_org:org,p_actor:actor.userId,p_incident:body.id,p_observation:body.observation_id,p_evidence:body.evidence_id,p_meta:meta}));
    if(!reservation.uploaded){
     const saved=await db.storage.from('incident-evidence').upload(reservation.object_path,bytes,{contentType:meta.mime_type,upsert:true});
     if(saved.error)return res.status(503).json({error:'photo_pending'});
     check(await db.rpc('finish_incident_evidence',{p_org:org,p_actor:actor.userId,p_evidence:body.evidence_id}));
    }
    return res.status(200).json({ok:true,id:body.evidence_id});
   }
   if(req.method==='POST'){
    if(!uuid(body.operation_id)||!['configure','create','observe','transition','record_measure'].includes(body.action)||!body.data||typeof body.data!=='object'||Array.isArray(body.data))return res.status(400).json({error:'invalid_request'});
    if(['configure','transition','record_measure'].includes(body.action)&&!actor.manager)return res.status(403).json({error:'forbidden'});
    if(body.action==='record_measure'){
     const {id,note}=body.data;
     if(!uuid(id)||typeof note!=='string'||!note.trim()||note.length>4000||Object.keys(body.data).length!==2)return res.status(422).json({error:'invalid_request'});
     return res.status(200).json(check(await db.rpc('record_incident_measure',{p_org:org,p_actor:actor.userId,p_operation:body.operation_id,p_incident:id,p_note:note.trim()})));
    }
    return res.status(200).json(check(await requestCore(catalog?'create_incident_with_catalog':'save_incident_core',{p_org:org,p_actor:actor.userId,p_operation:body.operation_id,...(catalog?{}:{p_action:body.action}),p_data:body.data})));
   }
   const report = req.query?.report === '1';
   if (report && !actor.manager) return res.status(403).json({error:'forbidden'});
   const id=req.query?.id||null,before=req.query?.before||null,beforeId=req.query?.before_id||null;
   if((id&&!uuid(id))||(!!before!==!!beforeId)||(before&&(!Number.isFinite(Date.parse(before))||!uuid(beforeId))))return res.status(400).json({error:'invalid_request'});
   const result=check(await requestCore(catalog?'read_incident_with_catalog':'read_incident_core',{p_org:org,p_actor:actor.userId,p_id:id,p_before:before,p_before_id:beforeId}));
   if(catalog&&Buffer.byteLength(JSON.stringify(result),'utf8')>1000000)return res.status(413).json({error:'response_too_large'});
   if(id){
    for(const photo of result.evidence||[]){
     if(photo.uploaded){const signed=await db.storage.from('incident-evidence').createSignedUrl(photo.object_path,300);photo.url=signed.data?.signedUrl||null;}
     delete photo.object_path;
    }
    return res.status(200).json(result);
   }
   if (report) {
    const items = result.items || [];
    const authors = [...new Set(items.map(item => item.author_id))];
    const people = authors.length ? check(await db.from('personal').select('user_id,nombre,apellido').eq('org_id',org).in('user_id',authors).order('id')) : [];
    const names = new Map();
    for (const person of people) {
     if (!names.has(person.user_id)) names.set(person.user_id,[person.nombre,person.apellido].filter(Boolean).join(' ').trim());
    }
    const last = items.length === 100 ? items.at(-1) : null;
    return res.status(200).json({
     user_id:actor.userId,
     items:items.map(item=>({...item,author_name:names.get(item.author_id)||null})),
     next:last?{before:last.received_at,before_id:last.id}:null
    });
   }
   let fences=check(await db.from('geofences').select('id,name').eq('org_id',org).eq('active',true).order('name'));
   if(!actor.manager){
    const people=check(await db.from('personal').select('id').eq('org_id',org).eq('user_id',actor.userId));
    const assignments=check(await db.from('asignaciones').select('geofence_id,user_id,personal_id,is_deleted,status,estado,start_time,end_time').eq('org_id',org));
    const now=Date.now();
    const allowed=new Set(assignments.filter(a=>a.is_deleted!==true&&['active','activa','activo'].includes(a.status??a.estado??'')&&(a.user_id===actor.userId||people.some(p=>p.id===a.personal_id))&&(!a.start_time||Date.parse(a.start_time)<=now)&&(!a.end_time||Date.parse(a.end_time)>=now)).map(a=>a.geofence_id));
    fences=fences.filter(g=>allowed.has(g.id));
   }
   const last=result.items?.length===100?result.items.at(-1):null;
   return res.status(200).json({...result,user_id:actor.userId,geofences:fences,next:last?{before:last.received_at,before_id:last.id}:null});
  }catch(e){const {status,code}=catalog?incidentCaptureError(e):incidentError(e);return res.status(status).json({error:code});}
 };
}
export default createIncidentHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}})});
