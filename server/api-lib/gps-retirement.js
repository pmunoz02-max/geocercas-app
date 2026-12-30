import crypto from 'node:crypto';
const preview='https://mujwsfhkocsuuahlrssn.supabase.co';
// Deployment gate controls rollout only. Database anti-replay triggers have no flag.
export async function checkGpsWithdrawal({body,orgId,userId,runtimeToken}) {
 if(process.env.GEOFIELD_GPS_RETIREMENT_ENABLED!=='true')return null;
 const url=(process.env.SUPABASE_URL||'').replace(/\/$/,'');
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='preview'||url!==preview)return {status:503,body:{ok:false,stored:false,error:'gps_preview_only'}};
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)return {status:503,body:{ok:false,stored:false,error:'gps_retirement_unavailable'}};
 const serialized=JSON.stringify(body);
 if(Buffer.byteLength(serialized,'utf8')>65536)return {status:413,body:{ok:false,stored:false,error:'gps_sample_too_large'}};
 let response,data;
 try {
  response=await fetch(url+'/rest/v1/rpc/read_tracker_withdrawal_preview',{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+key},body:JSON.stringify({p_access_hash:crypto.createHash('sha256').update(runtimeToken).digest('hex'),p_sample:body}),signal:AbortSignal.timeout(10000)});
  data=await response.json();
 }catch{return {status:503,body:{ok:false,stored:false,error:'gps_retirement_unavailable'}};}
 if(!response.ok){
  if(data?.code==='PT410'&&data.message==='gps_position_withdrawn')return {status:410,body:{ok:false,stored:false,error:'gps_position_withdrawn',retryable:false}};
  const allowed=new Set(['invalid_runtime_session','forbidden','session_identity_mismatch','invalid_gps_sample','stable_capture_time_required','invalid_recorded_at','stable_capture_identity_required']);
  const status=data?.code==='PT401'?401:data?.code==='PT403'?403:data?.code==='PT409'?409:data?.code==='22023'?400:503;
  return {status,body:{ok:false,stored:false,error:allowed.has(data?.message)?data.message:'gps_retirement_unavailable'}};
 }
 if(!data||Array.isArray(data)||data.schema_version!==1||data.kind!=='gps_withdrawal_check'||data.org_id!==orgId||data.user_id!==userId||data.withdrawn!==false||Object.hasOwn(data,'stored')||Object.hasOwn(data,'receipt_id'))return {status:502,body:{ok:false,stored:false,error:'invalid_withdrawal_check'}};
 // This is permission to continue the normal path, never a persistence receipt.
 return null;
}
