import {validateTerritorialLease} from './gps-territorial-lease.js';
import {resolveRuntimeSession,assertPositionInsideAssignedGeofence} from '../../api/send-position.js';
import crypto from 'node:crypto';
import {readGpsSample} from '../../lib/gps-sample.js';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
// Permission to keep ONE prospective capture locally. Never a persistence receipt.
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='preview'||process.env.SUPABASE_URL?.replace(/\/$/,'')!=='https://mujwsfhkocsuuahlrssn.supabase.co')return res.status(404).json({error:'not_found'});
 if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
 const raw=req.body;if(typeof raw==='string'&&Buffer.byteLength(raw)>8192)return res.status(413).json({error:'capture_too_large'});
 let p;try{p=typeof raw==='string'?JSON.parse(raw):raw;}catch{return res.status(400).json({error:'invalid_capture'});}
 if(!p||Array.isArray(p)||Buffer.byteLength(JSON.stringify(p))>8192||!uuid(p.org_id)||!uuid(p.user_id)||!uuid(p.client_position_id)||typeof p.recorded_at!=='string'||!Number.isFinite(Date.parse(p.recorded_at))||readGpsSample(p).error)return res.status(400).json({error:'invalid_capture'});
 const header=req.headers?.authorization;
 if(typeof header!=='string'||!header.startsWith('Bearer ')||header.length>8192)return res.status(401).json({error:'invalid_runtime_session'});
 const token=header.slice(7).trim();
 try{
  const before=await resolveRuntimeSession(token,{touch:false});
  if(!before)return res.status(401).json({error:'invalid_runtime_session'});
  if(before.org_id!==p.org_id||before.tracker_user_id!==p.user_id)return res.status(403).json({error:'forbidden'});
  const gate=await assertPositionInsideAssignedGeofence({orgId:before.org_id,userId:before.tracker_user_id,lat:Number(p.lat),lng:Number(p.lng),capturedAt:p.recorded_at});
  let offlineLease=null,validForMs=5000;
  if(gate.allowed){
   // Mandatory authoritative privacy check: no fallback to catalog geometry alone.
   let checked,data;
   try{
    const url=process.env.SUPABASE_URL.replace(/\/$/,'');
    checked=await fetch(url+'/rest/v1/rpc/authorize_tracker_capture_preview',{method:'POST',headers:{'Content-Type':'application/json',apikey:process.env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+process.env.SUPABASE_SERVICE_ROLE_KEY},body:JSON.stringify({p_access_hash:crypto.createHash('sha256').update(token).digest('hex'),p_sample:p}),signal:AbortSignal.timeout(5000)});
    data=await checked.json();
   }catch{return res.status(503).json({error:'capture_authorization_unavailable'});}
   if(!checked.ok){
    if(data?.code==='PT410')return res.status(410).json({ok:false,stored:false,error:'gps_position_withdrawn',retryable:false});
    if(data?.code==='PT422')return res.status(422).json({ok:false,stored:false,error:'gps_privacy_restricted'});
    if(data?.code==='PT401'||data?.code==='PT403')return res.status(data.code==='PT401'?401:403).json({error:'forbidden'});
    return res.status(503).json({error:'capture_authorization_unavailable'});
   }
   if(!data||data.schema_version!==1||data.kind!=='gps_capture_authorization'||data.ok!==true||data.stored!==false||data.decision!=='inside'||data.org_id!==p.org_id||data.user_id!==p.user_id||data.client_position_id!==p.client_position_id||data.recorded_at!==p.recorded_at||(!Number.isSafeInteger(data.valid_for_ms)||data.valid_for_ms<1||data.valid_for_ms>5000))return res.status(502).json({error:'invalid_capture_authorization'});
   validForMs=data.valid_for_ms;
   if(data.offline_lease!=null){
    if(!validateTerritorialLease(data.offline_lease,{org_id:p.org_id,user_id:p.user_id})||data.offline_lease.runtime_session_id!==before.id)return res.status(502).json({error:'invalid_capture_authorization'});
    offlineLease=data.offline_lease;
   }
  }
  const after=await resolveRuntimeSession(token,{touch:false});
  if(!after||after.id!==before.id||after.org_id!==before.org_id||after.tracker_user_id!==before.tracker_user_id)return res.status(403).json({error:'forbidden'});
  return res.status(200).json({schema_version:1,kind:'gps_capture_authorization',ok:true,stored:false,
   org_id:before.org_id,user_id:before.tracker_user_id,client_position_id:p.client_position_id,recorded_at:p.recorded_at,
   decision:gate.allowed?'inside':'excluded',reason:gate.reason,valid_for_ms:gate.allowed?validForMs:0,...(offlineLease?{offline_lease:offlineLease}:{})});
 }catch{return res.status(503).json({error:'capture_authorization_unavailable'});}
}
