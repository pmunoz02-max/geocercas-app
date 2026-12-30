// A successful HTTP exchange is not evidence of a stored GPS observation.
export async function readPositionResponse(response) {
  let data=null;
  try { data=await response.json(); } catch { /* Keep original HTTP status. */ }
  if (!response.ok) {
    const code=typeof data?.error==='string' && /^[a-z][a-z0-9_]{0,79}$/.test(data.error) ? data.error : 'position_request_failed';
    throw Object.assign(new Error(code),{code,status:response.status,...(response.status===410&&code==='gps_position_withdrawn'?{retryable:false,withdrawn:true}:{})});
  }
  if (!data || data.ok!==true || data.stored!==undefined && data.stored!==true) {
    const code=data?.ok===true && data.stored===false ? 'position_not_stored' : 'invalid_position_response';
    throw Object.assign(new Error(code),{code,status:response.status});
  }
  // Legacy {ok:true} remains supported; stored:false is never acknowledged.
  return data;
}
