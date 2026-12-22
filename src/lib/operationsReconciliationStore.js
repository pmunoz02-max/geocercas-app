// Existing database only; no version request, schema creation or write transaction.
export async function readReconciliationRecord(key){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open('geofield-operations-v1');
  request.onupgradeneeded=()=>request.transaction.abort();
  request.onerror=()=>reject(Error('record_unavailable'));
  request.onsuccess=()=>resolve(request.result);
 });
 try{return await new Promise((resolve,reject)=>{
  if(!db.objectStoreNames.contains('records')){reject(Error('record_unavailable'));return;}
  const transaction=db.transaction('records','readonly'),request=transaction.objectStore('records').get(key);
  let value;request.onsuccess=()=>{value=request.result;};
  transaction.oncomplete=()=>resolve(value??null);
  transaction.onerror=transaction.onabort=()=>reject(Error('record_unavailable'));
 });}finally{db.close();}
}
