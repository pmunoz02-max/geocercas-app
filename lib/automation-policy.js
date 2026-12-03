import {uuid,instant} from './automation-primitives.js';
import {cycleCommand,cycleReceipt,cycleDetail,cycleSame} from './automation-cycles.js';
const bad=()=>{throw Error('invalid_request');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const policyVersion=v=>typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<9223372036854775807n;
const id=v=>uuid(v)&&v===v.toLowerCase();
const stamp=v=>{if(typeof v!=='string'||!/(Z|\+00:00)$/.test(v))bad();return instant(v).micro;};
export const policyLimits={min_cycle_interval_seconds:[300,3600],max_cycles_per_hour:[1,12],max_candidates_per_cycle:[1,5],max_materializations_per_utc_day:[1,100]};
export function settingsCommand(c){
 if(!c||typeof c!=='object'||Array.isArray(c)||typeof c.reason!=='string'||[...c.reason].length<1||[...c.reason].length>240||c.reason.trim()!==c.reason)bad();
 const keys=['action','reason',...(c.action==='initialize'?[]:['expected_version']),...(c.action==='configure'?['delegated_actor_id','delegation_expires_at',...Object.keys(policyLimits)]:[])];
 if(!['initialize','configure','enable','disable','emergency_stop','clear_emergency'].includes(c.action)||!exact(c,keys)||c.action!=='initialize'&&!policyVersion(c.expected_version))bad();
 if(c.action!=='configure')return c;
 for(const [k,[min,max]] of Object.entries(policyLimits))if(!Number.isInteger(c[k])||c[k]<min||c[k]>max)bad();
 let delegate=null,expiry=null;
 if(c.delegated_actor_id===null){if(c.delegation_expires_at!==null)bad();}
 else{if(!uuid(c.delegated_actor_id)||typeof c.delegation_expires_at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/.test(c.delegation_expires_at))bad();delegate=c.delegated_actor_id.toLowerCase();expiry=instant(c.delegation_expires_at).text;}
 return {...c,delegated_actor_id:delegate,delegation_expires_at:expiry};
}
export function policyBody(v){
 if(!v||!['settings','cycle'].includes(v.mode)||!exact(v,['org_id','operation_id','mode','command',...(v.mode==='cycle'?['settings_version']:[])])||!uuid(v.org_id)||!uuid(v.operation_id)||v.mode==='cycle'&&!policyVersion(v.settings_version))bad();
 return {...v,org_id:v.org_id.toLowerCase(),operation_id:v.operation_id.toLowerCase(),command:v.mode==='settings'?settingsCommand(v.command):cycleCommand(v.command)};
}
export function policyQuery(q){
 if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).some(k=>!['route','org_id','mode','id'].includes(k))||q.route!==undefined&&q.route!=='automation-policy'||!uuid(q.org_id)||!['settings','settings_operation','cycle','cycle_operation'].includes(q.mode)||q.mode==='settings'&&q.id!==undefined||q.mode!=='settings'&&!uuid(q.id))bad();
 return {org_id:q.org_id.toLowerCase(),mode:q.mode,...(q.id?{id:q.id.toLowerCase()}:{})};
}
export function settingsDocument(s,org){
 if(!exact(s,['org_id','version','periodic_enabled','emergency_stop','delegated_actor_id','delegation_expires_at',...Object.keys(policyLimits),'created_by','last_actor_id','change_reason','created_at','updated_at'])||s.org_id!==org||!id(org)||!policyVersion(s.version)||![s.created_by,s.last_actor_id].every(id)||typeof s.periodic_enabled!=='boolean'||typeof s.emergency_stop!=='boolean'||s.periodic_enabled&&s.emergency_stop)bad();
 for(const [k,[min,max]] of Object.entries(policyLimits))if(!Number.isInteger(s[k])||s[k]<min||s[k]>max)bad();
 if(s.delegated_actor_id===null){if(s.delegation_expires_at!==null||s.periodic_enabled)bad();}else{if(!id(s.delegated_actor_id))bad();stamp(s.delegation_expires_at);}
 if(typeof s.change_reason!=='string'||s.change_reason.trim()!==s.change_reason||[...s.change_reason].length<1||[...s.change_reason].length>240||stamp(s.updated_at)<stamp(s.created_at))bad();return s;
}
export function settingsReceipt(v,org,user,{operation,command=null}={}){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','operation_id','historical_receipt','trigger_installed','dispatch_enabled','command','settings'])||v.schema_version!==1||v.kind!=='automation_settings_receipt'||v.org_id!==org||v.user_id!==user||v.operation_id!==operation||!id(operation)||v.historical_receipt!==true||typeof v.trigger_installed!=='boolean'||v.dispatch_enabled!==false)bad();
 const c=settingsCommand(v.command),s=settingsDocument(v.settings,org);if(!cycleSame(c,v.command)||command&&!cycleSame(c,command)||s.last_actor_id!==user||s.change_reason!==c.reason||s.version!==(c.action==='initialize'?'1':(BigInt(c.expected_version)+1n).toString()))bad();
 if(c.action==='initialize'&&(s.periodic_enabled||s.emergency_stop||s.delegated_actor_id!==null||s.created_by!==user)||c.action==='enable'&&!s.periodic_enabled||c.action==='disable'&&s.periodic_enabled||c.action==='emergency_stop'&&(!s.emergency_stop||s.periodic_enabled)||c.action==='clear_emergency'&&(s.emergency_stop||s.periodic_enabled))bad();
 if(c.action==='configure')for(const k of ['delegated_actor_id',...Object.keys(policyLimits)])if(s[k]!==c[k])bad();
 if(c.action==='configure'&&(s.delegation_expires_at===null?c.delegation_expires_at!==null:stamp(s.delegation_expires_at)!==stamp(c.delegation_expires_at)))bad();return v;
 }catch{throw Error('invalid_source');}}
