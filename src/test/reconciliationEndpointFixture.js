import {readFileSync} from 'node:fs';
import {org,user,id,reference,operation} from './historicalJsonFixture.js';
export {org,user,id,reference,operation};
export const at='2000-01-01T00:00:00.123456Z',other='00000000-0000-4000-8000-000000000002';
export const cases=JSON.parse(readFileSync('supabase/verification/operations_reconciliation_fix02g4c5c3c/writer-contracts.json','utf8')).cases;
// Invented complete writer rows. No database calls or real queue records.
export function fullResponse(request){
 const {action:a,data:d}=request,version=(d.expected_version??0)+1;
 const base={id:d.id,org_id:org,created_by:user,created_at:at};
 const order={...base,id:d.work_order_id||d.id,activity_id:d.activity_id||reference,geofence_id:null,planning_item_id:null,unit_id:d.unit_id||reference,title:d.title||'Prueba',notes:d.notes??'',target_quantity:d.target_quantity??10,priority:d.priority||'normal',status:({publish:'ready',cancel:'cancelled',archive:'archived'}[a]||'draft'),scheduled_start:null,scheduled_end:null,version,updated_at:at,archived_at:a==='archive'?at:null};
 const r={ok:true,operation_id:request.operation_id},entities=[];
 if(a==='configure')Object.assign(r,{entity:'settings',id:org,data:{org_id:org,enabled:d.enabled,timezone:d.timezone,updated_by:user,updated_at:at}});
 else if(a==='create_unit')Object.assign(r,{entity:'unit',id:d.id,data:{...base,code:d.code,label:d.label,symbol:d.symbol,dimension:d.dimension,decimal_places:d.decimal_places,active:true}});
 else if(['save_order','publish','cancel','archive','set_participant'].includes(a)){
  Object.assign(r,{entity:'order',id:d.id,data:order});
  if(a==='set_participant')r.data={order,participant:{...base,id:d.participant_id,work_order_id:d.id,personal_id:d.personal_id,assignment_id:d.assignment_id??null,active:d.active}};
 }else if(['save_crew','set_crew_member'].includes(a)){
  Object.assign(r,{crew_id:d.id,crew_version:version,data:a==='save_crew'?{...base,name:d.name,active:d.active,version,updated_at:at}:{id,org_id:org,created_by:user,crew_id:d.id,personal_id:d.personal_id,joined_at:at,left_at:d.active?null:at}});
 }else if(a==='bind_participant_crew'){
  Object.assign(r,{order_id:reference,order_version:version,data:d.crew_id===null?null:{org_id:org,participant_id:d.id,membership_id:id,crew_name_snapshot:'Prueba',bound_by:user,bound_at:at}});
  entities.push({type:'participant',id:d.id,org_id:org,exists:true,data:{id:d.id,work_order_id:reference,active:true}});
 }else if(a==='attach_photo'){
  r.photo={id:d.id,org_id:org,progress_id:d.progress_id,actor_id:user,sha256:d.sha256,mime_type:d.mime_type,byte_size:d.byte_size,attached_at:at,received_at:at,location:d.location??null,storage_path:`${org}/${d.progress_id}/${d.id}/${d.sha256}${d.mime_type==='image/png'?'.png':'.jpg'}`};
 }else{
  const state=({pause:'paused',finish:'completed'}[a]||'active');
  const session={id:a==='review_progress'?reference:(d.session_id||d.id),org_id:org,work_order_id:d.work_order_id,participant_id:d.participant_id||reference,actor_id:a==='review_progress'?other:user,state,version:a==='start'?1:version,started_at:at,active_since:state==='active'?at:null,completed_at:state==='completed'?at:null,elapsed_seconds:0,updated_at:at};
  let progress=null;
  if(['record_progress','review_progress'].includes(a))progress={id:d.id,org_id:org,session_id:session.id,declared_quantity:d.quantity??Math.max(d.approved_quantity??1,1),note:d.note??'',recorded_at:at,review_status:d.status||'pending',approved_quantity:d.approved_quantity??null,reviewed_by:a==='review_progress'?user:null,reviewed_at:a==='review_progress'?at:null,review_note:d.review_note??'',version:a==='review_progress'?version:1};
  Object.assign(r,{order,session,progress});
 }
 const kind=({configure:'settings',create_unit:'unit',save_crew:'crew',set_crew_member:'crew',bind_participant_crew:'participant',start:'session',pause:'session',resume:'session',finish:'session',record_progress:'progress',review_progress:'progress',attach_photo:'photo'}[a]||'order');
 if(!entities.length)entities.push({type:kind,id:a==='configure'?org:d.id,org_id:org,exists:false,data:null});
 const sources=['operations_requests'];let temporal={status:'not_applicable'},photo=null;
 if(Object.hasOwn(d,'captured_at')){r.device_capture={captured_at:at,received_at:at,verified:false};sources.push('work_device_events');temporal={status:'known',source:'work_device_events',captured_at:at,received_at:at,clock_verified:false};}
 if(a==='attach_photo'){
  temporal={status:'known',source:'operations_requests.photo',attached_at:at,received_at:at,clock_verified:false};
  photo={state:'historical_receipt',receipt:'valid',metadata:'present',actor_context_verified:true,metadata_identity_and_hash_match:true,request_hash_match:true,storage:{status:'present',object_present:true,verification:'catalog_only',bytes_integrity:'unverified',uploader_verified:false}};
 }
 return {contract_version:1,observed_at:at,scope:{org_id:org,actor_id:user},operation_id:request.operation_id,action:a,request:{status:'confirmed',reason:null,payload_match:true,receipt:r,received_at:at,sources,temporal_evidence:temporal},entities,prerequisites:[],warnings:[],photo_evidence:photo,can_dispatch:false};
}
export function absent(request){const v=fullResponse(request);v.request={status:'not_found_as_of',reason:null,payload_match:null,receipt:null,received_at:null,sources:[],temporal_evidence:{status:'not_applicable'}};return v;}
