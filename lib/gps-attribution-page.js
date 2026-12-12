import {instant,uuid} from './automation-primitives.js';
import {validateGpsObservedAttribution} from './gps-observed-attribution.js';
export const attributionStates=['resolved','ambiguous','unmatched','unknown','excluded'];
const fail=()=>{throw Error('coverage_incomplete');};
const bad=()=>{throw Error('invalid_attribution_query');};
export const exactGpsPage=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function gpsPageInstant(v){
 if(typeof v!=='string'||!/(Z|\+00:00)$/.test(v))fail();
 try{return instant(v).micro;}catch{fail();}
}
const canonical=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v&&!v.startsWith('0000');
export function gpsAttributionPageQuery(q,now=Date.now()){
 if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).some(k=>!['route','org_id','mode','from','to','user','accuracy','limit','cursor'].includes(k))||Object.values(q).some(v=>typeof v!=='string')||q.route!==undefined&&q.route!=='coverage'||q.mode!=='attribution_page'||!uuid(q.org_id)||!uuid(q.user)||!canonical(q.from)||!canonical(q.to)||Date.parse(q.to)>now||Date.parse(q.from)>=Date.parse(q.to)||Date.parse(q.to)-Date.parse(q.from)>86400000||q.accuracy!==undefined&&(!/^[1-9][0-9]{0,3}$/.test(q.accuracy)||Number(q.accuracy)>1000)||q.limit!==undefined&&!/^([1-9]|10)$/.test(q.limit)||q.cursor!==undefined&&(q.cursor.length>4096||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(q.cursor)))bad();
 return {org:q.org_id.toLowerCase(),user:q.user.toLowerCase(),from:q.from,to:q.to,maxAccuracy:Number(q.accuracy??50),limit:Number(q.limit??10),cursor:q.cursor??null};
}
export function validateGpsAttributionPage(v,q,cursor=null,now=Date.now()){try{
 const keys=['schema_version','policy_version','kind','org_id','user_id','from_at','to_at','received_before','snapshot_at','time_basis','consistency','max_accuracy_m','limit','items','page_counts','has_more','next'];
 if(!exactGpsPage(v,keys)||v.schema_version!==1||v.policy_version!==1||v.kind!=='gps_attribution_page'||v.org_id!==q.org||v.user_id!==q.user||v.max_accuracy_m!==q.maxAccuracy||v.limit!==q.limit||v.time_basis!=='declared_recorded_at_unverified'||v.consistency!=='statement_snapshot_only')fail();
 const from=gpsPageInstant(q.from),to=gpsPageInstant(q.to),at=gpsPageInstant(v.snapshot_at),cutoff=gpsPageInstant(v.received_before);
 if(gpsPageInstant(v.from_at)!==from||gpsPageInstant(v.to_at)!==to||to>cutoff||cutoff>at||at>BigInt(now+5000)*1000n||cursor&&v.received_before!==cursor.cutoff||!cursor&&cutoff!==at||!Array.isArray(v.items)||v.items.length>q.limit||typeof v.has_more!=='boolean'||v.has_more&&v.items.length!==q.limit||!exactGpsPage(v.page_counts,attributionStates))fail();
 const counts=Object.fromEntries(attributionStates.map(k=>[k,0])),ids=new Set();let previous=cursor?{at:gpsPageInstant(cursor.before_at),id:cursor.before_id}:null;
 for(const d of v.items){
  const p=d?.position;if(!p||!uuid(p.id)||p.id!==p.id.toLowerCase()||ids.has(p.id)||p.user_id!==q.user)fail();
  validateGpsObservedAttribution(d,{org:q.org,position:p.id,maxAccuracy:q.maxAccuracy});
  const recorded=gpsPageInstant(p.recorded_at),received=gpsPageInstant(p.received_at);
  if(gpsPageInstant(d.snapshot_at)!==at||recorded<from||recorded>=to||received>cutoff||previous&&(recorded>previous.at||recorded===previous.at&&p.id>=previous.id))fail();
  ids.add(p.id);counts[d.state]++;previous={at:recorded,id:p.id};
 }
 for(const k of attributionStates)if(!Number.isSafeInteger(v.page_counts[k])||v.page_counts[k]!==counts[k])fail();
 if(v.has_more){const last=v.items.at(-1);if(!exactGpsPage(v.next,['before_at','before_id'])||v.next.before_at!==last.position.recorded_at||v.next.before_id!==last.position.id)fail();}
 else if(v.next!==null)fail();
 return v;
 }catch{fail();}}
export function validateGpsAttributionHttpPage(value,q,cursor=null,now=Date.now()){
 if(!value||!Object.hasOwn(value,'next_cursor'))fail();
 const {next_cursor,...page}=value;
 validateGpsAttributionPage(page,q,cursor,now);
 if(page.has_more?(typeof next_cursor!=='string'||next_cursor.length>4096||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(next_cursor)):next_cursor!==null)fail();
 return value;
}
