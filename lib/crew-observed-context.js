import {instant,uuid} from './automation-primitives.js';
import {exactGpsPage as exact,gpsPageInstant as time} from './gps-attribution-page.js';
import {validateGpsObservedAttribution} from './gps-observed-attribution.js';
const fail=()=>{throw Error('coverage_incomplete');};
const check=v=>{if(!v)fail();};
const id=v=>uuid(v)&&v===v.toLowerCase();
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const count=(v,max=2000)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const label=v=>v===null||typeof v==='string'&&[...v].length<=1000;
const source=v=>v===null||typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
const positive=v=>Number.isSafeInteger(v)&&v>=1&&v<=999999999999999;
const nullableId=v=>v===null||id(v);
export const crewModes=['crew_history_setup','crew_history','crew_context','position_crew_context'];
export function crewHistoryQuery(q,now=Date.now()){
 try{
  const fields={crew_history_setup:[],crew_history:['membership','at'],crew_context:['user','at'],position_crew_context:['position','accuracy','position_hash']}[q?.mode];
  if(!fields||Object.keys(q).some(k=>!['route','mode','org_id',...fields].includes(k))||Object.values(q).some(v=>typeof v!=='string')||q.route!==undefined&&q.route!=='coverage'||!uuid(q.org_id))throw 0;
  const r={mode:q.mode,org:q.org_id.toLowerCase()};
  for(const key of ['membership','user','position'])if(fields.includes(key)){if(!uuid(q[key]))throw 0;r[key]=q[key].toLowerCase();}
  if(fields.includes('at')){r.at=instant(q.at).text;if(instant(r.at).micro>BigInt(now)*1000n)throw 0;}
  if(fields.includes('accuracy')){if(q.accuracy!==undefined&&(!/^[1-9][0-9]{0,3}$/.test(q.accuracy)||Number(q.accuracy)>1000))throw 0;r.maxAccuracy=Number(q.accuracy??50);if(q.position_hash!==undefined&&!hash(q.position_hash))throw 0;r.positionHash=q.position_hash??null;}
  return r;
 }catch{throw Error('invalid_request');}
}
function base(x,q,kind,extra,now){
 check(exact(x,['schema_version','kind','org_id','snapshot_at','activation',...extra])&&x.schema_version===1&&x.kind===kind&&x.org_id===q.org&&id(x.org_id));
 const snap=time(x.snapshot_at);check(snap<=BigInt(now+5000)*1000n);
 check(exact(x.activation,['activated_at','stopped_at']));const start=time(x.activation.activated_at),stop=x.activation.stopped_at===null?null:time(x.activation.stopped_at);
 check(start<=snap&&(stop===null||stop>=start&&stop<=snap));return {snap,start,stop};
}
function data(d){
 check(exact(d,['crew_id','personal_id','personal_user_id','crew_name','crew_active','crew_source_version','joined_at','left_at','source_created_by']));
 check(id(d.crew_id)&&id(d.personal_id)&&nullableId(d.personal_user_id)&&nullableId(d.source_created_by)&&label(d.crew_name)&&(d.crew_active===null||typeof d.crew_active==='boolean')&&source(d.crew_source_version));
 const join=time(d.joined_at);check(d.left_at===null||time(d.left_at)>=join);
}
export function validateCrewMembershipHistory(x,q,now=Date.now()){try{
 const detail=q.mode==='crew_history',b=base(x,q,'crew_membership_observation_history',detail?['membership_id','requested_at','state','unknown_reason','first_observed_at','version']:['catalog'],now);
 if(!detail){check(Array.isArray(x.catalog)&&x.catalog.length<=2000);let prev='';for(const row of x.catalog){check(exact(row,['id','crew_id','crew_name','last_event','latest_version','first_observed_at','last_observed_at'])&&id(row.id)&&row.id>prev&&id(row.crew_id)&&label(row.crew_name)&&['observed','deleted'].includes(row.last_event)&&positive(row.latest_version));const first=time(row.first_observed_at),last=time(row.last_observed_at);check(first>=b.start&&last>=first&&last<=b.snap&&(b.stop===null||last<=b.stop)&&(row.latest_version===1?first===last:first<last));prev=row.id;}return x;}
 const at=time(x.requested_at),first=time(x.first_observed_at);check(x.membership_id===q.membership&&at===time(q.at)&&at<=b.snap&&first>=b.start&&first<=b.snap);
 if(x.state==='unknown'){check(x.version===null&&x.unknown_reason===(at<first?'before_first_observation':b.stop!==null&&at>=b.stop?'capture_stopped':null)&&x.unknown_reason!==null);return x;}
 check(x.unknown_reason===null&&at>=first&&(b.stop===null||at<b.stop)&&['known','deleted'].includes(x.state));
 const v=x.version;check(exact(v,['id','number','event_kind','observed_at','next_observed_at','content_sha256','data'])&&id(v.id)&&positive(v.number)&&hash(v.content_sha256)&&v.event_kind===(x.state==='known'?'observed':'deleted'));data(v.data);
 const observed=time(v.observed_at);check(observed>=first&&observed<=at&&(v.number===1?observed===first:observed>first));if(v.next_observed_at!==null){const next=time(v.next_observed_at);check(next>at&&next<=b.snap&&(b.stop===null||next<=b.stop));}return x;
}catch{fail();}}
export function validateUserObservedCrews(x,q,now=Date.now()){try{
 const b=base(x,q,'user_observed_crews',['policy_version','user_id','requested_at','state','reason','scanned_memberships','unobserved_memberships','unknown_memberships','conflicting_crews','crew_ids','memberships'],now),at=time(x.requested_at);
 check(x.policy_version===1&&x.user_id===q.user&&id(x.user_id)&&at===time(q.at)&&at<=b.snap&&count(x.scanned_memberships)&&count(x.unobserved_memberships,x.scanned_memberships)&&count(x.unknown_memberships,x.scanned_memberships)&&count(x.conflicting_crews)&&Array.isArray(x.memberships)&&x.memberships.length<=x.scanned_memberships-x.unobserved_memberships&&Array.isArray(x.crew_ids));
 const blocked=at<b.start?'before_capture_activation':b.stop!==null&&at>=b.stop?'capture_stopped':null;
 if(blocked){check(x.state==='unknown'&&x.reason===blocked&&x.scanned_memberships===0&&x.unobserved_memberships===0&&x.unknown_memberships===0&&x.conflicting_crews===0&&!x.crew_ids.length&&!x.memberships.length);return x;}
 let prev='',unknown=x.unobserved_memberships;const ids=new Set(),versions=new Set(),groups=new Map();
 for(const m of x.memberships){check(exact(m,['membership_id','version_id','version','observed_at','next_observed_at','content_sha256','crew_id','personal_id','personal_user_id','crew_name','crew_active','crew_source_version','joined_at','left_at','eligibility']));
  check(id(m.membership_id)&&m.membership_id>prev&&id(m.version_id)&&!versions.has(m.version_id)&&positive(m.version)&&hash(m.content_sha256));prev=m.membership_id;versions.add(m.version_id);
  const {membership_id,version_id,version,observed_at,next_observed_at,content_sha256,eligibility,...d}=m;data({...d,source_created_by:null});
  check(time(observed_at)>=b.start&&time(observed_at)<=at&&(next_observed_at===null||time(next_observed_at)>at&&time(next_observed_at)<=b.snap)&&time(m.joined_at)<=at&&(m.left_at===null||at<time(m.left_at))&&(m.personal_user_id===null||m.personal_user_id===q.user));
  const expected=m.crew_active===false?'inactive':m.personal_user_id===null?'unknown_user':m.crew_active===null?'unknown_crew_state':'matched';check(eligibility===expected);if(expected.startsWith('unknown'))unknown++;if(expected==='matched')ids.add(m.crew_id);
  if(!groups.has(m.crew_id))groups.set(m.crew_id,new Set());groups.get(m.crew_id).add(JSON.stringify([m.crew_name,m.crew_active,m.crew_source_version]));
 }
 const sorted=[...ids].sort(),conflicts=[...groups.values()].filter(v=>v.size>1).length;
 check(JSON.stringify(sorted)===JSON.stringify(x.crew_ids)&&unknown===x.unknown_memberships&&conflicts===x.conflicting_crews);
 const state=unknown||conflicts?'unknown':sorted.length===0?'unmatched':sorted.length>1?'ambiguous':'resolved';
 const reason=state==='unknown'?'incomplete_membership_history':state==='unmatched'?'no_observed_crew_membership':state==='ambiguous'?'multiple_observed_crews':null;
 check(x.state===state&&x.reason===reason);return x;
}catch{fail();}}
export function validateGpsCrewContext(x,q,now=Date.now()){try{
 check(exact(x,['schema_version','policy_version','kind','org_id','snapshot_at','time_basis','scope','max_accuracy_m','state','reason','gps','crews'])&&x.schema_version===1&&x.policy_version===1&&x.kind==='gps_observed_crew_context'&&x.org_id===q.org&&x.max_accuracy_m===q.maxAccuracy&&x.time_basis==='declared_recorded_at_unverified'&&x.scope==='independent_observed_contexts_not_work_order_attribution');
 const snap=time(x.snapshot_at);check(snap<=BigInt(now+5000)*1000n);validateGpsObservedAttribution(x.gps,q);check(time(x.gps.snapshot_at)===snap);for(const k of ['recorded_at','received_at'])if(x.gps.position[k]!==null)time(x.gps.position[k]);
 if(x.gps.state==='excluded'){check(x.crews===null&&x.state==='excluded'&&x.reason==='gps_excluded');return x;}
 validateUserObservedCrews(x.crews,{org:q.org,user:x.gps.position.user_id,at:x.gps.position.recorded_at},now);check(time(x.crews.snapshot_at)===snap);
 const states=[x.gps.state,x.crews.state],state=states.includes('unknown')?'unknown':states.includes('unmatched')?'unmatched':states.includes('ambiguous')?'ambiguous':'resolved';
 check(x.state===state&&x.reason===(state==='unknown'?'incomplete_observed_context':state==='unmatched'?'no_joint_observed_context':state==='ambiguous'?'multiple_observed_contexts':null));return x;
}catch{fail();}}
