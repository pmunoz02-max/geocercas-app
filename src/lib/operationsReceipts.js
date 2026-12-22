const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'&&value.trim().length>0;
const integer=value=>Number.isSafeInteger(value)&&value>0;
const same=(value,expected)=>value===expected;
const invalid=()=>{const error=Error('invalid_response');error.code='invalid_response';error.status=503;return error;};
const requireValue=(valid)=>{if(!valid)throw invalid();};
const entity=(value,id,org)=>object(value)&&text(value.id)&&same(value.id,id)&&(!org||same(value.org_id,org));
const version=(value,expected)=>integer(value)&& (expected===undefined||value===expected);
const date=value=>text(value)&&Number.isFinite(Date.parse(value));
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function photoBytes(value){
 if(!text(value)||value.length%4!==0||value.length>2800000)throw invalid();
 const padding=value.endsWith('==')?2:value.endsWith('=')?1:0,length=value.length/4*3-padding;
 if(!length||length>2097152)throw invalid();
 const bytes=new Uint8Array(length);let offset=0;
 for(let index=0;index<value.length;index+=4){
  const chars=[value[index],value[index+1],value[index+2],value[index+3]],last=index+4===value.length;
  const values=chars.map((char,position)=>char==='='&&last&&position>=4-padding?0:alphabet.indexOf(char));
  if(values.some((value,position)=>value<0||chars[position]==='='&&(!last||position<4-padding)))throw invalid();
  if((last&&padding===2&&(values[1]&15))||(last&&padding===1&&(values[2]&3)))throw invalid();
  bytes[offset++]=(values[0]<<2)|(values[1]>>4);
  if(offset<length)bytes[offset++]=(values[1]<<4)|(values[2]>>2);
  if(offset<length)bytes[offset++]=(values[2]<<6)|values[3];
 }
 return bytes;
}
function verificationUnavailable(cause){
 const error=Error('photo_verification_unavailable');error.code='photo_verification_unavailable';error.status=503;if(cause)error.cause=cause;return error;
}
async function verifyPhotoBytes(photo,source){
 const bytes=photoBytes(source?.base64);
 requireValue(photo.byte_size===bytes.length);
 const crypto=globalThis.crypto?.subtle||globalThis.crypto?.webkitSubtle;
 if(!crypto?.digest)throw verificationUnavailable();
 let digest;
 try{digest=await crypto.digest('SHA-256',bytes);}catch(error){throw verificationUnavailable(error);}
 const output=digest instanceof ArrayBuffer||Object.prototype.toString.call(digest)==='[object ArrayBuffer]'?new Uint8Array(digest):ArrayBuffer.isView(digest)?new Uint8Array(digest.buffer,digest.byteOffset,digest.byteLength):null;
 requireValue(output?.length===32);
 const hash=Array.from(output,byte=>byte.toString(16).padStart(2,'0')).join('');
 requireValue(hash===photo.sha256);
}
function validatePhotoReceipt(body,response,context){
 const data=body.data,photo=response.photo,source=data.photo;
 requireValue(text(body.org_id)&&text(data.id)&&text(data.progress_id)&&object(source)&&object(photo)&&same(photo.id,data.id)&&same(photo.progress_id,data.progress_id)&&text(photo.org_id)&&same(photo.org_id,body.org_id)&&text(photo.actor_id)&&(!context.userId||same(photo.actor_id,context.userId))&&text(photo.sha256)&&/^[a-f0-9]{64}$/.test(photo.sha256)&&text(photo.storage_path)&&['image/jpeg','image/png'].includes(photo.mime_type)&&integer(photo.byte_size)&&photo.byte_size<=2097152&&(!source.type||same(photo.mime_type,source.type))&&same(photo.storage_path,body.org_id+'/'+data.progress_id+'/'+data.id+'/'+photo.sha256+(photo.mime_type==='image/png'?'.png':'.jpg'))&&date(photo.attached_at)&&date(photo.received_at)&&Date.parse(photo.attached_at)-Date.parse(photo.received_at)<=300000&&(source.attached_at===undefined||date(source.attached_at)&&Date.parse(photo.attached_at)===Date.parse(source.attached_at))&&(photo.location===undefined||photo.location===null||object(photo.location)));
 return verifyPhotoBytes(photo,source).then(()=>response);
}

