import {historicalJsonValue,historicalNumberText,HistoricalJsonError} from './historicalJson.js';
import {historicalUuid} from './reconciliationValidation.js';
const schemas={"settings":{"org_id":"uuid","enabled":"boolean","timezone":"string","updated_by":"uuid","updated_at":"timestamp"},"unit":{"id":"uuid","org_id":"uuid","code":"string","label":"string","symbol":"string","dimension":"string","decimal_places":"integer","active":"boolean","created_by":"uuid","created_at":"timestamp"},"order":{"id":"uuid","org_id":"uuid","activity_id":"uuid","geofence_id":"uuid?","planning_item_id":"uuid?","unit_id":"uuid","title":"string","notes":"string","target_quantity":"number","priority":"string","status":"string","scheduled_start":"timestamp?","scheduled_end":"timestamp?","version":"positive_integer","created_by":"uuid","created_at":"timestamp","updated_at":"timestamp","archived_at":"timestamp?"},"participant":{"id":"uuid","org_id":"uuid","work_order_id":"uuid","personal_id":"uuid","assignment_id":"uuid?","active":"boolean","created_by":"uuid","created_at":"timestamp"},"crew":{"id":"uuid","org_id":"uuid","name":"string","active":"boolean","version":"positive_integer","created_by":"uuid","created_at":"timestamp","updated_at":"timestamp"},"membership":{"id":"uuid","org_id":"uuid","crew_id":"uuid","personal_id":"uuid","joined_at":"timestamp","left_at":"timestamp?","created_by":"uuid"},"binding":{"org_id":"uuid","participant_id":"uuid","membership_id":"uuid","crew_name_snapshot":"string","bound_by":"uuid","bound_at":"timestamp"},"session":{"id":"uuid","org_id":"uuid","work_order_id":"uuid","participant_id":"uuid","actor_id":"uuid","state":"string","version":"positive_integer","started_at":"timestamp","active_since":"timestamp?","completed_at":"timestamp?","elapsed_seconds":"number","updated_at":"timestamp"},"progress":{"id":"uuid","org_id":"uuid","session_id":"uuid","declared_quantity":"number","note":"string","recorded_at":"timestamp","review_status":"string","approved_quantity":"number?","reviewed_by":"uuid?","reviewed_at":"timestamp?","review_note":"string","version":"positive_integer"},"photo":{"id":"uuid","org_id":"uuid","progress_id":"uuid","actor_id":"uuid","sha256":"string","mime_type":"string","byte_size":"positive_integer","attached_at":"timestamp","received_at":"timestamp","location":"object?","storage_path":"string"}};

