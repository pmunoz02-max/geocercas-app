// Device declaration only. Identity, plan snapshot and receipt time belong to the server.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function validateShiftCapture(v){
 if(!exact(v,['org_id','operation_id','data'])||!uuid(v.org_id)||!uuid(v.operation_id))throw Error('invalid_shift_capture');
 const d=v.data;
 if(!exact(d,['shift_plan_id','expected_plan_version','capture_kind','declared_at','location_status','latitude','longitude','accuracy_m'])||!uuid(d.shift_plan_id)||!Number.isSafeInteger(d.expected_plan_version)||d.expected_plan_version<1||d.expected_plan_version>999999999999999||!['check_in','check_out'].includes(d.capture_kind))throw Error('invalid_shift_capture');
 if(typeof d.declared_at!=='string'||!Number.isFinite(Date.parse(d.declared_at))||new Date(d.declared_at).toISOString()!==d.declared_at)throw Error('invalid_capture_time');
 if(d.location_status==='unavailable'){
  if(d.latitude!==null||d.longitude!==null||d.accuracy_m!==null)throw Error('invalid_capture_location');
 }else if(d.location_status==='reported'){
  if(![d.latitude,d.longitude,d.accuracy_m].every(n=>typeof n==='number'&&Number.isFinite(n))||Math.abs(d.latitude)>90||Math.abs(d.longitude)>180||d.accuracy_m<0||d.accuracy_m>100000)throw Error('invalid_capture_location');
 }else throw Error('invalid_capture_location');
 return {org_id:v.org_id.toLowerCase(),operation_id:v.operation_id.toLowerCase(),data:{...d,shift_plan_id:d.shift_plan_id.toLowerCase()}};
}
