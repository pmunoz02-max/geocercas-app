import {uuid,instant} from './automation-primitives.js';
const fail=()=>{throw Error('invalid_request');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const number=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const version=v=>typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const time=v=>typeof v==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(v);
const stamp=v=>{try{return instant(v).micro;}catch{fail();}};
const utc=v=>typeof v==='string'&&instant(v).text===v;
const integer=(v,max,def)=>{if(v===undefined)return def;if(typeof v!=='string'||! /^[1-9][0-9]*$/.test(v)||Number(v)>max)fail();return Number(v);};
export function recurrenceQuery(q){
 if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).some(k=>!['route','org_id','mode','id','after','limit','from','days'].includes(k))||!uuid(q.org_id)||q.route!==undefined&&q.route!=='automation-recurrences')fail();
 const org=q.org_id.toLowerCase(),mode=q.mode??'list';
 if(!['list','detail','projection','operation'].includes(mode))fail();
 if(mode==='list'){if(q.id!==undefined||q.from!==undefined||q.days!==undefined||q.after!==undefined&&!uuid(q.after))fail();return {org,mode,after:q.after?.toLowerCase()??null,limit:integer(q.limit,25,25)};}
 if(!uuid(q.id)||q.after!==undefined)fail();
 if(mode==='detail'||mode==='operation'){if(q.limit!==undefined||q.from!==undefined||q.days!==undefined)fail();return {org,mode,id:q.id.toLowerCase()};}
 const from=instant(q.from).text;if(from<'2000-01-02T00:00:00.000000Z'||from>='2100-12-20T00:00:00.000000Z')fail();
 return {org,mode,id:q.id.toLowerCase(),from,days:integer(q.days,7,7),limit:integer(q.limit,10,10)};
}
const base=['id','org_id','operation_id','created_by','last_actor_id','template_job_id','request_sha256','cadence','iso_weekday','time_zone','local_time','starts_on','ends_on','window_minutes','dst_policy','missed_policy','status','version','created_at','updated_at'];
function rule(r,org,flags=true){
 if(!exact(r,[...base,...(flags?['creator_active','source_versions_current']:[])])||r.org_id!==org||!['id','org_id','operation_id','created_by','last_actor_id','template_job_id'].every(k=>uuid(r[k])&&r[k]===r[k].toLowerCase())||! /^[0-9a-f]{64}$/.test(r.request_sha256)||!version(r.version)||!['paused','active','retired'].includes(r.status)||!['daily','weekly'].includes(r.cadence)||r.cadence==='daily'&&r.iso_weekday!==null||r.cadence==='weekly'&&!number(r.iso_weekday,1,7)||typeof r.time_zone!=='string'||r.time_zone.length>100||! /^(UTC|[^\s]+\/[^\s]+)$/.test(r.time_zone)||!time(r.local_time)||!day(r.starts_on)||!day(r.ends_on)||r.ends_on<r.starts_on||Date.parse(r.ends_on)-Date.parse(r.starts_on)>366*86400000||!number(r.window_minutes,1,1440)||r.dst_policy!=='skip_gap_once_earlier'||r.missed_policy!=='skip'||stamp(r.updated_at)<stamp(r.created_at)||flags&&(typeof r.creator_active!=='boolean'||typeof r.source_versions_current!=='boolean'))fail();
 if(flags&&(!utc(r.created_at)||!utc(r.updated_at)))fail();return r;
}
export function recurrenceSnapshot(r,org){try{return rule(r,org,false);}catch{throw Error('invalid_source');}}
const common=['schema_version','kind','org_id','user_id','execution_enabled','snapshot_at'];
function scope(v,org,user,kind){if(v.schema_version!==1||v.kind!==kind||v.org_id!==org||v.user_id!==user||v.execution_enabled!==false||!utc(v.snapshot_at))fail();}
function sameRule(a,b){return base.every(k=>['created_at','updated_at'].includes(k)?stamp(a[k])===stamp(b[k]):a[k]===b[k]);}
export function recurrenceResponse(v,q,user){try{
 if(q.mode==='operation')return recurrenceReceipt(v,q.org,user,{operation:q.id});
 if(!v||typeof v!=='object')fail();
 if(q.mode==='list'){
  if(!exact(v,[...common,'read_only','items','has_more','next_after']))fail();scope(v,q.org,user,'automation_recurrences');
  if(v.read_only!==true||!Array.isArray(v.items)||v.items.length>q.limit||typeof v.has_more!=='boolean'||v.has_more&&v.items.length!==q.limit||v.next_after!==(v.items.length===q.limit?v.items.at(-1).id:null))fail();
  let previous=q.after;for(const r of v.items){rule(r,q.org);if(previous&&r.id<=previous)fail();previous=r.id;}return v;
 }
 if(q.mode==='detail'){
  if(!exact(v,[...common,'read_only','item','events','events_has_more']))fail();scope(v,q.org,user,'automation_recurrences');rule(v.item,q.org);
  if(v.read_only!==true||v.item.id!==q.id||!Array.isArray(v.events)||v.events.length!==Number(BigInt(v.item.version)>50n?50n:BigInt(v.item.version))||v.events_has_more!==(BigInt(v.item.version)>50n))fail();
  const ids=new Set();let previous=BigInt(v.item.version)+1n;
  for(const e of v.events){
   if(!exact(e,['id','org_id','recurrence_id','version','actor_id','recorded_at','snapshot'])||!uuid(e.id)||ids.has(e.id)||e.org_id!==q.org||e.recurrence_id!==q.id||!uuid(e.actor_id)||!version(e.version)||BigInt(e.version)!==previous-1n)fail();ids.add(e.id);previous=BigInt(e.version);rule(e.snapshot,q.org,false);
   if(e.snapshot.id!==q.id||e.snapshot.version!==e.version||e.snapshot.last_actor_id!==e.actor_id||stamp(e.recorded_at)!==stamp(e.snapshot.updated_at))fail();
   for(const k of base.filter(k=>!['version','status','last_actor_id','updated_at'].includes(k))){if(k==='created_at'?stamp(e.snapshot[k])!==stamp(v.item[k]):e.snapshot[k]!==v.item[k])fail();}
  }if(!sameRule(v.events[0].snapshot,v.item))fail();return v;
 }
 if(!exact(v,[...common,'projection_only','requires_revalidation','resolution_basis','from','until','days','limit','item','rule_authorized_and_current','count','has_more','gap_dates_checked','slots']))fail();scope(v,q.org,user,'automation_recurrence_projection');rule(v.item,q.org);
 if(v.item.id!==q.id||v.projection_only!==true||v.requires_revalidation!==true||v.resolution_basis!=='server_tzdata'||v.from!==q.from||v.days!==q.days||v.limit!==q.limit||!utc(v.until)||stamp(v.until)-stamp(v.from)!==BigInt(q.days)*86400000000n||v.rule_authorized_and_current!==(v.item.status==='active'&&v.item.creator_active&&v.item.source_versions_current)||!number(v.count,0,q.days+2)||v.has_more!==(v.count>q.limit)||!number(v.gap_dates_checked,0,q.days+4)||!Array.isArray(v.slots)||v.slots.length!==Math.min(v.count,q.limit))fail();
 let date=null,due=null;for(const s of v.slots){
  if(!exact(s,['local_date','local_time','due_at','expires_at'])||!day(s.local_date)||s.local_time!==v.item.local_time||s.local_date<v.item.starts_on||s.local_date>v.item.ends_on||date&&s.local_date<=date||!utc(s.due_at)||!utc(s.expires_at)||stamp(s.due_at)<stamp(v.from)||stamp(s.due_at)>=stamp(v.until)||due!==null&&stamp(s.due_at)<=due||stamp(s.expires_at)-stamp(s.due_at)!==BigInt(v.item.window_minutes)*60000000n)fail();
  const local=stamp(s.local_date+'T'+s.local_time+'Z'),offset=stamp(s.due_at)-local;if(offset < -86400000000n||offset>86400000000n||v.item.cadence==='weekly'&&((new Date(s.local_date+'T00:00:00Z').getUTCDay()||7)!==v.item.iso_weekday))fail();date=s.local_date;due=stamp(s.due_at);
 }return v;
 }catch{throw Error('invalid_source');}}