const bad=()=>{throw new HistoricalJsonError('invalid_response');};
const check=v=>{if(!v)bad();};
export const canonicalHistoricalUuid=v=>historicalUuid(v)?v.replace(/[{}-]/g,'').toLowerCase():null;
const same=(a,b)=>canonicalHistoricalUuid(a)!==null&&canonicalHistoricalUuid(a)===canonicalHistoricalUuid(b);
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&historicalNumberText(v)===null;
const own=(v,k)=>Object.hasOwn(v,k);
const keys=(v,allowed)=>check(obj(v)&&Object.keys(v).every(k=>allowed.includes(k)));
// Linear, bounded coefficient inspection. Exponents remain metadata; no zero expansion.
function decimal(value,strings=false){
 const raw=historicalNumberText(value)??(strings&&typeof value==='string'?value.trim():null);
 check(typeof raw==='string'&&raw.length<=200000);
 const m=/^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(raw);check(m);
 const expDigits=(m[4]||'0').replace(/^[+-]?0*/,'');check(expDigits.length<=6);
 const exp=expDigits?BigInt((m[4]?.startsWith('-')?'-':'')+expDigits):0n;check(exp>=-200000n&&exp<=200000n);
 let digits=m[2]+(m[3]||''),end=digits.length,start=0;
 while(start<end&&digits[start]==='0')start++;
 if(start===end)return {sign:0,digits:'0',power:0};
 while(end>start&&digits[end-1]==='0')end--;
 return {sign:m[1]==='-'?-1:1,digits:digits.slice(start,end),power:Number(exp)- (m[3]?.length||0)+digits.length-end};
}
function cmp(a,b){
 if(a.sign!==b.sign)return Math.sign(a.sign-b.sign);if(!a.sign)return 0;
 const al=a.digits.length+a.power,bl=b.digits.length+b.power;
 if(al!==bl)return Math.sign(al-bl)*a.sign;
 for(let i=0;i<Math.max(a.digits.length,b.digits.length);i++){const d=(a.digits[i]||'0').charCodeAt(0)-(b.digits[i]||'0').charCodeAt(0);if(d)return Math.sign(d)*a.sign;}
 return 0;
}
const constant=s=>decimal(s,true);
const numEqual=(a,b)=>cmp(decimal(a,true),decimal(b,true))===0;
function integer(v,strings=false){const n=decimal(v,strings);check(n.sign>=0&&n.power>=0&&n.digits.length+n.power<=19);const b=BigInt(n.digits)*10n**BigInt(n.power);check(b<=9223372036854775807n);return b;}
// Offset-bearing persisted timestamps only; no current clock or reader timezone.
function time(v){
 check(typeof v==='string'&&v.length<=64);const m=/^(\d{4,6})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?(Z|([+-])(\d{2})(?::?(\d{2}))?(?::?(\d{2}))?)$/.exec(v);check(m);
 const y=BigInt(m[1]),mo=Number(m[2]),d=Number(m[3]),h=Number(m[4]),mi=Number(m[5]),se=Number(m[6]);
 const leap=y%4n===0n&&(y%100n!==0n||y%400n===0n),days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 check(y>0n&&y<=294276n&&mo>=1&&mo<=12&&d>=1&&d<=days[mo-1]&&h<24&&mi<60&&se<60);
 const oh=Number(m[10]||0),om=Number(m[11]||0),os=Number(m[12]||0);check(oh<=15&&om<60&&os<60);
 const prev=y-1n,ordinal=365n*prev+prev/4n-prev/100n+prev/400n+BigInt(days.slice(0,mo-1).reduce((a,b)=>a+b,0)+d-1);
 return ((ordinal*86400n+BigInt(h*3600+mi*60+se))-BigInt((oh*3600+om*60+os)*(m[9]==='-'?-1:1)))*1000000n+BigInt((m[7]||'').padEnd(6,'0'));
}
function equal(a,b){
 const na=historicalNumberText(a),nb=historicalNumberText(b);if(na!==null||nb!==null)return na!==null&&nb!==null&&numEqual(a,b);
 if(a===b)return true;if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>equal(x,b[i]));
 return obj(a)&&obj(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>own(b,k)&&equal(a[k],b[k]));
}
const text=(v,min,max)=>typeof v==='string'&&[...v].length>=min&&[...v].length<=max;
const trim=v=>{let a=0,b=v.length;while(a<b&&v[a]===' ')a++;while(b>a&&v[b-1]===' ')b--;return v.slice(a,b);}; // PostgreSQL btrim default is U+0020.
function row(kind,v,actor){
 check(obj(v)&&Object.keys(v).every(k=>own(schemas[kind],k)));for(const [key,type] of Object.entries(schemas[kind])){
  check(own(v,key));if(type.endsWith('?')&&v[key]===null)continue;
  switch(type.replace('?','')){
   case 'uuid':check(historicalUuid(v[key]));break;
   case 'timestamp':time(v[key]);break;
   case 'positive_integer':check(integer(v[key])>0n);break;
   case 'integer':integer(v[key]);break;
   case 'number':decimal(v[key]);break;
   case 'object':check(obj(v[key]));break;
   default:check(typeof v[key]===type);
  }
 }check(same(v.org_id,actor.orgId));
 const range=(n,zero=false)=>{const val=decimal(n);check(cmp(val,constant('0'))>=(zero?0:1)&&cmp(val,constant('1e14'))<0);};
 if(kind==='settings')check(same(v.updated_by,actor.userId)&&text(v.timezone,1,100));
 if(kind==='unit')check(/^[a-z][a-z0-9_]{0,39}$/.test(v.code)&&text(trim(v.label),1,80)&&text(trim(v.symbol),1,20)&&['count','length','area','mass','time','custom'].includes(v.dimension)&&integer(v.decimal_places)<=6n&&v.active===true&&same(v.created_by,actor.userId));
 if(kind==='order'){range(v.target_quantity);check(text(trim(v.title),1,160)&&text(v.notes,0,4000)&&['low','normal','high','urgent'].includes(v.priority)&&['draft','ready','in_progress','paused','completed','cancelled','archived'].includes(v.status)&&((v.status==='archived')===(v.archived_at!==null)));if(v.scheduled_end!==null&&v.scheduled_start!==null)check(time(v.scheduled_end)>=time(v.scheduled_start));}
 if(kind==='crew')check(text(trim(v.name),1,120));
 if(kind==='membership'&&v.left_at!==null)check(time(v.left_at)>=time(v.joined_at));
 if(kind==='binding')check(text(trim(v.crew_name_snapshot),1,120)&&same(v.bound_by,actor.userId));
 if(kind==='session'){range(v.elapsed_seconds,true);check(['active','paused','completed'].includes(v.state)&&((v.state==='active')===(v.active_since!==null))&&((v.state==='completed')===(v.completed_at!==null)));for(const k of ['updated_at','active_since','completed_at'])if(v[k]!==null)check(time(v[k])>=time(v.started_at));}
 if(kind==='progress'){
  range(v.declared_quantity);check(text(v.note,0,2000)&&text(v.review_note,0,2000));
  if(v.review_status==='pending')check(v.approved_quantity===null&&v.reviewed_by===null&&v.reviewed_at===null&&v.review_note==='');
  else{check(['approved','rejected'].includes(v.review_status)&&historicalUuid(v.reviewed_by)&&v.reviewed_at!==null&&time(v.reviewed_at)>=time(v.recorded_at));const q=decimal(v.approved_quantity);if(v.review_status==='approved')check(cmp(q,constant('0'))>0&&cmp(q,decimal(v.declared_quantity))<=0&&(numEqual(v.approved_quantity,v.declared_quantity)||trim(v.review_note).length>0));else check(q.sign===0&&trim(v.review_note).length>0);}
 }
 return v;
}
function receipt(request,r,actor,result){
 const a=request.action,d=request.data;check(obj(r)&&r.ok===true&&Object.keys(r).every(k=>['ok','operation_id','org_id','actor_id','entity','id','data','crew_id','crew_version','order_id','order_version','order','session','progress','photo','device_capture'].includes(k)));
 for(const [k,value] of [['org_id',actor.orgId],['actor_id',actor.userId],['operation_id',request.operation_id]])if(own(r,k))check(same(r[k],value));
 const core=['configure','create_unit','save_order','set_participant','publish','cancel','archive'],crew=['save_crew','set_crew_member','bind_participant_crew'];
 if(core.includes(a)||crew.includes(a))check(same(r.operation_id,request.operation_id));
 const version=()=>d.expected_version==null?1n:integer(d.expected_version,true)+1n;
 if(a==='configure'){const w=row('settings',r.data,actor);check(r.entity==='settings'&&same(r.id,actor.orgId)&&w.enabled===d.enabled&&w.timezone===d.timezone);}
 else if(a==='create_unit'){const w=row('unit',r.data,actor);check(r.entity==='unit'&&same(r.id,d.id)&&same(w.id,d.id)&&w.code===d.code&&w.label===trim(d.label)&&w.symbol===trim(d.symbol)&&w.dimension===d.dimension&&numEqual(w.decimal_places,d.decimal_places));}
 else if(core.includes(a)){
  const w=row('order',a==='set_participant'?r.data?.order:r.data,actor);check(r.entity==='order'&&same(r.id,d.id)&&same(w.id,d.id)&&integer(w.version)===version()&&w.status===({publish:'ready',cancel:'cancelled',archive:'archived'}[a]||'draft'));
  if(a==='save_order')check(same(w.activity_id,d.activity_id)&&same(w.unit_id,d.unit_id)&&((w.geofence_id===null&&d.geofence_id==null)||same(w.geofence_id,d.geofence_id))&&((w.planning_item_id===null&&d.planning_item_id==null)||same(w.planning_item_id,d.planning_item_id))&&w.title===trim(d.title)&&w.notes===(d.notes??'')&&numEqual(w.target_quantity,d.target_quantity)&&w.priority===(d.priority??'normal'));
  if(a==='set_participant'){const p=row('participant',r.data.participant,actor);check(same(p.id,d.participant_id)&&same(p.work_order_id,d.id)&&same(p.personal_id,d.personal_id)&&p.active===d.active&&((p.assignment_id===null&&d.assignment_id==null)||same(p.assignment_id,d.assignment_id)));}
 }
 else if(a==='save_crew'||a==='set_crew_member'){
  const w=row(a==='save_crew'?'crew':'membership',r.data,actor);check(same(r.crew_id,d.id)&&integer(r.crew_version)===version());
  if(a==='save_crew')check(same(w.id,d.id)&&w.name===trim(d.name)&&w.active===d.active&&integer(w.version)===integer(r.crew_version));
  else check(same(w.crew_id,d.id)&&same(w.personal_id,d.personal_id)&&(d.active?w.left_at===null:w.left_at!==null));
 }
 else if(a==='bind_participant_crew'){
  check(historicalUuid(r.order_id)&&integer(r.order_version)===version()&&own(r,'data'));
  const p=result.entities.find(e=>e.type==='participant'&&same(e.id,d.id));check(p?.exists===true&&same(p.data?.work_order_id,r.order_id));
  if(d.crew_id===null)check(r.data===null);else{const w=row('binding',r.data,actor);check(same(w.participant_id,d.id));}
 }
 else if(a==='attach_photo'){
  const p=row('photo',r.photo,actor),hex=canonicalHistoricalUuid;
  const canonical=v=>{const h=hex(v);check(h);return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);};
  check(same(p.id,d.id)&&same(p.progress_id,d.progress_id)&&same(p.actor_id,actor.userId)&&p.sha256===d.sha256&&/^[a-f0-9]{64}$/.test(p.sha256)&&p.mime_type===d.mime_type&&['image/png','image/jpeg'].includes(p.mime_type)&&numEqual(p.byte_size,d.byte_size)&&integer(p.byte_size)<=2097152n&&time(p.attached_at)-time(p.received_at)<=300000000n&&equal(p.location,d.location??null)&&p.storage_path===`${canonical(actor.orgId)}/${canonical(d.progress_id)}/${canonical(d.id)}/${d.sha256}${d.mime_type==='image/png'?'.png':'.jpg'}`);
 }
 else{
  const w=row('order',r.order,actor),s=row('session',r.session,actor);check(same(w.id,d.work_order_id)&&same(s.work_order_id,d.work_order_id)&&own(r,'progress'));
  if(a==='review_progress')check(!same(s.actor_id,actor.userId));else check(same(s.actor_id,actor.userId));
  if(a==='start')check(same(s.id,d.id)&&same(s.participant_id,d.participant_id)&&s.state==='active'&&integer(s.version)===1n&&r.progress===null);
  else if(a==='review_progress'||a==='record_progress'){
   const p=row('progress',r.progress,actor);check(same(p.id,d.id)&&same(p.session_id,s.id));
   if(a==='review_progress')check(integer(p.version)===version()&&p.review_status===d.status&&numEqual(p.approved_quantity,d.approved_quantity)&&same(p.reviewed_by,actor.userId)&&p.review_note===(d.review_note??''));
   else check(same(s.id,d.session_id)&&integer(s.version)===version()&&s.state==='active'&&integer(p.version)===1n&&p.review_status==='pending'&&numEqual(p.declared_quantity,d.quantity)&&p.note===(d.note??''));
  }else check(same(s.id,d.id)&&integer(s.version)===version()&&s.state===({pause:'paused',resume:'active',finish:'completed'}[a])&&r.progress===null);
 }
}
const entityFields={settings:['id','enabled','timezone'],unit:['id','code','active','decimal_places'],activity:['id','active'],geofence:['id','active'],planning:['id','activity_id','geofence_id','archived_at'],personal:['id','vigente','is_deleted'],assignment:['id','personal_id','activity_id','geofence_id','is_deleted','status'],order:['id','status','version','unit_id','activity_id','geofence_id','planning_item_id'],participant:['id','work_order_id','active'],crew:['id','active','version'],session:['id','work_order_id','participant_id','state','version'],progress:['id','session_id','review_status','version'],photo:['id','progress_id','sha256','mime_type','byte_size','object_present','storage_verification']};
function entity(e,org){
 keys(e,['type','id','org_id','exists','data']);check(own(entityFields,e.type)&&historicalUuid(e.id)&&same(e.org_id,org)&&typeof e.exists==='boolean'&&own(e,'data'));
 if(!e.exists){check(e.data===null);return;}
 keys(e.data,entityFields[e.type]);check(same(e.data.id,e.id));
 for(const [k,v] of Object.entries(e.data)){
  if(k==='id'||k.endsWith('_id')){check(v===null||historicalUuid(v));continue;}
  if(['active','enabled','vigente','is_deleted'].includes(k)){check(typeof v==='boolean');continue;}
  if(k==='version'){check(integer(v)>0n);continue;}
  if(['byte_size','decimal_places'].includes(k)){integer(v);continue;}
  if(k==='archived_at'){if(v!==null)time(v);continue;}
  if(k==='object_present'){check([true,false,null].includes(v));continue;}
  check(typeof v==='string'&&text(v,0,200));
 }
}
const conditions=new Set(['membership_intent','binding_intent','module_enabled','active_participants','active_crew_membership','reference','crew_for_membership','open_membership_absent','open_membership_present','creation_target_available','expected_version','order_state','session_state','session_creation','progress_pending','unit_identity_and_code_available_in_scope','remaining_write_admission']);
function prerequisite(p,org){
 keys(p,['condition','status','resource','id','evidence','expected','actual']);check(conditions.has(p.condition)&&['satisfied','unsatisfied','unknown'].includes(p.status));
 if(own(p,'evidence'))entity(p.evidence,org);
 if(p.condition==='reference')check(historicalUuid(p.id)&&p.resource===p.evidence?.type&&same(p.id,p.evidence?.id)&&(p.status!=='satisfied'||p.evidence?.exists===true));
 else check(!own(p,'resource')&&!own(p,'id'));
 if(p.condition==='expected_version'){integer(p.expected);if(p.actual!==null)integer(p.actual);check(p.status===(p.actual!==null&&numEqual(p.expected,p.actual)?'satisfied':'unsatisfied'));}
 else check(!own(p,'expected')&&!own(p,'actual'));
 if(p.condition==='remaining_write_admission')check(p.status==='unknown');
 if(p.condition==='crew_for_membership')check(p.evidence?.type==='crew'&&(p.status!=='satisfied'||p.evidence.exists===true));
}

