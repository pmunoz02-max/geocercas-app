import {nodeTypes,Buffer} from './reconciliationPlatform.js';

// Historical structural validation only. No database, clock, normalization or transport.
const own = (o,k) => Object.hasOwn(o,k);
const deviceActions = new Set(['start','pause','resume','finish','record_progress']);
const fields = {
 configure:['enabled','timezone'],
 create_unit:['id','code','label','symbol','dimension','decimal_places'],
 save_order:['id','expected_version','activity_id','geofence_id','planning_item_id','unit_id','title','notes','target_quantity','priority','scheduled_start','scheduled_end'],
 set_participant:['id','expected_version','participant_id','personal_id','assignment_id','active'],
 publish:['id','expected_version'],cancel:['id','expected_version'],archive:['id','expected_version'],
 save_crew:['id','expected_version','name','active'],set_crew_member:['id','expected_version','personal_id','active'],bind_participant_crew:['id','crew_id','expected_version'],
 start:['id','work_order_id','participant_id'],pause:['id','work_order_id','expected_version'],resume:['id','work_order_id','expected_version'],finish:['id','work_order_id','expected_version'],
 record_progress:['id','work_order_id','session_id','expected_version','quantity','note'],
 review_progress:['id','work_order_id','expected_version','status','approved_quantity','review_note'],
 attach_photo:['id','progress_id','sha256','mime_type','byte_size','attached_at','location'],
};
export const HISTORICAL_OPERATIONS_ACTIONS = Object.freeze(Object.keys(fields));
const crew = new Set(['save_crew','set_crew_member','bind_participant_crew']);
const execution = new Set([...deviceActions,'review_progress']);
export function historicalUuid(value) {
 if(typeof value!=='string')return false;
 // PostgreSQL uuid_in: braces optional, a hyphen may follow any group of four hex digits.
 const text=value.startsWith('{')&&value.endsWith('}')?value.slice(1,-1):value;
 return /^(?:[0-9a-f]{4}-?){7}[0-9a-f]{4}$/i.test(text);
}
const object = v => v!==null && typeof v==='object' && !nodeTypes.isProxy(v) && !Array.isArray(v) && [null,Object.prototype].includes(Object.getPrototypeOf(v));
const pgTrim = s => {let start=0,end=s.length;while(start<end&&s.charCodeAt(start)===32)start++;while(end>start&&s.charCodeAt(end-1)===32)end--;return s.slice(start,end);};
const length = s => {let count=0;for(const _character of s)count++;return count;};
const bytes = s => Buffer.byteLength(s,'utf8');
const defaultNumber = v => typeof v==='number'?String(v):null;
function decimal(text) {
 if(typeof text!=='string'||text.length>200000)return null;
 const m=/^(-?)(0|[1-9][0-9]*)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/.exec(text);
 if(!m)return null;
 // PostgreSQL bounds the exponent parser independently of the resulting value.
 // Compare the bounded exponent as an integer, never a historical value as Number.
 const exponentText=m[4]||'0';
 const exponentDigits=exponentText.replace(/^[+-]/,'').replace(/^0+/,'')||'0';
 if(exponentDigits.length>10)return null;
 const magnitude=BigInt(exponentDigits);
 if(magnitude>1073741823n)return null;
 const exponent=exponentText.startsWith('-')?-magnitude:magnitude;
 const rawScale=BigInt(m[3]?.length||0)-exponent;
 const displayScale=rawScale>0n?rawScale:0n;
 if(displayScale>16383n)return null;
 const coefficient=(m[2]+(m[3]||'')).replace(/^0+/,'');
 if(!coefficient){
  // Zero has no integral magnitude, even with a very large positive exponent.
  // Retain its display scale; do not allocate exponent-sized strings or powers.
  const scale=Number(displayScale); // bounded metadata only, not the numeric value
  return {text,digits:'0',scale,effectiveScale:0,sign:0,integerDigits:1,renderedLength:scale?2+scale:1};
 }
 const integralDigits=BigInt(coefficient.length)-rawScale;
 if(integralDigits>131072n)return null;
 // One backward scan, bounded by the existing 200000-character lexeme cap.
 // An interior zero run ending in a nonzero digit cannot cause regex backtracking.
 let significantEnd=coefficient.length;
 while(significantEnd>0&&coefficient.charCodeAt(significantEnd-1)===48)significantEnd--;
 const digits=significantEnd===coefficient.length?coefficient:coefficient.slice(0,significantEnd);
 const effectiveScale=rawScale-BigInt(coefficient.length-digits.length);
 const renderedLength=(m[1]?1n:0n)+(integralDigits>0n?integralDigits:1n)+(displayScale?1n+displayScale:0n);
 // All conversions below are small, proven-bounded counts, never the payload number.
 return {text,digits,scale:Number(displayScale),effectiveScale:Number(effectiveScale),sign:m[1]?-1:1,integerDigits:Number(integralDigits),renderedLength:Number(renderedLength)};
}
function integerValue(n) {
 if(!n || n.scale>0)return null; // SQL ->> text casts do not accept a decimal point.
 if(n.sign===0)return 0n;
 // Every target is at most bigint: reject by width before constructing a power.
 if(n.integerDigits>19)return null;
 return BigInt(n.digits) * BigInt(n.sign) * (10n ** BigInt(-n.effectiveScale));
}