export function settingsDetail(v,org,user){try{
 if(!exact(v,['schema_version','kind','org_id','user_id','states_as_of_query','configured','effective_periodic_enabled','trigger_installed','dispatch_enabled','settings'])||v.schema_version!==1||v.kind!=='automation_settings_detail'||v.org_id!==org||v.user_id!==user||v.states_as_of_query!==true||typeof v.configured!=='boolean'||typeof v.effective_periodic_enabled!=='boolean'||typeof v.trigger_installed!=='boolean'||v.dispatch_enabled!==false)bad();
 if(!v.configured){if(v.settings!==null||v.effective_periodic_enabled)bad();}else{settingsDocument(v.settings,org);if(v.effective_periodic_enabled&&(!v.settings.periodic_enabled||v.settings.emergency_stop))bad();}return v;
 }catch{throw Error('invalid_source');}}
export function delegatedResult(v,org,user,{operation,command=null,version=null,id:cycleId=null}={}){try{
 const detail=!!cycleId,key=detail?'detail':'receipt';if(!exact(v,['schema_version','kind','org_id','user_id','settings_version',key])||v.schema_version!==1||v.kind!==(detail?'automation_delegated_cycle_detail':'automation_delegated_cycle_receipt')||v.org_id!==org||v.user_id!==user||!policyVersion(v.settings_version)||version&&v.settings_version!==version)bad();
 if(detail)cycleDetail(v.detail,org,user,cycleId,v.detail?.selection?.limit);else cycleReceipt(v.receipt,org,user,{operation,command});return v;
 }catch{throw Error('invalid_source');}}
export function policyResult(v,q,user){return q.mode==='settings'?q.operation_id?settingsReceipt(v,q.org_id,user,{operation:q.operation_id,command:q.command}):settingsDetail(v,q.org_id,user):q.mode==='settings_operation'?settingsReceipt(v,q.org_id,user,{operation:q.id}):q.mode==='cycle'&&!q.operation_id?delegatedResult(v,q.org_id,user,{id:q.id}):delegatedResult(v,q.org_id,user,{operation:q.operation_id||q.id,command:q.command,version:q.settings_version});}
export function policyEnvelope(v,q,user){try{if(!exact(v,['schema_version','kind','org_id','user_id','can_configure','result'])||v.schema_version!==1||v.kind!=='automation_policy_http'||v.org_id!==q.org_id||v.user_id!==user||typeof v.can_configure!=='boolean')bad();policyResult(v.result,q,user);return v;}catch{throw Error('invalid_source');}}
