import {productivityQuery} from '../../lib/productivity-query';
import {uuid} from '../../lib/automation-primitives';
export const PRODUCTIVITY_PRESET_DB='geofield-productivity-presets-v1';
const fail=code=>{throw Error(code);};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export function presetQuery(query,org){
 const q=productivityQuery({...query,org_id:org});
 if(Object.keys(query).some(k=>!['order_ids','group_by','from','to'].includes(k)))fail('preset_invalid');
 return {order_ids:q.orders.join(','),group_by:q.groupBy,...(q.from!==null?{from:new Date(q.from).toISOString(),to:new Date(q.to).toISOString()}: {})};
}
function scope(org,user){if(!uuid(org)||!uuid(user)||org!==org.toLowerCase()||user!==user.toLowerCase())fail('preset_invalid');}
function record(v,org,user){
 scope(org,user);if(!exact(v,['schema_version','id','org_id','user_id','name','created_at','query'])||v.schema_version!==1||!uuid(v.id)||v.org_id!==org||v.user_id!==user||typeof v.name!=='string'||!v.name.trim()||v.name!==v.name.trim().normalize('NFC')||[...v.name].length>80||/[\u0000-\u001f\u007f]/.test(v.name)||typeof v.created_at!=='string'||!Number.isFinite(Date.parse(v.created_at))||new Date(v.created_at).toISOString()!==v.created_at)fail('preset_invalid');
 const query=presetQuery(v.query,org);if(JSON.stringify(query)!==JSON.stringify(v.query))fail('preset_invalid');return v;
}
export function applyProductivityPreset(preset,{org,user,orders}){
 record(preset,org,user);if(!Array.isArray(orders)||orders.some(o=>o.org_id!==org)||new Set(orders.map(o=>o.id)).size!==orders.length)fail('preset_unavailable');
 const selected=preset.query.order_ids.split(','),allowed=new Set(orders.map(o=>o.id));if(selected.some(id=>!allowed.has(id)))fail('preset_unavailable');
 const local=t=>{const d=new Date(t),pad=n=>String(n).padStart(2,'0');const value=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;if(new Date(value).getTime()!==d.getTime())fail('preset_unavailable');return value;};
 return {selected,group:preset.query.group_by,period:!!preset.query.from,from:preset.query.from?local(preset.query.from):'',to:preset.query.to?local(preset.query.to):''};
}
export function productivityPresetStore(factory=globalThis.indexedDB,name=PRODUCTIVITY_PRESET_DB){
 async function open(){if(!factory)fail('preset_storage');return new Promise((resolve,reject)=>{let settled=false;const r=factory.open(name,1);r.onupgradeneeded=()=>{const s=r.result.createObjectStore('presets',{keyPath:['org_id','user_id','id']});s.createIndex('scope',['org_id','user_id']);s.createIndex('name',['org_id','user_id','name'],{unique:true});};r.onerror=()=>reject(Error('preset_storage'));r.onblocked=()=>{settled=true;reject(Error('preset_storage'));};r.onsuccess=()=>{if(settled)r.result.close();else resolve(r.result);};});}
 async function operation(org,user,write,action){scope(org,user);const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('presets',write?'readwrite':'readonly'),s=tx.objectStore('presets');let value,reason;const abort=code=>{reason=code;tx.abort();};tx.oncomplete=()=>resolve(value);tx.onerror=()=>{};tx.onabort=()=>reject(Error(reason|| (tx.error?.name==='ConstraintError'?'preset_duplicate':'preset_storage')));try{action(s,v=>{value=v;},abort);}catch{abort('preset_invalid');}});}finally{db.close();}}
 return {
 list:(org,user)=>operation(org,user,false,(s,done,abort)=>{const r=s.index('scope').getAll([org,user],21);r.onsuccess=()=>{try{if(r.result.length>20)fail('preset_limit');done(r.result.map(v=>record(v,org,user)).sort((a,b)=>b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id)));}catch{abort('preset_invalid');}};}),
 save:async(org,user,nameValue,query)=>{const value=record({schema_version:1,id:crypto.randomUUID(),org_id:org,user_id:user,name:typeof nameValue==='string'?nameValue.trim().normalize('NFC'):nameValue,created_at:new Date().toISOString(),query:presetQuery(query,org)},org,user);return operation(org,user,true,(s,done,abort)=>{const r=s.index('scope').count([org,user]);r.onsuccess=()=>{if(r.result>=20)return abort('preset_limit');s.add(value);done(value);};});},
 remove:(org,user,id)=>{if(!uuid(id))fail('preset_invalid');return operation(org,user,true,(s,done)=>{s.delete([org,user,id]);done(true);});}
 };
}