// numberText is a trusted integration seam for a future lossless numeric scalar.
// It must return its ORIGINAL JSON numeric lexeme or null for a non-number.
// This module never parses a JSON document or serializes/rebuilds its payload.
export const HISTORICAL_VALIDATION_LIMITS=Object.freeze({depth:64,nodes:65536,keysPerContainer:65536,work:262144,stringUnits:524288,jsonbBytes:262144});
export function validateHistoricalReconciliation(request, options) {
 let numberText=defaultNumber;
 const issues=[],deferred=new Set();let family=null;
 const bad=(path,code)=>{if(issues.length<100)issues.push({path,code});};
 const entries=new WeakMap(),active=new WeakSet();
 const budget={nodes:0,work:0,stringUnits:0,jsonbBytes:0};
 const stop={};
 const reject=(path,code)=>{bad(path,code);throw stop;};
 const charge=(key,amount,path,code)=>{
  budget[key]+=amount;
  if(budget[key]>HISTORICAL_VALIDATION_LIMITS[key])reject(path,code);
 };
 const scanString=(value,path)=>{
  // Reject by cheap length before regex/escaping can allocate proportional output.
  charge('stringUnits',value.length,path,'json_string_budget');
  charge('work',value.length,path,'json_work_budget');
  if(value.includes('\0')||/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(value))reject(path,'invalid_json_string');
  return bytes(JSON.stringify(value));
 };
 const number=(v,path)=>{
  if(v!==null&&typeof v==='object'&&entries.get(v)?.numeric)return entries.get(v).numeric;
  const text=numberText(v);
  if(text===null)return null;
  if(typeof text==='string'){
   charge('stringUnits',text.length,path,'json_string_budget');
   charge('work',text.length,path,'json_work_budget');
  }
  if(typeof v==='number'&&(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v))))reject(path,'numeric_precision_unverifiable');
  const n=decimal(text);if(!n)reject(path,'invalid_numeric');
  if(numberText===defaultNumber)deferred.add('original_numeric_lexemes');
  return n;
 };
 function inspect(v,path,depth=0){
  if(depth>HISTORICAL_VALIDATION_LIMITS.depth)reject(path,'json_depth');
  charge('nodes',1,path,'json_node_budget');charge('work',1,path,'json_work_budget');
  const finish=(size)=>{charge('jsonbBytes',size,path,'json_size_budget');return {size,height:0};};
  if(v===null)return finish(4);
  if(typeof v==='boolean')return finish(v?4:5);
  if(typeof v==='string')return finish(scanString(v,path));
  if(typeof v==='number')return finish(number(v,path).renderedLength);
  if((typeof v!=='object'&&typeof v!=='function')||nodeTypes.isProxy(v))reject(path,'invalid_json_value');
  if(typeof v==='function')reject(path,'invalid_json_value');
  if(active.has(v))reject(path,'cyclic_json');
  const cached=entries.get(v);
  if(cached){
   if(depth+cached.height>HISTORICAL_VALIDATION_LIMITS.depth)reject(path,'json_depth');
   // Charge the rendered size of repeated references without re-expanding them.
   charge('jsonbBytes',cached.size,path,'json_size_budget');return cached;
  }
  const array=Array.isArray(v),prototype=Object.getPrototypeOf(v);
  if(![null,array?Array.prototype:Object.prototype].includes(prototype))reject(path,'invalid_json_value');
  if(array){
   const descriptor=Object.getOwnPropertyDescriptor(v,'length');
   if(!descriptor||!('value' in descriptor)||descriptor.value>HISTORICAL_VALIDATION_LIMITS.keysPerContainer)reject(path,'json_container_budget');
  }
  // Proxy is rejected before reflection. Ordinary reflection cannot invoke getters.
  const keys=Reflect.ownKeys(v);
  if(keys.length>HISTORICAL_VALIDATION_LIMITS.keysPerContainer+(array?1:0))reject(path,'json_container_budget');
  const descriptors=new Map();
  for(const key of keys){
   charge('work',1,path,'json_work_budget');
   if(typeof key==='string'){
    if(array&&key!=='length'&&key.length>10)reject(path,'invalid_array_property');
    if(!array)charge('work',key.length,path,'json_work_budget');
   }
   const descriptor=Object.getOwnPropertyDescriptor(v,key);
   if(!descriptor||!('value' in descriptor))reject(path,'accessor_not_allowed');
   descriptors.set(key,descriptor);
  }
  // Trusted lossless scalars are opaque, not JSON objects. Descriptors are still
  // checked for accessors before the adapter can read the original scalar.
  const n=number(v,path);
  if(n){const entry={size:n.renderedLength,height:0,numeric:n};entries.set(v,entry);return finish(entry.size);}
  const view=Object.create(null),dataKeys=[];
  let arrayLength=0;
  if(array)arrayLength=descriptors.get('length').value;
  for(const [key,descriptor] of descriptors){
   if(array&&key==='length')continue;
   if(typeof key!=='string'||!descriptor.enumerable)reject(path,'invalid_json_property');
   if(array&&(!/^(0|[1-9][0-9]*)$/.test(key)||Number(key)>=arrayLength))reject(path,'invalid_array_property');
   view[key]=descriptor.value;dataKeys.push(key);
  }
  if(array&&dataKeys.length!==arrayLength)reject(path,'sparse_array');
  active.add(v);let size=2,height=0;
  charge('jsonbBytes',2,path,'json_size_budget');
  for(let i=0;i<dataKeys.length;i++){
   const key=dataKeys[i];
   if(i){size+=2;charge('jsonbBytes',2,path,'json_size_budget');}
   if(!array){const keySize=scanString(key,path)+2;size+=keySize;charge('jsonbBytes',keySize,path,'json_size_budget');}
   const child=inspect(view[key],path+'.*',depth+1);size+=child.size;height=Math.max(height,child.height+1);
  }
  active.delete(v);
  const entry={view,keys:dataKeys,size,height,array};entries.set(v,entry);return entry;
 }
 try {
  if(options!==undefined){
   if(!object(options))reject('options','invalid_options');
   const descriptors=Object.getOwnPropertyDescriptors(options);
   if(Object.values(descriptors).some(d=>!('value' in d)))reject('options','accessor_not_allowed');
   if(own(descriptors,'numberText')){
    if(typeof descriptors.numberText.value!=='function'||nodeTypes.isProxy(descriptors.numberText.value))reject('options','invalid_options');
    numberText=descriptors.numberText.value;
   }
  }
  if(!object(request))return {ok:false,issues:[{path:'request',code:'object_required'}],deferred:[],family};
  const root=inspect(request,'request');
  // Only descriptor-derived own values are used for schema reads. These views
  // are validation metadata, never a replacement payload for sending or hashing.
  request=root.view;
  if(!request)reject('request','object_required');
  if(Object.keys(request).some(k=>!['org_id','operation_id','action','data'].includes(k)))bad('request','unknown_field');
  for(const k of ['org_id','operation_id'])if(!historicalUuid(request[k]))bad(k,'uuid_required');
  const action=request.action,originalData=request.data;
  if(typeof action!=='string'||!own(fields,action)){bad('action','unknown_action');return {ok:false,issues,deferred:[...deferred],family};}
  const baseFamily=crew.has(action)?'W':execution.has(action)?'E':action==='attach_photo'?'P':'C';
  family=baseFamily;
  const dataEntry=originalData!==null&&typeof originalData==='object'?entries.get(originalData):null;
  if(!dataEntry?.view||dataEntry.array){bad('data','object_required');return {ok:false,issues,deferred:[...deferred],family};}
  const data=dataEntry.view;
  if(own(data,'captured_at')&&deviceActions.has(action))family='D';
  const allowed=new Set(fields[action]);if(deviceActions.has(action))allowed.add('captured_at');
  if(dataEntry.keys.some(k=>!allowed.has(k)))bad('data','unknown_field');
  if(dataEntry.size>(baseFamily==='W'?10000:60000))bad('data','payload_too_large');
  if(issues.length)return {ok:false,issues,deferred:[...deferred],family};
  const uuid=(k,{optional=false,nullable=false}={})=>{
   if(!own(data,k)&&optional)return;
   if(data[k]===null&&nullable)return;
   if(!historicalUuid(data[k]))bad('data.'+k,'uuid_required');
  };
  const text=(k,{optional=false,nullable=false,min=0,max=Infinity,trim=false}={})=>{
   if(!own(data,k)&&optional)return;
   if(data[k]===null&&nullable)return;
   if(typeof data[k]!=='string'){bad('data.'+k,'string_required');return;}
   const count=length(trim?pgTrim(data[k]):data[k]);if(count<min||count>max)bad('data.'+k,'text_length');
  };
  const bool=k=>{if(typeof data[k]!=='boolean')bad('data.'+k,'boolean_required');};
  const enumeration=(k,list,optional=false)=>{if(optional&&!own(data,k))return;if(!list.includes(data[k]))bad('data.'+k,'invalid_enum');};
  const integer=(k,{optional=false,nullable=false,min=1n,max=9223372036854775807n,coerce=false}={})=>{
   if(!own(data,k)&&optional)return;
   if(data[k]===null&&nullable)return;
   let value;
   if(coerce&&typeof data[k]==='string'&&/^[\t\n\r\f\v ]*[+-]?[0-9]+[\t\n\r\f\v ]*$/.test(data[k])){
    const trimmed=data[k].trim(),negative=trimmed.startsWith('-');
    const digits=trimmed.replace(/^[+-]/,'').replace(/^0+/,'')||'0';
    value=digits.length>19?null:BigInt((negative?'-':'')+digits);
   }
   else value=integerValue(number(data[k],'data.'+k));
   if(value===null||value===undefined||value<min||value>max)bad('data.'+k,'invalid_integer');
  };
  const quantity=(k,zero=false)=>{
   const n=number(data[k],'data.'+k);
   if(!n || n.sign<0 || (!zero&&n.sign===0) || (n.sign!==0&&(n.integerDigits>14||n.effectiveScale>6)))bad('data.'+k,'invalid_quantity');
   else deferred.add('historical_unit_precision');
   return n;
  };
  const temporal=(k,{optional=false,nullable=false}={})=>{
   text(k,{optional,nullable,min:1});
   if(typeof data[k]==='string')deferred.add('historical_temporal_evidence');
   // Do not parse relative/DateStyle/zone-dependent text against today's clock.
  };
  if(action!=='configure')uuid('id');
  if(action==='configure'){bool('enabled');text('timezone',{min:1,max:100});deferred.add('postgres_timezone_catalog');}
  if(action==='create_unit'){
   text('code');if(typeof data.code==='string'&&!/^[a-z][a-z0-9_]{0,39}$/.test(data.code))bad('data.code','invalid_code');
   text('label',{trim:true,min:1,max:80});text('symbol',{trim:true,min:1,max:20});
   enumeration('dimension',['count','length','area','mass','time','custom']);integer('decimal_places',{min:0n,max:6n});
  }
  if(action==='save_order'){
   integer('expected_version',{optional:true,nullable:true,coerce:true});uuid('activity_id');uuid('unit_id');
   for(const k of ['geofence_id','planning_item_id'])uuid(k,{optional:true,nullable:true});
   text('title',{min:1,max:160,trim:true});text('notes',{optional:true,max:4000});quantity('target_quantity');
   enumeration('priority',['low','normal','high','urgent'],true);
   for(const k of ['scheduled_start','scheduled_end'])temporal(k,{optional:true,nullable:true});
   deferred.add('historical_order_context');
  }
  if(['set_participant','publish','cancel','archive'].includes(action))integer('expected_version',{coerce:true});
  if(action==='set_participant'){
   uuid('participant_id');uuid('personal_id');uuid('assignment_id',{optional:true,nullable:true});bool('active');
   deferred.add(data.active===false?'participant_removal_prerequisites':'participant_addition_prerequisites');
  }
  if(crew.has(action))integer('expected_version',{min:0n});
  if(action==='save_crew'){text('name',{trim:true,min:1,max:120});bool('active');deferred.add('crew_create_or_update_version');}
  if(action==='set_crew_member'){uuid('personal_id');bool('active');deferred.add(data.active===false?'crew_removal_prerequisites':'crew_addition_prerequisites');}
  if(action==='bind_participant_crew'){uuid('crew_id',{nullable:true});deferred.add(data.crew_id===null?'crew_unbinding_prerequisites':'crew_binding_prerequisites');}
  if(execution.has(action)){
   uuid('work_order_id');if(action!=='start')integer('expected_version');
   if(action==='start')uuid('participant_id');
   if(own(data,'captured_at'))temporal('captured_at');
  }
  if(action==='record_progress'){uuid('session_id');quantity('quantity');text('note',{optional:true,max:2000});}
  if(action==='review_progress'){
   enumeration('status',['approved','rejected']);const n=quantity('approved_quantity',true);text('review_note',{optional:true,max:2000});
   if(n&&((data.status==='approved'&&n.sign===0)||(data.status==='rejected'&&n.sign!==0)))bad('data.approved_quantity','review_quantity_mismatch');
   if(data.status==='rejected'&&(typeof data.review_note!=='string'||!pgTrim(data.review_note)))bad('data.review_note','review_note_required');
   deferred.add('historical_declared_quantity_and_partial_review_note');
  }
  if(action==='attach_photo'){
   uuid('progress_id');text('sha256');if(typeof data.sha256==='string'&&!/^[a-f0-9]{64}$/.test(data.sha256))bad('data.sha256','invalid_hash');
   enumeration('mime_type',['image/jpeg','image/png']);integer('byte_size',{min:1n,max:2097152n});temporal('attached_at');
   if(own(data,'location')&&data.location!==null&&(!object(data.location)||entries.get(data.location)?.numeric))bad('data.location','object_required');
   deferred.add('historical_photo_receipt_metadata_and_storage');
  }
 }catch(error){if(error!==stop)bad('request','invalid_value');}
 return {ok:issues.length===0,issues,deferred:[...deferred],family};
}