const reasons=new Set(['invalid_receipt','device_evidence_mismatch','receipt_relationship_mismatch','audit_event_contradiction','request_evidence_missing','capture_missing_or_variant_mismatch','request_hash_mismatch','captured_at_variant_mismatch','device_request_hash_mismatch','photo_metadata_contradiction']);
const warnings=new Set(['audit_event_missing','audit_event_identity_contradiction','audit_event_invalid_after_data','audit_event_after_data_contradiction','audit_event_before_data_contradiction','audit_event_transition_contradiction','audit_event_malformed','storage_object_missing','storage_orphan_object','storage_catalog_not_authorized','storage_catalog_unavailable','photo_metadata_contradiction']);
export function validateReconciliationResponse(document,requestDocument,actor){
 const v=historicalJsonValue(document),q=historicalJsonValue(requestDocument),r=v?.request;
 check(obj(v)&&Object.keys(v).every(k=>['contract_version','observed_at','scope','operation_id','action','request','entities','prerequisites','warnings','photo_evidence','can_dispatch'].includes(k))&&historicalNumberText(v.contract_version)==='1'&&v.can_dispatch===false&&obj(v.scope)&&same(v.scope.org_id,actor.orgId)&&same(v.scope.actor_id,actor.userId)&&same(v.operation_id,q.operation_id)&&v.action===q.action);keys(v.scope,['org_id','actor_id']);time(v.observed_at);
 check(obj(r)&&Object.keys(r).every(k=>['status','reason','payload_match','receipt','received_at','sources','temporal_evidence'].includes(k))&&['confirmed','not_found_as_of','payload_mismatch','evidence_incomplete'].includes(r.status)&&own(r,'reason')&&own(r,'receipt')&&own(r,'received_at')&&[true,false,null].includes(r.payload_match));
 check(Array.isArray(r.sources)&&new Set(r.sources).size===r.sources.length&&r.sources.every(s=>['operations_requests','work_device_events'].includes(s)));
 check(Array.isArray(v.entities)&&v.entities.length<=32&&Array.isArray(v.prerequisites)&&v.prerequisites.length<=64&&Array.isArray(v.warnings)&&v.warnings.length<=32&&v.warnings.every(s=>warnings.has(s)));
 v.entities.forEach(e=>entity(e,actor.orgId));v.prerequisites.forEach(p=>prerequisite(p,actor.orgId));
 const kind=({configure:'settings',create_unit:'unit',save_crew:'crew',set_crew_member:'crew',bind_participant_crew:'participant',start:'session',pause:'session',resume:'session',finish:'session',record_progress:'progress',review_progress:'progress',attach_photo:'photo'}[q.action]||'order');
 check(v.entities.length>=1&&v.entities[0].type===kind&&same(v.entities[0].id,q.action==='configure'?actor.orgId:q.data.id));
 check(v.entities.length<=2);for(const e of v.entities.slice(1)){check(['start','pause','resume','finish','record_progress','review_progress','attach_photo'].includes(q.action)&&e.type==='order'&&historicalUuid(e.id));if(q.data.work_order_id)check(same(e.id,q.data.work_order_id));}
 const primary=v.entities[0];if(primary.exists&&q.data.work_order_id&&own(primary.data,'work_order_id'))check(same(primary.data.work_order_id,q.data.work_order_id));
 if(primary.exists&&q.action==='record_progress')check(same(primary.data.session_id,q.data.session_id));
 if(primary.exists&&q.action==='attach_photo')check(same(primary.data.progress_id,q.data.progress_id));

 if(r.received_at!==null)time(r.received_at);
 if(r.status==='not_found_as_of')check(r.reason===null&&r.receipt===null&&r.received_at===null&&r.payload_match===null&&r.sources.length===0);
 else if(r.status==='confirmed'){
  check(r.reason===null&&r.payload_match===true&&r.received_at!==null&&r.sources.includes('operations_requests')&&!v.warnings.some(s=>s!=='audit_event_missing'&&(s.startsWith('audit_event_')||s==='photo_metadata_contradiction')));receipt(q,r.receipt,actor,v);
 }else{check(reasons.has(r.reason)&&r.receipt===null&&r.sources.length>0);if(r.status==='payload_mismatch')check(r.payload_match===false&&r.received_at!==null&&['request_hash_mismatch','captured_at_variant_mismatch','device_request_hash_mismatch'].includes(r.reason));}
 const t=r.temporal_evidence;keys(t,['status','source','captured_at','attached_at','received_at','clock_verified']);
 if(r.status==='confirmed'&&!own(q.data,'captured_at'))check(!own(r.receipt,'device_capture'));
 if(r.status==='confirmed'&&own(q.data,'captured_at')){
  check(t.status==='known'&&t.source==='work_device_events'&&t.clock_verified===false&&r.sources.includes('work_device_events'));
  const c=r.receipt.device_capture;keys(c,['captured_at','received_at','verified']);check(obj(c)&&c.verified===false&&time(c.captured_at)===time(t.captured_at)&&time(c.received_at)===time(t.received_at));
 }else if(r.status==='confirmed'&&q.action==='attach_photo')check(t.status==='known'&&t.source==='operations_requests.photo'&&t.clock_verified===false&&time(t.attached_at)===time(r.receipt.photo.attached_at)&&time(t.received_at)===time(r.receipt.photo.received_at));
 else if(own(q.data,'captured_at')||q.action==='attach_photo'||r.sources.includes('work_device_events')){check(t.status==='unknown'&&t.source===null&&t.clock_verified===false&&t.received_at===null);if(q.action==='attach_photo')check(t.attached_at===null);else check(t.captured_at===null);}
 else check(t.status==='not_applicable'&&Object.keys(t).length===1);
 if(q.action!=='attach_photo')check(v.photo_evidence===null);
 else{
  const p=v.photo_evidence,s=p?.storage;keys(p,['state','receipt','metadata','actor_context_verified','metadata_identity_and_hash_match','request_hash_match','storage']);keys(s,['status','object_present','verification','bytes_integrity','uploader_verified']);check(obj(p)&&obj(s)&&p.actor_context_verified===true&&['present','absent'].includes(p.metadata)&&['valid','absent','not_verified'].includes(p.receipt)&&[true,false,null].includes(p.metadata_identity_and_hash_match)&&[true,false,null].includes(p.request_hash_match)&&s.verification==='catalog_only'&&s.bytes_integrity==='unverified'&&s.uploader_verified===false&&['present','absent','not_authorized','unavailable'].includes(s.status));
  check(s.object_present===(s.status==='present'?true:s.status==='absent'?false:null));
  const state=['unavailable','not_authorized'].includes(s.status)?'unverifiable':r.status==='confirmed'?'historical_receipt':p.metadata==='present'?'metadata_without_valid_receipt':s.object_present?'orphan_object':'no_evidence';check(p.state===state);
  if(r.status==='confirmed')check(p.receipt==='valid'&&p.metadata==='present'&&p.metadata_identity_and_hash_match===true&&p.request_hash_match===true);else check(p.receipt!=='valid');
 }
 return document;
}