export function validateOperationsReceipt(body,response,context={}){
 requireValue(object(body)&&text(body.action)&&object(response)&&response.ok===true);
 const action=body.action,data=object(body.data)?body.data:{},org=body.org_id,op=body.operation_id;
 const operation=()=>requireValue(text(op)&&same(response.operation_id,op));
 const optionalOperation=()=>{if(response.operation_id!==undefined)requireValue(same(response.operation_id,op));};
 const order=value=>entity(value,['start','pause','resume','finish','record_progress','review_progress'].includes(action)?data.work_order_id:data.id,org)&&integer(value.version);
 const session=value=>object(value)&&text(value.id)&&same(value.work_order_id,data.work_order_id)&&(!org||same(value.org_id,org))&&integer(value.version)&&['active','paused','completed'].includes(value.state);
 if(action==='configure'){
  operation();requireValue(response.entity==='settings'&&same(response.id,org)&&object(response.data)&&same(response.data.org_id,org)&&typeof response.data.enabled==='boolean'&&same(response.data.enabled,data.enabled)&&text(response.data.timezone)&&same(response.data.timezone,data.timezone));return response;
 }
 if(action==='create_unit'){
  operation();requireValue(response.entity==='unit'&&same(response.id,data.id)&&entity(response.data,data.id,org)&&same(response.data.code,data.code));return response;
 }
 if(['save_order','set_participant','publish','cancel','archive'].includes(action)){
  operation();requireValue(response.entity==='order'&&same(response.id,data.id)&&object(response.data));
  const expected=action==='save_order'&&data.expected_version==null?1:integer(data.expected_version)?data.expected_version+1:undefined;
  requireValue(expected!==undefined);
  if(action==='set_participant'){
   const value=response.data.order,participant=response.data.participant;
   requireValue(order(value)&&version(value.version,expected)&&same(value.status,'draft')&&object(participant)&&same(participant.id,data.participant_id)&&same(participant.work_order_id,data.id)&&same(participant.personal_id,data.personal_id)&&same(participant.active,data.active)&&(!org||same(participant.org_id,org)));
  }else{
   requireValue(order(response.data)&&version(response.data.version,expected));
   const status={save_order:'draft',publish:'ready',cancel:'cancelled',archive:'archived'}[action];
   requireValue(same(response.data.status,status));
  }
  return response;
 }
 if(action==='save_crew'||action==='set_crew_member'){
  operation();const expected=action==='save_crew'&&data.expected_version===0?1:integer(data.expected_version)?data.expected_version+1:undefined;requireValue(expected!==undefined&&same(response.crew_id,data.id)&&version(response.crew_version,expected)&&object(response.data));
  if(action==='save_crew')requireValue(entity(response.data,data.id,org)&&same(response.data.name,typeof data.name==='string'?data.name.trim():data.name)&&same(response.data.active,data.active)&&same(response.data.version,response.crew_version));
  else requireValue(text(response.data.id)&&same(response.data.crew_id,data.id)&&same(response.data.personal_id,data.personal_id)&&(!org||same(response.data.org_id,org))&&(data.active?response.data.left_at===null:date(response.data.left_at)));
  return response;
 }
 if(action==='bind_participant_crew'){
  operation();const expected=integer(data.expected_version)?data.expected_version+1:undefined;requireValue(expected!==undefined&&text(response.order_id)&&(!context.orderId||same(response.order_id,context.orderId))&&version(response.order_version,expected)&&Object.hasOwn(response,'data'));
  if(data.crew_id===null)requireValue(response.data===null);
  else requireValue(object(response.data)&&same(response.data.participant_id,data.id)&&text(response.data.membership_id)&&text(response.data.crew_name_snapshot)&&(!org||same(response.data.org_id,org)));
  return response;
 }
 if(['start','pause','resume','finish','record_progress','review_progress'].includes(action)){
  optionalOperation();requireValue(order(response.order)&&session(response.session)&&Object.hasOwn(response,'progress'));
  if(action==='start')requireValue(same(response.session.id,data.id)&&same(response.session.version,1)&&same(response.session.state,'active')&&same(response.session.participant_id,data.participant_id)&&response.progress===null);
  else if(action==='review_progress'){
   const expected=integer(data.expected_version)?data.expected_version+1:undefined;requireValue(expected!==undefined&&object(response.progress)&&same(response.progress.id,data.id)&&same(response.progress.session_id,response.session.id)&&(!org||same(response.progress.org_id,org))&&version(response.progress.version,expected)&&same(response.progress.review_status,data.status));
  }else{
   const expected=integer(data.expected_version)?data.expected_version+1:undefined;requireValue(expected!==undefined&&same(response.session.id,action==='record_progress'?data.session_id:data.id)&&version(response.session.version,expected));
   if(action==='record_progress')requireValue(same(response.session.state,'active')&&object(response.progress)&&same(response.progress.id,data.id)&&same(response.progress.session_id,data.session_id)&&(!org||same(response.progress.org_id,org))&&same(response.progress.version,1)&&same(response.progress.review_status,'pending'));
   else requireValue(response.progress===null&&same(response.session.state,action==='pause'?'paused':action==='resume'?'active':'completed'));
  }
  if(action!=='review_progress'&&context.userId)requireValue(same(response.session.actor_id,context.userId));
  if(data.captured_at!==undefined){
   const capture=response.device_capture;
   requireValue(object(capture)&&date(capture.captured_at)&&date(capture.received_at)&&capture.verified===false&&date(data.captured_at)&&Date.parse(capture.captured_at)===Date.parse(data.captured_at));
  }
  return response;
 }
 if(action==='attach_photo'){
  optionalOperation();return validatePhotoReceipt(body,response,context);
 }
 throw invalid();
}

