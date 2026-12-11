import {validateAssignmentHistory} from './assignment-history.js';
import {validateGeofenceHistory} from './geofence-history.js';
import {validateGeofenceReferenceHistory} from './geofence-reference-history.js';
const fail=()=>{throw Error('coverage_incomplete');};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const time=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const micro=s=>BigInt(Date.parse(s))*1000n+BigInt((/\.([0-9]+)/.exec(s)?.[1]||'').padEnd(6,'0').slice(3,6));
const sameTime=(a,b)=>time(a)&&time(b)&&micro(a)===micro(b);
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
export function validateAssignmentObservedContext(x,{org,assignment,at}){
 if(!exact(x,['schema_version','kind','org_id','assignment_id','requested_at','snapshot_at','assignment','references','candidates','state'])||x.schema_version!==1||x.kind!=='assignment_observed_context'||x.org_id!==org||x.assignment_id!==assignment||!sameTime(x.requested_at,at)||!time(x.snapshot_at)||!Array.isArray(x.candidates)||x.candidates.length>32)fail();
 const a=validateAssignmentHistory(x.assignment,{org,assignment,at});if(!sameTime(a.requested_at,at)||!sameTime(a.snapshot_at,x.snapshot_at))fail();
 const r=x.references;
 if(!exact(r,['required','state','reason','activation','scanned','unknown'])||typeof r.required!=='boolean'||!Number.isInteger(r.scanned)||r.scanned<0||r.scanned>2000||!Number.isInteger(r.unknown)||r.unknown<0||r.unknown>r.scanned)fail();
 const d=a.state==='known'?a.version.data:null,required=!!d?.geocerca_id;
 if(r.required!==required)fail();
 if(!required){if(r.state!=='not_required'||r.reason!==null||r.activation!==null||r.scanned!==0||r.unknown!==0)fail();}
 else{
  if(!exact(r.activation,['activated_at','stopped_at'])||!time(r.activation.activated_at)||!(r.activation.stopped_at===null||time(r.activation.stopped_at)))fail();
  if(r.state==='known'){if(r.reason!==null||r.unknown!==0||micro(at)<micro(r.activation.activated_at)||(r.activation.stopped_at!==null&&micro(at)>=micro(r.activation.stopped_at)))fail();}
  else if(r.state==='unknown'){
   if(r.reason==='before_reference_activation'){if(micro(at)>=micro(r.activation.activated_at)||r.scanned!==0)fail();}
   else if(r.reason==='reference_capture_stopped'){if(r.activation.stopped_at===null||micro(at)<micro(r.activation.stopped_at)||r.scanned!==0)fail();}
   else if(r.reason==='unobserved_reference_rows'){if(r.unknown===0)fail();}else fail();
  }else fail();
 }
 let partial=r.state==='unknown';const ids=new Set();let previous='';
 for(const c of x.candidates){
  if(!exact(c,['geofence_id','via_direct','via_source','reference','geometry'])||!uuid(c.geofence_id)||ids.has(c.geofence_id)||c.geofence_id<previous||typeof c.via_direct!=='boolean'||typeof c.via_source!=='boolean'||!d||(!c.via_direct&&!c.via_source)||c.via_direct!==(c.geofence_id===d.geofence_id))fail();
  ids.add(c.geofence_id);previous=c.geofence_id;
  if(c.reference!==null){validateGeofenceReferenceHistory(c.reference,{org,geofence:c.geofence_id,at});if(!required||!sameTime(c.reference.requested_at,at)||!sameTime(c.reference.snapshot_at,x.snapshot_at)||JSON.stringify(c.reference.activation)!==JSON.stringify(r.activation))fail();}
  const sourceMatch=!!(required&&c.reference?.state==='known'&&c.reference.version.data.source_geocerca_id===d.geocerca_id);
  if(c.via_source!==sourceMatch)fail();
  if(c.geometry!==null){validateGeofenceHistory(c.geometry,{org,geofence:c.geofence_id,at});if(!sameTime(c.geometry.requested_at,at)||!sameTime(c.geometry.snapshot_at,x.snapshot_at))fail();const g=c.geometry;if(g.state!=='unknown'&&(micro(at)<micro(g.first_observed_at)||micro(g.version.observed_at)>micro(at)||(g.version.next_observed_at!==null&&micro(g.version.next_observed_at)<=micro(at))||(g.activation.stopped_at!==null&&micro(at)>=micro(g.activation.stopped_at))))fail();}
  if(c.geometry?.state!=='known')partial=true;
 }
 if(d?.geofence_id&&!ids.has(d.geofence_id))fail();
 const expected=a.state==='unknown'?'assignment_unknown':a.state==='deleted'?'assignment_deleted':partial?'partial':!d.geofence_id&&!d.geocerca_id?'no_spatial_reference':!ids.size?'no_candidates':'complete';
 if(x.state!==expected||(!d&&ids.size))fail();
 return x;
}
