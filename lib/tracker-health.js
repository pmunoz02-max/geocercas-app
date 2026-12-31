import {uuid,instant} from './automation-primitives.js';
const date = value => {try{if(typeof value!=='string'||value.length>64)return false;instant(value);return true;}catch{return false;}};
export function trackerHealthQuery(q) {
 if(!q || Object.keys(q).some(k=>!['route','org_id','tracker_user_id'].includes(k)) ||
   q.route!==undefined && q.route!=='tracking-health' || !uuid(q.org_id) || !uuid(q.tracker_user_id)) throw Error('invalid_request');
 return {org:q.org_id,subject:q.tracker_user_id};
}
export function healthSource(result, org, subject, kind) {
 if(result?.error) {
  if(result.error.code==='42501') throw Object.assign(Error('forbidden'),{code:'42501'});
  return {state:'unavailable'};
 }
 const row=result?.data;
 if(row===null) return {state:'no_evidence'};
 const identity=kind==='communication'?'tracker_user_id':'user_id';
 if(!row || row.org_id!==org || row[identity]!==subject) throw Error('invalid_source');
 if(kind==='communication') return row.last_seen_at===null ? {state:'no_evidence'} :
   date(row.last_seen_at) ? {state:'observed',seen_at:row.last_seen_at} : {state:'unavailable'};
 if(!date(row.recorded_at) || row.created_at!==null && !date(row.created_at)) return {state:'unavailable'};
 return {state:'observed',captured_at:row.recorded_at,received_at:row.created_at};
}
const exact=(v,keys)=>v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).length===keys.length && keys.every(k=>Object.hasOwn(v,k));
export function trackerHealthResponse(v,org,actor,subject) {
 const keys=['schema_version','kind','org_id','actor_id','subject_id','queried_at','service','communication','persistence','synchronization','pipeline'];
 if(!exact(v,keys)||v.schema_version!==1||v.kind!=='tracker_health'||v.org_id!==org||v.actor_id!==actor||v.subject_id!==subject||!date(v.queried_at)) throw Error('invalid_tracker_health');
 if(!exact(v.service,['state'])||v.service.state!=='unknown'||!exact(v.synchronization,['state','pending'])||v.synchronization.state!=='unknown'||v.synchronization.pending!==null||
   !exact(v.pipeline,['evaluation','events'])||v.pipeline.evaluation!=='unknown'||v.pipeline.events!=='unknown') throw Error('invalid_tracker_health');
 for(const kind of ['communication','persistence']) {
  const s=v[kind];
  if(s?.state==='observed') {
   if(kind==='communication' ? !exact(s,['state','seen_at'])||!date(s.seen_at) :
     !exact(s,['state','captured_at','received_at'])||!date(s.captured_at)||s.received_at!==null&&!date(s.received_at)) throw Error('invalid_tracker_health');
  } else if(!exact(s,['state'])||!['no_evidence','unavailable'].includes(s.state)) throw Error('invalid_tracker_health');
 }
 return v;
}
