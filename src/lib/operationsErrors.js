// Public Operations codes only: never render response text or internal diagnostics.
const publicCodes=new Set(['forbidden','module_disabled','invalid_request','invalid_reference','invalid_assignment','invalid_timezone','invalid_quantity','invalid_state','version_conflict','operation_conflict','participant_limit','not_found','self_review','photo_limit','invalid_photo','photo_not_uploaded','invalid_capture_time','retry_later','operations_not_ready','request_failed','not_available','method_not_allowed','json_required','request_too_large','invalid_org','authentication_required','invalid_response']);
// Preserve the existing queue policy; 401/408/429/5xx remain pending, not quarantined.
export const permanentOperationsError=error=>[400,403,404,409,422].includes(error?.status);
export function operationsErrorKind(error){
 if(error?.code==='network_error')return 'network';
 return permanentOperationsError(error)?'permanent':'temporary';
}
export function operationsTransportError(code,status){
 const error=Error(code);error.code=code;
 if(Number.isInteger(status)&&status>=100&&status<=599)error.status=status;
 error.kind=operationsErrorKind(error);return error;
}
export async function readOperationsResponse(response){
 const status=response?.status;
 let value;
 try{value=await response.json();}catch{
  throw operationsTransportError(response?.ok?'invalid_response':'request_failed',status);
 }
 if(!response?.ok){
  const code=value&&typeof value==='object'&&!Array.isArray(value)&&publicCodes.has(value.error)?value.error:'request_failed';
  throw operationsTransportError(code,status);
 }
 if(!value||typeof value!=='object'||Array.isArray(value))throw operationsTransportError('invalid_response',status);
 return value; // A successful transport is not a validated operation receipt.
}
export function operationsErrorMessage(words,error){
 const messages=words.transportErrors;
 if(!messages)return words.error;
 if(error?.code==='android_update_required'||error?.message==='android_update_required')return words.android;
 if(error?.status===401||error?.code==='authentication_required')return messages.authentication;
 if(error?.status===409)return words.conflict;
 if(permanentOperationsError(error))return words.denied;
 if(error?.code==='network_error')return messages.network;
 if(error?.code==='invalid_response')return messages.invalidResponse;
 if(error?.code==='timeout')return messages.timeout;
 if(error?.status>=400||['retry_later','operations_not_ready'].includes(error?.code))return messages.temporary;
 return words.error;
}
