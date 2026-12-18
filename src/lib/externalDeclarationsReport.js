import {csvImportId,csvImportRead,csvImportPlan} from '../../lib/operations-external-import';
import {instant} from '../../lib/automation-primitives';
import {shiftTimeOptions} from './shiftTime';
import {csvDocument} from './csvDocument';
import {localReportTime,localTimeZone} from './reportTime';
const fail=code=>{throw Error(code);};
export function externalDeclarationFilters(f){
 if(!f||Object.keys(f).sort().join(',')!=='from,order_id,source,to'||!(f.source===null||typeof f.source==='string'&&/^[a-z][a-z0-9_]{0,39}$/.test(f.source))||!(f.order_id===null||csvImportId(f.order_id))||(f.from===null)!==(f.to===null))fail('invalid_filters');
 try{if(f.from!==null&&(instant(f.from).text!==f.from||instant(f.to).text!==f.to||instant(f.from).micro>=instant(f.to).micro))fail('invalid_filters');}catch{fail('invalid_filters');}return {...f};
}
export function externalDeclarationPeriod(from,to,zone=localTimeZone()){
 if(!from&&!to)return {from:null,to:null};const a=shiftTimeOptions(from,zone),b=shiftTimeOptions(to,zone);if(a.length!==1||b.length!==1)fail('invalid_filters');
 return {from:instant(a[0].instant).text,to:instant(b[0].instant).text};
}
const scaled=r=>{const [whole,fraction='']=r.quantity.split('.');if(fraction.replace(/0+$/,'').length>r.unit_decimal_places)fail('invalid_response');return BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));};
const decimal=n=>{const fraction=(n%1000000n).toString().padStart(6,'0').replace(/0+$/,'');return (n/1000000n).toString()+(fraction?'.'+fraction:'');};
export function externalDeclarationTotals(records){const groups=new Map();for(const r of records){const key=JSON.stringify([r.source_code,r.order_id,r.order_version,r.unit_id,r.unit_decimal_places]);let g=groups.get(key);if(!g){g={source_code:r.source_code,order_id:r.order_id,order_version:r.order_version,unit_id:r.unit_id,decimal_places:r.unit_decimal_places,records:0,amount:0n};groups.set(key,g);}g.amount+=scaled(r);g.records++;}return [...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,g])=>{const {amount,...row}=g;return {...row,quantity:decimal(amount)};});}
export async function collectExternalDeclarations(api,org,user,input,signal){
 if(!csvImportId(org)||!csvImportId(user)||window.AndroidBridge||window.Android||window.GeoFieldIncidents)fail('forbidden');
 const filters=externalDeclarationFilters(input),task=new AbortController();let timeout=false,rejectAbort;const abort=()=>task.abort();signal?.addEventListener('abort',abort,{once:true});
 const stopped=new Promise((_,reject)=>{rejectAbort=()=>reject(Error(timeout?'read_timeout':'aborted'));task.signal.addEventListener('abort',rejectAbort,{once:true});});
 const timer=setTimeout(()=>{timeout=true;task.abort();},120000);if(signal?.aborted)task.abort();
 const read=async q=>{if(task.signal.aborted)fail('aborted');const v=await Promise.race([api.read(q,task.signal),stopped]);if(task.signal.aborted)fail('aborted');return csvImportRead(v,{org_id:org,...q},user);};
 async function work(){const batches=[],ids=new Set();let before=null,complete=false;
  for(let n=0;n<40&&!complete;n++){
   const page=await read({mode:'list',...(before||{})});
   for(const b of page.items){if(ids.has(b.id))fail('invalid_response');ids.add(b.id);if(filters.from&&b.received_at<filters.from){complete=true;break;}
    if((!filters.to||b.received_at<filters.to)&&(!filters.source||b.source_code===filters.source)){batches.push(b);if(batches.length>100)fail('report_limit');}
   }
   if(!page.has_more)complete=true;before={before_at:page.next_before_at,before_id:page.next_before_id};
  }
  if(!complete)fail('report_limit');
  const records=[],rowIds=new Set(),externalIds=new Set();let inspected=0;
  for(const batch of batches){const v=(await read({mode:'detail',id:batch.id})).receipt;
   if(Object.keys(batch).some(k=>batch[k]!==v.batch[k]))fail('invalid_response');inspected+=v.rows.length;if(inspected>10000)fail('report_limit');
   for(const r of v.rows){const key=JSON.stringify([batch.source_code,r.external_id]);if(rowIds.has(r.id)||externalIds.has(key))fail('invalid_response');rowIds.add(r.id);externalIds.add(key);scaled(r);
    if(!filters.order_id||r.order_id===filters.order_id)records.push({...r,batch_id:batch.id,source_code:batch.source_code,received_at:batch.received_at,actor_id:batch.actor_id,source_sha256:batch.source_sha256,request_sha256:batch.request_sha256});
   }
  }
  // Receipts are immutable. One final authorized read confirms continued access, without re-reading every receipt.
  await read({mode:'list'});
  return {org_id:org,user_id:user,filters,batches:batches.length,inspected,records,totals:externalDeclarationTotals(records),latest_receipt:records[0]?.received_at??null};
 }
 try{return await Promise.race([work(),stopped]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);task.signal.removeEventListener('abort',rejectAbort);task.abort();}
}
export function externalDeclarationsCsv(v,org,user,language='es'){
 if(!csvImportId(org)||!csvImportId(user)||v?.org_id!==org||v.user_id!==user||!Array.isArray(v.records)||v.records.length>10000)fail('invalid_response');externalDeclarationFilters(v.filters);
 const ids=new Set(),external=new Set(),batches=new Map();for(const r of v.records){
  if(![r.id,r.batch_id,r.actor_id].every(csvImportId)||ids.has(r.id)||external.has(JSON.stringify([r.source_code,r.external_id]))||!/^[a-f0-9]{64}$/.test(r.request_sha256)||instant(r.received_at).text!==r.received_at||v.filters.source&&r.source_code!==v.filters.source||v.filters.order_id&&r.order_id!==v.filters.order_id||v.filters.from&&r.received_at<v.filters.from||v.filters.to&&r.received_at>=v.filters.to)fail('invalid_response');
  csvImportPlan({schema_version:1,destination:'external_declarations',source_code:r.source_code,source_sha256:r.source_sha256,rows:[{record:1,external_id:r.external_id,order_id:r.order_id,unit_id:r.unit_id,quantity:r.quantity,captured_at:r.captured_at,note:r.note,expected_order_version:r.order_version,expected_unit_decimals:r.unit_decimal_places}]});scaled(r);
  const metadata=JSON.stringify([r.source_code,r.received_at,r.actor_id,r.source_sha256,r.request_sha256]);if(batches.has(r.batch_id)&&batches.get(r.batch_id)!==metadata)fail('invalid_response');batches.set(r.batch_id,metadata);ids.add(r.id);external.add(JSON.stringify([r.source_code,r.external_id]));
 }
 if(JSON.stringify(externalDeclarationTotals(v.records))!==JSON.stringify(v.totals))fail('invalid_response');
 const zone=localTimeZone(),f=v.filters;
 return csvDocument([['organization_id','read_by','source_filter','order_filter','received_from_utc_inclusive','received_to_utc_exclusive','source_code','batch_id','declaration_id','external_id','order_id','order_version','unit_id','unit_decimal_places','quantity_declared','captured_declared_utc','captured_declared_local','received_utc','received_local','display_time_zone','actor_id','source_sha256','request_sha256','note'],...v.records.map(r=>[org,user,f.source??'',f.order_id??'',f.from??'',f.to??'',r.source_code,r.batch_id,r.id,r.external_id,r.order_id,r.order_version,r.unit_id,r.unit_decimal_places,r.quantity,r.captured_at,localReportTime(r.captured_at,language,zone),r.received_at,localReportTime(r.received_at,language,zone),zone,r.actor_id,r.source_sha256,r.request_sha256,r.note].map(x=>typeof x==='string'&&/^[\s\uFEFF]*[=+\-@]/u.test(x)?"'"+x:x))]);
}
export function downloadExternalDeclarations(v,org,user,language){const csv=externalDeclarationsCsv(v,org,user,language),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`external-declarations-${org}.csv`;try{document.body.appendChild(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}}
