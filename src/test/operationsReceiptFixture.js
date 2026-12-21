import {createHash} from 'node:crypto';
const timestamp='2026-01-01T00:00:00.000Z';
export function operationsReceipt(body,actor='user-a'){
 const data=body.data||{},org=body.org_id,action=body.action,id=data.id,op=body.operation_id;
 const orderVersion=action==='save_order'&&data.expected_version==null?1:(data.expected_version||0)+1;
 const order={id:id||data.work_order_id,org_id:org,version:orderVersion,status:{save_order:'draft',set_participant:'draft',publish:'ready',cancel:'cancelled',archive:'archived'}[action]};
 if(action==='configure')return {ok:true,operation_id:op,entity:'settings',id:org,data:{org_id:org,enabled:data.enabled,timezone:data.timezone}};
 if(action==='create_unit')return {ok:true,operation_id:op,entity:'unit',id,data:{id,org_id:org,code:data.code}};
 if(['save_order','set_participant','publish','cancel','archive'].includes(action)){
  if(action==='set_participant')return {ok:true,operation_id:op,entity:'order',id,data:{order,participant:{id:data.participant_id,org_id:org,work_order_id:id,personal_id:data.personal_id,active:data.active}}};
  return {ok:true,operation_id:op,entity:'order',id,data:order};
 }
 if(action==='save_crew'||action==='set_crew_member'){
  const crew_version=data.expected_version===0?1:data.expected_version+1;
  return {ok:true,operation_id:op,crew_id:id,crew_version,data:action==='save_crew'?{id,org_id:org,name:data.name?.trim(),active:data.active,version:crew_version}:{id:'membership',org_id:org,crew_id:id,personal_id:data.personal_id,left_at:data.active?null:timestamp}};
 }
 if(action==='bind_participant_crew')return {ok:true,operation_id:op,order_id:data.work_order_id||'order',order_version:data.expected_version+1,data:data.crew_id===null?null:{participant_id:id,org_id:org,membership_id:'membership',crew_name_snapshot:'Crew'}};
 if(['start','pause','resume','finish','record_progress','review_progress'].includes(action)){
  const session={id:action==='record_progress'?data.session_id:action==='review_progress'?(data.session_id||'session'):id,org_id:org,work_order_id:data.work_order_id,actor_id:actor,participant_id:data.participant_id||'participant',version:action==='start'?1:action==='review_progress'?1:data.expected_version+1,state:action==='pause'?'paused':action==='finish'?'completed':'active'};
  const progress=action==='record_progress'?{id,org_id:org,session_id:session.id,version:1,review_status:'pending'}:action==='review_progress'?{id,org_id:org,session_id:session.id,version:data.expected_version+1,review_status:data.status}:null;
  return {ok:true,order:{id:data.work_order_id,org_id:org,version:1},session,progress,...(data.captured_at!==undefined?{device_capture:{captured_at:data.captured_at,received_at:timestamp,verified:false}}:{})};
 }
 if(action==='attach_photo'){
  const mime=data.photo?.type||'image/png';
  const bytes=typeof data.photo?.base64==='string'?Buffer.from(data.photo.base64,'base64'):Buffer.alloc(0),hash=createHash('sha256').update(bytes).digest('hex'),attached_at=data.photo?.attached_at||timestamp;
  return {ok:true,photo:{id,org_id:org,progress_id:data.progress_id,actor_id:actor,sha256:hash,mime_type:mime,byte_size:bytes.length,attached_at,received_at:new Date(Math.max(Date.parse(attached_at),Date.parse(timestamp))).toISOString(),storage_path:org+'/'+data.progress_id+'/'+id+'/'+hash+(mime==='image/png'?'.png':'.jpg')}};
 }
 return {ok:true};
}
