import {uuid,instant} from './automation-primitives.js';
const groups=['order','person','crew','activity','geofence'],formats=['csv','xlsx'],languages=['es','en','fr'];
const fail=()=>{throw Error('invalid_request');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s),utc=s=>typeof s==='string'&&instant(s).text===s;
const equal=(a,b)=>a===b||a!==null&&b!==null&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
export function automationRequest(r){
 if(!exact(r,['schema_version','format','group_by','language','time_zone','from','to','orders'])||r.schema_version!==1||!formats.includes(r.format)||!groups.includes(r.group_by)||!languages.includes(r.language)||typeof r.time_zone!=='string'||r.time_zone.length<1||r.time_zone.length>128||(r.from===null)!==(r.to===null)||!Array.isArray(r.orders)||r.orders.length<1||r.orders.length>50)fail();
 let from=null,to=null;if(r.from!==null){const a=instant(r.from),b=instant(r.to);if(a.micro>=b.micro)fail();from=a.text;to=b.text;}
 const ids=new Set(),orders=r.orders.map(o=>{if(!exact(o,['id','version'])||!uuid(o.id)||typeof o.version!=='string'||!/^[1-9]\d{0,18}$/.test(o.version)||BigInt(o.version)>9223372036854775807n||ids.has(o.id.toLowerCase()))fail();ids.add(o.id.toLowerCase());return {id:o.id.toLowerCase(),version:o.version};}).sort((a,b)=>a.id<b.id?-1:1);
 return {...r,from,to,orders};
}
function summary(j,org){if(!uuid(j.id)||j.org_id!==org||!uuid(j.operation_id)||!uuid(j.requested_by)||j.kind!=='productivity_export'||j.status!=='requested'||!utc(j.requested_at)||!hash(j.request_sha256))fail();}
export function validateDocument(v,org,user,{operation=null,id=null,request=null,write=false}={}){
 try{
  if(!exact(v,['schema_version','kind','org_id','user_id','execution_enabled','job','orders','events'])||v.schema_version!==1||v.kind!=='automation_request'||v.org_id!==org||v.user_id!==user||v.execution_enabled!==false||!exact(v.job,['id','org_id','operation_id','requested_by','kind','status','request','request_sha256','requested_at']))fail();const j=v.job;summary(j,org);
  const canonical=automationRequest(j.request);if(!equal(canonical,j.request)||write&&j.requested_by!==user||operation&&j.operation_id!==operation||id&&j.id!==id||request&&!equal(request,canonical)||!Array.isArray(v.orders)||v.orders.length!==canonical.orders.length||!Array.isArray(v.events)||v.events.length!==1)fail();
  for(let i=0;i<v.orders.length;i++){const a=v.orders[i],b=canonical.orders[i];if(!exact(a,['work_order_id','expected_version'])||a.work_order_id!==b.id||a.expected_version!==b.version)fail();}
  const e=v.events[0];if(!exact(e,['id','version','type','actor_id','recorded_at','request_sha256'])||!uuid(e.id)||e.version!==1||e.type!=='requested'||e.actor_id!==j.requested_by||e.recorded_at!==j.requested_at||e.request_sha256!==j.request_sha256)fail();return v;
 }catch{throw Error('invalid_source');}
}
