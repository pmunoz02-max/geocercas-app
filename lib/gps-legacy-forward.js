// Legacy Edge entry is an adapter, never a second privileged GPS writer.
const project = 'https://mujwsfhkocsuuahlrssn.supabase.co';
const target = 'https://preview.tugeocercas.com/api/send-position';
const json=(body,status)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
export async function forwardLegacyGps(req,{supabaseUrl,fetchImpl=fetch}={}) {
 if(supabaseUrl?.replace(/\/$/,'')!==project)return json({ok:false,error:'gps_preview_only'},404);
 if(req.method!=='POST')return json({ok:false,error:'method_not_allowed'},405);
 const old=req.headers.get('x-runtime-token'),bearer=req.headers.get('authorization');
 if(old?.trim() && bearer && /^Bearer (\S+)$/i.exec(bearer)?.[1]!==old.trim())return json({ok:false,error:'session_identity_mismatch'},409);
 const token=old?.trim() || /^Bearer (\S+)$/i.exec(bearer||'')?.[1];
 if(!token || token.length>8192)return json({ok:false,error:'missing_runtime_token'},401);
 if(Number(req.headers.get('content-length'))>65536)return json({ok:false,error:'gps_sample_too_large'},413);
 const reader=req.body?.getReader();const chunks=[];let size=0;
 try {
  if(reader)while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();return json({ok:false,error:'gps_sample_too_large'},413);}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const upstream=await fetchImpl(target,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:bytes,redirect:'error',signal:AbortSignal.timeout(15000)});
  let value;try{value=await upstream.json();}catch{return json({ok:false,error:'invalid_position_response'},upstream.ok?502:upstream.status);}
  if(!upstream.ok){const code=new Set(['gps_privacy_restricted','gps_privacy_unavailable','invalid_runtime_session','missing_bearer_token','session_identity_mismatch','invalid_coordinates','invalid_recorded_at','position_idempotency_conflict','gps_position_withdrawn','gps_retirement_unavailable','invalid_withdrawal_check','stable_capture_time_required','stable_capture_identity_required']);return json({ok:false,...(value?.stored===false?{stored:false}:{}),...(upstream.status===410&&value?.error==='gps_position_withdrawn'?{retryable:false}:{}),error:code.has(value?.error)?value.error:'position_request_failed'},upstream.status);}
  if(value?.ok!==true || (value.stored!==undefined && typeof value.stored!=='boolean'))return json({ok:false,error:'invalid_position_response'},502);
  if(value.stored===false)return json({ok:true,stored:false,reason:'position_not_stored'},200);
  // Keep the legitimate old {ok:true} contract; no new receipt is invented.
  const allowed=['ok','stored','duplicate','schema_version','kind','receipt_id','position_id','org_id','user_id','recorded_at','idempotency','evaluation','events_created'];
  return json(Object.fromEntries(allowed.filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]])),upstream.status);
 } catch {return json({ok:false,error:'gps_ingestion_unavailable'},503);}
 finally {try{reader?.releaseLock();}catch{ /* No internal stream error in the public response. */ }}
}
