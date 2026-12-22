// Ephemeral request coordination only. Never writes to an Operations store.
const inFlight=new Map();
const inconclusive=(scope,reason)=>({status:'inconclusive',reason,scope,readOnly:true,canDispatch:false,localStateChanged:false});
export function queryOperationDiagnostic({record,scope,query,raw,tag}){
 if(typeof query!=='function')return Promise.resolve(inconclusive(scope,'not_available'));
 const key=scope+'\0'+(record.body?.operation_id||record.key),existing=inFlight.get(key);
 if(existing)return existing.query===query&&existing.raw===raw&&existing.tag===tag?existing.promise:Promise.resolve(inconclusive(scope,'query_in_progress'));
 const entry={query,raw,tag};
 entry.promise=Promise.resolve().then(()=>query(record.key,raw)).catch(()=>inconclusive(scope,'unavailable')).finally(()=>{if(inFlight.get(key)===entry)inFlight.delete(key);});
 inFlight.set(key,entry);return entry.promise;
}
export function operationDiagnosticView(value,record,scope){
 const valid=value&&['confirmed','absent','discrepant','inconclusive'].includes(value.status)&&value.scope===scope&&value.readOnly===true&&value.canDispatch===false&&value.localStateChanged===false;
 if(!valid)return inconclusive(scope,'invalid_response');
 if(value.status!=='inconclusive'&&(value.operationId!==record.body?.operation_id||(Object.hasOwn(record,'revision')&&value.revision!==record.revision)))return inconclusive(scope,'record_changed');
 return {status:value.status,reason:typeof value.reason==='string'?value.reason:null};
}
