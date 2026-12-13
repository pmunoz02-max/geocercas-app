export function createCommandJournal(name){
 function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{r.result.createObjectStore('pending',{keyPath:'scope'});const a=r.result.createObjectStore('archive',{keyPath:'key'});a.createIndex('scope','scope');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('storage_failed'));r.onblocked=()=>reject(Error('storage_failed'));});}
 async function transaction(mode,stores,work){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(stores,mode);let value;tx.oncomplete=()=>resolve(value);tx.onerror=tx.onabort=()=>reject(Error('storage_failed'));work(tx,v=>{value=v;});});}finally{db.close();}}
 return {
  hasRecords:()=>transaction('readonly',['pending','archive'],(tx,done)=>{let count=0,remaining=2;for(const name of ['pending','archive']){const r=tx.objectStore(name).count();r.onsuccess=()=>{count+=r.result;if(!--remaining)done(count>0);};}}),
  pending:scope=>transaction('readonly',['pending'],(tx,done)=>{const r=tx.objectStore('pending').get(scope);r.onsuccess=()=>done(r.result||null);}),
  reserve:(scope,body,extra={})=>transaction('readwrite',['pending'],(tx,done)=>{const s=tx.objectStore('pending'),r=s.get(scope);r.onsuccess=()=>{if(r.result){done({existing:true,command:r.result});return;}const command={...extra,scope,body,created_at:new Date().toISOString()};s.put(command);done({existing:false,command});};}),
  confirm:(scope,id)=>transaction('readwrite',['pending'],tx=>{const s=tx.objectStore('pending'),r=s.get(scope);r.onsuccess=()=>{if(r.result?.body.operation_id===id)s.delete(scope);};}),
  archive:(scope,operation)=>transaction('readwrite',['pending','archive'],tx=>{const s=tx.objectStore('pending'),r=s.get(scope);r.onsuccess=()=>{if(operation&&r.result?.body.operation_id!==operation){tx.abort();return;}if(r.result){tx.objectStore('archive').put({...r.result,key:scope+':'+r.result.body.operation_id,archived_at:new Date().toISOString()});s.delete(scope);}};}),
  archives:scope=>transaction('readonly',['archive'],(tx,done)=>{const r=tx.objectStore('archive').index('scope').getAll(scope);r.onsuccess=()=>done(r.result);})
 };
}
