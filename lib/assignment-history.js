const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const time=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const micros=s=>BigInt(Date.parse(s))*1000n+BigInt((/\.([0-9]+)/.exec(s)?.[1]||'').padEnd(6,'0').slice(3,6));
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const only=(x,keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k));
const number=n=>Number.isSafeInteger(n)&&n>0&&n<=999999999999999;
const fail=()=>{throw Error('coverage_incomplete');};
export const assignmentHistoryFields=['personal_id','personal_user_id','user_id','org_people_id','activity_id','activity_name','activity_active','geofence_id','geocerca_id','start_date','end_date','source_period','start_time','end_time','source_estado','source_status','is_deleted','deleted_at'];
export function validateAssignmentHistory(x,{org,assignment=null,at=null}){
 if(!only(x,['schema_version','kind','org_id','snapshot_at','activation',...(assignment?['assignment_id','requested_at','state','unknown_reason','first_observed_at','version']:['catalog'])])||x.schema_version!==1||x.kind!=='assignment_observation_history'||!uuid(org)||x.org_id!==org||!time(x.snapshot_at)||!only(x.activation,['activated_at','stopped_at'])||!time(x.activation.activated_at)||!(x.activation.stopped_at===null||time(x.activation.stopped_at)))fail();
 if(!assignment){
  if(!Array.isArray(x.catalog)||x.catalog.length>2000)fail();const ids=new Set();
  for(const f of x.catalog){if(!only(f,['id','activity_name','last_event','latest_version','first_observed_at','last_observed_at'])||!uuid(f.id)||ids.has(f.id)||!(f.activity_name===null||typeof f.activity_name==='string'&&[...f.activity_name].length<=1000)||!['observed','deleted'].includes(f.last_event)||!number(f.latest_version)||!time(f.first_observed_at)||!time(f.last_observed_at))fail();ids.add(f.id);}
 }else{
  if(x.assignment_id!==assignment||!time(x.requested_at)||Date.parse(x.requested_at)!==Date.parse(at)||!time(x.first_observed_at)||!['known','unknown','deleted'].includes(x.state)||micros(x.requested_at)>micros(x.snapshot_at))fail();
  if(x.state==='unknown'){if(x.version!==null||!['before_first_observation','capture_stopped'].includes(x.unknown_reason))fail();if(x.unknown_reason==='before_first_observation'?micros(at)>=micros(x.first_observed_at):x.activation.stopped_at===null||micros(at)<micros(x.activation.stopped_at))fail();}
  else{
   if(micros(at)<micros(x.first_observed_at)||(x.activation.stopped_at!==null&&micros(at)>=micros(x.activation.stopped_at)))fail();
   const v=x.version;
   if(x.unknown_reason!==null||!only(v,['id','number','event_kind','observed_at','next_observed_at','content_sha256','data'])||!uuid(v.id)||!number(v.number)||!time(v.observed_at)||micros(v.observed_at)>micros(at)||!(v.next_observed_at===null||time(v.next_observed_at)&&micros(v.next_observed_at)>micros(at))||!/^[a-f0-9]{64}$/.test(v.content_sha256)||v.event_kind!==(x.state==='deleted'?'deleted':'observed')||!only(v.data,assignmentHistoryFields)||Object.keys(v.data).length!==assignmentHistoryFields.length)fail();
   for(const [k,value] of Object.entries(v.data)){
    if(value===null)continue;
    if(k.endsWith('_id')){if(!uuid(value))fail();}
    else if(['activity_active','is_deleted'].includes(k)){if(typeof value!=='boolean')fail();}
    else if(['start_time','end_time','deleted_at'].includes(k)){if(!time(value))fail();}
    else if(typeof value!=='string'||[...value].length>1000)fail();
   }
  }
 }
 return x;
}
