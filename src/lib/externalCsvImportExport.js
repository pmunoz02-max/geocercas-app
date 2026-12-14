import {csvImportReceipt} from '../../lib/operations-external-import';
import {csvDocument} from './csvDocument';
import {localReportTime,localTimeZone} from './reportTime';

export function externalCsvImportCsv(receipt,org,language='es',zone=localTimeZone()){
 const v=csvImportReceipt(receipt,{org}),b=v.batch;
 const headers=['export_schema','destination','organization_id','batch_id','operation_id','actor_id','source_code','source_file_sha256_declared','request_sha256','received_at_utc','received_at_local','time_zone','record_id','record','external_id','order_id','unit_id','declared_quantity','captured_at_declared_utc','captured_at_declared_local','note','order_version','unit_decimal_places'];
 const rows=v.rows.map(r=>['external_csv_import_receipt_v1',b.destination,org,b.id,b.operation_id,b.actor_id,b.source_code,b.source_sha256,b.request_sha256,b.received_at,localReportTime(b.received_at,language,zone),zone,r.id,String(r.record),r.external_id,r.order_id,r.unit_id,r.quantity,r.captured_at,localReportTime(r.captured_at,language,zone),r.note,r.order_version,String(r.unit_decimal_places)]);
 // Spreadsheet formula protection also covers leading whitespace before a formula.
 const safe=value=>/^[\s]*[=+\-@]/u.test(value)?"'"+value:value;
 return csvDocument([headers,...rows.map(row=>row.map(safe))]);
}
export function downloadExternalCsvImport(receipt,org,language){
 const csv=externalCsvImportCsv(receipt,org,language),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=`external-import-${receipt.batch.id}.csv`;
 try{document.body.appendChild(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