export function recurrenceCommand(c){
 if(!c||typeof c!=='object'||Array.isArray(c))fail();
 if(c.action==='create'){
  const keys=['action','template_job_id','cadence','iso_weekday','time_zone','local_time','starts_on','ends_on','window_minutes','dst_policy','missed_policy'];
  if(!exact(c,keys)||!uuid(c.template_job_id)||!['daily','weekly'].includes(c.cadence)||c.cadence==='daily'&&c.iso_weekday!==null||c.cadence==='weekly'&&!number(c.iso_weekday,1,7)||typeof c.time_zone!=='string'||c.time_zone.length>100||! /^(UTC|[^\s]+\/[^\s]+)$/.test(c.time_zone)||c.time_zone.startsWith('posix/')||c.time_zone.startsWith('right/')||!time(c.local_time)||!day(c.starts_on)||!day(c.ends_on)||c.ends_on<c.starts_on||Date.parse(c.ends_on)-Date.parse(c.starts_on)>366*86400000||!number(c.window_minutes,1,1440)||c.dst_policy!=='skip_gap_once_earlier'||c.missed_policy!=='skip')fail();
  return Object.fromEntries(keys.map(k=>[k,k==='template_job_id'?c[k].toLowerCase():c[k]]));
 }
 if(!['activate','pause','retire'].includes(c.action)||!exact(c,['action','recurrence_id','expected_version'])||!uuid(c.recurrence_id)||!version(c.expected_version)||BigInt(c.expected_version)===9223372036854775807n)fail();
 return {action:c.action,recurrence_id:c.recurrence_id.toLowerCase(),expected_version:c.expected_version};
}
export function recurrenceBody(v){if(!exact(v,['org_id','operation_id','command'])||!uuid(v.org_id)||!uuid(v.operation_id))fail();return {org:v.org_id.toLowerCase(),operation:v.operation_id.toLowerCase(),command:recurrenceCommand(v.command)};}
export function recurrenceReceipt(v,org,user,{operation,command}={}){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','operation_id','execution_enabled','historical_receipt','command','recurrence'])||v.schema_version!==1||v.kind!=='automation_recurrence_receipt'||v.org_id!==org||v.user_id!==user||!uuid(v.operation_id)||operation&&v.operation_id!==operation||v.execution_enabled!==false||v.historical_receipt!==true)fail();
 const c=recurrenceCommand(v.command),r=rule(v.recurrence,org);
 if(JSON.stringify(c)!==JSON.stringify(Object.fromEntries(Object.keys(c).map(k=>[k,v.command[k]])))||command&&JSON.stringify(c)!==JSON.stringify(recurrenceCommand(command))||r.last_actor_id!==user)fail();
 if(c.action==='create'){
  if(r.operation_id!==v.operation_id||r.created_by!==user||r.status!=='paused'||r.version!=='1'||stamp(r.created_at)!==stamp(r.updated_at)||Object.keys(c).some(k=>k!=='action'&&r[k]!==c[k]))fail();
 }else if(r.id!==c.recurrence_id||BigInt(r.version)!==BigInt(c.expected_version)+1n||r.status!==({activate:'active',pause:'paused',retire:'retired'})[c.action])fail();
 return v;
 }catch{throw Error('invalid_source');}}
