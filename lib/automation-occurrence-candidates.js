import {uuid,instant} from './automation-primitives.js';
const bad=()=>{throw Error('invalid_request');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=v=>uuid(v)&&v===v.toLowerCase(),num=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const version=v=>typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
const utc=v=>typeof v==='string'&&instant(v).text===v,stamp=v=>instant(v).micro;
export function candidateCursor(c,org,limit,user){
 if(!exact(c,['org_id','user_id','from','after_id','limit'])||!id(c.org_id)||!id(c.user_id)||!id(c.after_id)||!utc(c.from)||c.from<'2000-01-02T00:00:00.000000Z'||c.from>='2100-12-20T00:00:00.000000Z'||!num(c.limit,1,5)||org&&c.org_id!==org||limit&&c.limit!==limit||user&&c.user_id!==user)bad();return c;
}
export function encodeCandidateCursor(c){candidateCursor(c);return btoa(JSON.stringify(c)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
function decode(s,org,limit){
 if(typeof s!=='string'||s.length>1368||!s.length||!/^[A-Za-z0-9_-]+$/.test(s))bad();
 const raw=atob(s.replaceAll('-','+').replaceAll('_','/'));if(raw.length>1024||btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')!==s)bad();return candidateCursor(JSON.parse(raw),org,limit);
}
export function candidateQuery(q){
 if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).some(k=>!['route','org_id','cursor','limit'].includes(k))||q.route!==undefined&&q.route!=='automation-occurrence-candidates'||!uuid(q.org_id)||q.limit!==undefined&&(typeof q.limit!=='string'||! /^[1-5]$/.test(q.limit)))bad();
 const org=q.org_id.toLowerCase(),limit=q.limit===undefined?5:Number(q.limit);return {org,limit,cursor:q.cursor===undefined?null:decode(q.cursor,org,limit)};
}
export function candidateResponse(v,q,user){try{
 const keys=['schema_version','kind','org_id','user_id','selection_only','execution_enabled','requires_revalidation','states_as_of_query','ordering_scope','snapshot_at','from','until','limit','next_cursor','rules','items','examined_count','candidate_count','has_more'];
 if(!exact(v,keys)||v.schema_version!==1||v.kind!=='automation_occurrence_candidates'||v.org_id!==q.org||v.user_id!==user||v.selection_only!==true||v.execution_enabled!==false||v.requires_revalidation!==true||v.states_as_of_query!==true||v.ordering_scope!=='page'||v.limit!==q.limit||![v.from,v.until,v.snapshot_at].every(utc))bad();
 const from=stamp(v.from),at=stamp(v.snapshot_at);if(stamp(v.until)-from!==86400000000n||(q.cursor?(candidateCursor(q.cursor,q.org,q.limit,user),q.cursor.from!==v.from||from>at+120000000n||from<at-1680000000n):from!==at+120000000n))bad();
 if(!Array.isArray(v.rules)||v.rules.length>q.limit||!Array.isArray(v.items)||v.items.length>50||v.examined_count!==v.rules.length||v.candidate_count!==v.items.length||typeof v.has_more!=='boolean'||v.has_more&&v.rules.length!==q.limit||v.has_more!==(v.next_cursor!==null))bad();
 const rules=new Map();let previous=q.cursor?.after_id;
 for(const r of v.rules){
  if(!exact(r,['id','version','creator_active','source_versions_current','eligible','resolved_count','already_materialized_count'])||!id(r.id)||!version(r.version)||previous&&r.id<=previous||typeof r.creator_active!=='boolean'||typeof r.source_versions_current!=='boolean'||r.eligible!==(r.creator_active&&r.source_versions_current)||!num(r.already_materialized_count,0,10)||(r.eligible? !num(r.resolved_count,0,10)||r.already_materialized_count>r.resolved_count:r.resolved_count!==null||r.already_materialized_count!==0))bad();
  previous=r.id;rules.set(r.id,{...r,seen:0});
 }
 const seen=new Set();let prior=null;
 for(const x of v.items){
  const r=rules.get(x.recurrence_id);
  if(!exact(x,['local_date','local_time','due_at','expires_at','org_id','recurrence_id','recurrence_version','time_zone','template_job_id','request_sha256','creator_active','source_versions_current'])||!r?.eligible||x.org_id!==q.org||x.recurrence_version!==r.version||!id(x.template_job_id)||x.creator_active!==true||x.source_versions_current!==true||! /^[a-f0-9]{64}$/.test(x.request_sha256)||typeof x.time_zone!=='string'||x.time_zone.length>100||! /^(UTC|[^\s]+\/[^\s]+)$/.test(x.time_zone)||/^(posix|right)\//.test(x.time_zone)||! /^\d{4}-\d{2}-\d{2}$/.test(x.local_date)||x.local_date<'2000-01-01'||x.local_date>='2101-01-01'||! /^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(x.local_time)||![x.due_at,x.expires_at].every(utc))bad();
  const local=stamp(x.local_date+'T'+x.local_time+'Z'),due=stamp(x.due_at),window=stamp(x.expires_at)-due,key=x.recurrence_id+':'+x.local_date;
  const definition=[x.template_job_id,x.request_sha256,x.time_zone,x.local_time].join('|');
  if(r.definition&&r.definition!==definition)bad();r.definition=definition;
  if(due<from||due>=stamp(v.until)||window<60000000n||window>86400000000n||window%60000000n!==0n||due-local< -86400000000n||due-local>86400000000n||seen.has(key)||prior&&(x.due_at<prior.due_at||x.due_at===prior.due_at&&(x.recurrence_id<prior.recurrence_id||x.recurrence_id===prior.recurrence_id&&x.local_date<=prior.local_date)))bad();
  seen.add(key);r.seen++;prior=x;
 }
 for(const r of rules.values())if(r.seen!==(r.eligible?r.resolved_count-r.already_materialized_count:0))bad();
 if(v.next_cursor){const c=candidateCursor(v.next_cursor,q.org,q.limit,user);if(c.from!==v.from||c.after_id!==v.rules.at(-1).id)bad();}return v;
 }catch{throw Error('invalid_source');}}