export function operationsReceiptValid(body,response,context={}){
 const failed=error=>{if(['invalid_response','photo_verification_unavailable'].includes(error?.code))return false;throw error;};
 try{const result=validateOperationsReceipt(body,response,context);return result&&typeof result.then==='function'?result.then(()=>true,failed):true;}catch(error){return failed(error);}
}

/** Resolve only persisted identity claims; never change the historical body. */
function recordReceiptInput(row,response){
 requireValue(object(row)&&object(row.body));
 const body=row.body,claims={org:[],user:[],operation:[]};
 const add=(kind,value)=>{if(value!==undefined&&value!==null){requireValue(text(value));claims[kind].push(value);}};
 const scope=value=>{if(value===undefined||value===null)return;requireValue(text(value));const parts=value.split(':');requireValue(parts.length===2&&parts.every(text));add('org',parts[0]);add('user',parts[1]);};
 scope(row.scope);
 const key=typeof row.key==='string'?/^([^:]+):([^:]+):(op|legacy):(.+)$/.exec(row.key):null;
 if(key){scope(key[1]+':'+key[2]);if(key[3]==='op'||/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(key[4]))add('operation',key[4]);}
 for(const value of [body.org_id,row.orgId,row.org_id])add('org',value);
 for(const value of [body.user_id,body.actor_id,row.userId,row.user_id,row.actorId,row.actor_id])add('user',value);
 for(const value of [body.operation_id,row.operation_id])add('operation',value);
 for(const values of Object.values(claims))requireValue(values.length>0&&values.every(value=>value===values[0]));
 const [org,user,operation]=[claims.org[0],claims.user[0],claims.operation[0]];
 requireValue(object(response));
 if(response.scope!==undefined)requireValue(response.scope===org+':'+user);
 if(response.org_id!==undefined)requireValue(response.org_id===org);
 if(response.actor_id!==undefined)requireValue(response.actor_id===user);
 return {body:{...body,org_id:org,operation_id:operation},context:{userId:user,orderId:row.orderId||body.data?.work_order_id}};
}
export function validateOperationRecordReceipt(row,response=row?.response){
 const input=recordReceiptInput(row,response);
 return validateOperationsReceipt(input.body,response,input.context);
}
/** Synchronous queue decisions must never interpret a photo-verification Promise as true. */
export function operationRecordReceiptValid(row,response=row?.response){
 if(row?.body?.action==='attach_photo')return false;
 try{return validateOperationRecordReceipt(row,response)===response;}catch(error){if(error?.code==='invalid_response')return false;throw error;}
}
