const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const version=v=>Number.isSafeInteger(v)&&v>=1&&v<=999999999999999;
const fail=()=>{throw Error('invalid_request');};
export function catalogCommand(entity,action,data){
 if(!['category','subcategory'].includes(entity)||!['create','update','set_active'].includes(action)||!object(data)||!uuid(data.id))return fail();
 const allowed=['id',...(action==='create'?['code',...(entity==='subcategory'?['category_id']:[])]:['expected_version','reason']),...(action==='set_active'?['active']:['label_es','label_en','label_fr'])];
 if(Object.keys(data).some(k=>!allowed.includes(k)))return fail();
 const out={id:data.id};
 if(action==='create'){
  if(typeof data.code!=='string'||!/^[a-z][a-z0-9_]{0,63}$/.test(data.code))return fail();out.code=data.code;
  if(entity==='subcategory'){if(!uuid(data.category_id))return fail();out.category_id=data.category_id;}
 }else{
  if(!version(data.expected_version))return fail();out.expected_version=data.expected_version;
  if(typeof data.reason!=='string'||[...data.reason.trim()].length<1||[...data.reason.trim()].length>1000)throw Error('reason_required');out.reason=data.reason.trim();
 }
 if(action==='set_active'){if(typeof data.active!=='boolean')return fail();out.active=data.active;}
 else for(const key of ['label_es','label_en','label_fr']){
  const v=data[key];if(v==null&&key!=='label_es'){out[key]=null;continue;}
  if(typeof v!=='string'||[...v.trim()].length<1||[...v.trim()].length>120)return fail();out[key]=v.trim();
 }
 return out;
}
export function catalogRead(query){
 if(!object(query)||Object.keys(query).some(k=>!['route','org_id','entity','mode','id','category_id','after','before_version','limit'].includes(k)))return fail();
 const {entity,mode='list',id=null,category_id=null,after=null,before_version=null,limit='100'}=query;
 if(!['category','subcategory'].includes(entity)||!['list','detail','events'].includes(mode)||![id,category_id,after].every(v=>v===null||uuid(v))||typeof limit!=='string'||!/^([1-9][0-9]?|100)$/.test(limit))return fail();
 if(before_version!==null&&(typeof before_version!=='string'||!/^[1-9][0-9]{0,14}$/.test(before_version)||!version(Number(before_version))))return fail();
 if(mode==='list'?(id!==null||before_version!==null||(entity==='subcategory'?category_id===null:category_id!==null)):(id===null||category_id!==null||after!==null||(mode==='detail'&&before_version!==null)))return fail();
 return {p_entity:entity,p_mode:mode,p_id:id,p_category:category_id,p_after:after,p_before_version:before_version===null?null:Number(before_version),p_limit:Number(limit)};
}
