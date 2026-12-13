import {instant} from './automation-primitives.js';
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
const fail=()=>{throw Error('invalid_request');};
export function importReferenceBody(v){
 if(!exact(v,['org_id','source_sha256','rows'])||!id(v.org_id)||typeof v.source_sha256!=='string'||!/^[0-9a-f]{64}$/.test(v.source_sha256)||!Array.isArray(v.rows)||v.rows.length<1||v.rows.length>500)fail();
 for(const [i,r] of v.rows.entries())if(!exact(r,['record','order_id','unit_id','quantity'])||r.record!==i+1||!id(r.order_id)||!id(r.unit_id)||typeof r.quantity!=='string'||!/^(0|[1-9][0-9]{0,11})(\.[0-9]{1,6})?$/.test(r.quantity)||!/[1-9]/.test(r.quantity))fail();
 return v;
}
export function importReferenceRequest(preview,org){if(preview?.kind!=='external_csv_preview'||preview.invalid!==0||preview.valid!==preview.records||preview.rows?.length!==preview.records||preview.rows.some(r=>r.errors.length))fail();return importReferenceBody({org_id:org,source_sha256:preview.sha256,rows:preview.rows.map(r=>({record:r.record,order_id:r.value.order_id,unit_id:r.value.unit_id,quantity:r.value.quantity}))});}
export function importReferenceResult(v,body,user){try{
 importReferenceBody(body);if(!id(user)||!exact(v,['schema_version','kind','org_id','user_id','source_sha256','checked_at','imported','valid','invalid','rows'])||v.schema_version!==1||v.kind!=='operation_csv_reference_validation'||v.org_id!==body.org_id||v.user_id!==user||v.source_sha256!==body.source_sha256||instant(v.checked_at).text!==v.checked_at||v.imported!==false||!Array.isArray(v.rows)||v.rows.length!==body.rows.length)fail();
 let valid=0;for(const [i,r] of v.rows.entries()){
  if(!exact(r,['record','order_id','unit_id','quantity','order','unit','errors'])||Object.keys(body.rows[i]).some(k=>r[k]!==body.rows[i][k])||!Array.isArray(r.errors))fail();
  const errors=[];
  if(r.order===null)errors.push('order_unavailable');else {const o=r.order;if(!exact(o,['version','status','unit_id'])||typeof o.version!=='string'||!/^[1-9][0-9]{0,18}$/.test(o.version)||BigInt(o.version)>9223372036854775807n||!['draft','ready','in_progress','paused','completed','cancelled','archived'].includes(o.status)||!id(o.unit_id))fail();if(!['ready','in_progress'].includes(o.status))errors.push('order_not_open');if(o.unit_id!==r.unit_id)errors.push('unit_mismatch');}
  if(r.unit===null)errors.push('unit_unavailable');else{const u=r.unit;if(!exact(u,['decimal_places','active'])||!Number.isInteger(u.decimal_places)||u.decimal_places<0||u.decimal_places>6||typeof u.active!=='boolean')fail();if(!u.active)errors.push('unit_inactive');if((r.quantity.split('.')[1]||'').replace(/0+$/,'').length>u.decimal_places)errors.push('unit_precision');}
  if(JSON.stringify(errors)!==JSON.stringify(r.errors))fail();if(!errors.length)valid++;
 }
 if(v.valid!==valid||v.invalid!==v.rows.length-valid)fail();return v;
 }catch{throw Error('invalid_response');}}
