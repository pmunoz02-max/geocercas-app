import {validateFormAnswers} from './dynamic-forms.js';
import {validateIncidentResponseResult,incidentResponseRead} from './incident-form-responses.js';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const fail=()=>{throw Error('invalid_photo_response');};
export function incidentPhotoCommand(d){
 const keys=['id','incident_id','response_id','field_id','mime_type','byte_size','sha256'];
 if(!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).length!==keys.length||keys.some(k=>!Object.hasOwn(d,k))||!['id','incident_id','response_id'].every(k=>uuid(d[k]))||typeof d.field_id!=='string'||!/^[a-z][a-z0-9_]{0,39}$/.test(d.field_id)||['constructor','prototype','__proto__'].includes(d.field_id)||!['image/jpeg','image/png'].includes(d.mime_type)||!Number.isInteger(d.byte_size)||d.byte_size<1||d.byte_size>2097152||typeof d.sha256!=='string'||!/^[a-f0-9]{64}$/.test(d.sha256))throw Error('invalid_request');
 return {...d,...Object.fromEntries(['id','incident_id','response_id'].map(k=>[k,d[k].toLowerCase()]))};
}
export function validatePhotoContext(v,{org,incident,response,actor,write=false}){
 validateIncidentResponseResult(v,{org,incident,read:incidentResponseRead({mode:'detail',incident_id:incident,id:response})});
 if(write&&v.response.actor_id!==actor)throw Object.assign(Error('forbidden'),{code:'42501'});
 if(!validateFormAnswers(v.version.definition,v.response.answers).ok)fail();
 return v;
}
export const incidentPhotoPath=(org,incident,response,field,id)=>`${org}/${incident}/${response}/${field}/${id}`;
export function validateIncidentPhoto(p,{org,incident,response,context,command}){
 if(!p||!uuid(p.id)||p.org_id!==org||p.response_id!==response||!uuid(p.actor_id)||p.actor_id!==context.response.actor_id||!['reserved','ready'].includes(p.state)||!Number.isFinite(Date.parse(p.created_at))||(p.state==='ready'?!Number.isFinite(Date.parse(p.confirmed_at)):p.confirmed_at!==null))fail();
 let meta;try{meta=incidentPhotoCommand({id:p.id,incident_id:incident,response_id:response,field_id:p.field_id,mime_type:p.mime_type,byte_size:p.byte_size,sha256:p.sha256});}catch{fail();}
 const field=context.version.definition.fields.find(f=>f.id===p.field_id&&f.type==='photo');
 if(!field||!context.response.answers[p.field_id]?.includes(p.id)||p.object_path!==incidentPhotoPath(org,incident,response,p.field_id,p.id)||command&&Object.keys(meta).some(k=>meta[k]!==command[k]))fail();
 return p;
}
export function publicIncidentPhoto(p){return Object.fromEntries(['id','org_id','response_id','field_id','actor_id','mime_type','byte_size','sha256','state','created_at','confirmed_at'].map(k=>[k,p[k]]));}
