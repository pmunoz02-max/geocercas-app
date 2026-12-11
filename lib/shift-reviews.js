import {uuid} from './automation-primitives.js';
export const reviewDecisions=['accepted_declaration','needs_clarification','not_accepted','reopened'];
export const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const revision=v=>Number.isSafeInteger(v)&&v>=0&&v<=999999999999999;
export const sha=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
export function validateShiftReview(v){
 if(!exact(v,['org_id','operation_id','data'])||!uuid(v.org_id)||!uuid(v.operation_id))throw Error('invalid_request');const d=v.data;
 if(!exact(d,['shift_plan_id','expected_revision','expected_source_sha256','decision','reason'])||!uuid(d.shift_plan_id)||!revision(d.expected_revision)||!sha(d.expected_source_sha256)||!reviewDecisions.includes(d.decision)||typeof d.reason!=='string'||!d.reason.trim()||d.reason.trim().length>1000)throw Error('invalid_request');
 return {org_id:v.org_id.toLowerCase(),operation_id:v.operation_id.toLowerCase(),data:{...d,shift_plan_id:d.shift_plan_id.toLowerCase(),reason:d.reason.trim()}};
}
const time=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
function source(s,org,shift){
 if(!exact(s,['schema_version','kind','plan','captures'])||s.schema_version!==1||s.kind!=='declaration_review_only'||!exact(s.plan,['id','org_id','personal_id','version','status','title','published_context'])||s.plan.id!==shift||s.plan.org_id!==org||!uuid(s.plan.personal_id)||!revision(s.plan.version)||s.plan.version<1||!['published','cancelled'].includes(s.plan.status)||typeof s.plan.title!=='string'||!s.plan.title||s.plan.title.length>160||!s.plan.published_context||typeof s.plan.published_context!=='object'||Array.isArray(s.plan.published_context)||!Array.isArray(s.captures)||s.captures.length>2)throw Error('invalid_response');
 const ids=new Set(),kinds=new Set();for(const c of s.captures){if(!exact(c,['id','operation_id','personal_id','actor_id','payload_sha256','capture_kind','declared_at','received_at','plan_version','plan_time_zone','planned_start','planned_end','location_status'])||![c.id,c.operation_id,c.personal_id,c.actor_id].every(uuid)||c.personal_id!==s.plan.personal_id||c.actor_id!==s.plan.published_context.capture_user_id||!sha(c.payload_sha256)||!['check_in','check_out'].includes(c.capture_kind)||ids.has(c.id)||kinds.has(c.capture_kind)||![c.declared_at,c.received_at,c.planned_start,c.planned_end].every(time)||!revision(c.plan_version)||c.plan_version<1||c.plan_version>s.plan.version||typeof c.plan_time_zone!=='string'||!c.plan_time_zone||Date.parse(c.planned_start)>=Date.parse(c.planned_end)||!['reported','unavailable'].includes(c.location_status))throw Error('invalid_response');ids.add(c.id);kinds.add(c.capture_kind);}
}
function review(r,org,shift){
 if(!exact(r,['id','org_id','shift_plan_id','personal_id','actor_id','operation_id','revision','previous_review_id','decision','reason','received_at','source_snapshot','source_sha256','payload_sha256'])||r.org_id!==org||r.shift_plan_id!==shift||![r.id,r.shift_plan_id,r.personal_id,r.actor_id,r.operation_id].every(uuid)||!revision(r.revision)||r.revision<1||(r.revision===1?r.previous_review_id!==null:!uuid(r.previous_review_id))||!reviewDecisions.includes(r.decision)||typeof r.reason!=='string'||!r.reason.trim()||r.reason!==r.reason.trim()||r.reason.length>1000||!time(r.received_at)||!sha(r.source_sha256)||!sha(r.payload_sha256))throw Error('invalid_response');source(r.source_snapshot,org,shift);if(r.personal_id!==r.source_snapshot.plan.personal_id)throw Error('invalid_response');
}
export function shiftReviewResponse(v,org,actor,{shift,operation,data,cursor}={}){
 const receipt=Object.hasOwn(v||{},'review');
 if(!exact(v,receipt?['schema_version','kind','org_id','actor_id','review']:['schema_version','kind','org_id','actor_id','shift_plan_id','source_snapshot','source_sha256','latest_review','review_stale','items','has_more','next_cursor'])||v.schema_version!==1||v.kind!=='declaration_review_only'||v.org_id!==org||v.actor_id!==actor||Boolean(operation)!==receipt||JSON.stringify(v).length>512000)throw Error('invalid_response');
 if(receipt){const r=v.review;review(r,org,shift||r?.shift_plan_id);if(r.actor_id!==actor||r.operation_id!==operation||(data&&(r.revision!==data.expected_revision+1||r.source_sha256!==data.expected_source_sha256||r.decision!==data.decision||r.reason!==data.reason)))throw Error('invalid_response');return v;}
 if(v.shift_plan_id!==shift||!sha(v.source_sha256)||typeof v.review_stale!=='boolean'||typeof v.has_more!=='boolean'||!Array.isArray(v.items)||v.items.length>10||(v.has_more?(!revision(v.next_cursor)||v.next_cursor<1||v.items.length!==10||v.next_cursor!==v.items.at(-1)?.revision):v.next_cursor!==null))throw Error('invalid_response');
 source(v.source_snapshot,org,shift);if(v.latest_review!==null)review(v.latest_review,org,shift);
 if(v.review_stale!==(v.latest_review!==null&&v.latest_review.source_sha256!==v.source_sha256))throw Error('invalid_response');
 const ids=new Set();for(let i=0;i<v.items.length;i++){const r=v.items[i];review(r,org,shift);if(ids.has(r.id)||(cursor&&r.revision>=cursor)||(i&&v.items[i-1].revision!==r.revision+1)||(i&&v.items[i-1].previous_review_id!==r.id)||!v.latest_review||r.revision>v.latest_review.revision)throw Error('invalid_response');ids.add(r.id);}
 if(!cursor&&((v.latest_review===null)!==(v.items.length===0)||v.latest_review&&v.items[0]?.id!==v.latest_review.id))throw Error('invalid_response');
 return v;
}
