import {uuid} from '../server/api-lib/visits.js';
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const version=v=>Number.isSafeInteger(v)&&v>0&&v<=999999999999999;
const fail=()=>{throw Error('invalid_request');};
const stamp=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
export function incidentCatalogCapture(data){
 if(!object(data)||Object.keys(data).some(k=>!['id','geofence_id','visit_id','title','category','severity','lat','lng','accuracy_m','location_source','captured_at','observed_at','note','catalog_selection'].includes(k)))return fail();
 if(!uuid(data.id)||!uuid(data.geofence_id)||(data.visit_id!=null&&!uuid(data.visit_id))||typeof data.title!=='string'||!data.title.trim()||[...data.title].length>120||data.category!=='other'||!['unknown','low','medium','high'].includes(data.severity)||data.location_source!=='gps'||!stamp(data.captured_at)||!stamp(data.observed_at))return fail();
 if(!Number.isFinite(data.lat)||data.lat< -90||data.lat>90||!Number.isFinite(data.lng)||data.lng< -180||data.lng>180||(data.accuracy_m!=null&&(!Number.isFinite(data.accuracy_m)||data.accuracy_m<0||data.accuracy_m>=1000000))||(data.note!==undefined&&(typeof data.note!=='string'||[...data.note].length>4000)))return fail();
 const s=data.catalog_selection;
 if(!object(s)||Object.keys(s).some(k=>!['category_id','category_version','subcategory_id','subcategory_version'].includes(k))||!uuid(s.category_id)||!version(s.category_version))return fail();
 if(s.subcategory_id!=null?(!uuid(s.subcategory_id)||!version(s.subcategory_version)):s.subcategory_version!=null)return fail();
 // Preserve the exact JSON body. No label lookups or silent version substitutions.
 return data;
}
export function incidentCaptureError(error){
 if(['42883','42P01','42703','PGRST202','PGRST205'].includes(error?.code))return {status:503,code:'incident_catalog_not_ready'};
 if(['55P03','57014','40P01'].includes(error?.code)||['AbortError','TimeoutError'].includes(error?.name))return {status:503,code:'retry_later'};
 const safe=new Set(['forbidden','module_disabled','invalid_request','invalid_id','invalid_time','invalid_cursor','gps_required','invalid_geofence','invalid_visit','assignment_required','invalid_note','operation_conflict','category_unavailable','category_version_conflict','subcategory_unavailable','subcategory_version_conflict']);
 const status=error?.code==='42501'?403:['PT409','23505','40001'].includes(error?.code)?409:String(error?.code||'').startsWith('22')||['23502','23503','23514'].includes(error?.code)?422:500;
 return {status,code:safe.has(error?.message)?error.message:'request_failed'};
}
