import {internalReportReceipt} from '../../lib/automation-internal-delivery-receipt';
import {deliveryRead} from '../../lib/automation-internal-delivery-http';
const conflict=()=>{throw Error('delivery_artifact_conflict');};
const checkSignal=signal=>{if(signal?.aborted)throw Object.assign(Error('aborted'),{name:'AbortError'});};
// Only reads: the inbox record grants neither access nor an acknowledgement.
export async function downloadInternalDelivery({org,user,delivery,api,files,signal}){
 checkSignal(signal);
 internalReportReceipt({schema_version:1,kind:'internal_report_delivery_receipt',org_id:org,actor_id:delivery.sender_id,delivery},{org,user:delivery.sender_id,kind:'delivery',operation:delivery.operation_id});
 if(delivery.org_id!==org||delivery.sender_id!==user&&delivery.recipient_id!==user)throw Error('forbidden');
 async function current(){
  const query={mode:'detail',id:delivery.id},value=await api.read(query,signal);checkSignal(signal);
  const fresh=deliveryRead(value,{org,user,query}).items[0].delivery;
  if(Object.keys(delivery).some(k=>fresh[k]!==delivery[k]))conflict();
 }
 await current();checkSignal(signal);
 const manifest=await files.manifest(delivery.job_id,delivery.format,signal);checkSignal(signal);
 for(const [key,expected] of Object.entries({id:delivery.artifact_id,format:delivery.format,byte_size:delivery.byte_size,sha256:delivery.sha256,source_sha256:delivery.source_sha256,verified_at:delivery.artifact_verified_at}))if(manifest[key]!==expected)conflict();
 const verified=await files.download(delivery.job_id,manifest,signal);checkSignal(signal);
 let size;try{size=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'byteLength').get.call(verified?.bytes);}catch{conflict();}
 if(size!==delivery.byte_size||verified.sha256!==delivery.sha256)conflict();
 // Recheck current participant access after consuming bytes, before exposing a local file.
 await current();checkSignal(signal);
 return {bytes:verified.bytes,sha256:verified.sha256,format:delivery.format,job_id:delivery.job_id,delivery_id:delivery.id};
}
