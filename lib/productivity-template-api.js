import {sharedProductivityDefinition} from './productivity-shared-template.js';
import {instant} from './automation-primitives.js';
const fail=()=>{throw Error('invalid_request');};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
const version=(v,zero=false)=>typeof v==='string'&&(zero?/^(0|[1-9][0-9]{0,17})$/:/^[1-9][0-9]{0,17}$/).test(v);
const text=(v,max)=>{if(typeof v!=='string')fail();const s=v.trim().normalize('NFC');if(!s||[...s].length>max||/[\p{Cc}\p{Cs}]/u.test(s))fail();return s;};
export function productivityTemplateBody(b){
 if(!exact(b,['org_id','operation_id','command'])||!id(b.org_id)||!id(b.operation_id))fail();const c=b.command,retire=c?.action==='retire';
 if(!exact(c,retire?['action','template_id','expected_version','reason']:['action','template_id','expected_version','name','reason','definition'])||!['create','update','retire'].includes(c.action)||!id(c.template_id)||!version(c.expected_version,true)||(c.action==='create')!==(c.expected_version==='0'))fail();
 return {org:b.org_id,operation:b.operation_id,command:{action:c.action,template_id:c.template_id,expected_version:c.expected_version,...(!retire?{name:text(c.name,80),definition:sharedProductivityDefinition(c.definition,b.org_id)}:{}),reason:text(c.reason,1000)}};
}
export function productivityTemplateQuery(q){
 if(!q||Object.keys(q).some(k=>!['route','org_id','mode','id','after','before_version'].includes(k))||q.route!==undefined&&q.route!=='productivity-templates'||!id(q.org_id)||Object.values(q).some(v=>typeof v!=='string'))fail();
 const mode=q.mode??'list';if(!['list','detail','operation'].includes(mode)||mode==='list'&&(q.id!==undefined||q.before_version!==undefined)||mode!=='list'&&(!id(q.id)||q.after!==undefined)||mode==='operation'&&q.before_version!==undefined||q.after!==undefined&&!id(q.after)||q.before_version!==undefined&&!version(q.before_version))fail();
 return {org:q.org_id,mode,id:q.id??null,after:q.after??null,before:q.before_version??null};
}
function row(v,org){
 if(!exact(v,['id','org_id','template_id','version','previous_version_id','operation_id','actor_id','status','name','reason','definition','definition_sha256','received_at'])||v.org_id!==org||!['id','org_id','template_id','operation_id','actor_id'].every(k=>id(v[k]))||!version(v.version)||!['active','retired'].includes(v.status)||(v.version==='1'?v.previous_version_id!==null:!id(v.previous_version_id))||text(v.name,80)!==v.name||text(v.reason,1000)!==v.reason||! /^[a-f0-9]{64}$/.test(v.definition_sha256)||instant(v.received_at).text!==v.received_at)fail();
 const definition=sharedProductivityDefinition(v.definition,org);return {...v,definition};
}
export function productivityTemplateResponse(value,q,user,write=false){try{
 if(write||q.mode==='operation'){
  if(!exact(value,['schema_version','kind','org_id','actor_id','version'])||value.schema_version!==1||value.kind!=='productivity_shared_template_receipt'||value.org_id!==q.org||value.actor_id!==user)fail();const v=row(value.version,q.org);
  if(v.actor_id!==user||v.operation_id!==(write?q.operation:q.id))fail();
  if(write){const c=q.command;if(v.template_id!==c.template_id||BigInt(v.version)!==BigInt(c.expected_version)+1n||v.reason!==c.reason||v.status!==(c.action==='retire'?'retired':'active')||c.action!=='retire'&&(v.name!==c.name||JSON.stringify(v.definition)!==JSON.stringify(c.definition)))fail();}
  return {...value,version:v};
 }
 if(!exact(value,['schema_version','kind','org_id','actor_id','mode','template_id','items','has_more','next_after','next_before_version'])||value.schema_version!==1||value.kind!=='productivity_shared_templates'||value.org_id!==q.org||value.actor_id!==user||value.mode!==q.mode||value.template_id!==q.id||!Array.isArray(value.items)||value.items.length>25||typeof value.has_more!=='boolean'||value.has_more&&value.items.length!==25)fail();
 let prior=q.mode==='list'?q.after:q.before;const seen=new Set();const items=value.items.map(x=>{if(!exact(x,['version','orders_available','usable'])||typeof x.orders_available!=='boolean'||typeof x.usable!=='boolean')fail();const v=row(x.version,q.org);if(seen.has(v.id)||x.usable&&(!x.orders_available||v.status!=='active'))fail();seen.add(v.id);
  if(q.mode==='list'){if(prior&&v.template_id<=prior||x.usable!==(x.orders_available&&v.status==='active'))fail();prior=v.template_id;}
  else {if(v.template_id!==q.id||prior&&BigInt(v.version)>=BigInt(prior)||(q.before!==null||value.items.indexOf(x)>0)&&x.usable)fail();prior=v.version;}return {...x,version:v};});
 if(value.next_after!==(value.has_more&&q.mode==='list'?items.at(-1).version.template_id:null)||value.next_before_version!==(value.has_more&&q.mode==='detail'?items.at(-1).version.version:null))fail();return {...value,items};
}catch{throw Error('invalid_response');}}
