import {csvImportReceipt,csvImportPlan} from './operations-external-import';
import {importReferenceRequest} from './operations-import-references';
export const reconciliationFields=['record','order_id','unit_id','quantity','captured_at','note'];
export function reconcileExternalImport(preview,receipt,org){
 const v=csvImportReceipt(receipt,{org});importReferenceRequest(preview,org);
 // Validate the local normalized six-field rows without requiring today's order state.
 const plan=csvImportPlan({schema_version:1,destination:'external_declarations',source_code:v.batch.source_code,source_sha256:preview.sha256,rows:preview.rows.map(r=>({...r.value,record:r.record,expected_order_version:'1',expected_unit_decimals:6}))});
 const file=new Map(plan.rows.map(r=>[r.external_id,r])),batch=new Map(v.rows.map(r=>[r.external_id,r]));
 const counts={matched:0,changed:0,missing_in_file:0,not_in_batch:0},differences=[];
 for(const saved of v.rows){const local=file.get(saved.external_id);if(!local){counts.missing_in_file++;differences.push({external_id:saved.external_id,status:'missing_in_file',file_record:null,batch_record:saved.record,fields:[]});continue;}
 const fields=reconciliationFields.filter(k=>local[k]!==saved[k]).map(field=>({field,file:local[field],batch:saved[field]}));
 if(fields.length){counts.changed++;differences.push({external_id:saved.external_id,status:'changed',file_record:local.record,batch_record:saved.record,fields});}else counts.matched++;
 }
 for(const local of plan.rows)if(!batch.has(local.external_id)){counts.not_in_batch++;differences.push({external_id:local.external_id,status:'not_in_batch',file_record:local.record,batch_record:null,fields:[]});}
 const hash_matches=preview.sha256===v.batch.source_sha256,content_matches=differences.length===0;
 return {batch_id:v.batch.id,source_code:v.batch.source_code,file_sha256:preview.sha256,batch_source_sha256:v.batch.source_sha256,file_records:plan.rows.length,batch_records:v.rows.length,hash_matches,content_matches,matches:hash_matches&&content_matches,counts,differences};
}
