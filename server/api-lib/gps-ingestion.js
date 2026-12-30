import crypto from 'node:crypto';
const preview='https://mujwsfhkocsuuahlrssn.supabase.co';
const uuid=x=>typeof x==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x);
const publicErrors=new Set(['invalid_runtime_session','forbidden','gps_ingestion_disabled','session_identity_mismatch','position_idempotency_conflict','historical_position_unverified','stable_capture_time_required','invalid_gps_sample','invalid_recorded_at','invalid_coordinates','invalid_telemetry','gps_candidate_limit','gps_privacy_restricted','gps_privacy_unavailable','privacy_requires_read_committed','gps_position_withdrawn']);
export async function ingestGps3B({body,orgId,userId,runtimeToken}) {
 if(process.env.GEOFIELD_GPS_3B_ENABLED!=='true')return null;
 const url=(process.env.SUPABASE_URL||'').replace(/\/$/,'');
 if(process.env.VERCEL_ENV!=='preview' || process.env.VERCEL_GIT_COMMIT_REF!=='preview' || url!==preview)return {status:503,body:{ok:false,error:'gps_preview_only'}};
 const at=body.recorded_at??body.recordedAt??body.timestamp??body.at;
 if(typeof at!=='string')return {status:400,body:{ok:false,error:'stable_capture_time_required'}};
 const serialized=JSON.stringify(body);
 if(Buffer.byteLength(serialized,'utf8')>65536)return {status:413,body:{ok:false,error:'gps_sample_too_large'}};
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)return {status:503,body:{ok:false,error:'gps_ingestion_unavailable'}};
 let response,data;
 try {
  response=await fetch(url+'/rest/v1/rpc/ingest_tracker_observation_preview',{
   method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+key},
   body:JSON.stringify({p_access_hash:crypto.createHash('sha256').update(runtimeToken).digest('hex'),p_sample:body}),signal:AbortSignal.timeout(10000)});
  data=await response.json();
 } catch {return {status:503,body:{ok:false,error:'gps_ingestion_unavailable'}};}
 if(!response.ok){
  if(data?.code==='PT410'&&data.message==='gps_position_withdrawn')return {status:410,body:{ok:false,stored:false,error:'gps_position_withdrawn',retryable:false}};
  const code=data?.code,message=publicErrors.has(data?.message)?data.message:'gps_ingestion_failed';
  const status=code==='PT401'?401:code==='PT403'?403:code==='PT409'?409:code==='PT422'?422:code==='22023'?400:code==='PT503'||['PGRST202','42883','42501','55P03','40P01','40001'].includes(code)||response.status===404||response.status>=502?503:500;
  return {status,body:{ok:false,error:message==='gps_ingestion_failed'&&status===503?'gps_ingestion_unavailable':message}};
 }
 if(data?.ok===true && data.stored===false && data.reason==='outside_assigned_geofence')return {status:200,body:{ok:true,stored:false,reason:data.reason}};
 if(!data || Array.isArray(data) || data.schema_version!==1 || data.kind!=='tracker_ingest_receipt' || data.ok!==true || data.stored!==true || typeof data.duplicate!=='boolean' || !uuid(data.receipt_id) || !uuid(data.position_id) || data.org_id!==orgId || data.user_id!==userId || data.recorded_at!==at || !['client_uuid','legacy_exact_payload'].includes(data.idempotency) || data.idempotency!==(body.client_position_id?'client_uuid':'legacy_exact_payload') || !['processing_time_context','late_or_equal_time','future_time_unverified'].includes(data.evaluation) || !Number.isInteger(data.events_created) || data.events_created<0 || data.events_created>1000)return {status:502,body:{ok:false,error:'invalid_gps_receipt'}};
 return {status:200,body:data};
}
