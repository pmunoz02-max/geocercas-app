const fail=()=>{throw Error('coverage_incomplete');};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const time=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const micros=s=>BigInt(Date.parse(s))*1000n+BigInt((/\.([0-9]+)/.exec(s)?.[1]||'').padEnd(6,'0').slice(3,6));
const count=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export function validateGpsObservedAttribution(x,{org,position,maxAccuracy=50}){
 if(!exact(x,['schema_version','policy_version','kind','org_id','snapshot_at','time_basis','position_sha256','max_accuracy_m','state','reason','position','scanned_assignments','unknown_assignments','eligible_assignments','unknown_contexts','inspected_geometries','matches'])||x.schema_version!==1||x.policy_version!==1||x.kind!=='gps_observed_attribution'||!uuid(org)||x.org_id!==org||!time(x.snapshot_at)||x.time_basis!=='declared_recorded_at_unverified'||!hash(x.position_sha256)||!Number.isInteger(maxAccuracy)||maxAccuracy<1||maxAccuracy>1000||x.max_accuracy_m!==maxAccuracy)fail();
 const p=x.position;
 if(!exact(p,['id','user_id','personal_id','declared_assignment_id','recorded_at','received_at','accuracy_m','mock_state_unknown'])||!uuid(position)||p.id!==position||typeof p.mock_state_unknown!=='boolean')fail();
 for(const k of ['user_id','personal_id','declared_assignment_id'])if(p[k]!==null&&!uuid(p[k]))fail();
 for(const k of ['recorded_at','received_at'])if(p[k]!==null&&!time(p[k]))fail();
 if(!(p.accuracy_m===null||Number.isFinite(p.accuracy_m)&&p.accuracy_m>=0&&p.accuracy_m<=1000000)||!count(x.scanned_assignments,2000)||!count(x.unknown_assignments,x.scanned_assignments)||!count(x.eligible_assignments,x.scanned_assignments-x.unknown_assignments)||!count(x.unknown_contexts,x.eligible_assignments)||!count(x.inspected_geometries,128)||!Array.isArray(x.matches)||x.matches.length>x.inspected_geometries)fail();
 const ids=new Set();
 for(const m of x.matches){
  if(!exact(m,['assignment_id','assignment_version_id','assignment_version','activity_id','activity_name','geofence_id','geometry_version_id','geometry_version','geometry_sha256','geometry_active','reference_version_id','via_direct','via_source']))fail();
  for(const k of ['assignment_id','assignment_version_id','geofence_id','geometry_version_id'])if(!uuid(m[k]))fail();
  for(const k of ['activity_id','reference_version_id'])if(m[k]!==null&&!uuid(m[k]))fail();
  if(!Number.isSafeInteger(m.assignment_version)||m.assignment_version<1||!Number.isSafeInteger(m.geometry_version)||m.geometry_version<1||!hash(m.geometry_sha256)||!(m.activity_name===null||typeof m.activity_name==='string'&&[...m.activity_name].length<=1000)||!(m.geometry_active===null||typeof m.geometry_active==='boolean')||typeof m.via_direct!=='boolean'||typeof m.via_source!=='boolean'||(!m.via_direct&&!m.via_source)||(m.via_source&&!uuid(m.reference_version_id)))fail();
  const id=m.assignment_id+'|'+m.geofence_id;if(ids.has(id))fail();ids.add(id);
 }
 const unknown=x.unknown_assignments>0||x.unknown_contexts>0;
 if(x.state==='excluded'){
  if(!['missing_receipt','invalid_receipt','invalid_declared_time','missing_user','invalid_coordinates','simulated','accuracy_excluded'].includes(x.reason)||x.scanned_assignments!==0||x.eligible_assignments!==0||x.inspected_geometries!==0||x.matches.length)fail();
 }else{
  if(!uuid(p.user_id)||!time(p.recorded_at)||!time(p.received_at)||p.accuracy_m===null||p.accuracy_m>maxAccuracy||micros(p.recorded_at)>micros(x.snapshot_at)||micros(p.received_at)>micros(x.snapshot_at))fail();
  const expected=unknown?'unknown':x.matches.length===0?'unmatched':x.matches.length===1?'resolved':'ambiguous';
  const reason=unknown?'incomplete_history':x.matches.length===0?'no_observed_spatial_match':x.matches.length>1?'multiple_observed_matches':null;
  if(x.state!==expected||x.reason!==reason)fail();
 }
 return x;
}
