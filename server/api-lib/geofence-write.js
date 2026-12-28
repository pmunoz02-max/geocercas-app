// Preview-only transactional writer. No table DML, Storage or retry fallback.
const HOST = 'mujwsfhkocsuuahlrssn.supabase.co';
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isUuid = x => typeof x === 'string' && UUID.test(x);
const same = (a,b) => isUuid(a) && isUuid(b) && a.toLowerCase() === b.toLowerCase();
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const fail = (status,error,extra={}) => ({status,body:{ok:false,error,...extra}});
const unavailable = () => fail(503,'geofence_write_contract_unavailable',{outcome:'not_attempted',automatic_retry:false});
const canonical = new Set(['name','description','geojson','polygon_geojson','lat','lng','radius_m','active','is_default','source_geocerca_id']);
const legacy = new Set(['name','nombre','descripcion','geojson','polygon','geom','geometry','lat','lng','radius_m','active','activa','activo','visible','is_deleted','personal_ids','asignacion_ids']);
// Compatibility fields are never forwarded as authority/audit. Org selectors were already checked.
const computed = new Set(['action','id','org_id','orgId','tenant_id','tenantId','user_id','userId','owner_id','usuario_id','created_at','created_by','updated_at','updated_by','deleted_at','deleted_by','revoked_at','nombre_ci','bbox']);
const issue = (status,code) => Object.assign(new Error(code),{publicStatus:status,publicCode:code});
export async function readGeofenceBody(req) {
 const max = 1048576 + 16384;
 if(Number(req.headers?.['content-length'])>max)throw issue(413,'payload_too_large');
 let raw=req.body;
 if(raw===undefined || raw===null){let bytes=0;const chunks=[];for await(const c of req){const b=Buffer.from(c);bytes+=b.length;if(bytes>max)throw issue(413,'payload_too_large');chunks.push(b);}raw=Buffer.concat(chunks).toString('utf8');}
 if(typeof raw==='string' || Buffer.isBuffer(raw)){
  if(Buffer.byteLength(raw)>max)throw issue(413,'payload_too_large');
  try{raw=JSON.parse(String(raw));}catch{throw issue(400,'invalid_json');}
 }
 if(!object(raw))throw issue(400,'invalid_request');
 const stack=[[raw,0]];let nodes=0;
 while(stack.length){const [v,depth]=stack.pop();if(++nodes>60000 || depth>64)throw issue(413,'payload_too_large');
  if(typeof v==='number' && !Number.isFinite(v))throw issue(400,'invalid_request');
  if(v && typeof v==='object')for(const x of Object.values(v))stack.push([x,depth+1]);
 }
 let text;try{text=JSON.stringify(raw);}catch{throw issue(400,'invalid_request');}
 if(Buffer.byteLength(text)>max)throw issue(413,'payload_too_large');return raw;
}
function prepare(raw,model){
 if(!object(raw))throw issue(400,'invalid_request');
 const publicAction=String(raw.action || 'upsert').toLowerCase();
 if(!['upsert','create','update','delete'].includes(publicAction))throw issue(400,'invalid_action');
 const input=raw.item===undefined?raw:raw.item;
 if(!object(input))throw issue(400,'invalid_request');
 if(raw.item!==undefined && Object.keys(raw).some(k=>!['item','action','org_id','orgId','id'].includes(k)))throw issue(400,'unsupported_fields');
 if(raw.id!==undefined && input.id!==undefined && !same(raw.id,input.id))throw issue(400,'invalid_id');
 const id=input.id ?? raw.id ?? null;
 if(id!==null && !isUuid(id))throw issue(400,'invalid_id');
 const action=publicAction==='upsert'?(id?'update':'create'):publicAction;
 if(action!=='create' && !id)throw issue(400,'missing_id');
 const allowed=model==='geofences'?canonical:legacy;
 const data={};
 for(const [k,v] of Object.entries(input)){
  if(computed.has(k) || model==='geofences'&&k==='geom')continue;
  if(!allowed.has(k))throw issue(400,'unsupported_fields');
  if(v!==undefined)data[k]=v;
 }
 if(action==='delete' && Object.keys(data).length)throw issue(400,'invalid_request');
 for(const k of ['active','activa','activo','visible','is_default','is_deleted'])if(Object.hasOwn(data,k)&&typeof data[k]!=='boolean')throw issue(400,'invalid_request');
 if(model==='geocercas'){
  const flags=['active','activa','activo'].filter(k=>Object.hasOwn(data,k));
  if(new Set(flags.map(k=>data[k])).size>1)throw issue(400,'contradictory_flags');
  if(flags.length)for(const k of ['active','activa','activo'])data[k]=data[flags[0]];
  // Align only newly submitted aliases; never fetch/rewrite historical geometry.
  const aliases=['geojson','polygon','geom','geometry'].filter(k=>data[k]!=null);
  if(new Set(aliases.map(k=>JSON.stringify(data[k]))).size>1)throw issue(400,'contradictory_geometry');
  if(aliases.length)for(const k of ['geojson','polygon','geom','geometry'])data[k]=data[aliases[0]];
 }
 if(Buffer.byteLength(JSON.stringify(data))>1048576)throw issue(413,'payload_too_large');
 return {id,action,data};
}
// Only errors returned by the RPC response enter here; thrown/transport failures stay unknown.
function sqlError(e,writing){
 const code=typeof e?.code==='string'?e.code:'';
 const message=typeof e?.message==='string'&&e.message.length<=512?e.message:'';
 if(!writing || ['PGRST202','PGRST205'].includes(code))return unavailable();
 const rejected=(status,error,category='business')=>fail(status,error,{code,outcome:'rejected',error_category:category,automatic_retry:false});
 if(['42883','42P01'].includes(code) || code==='42501'&&message!=='forbidden')return rejected(503,'geofence_write_contract_unavailable','technical');
 if(code==='42501')return rejected(403,'forbidden');
 if(['22023','22P02','22003','23502','23514'].includes(code))return rejected(400,'invalid_request');
 if(['PT409','23505','23503'].includes(code)){
  const safe=['geofence_reference_review_required','geofence_reference_immutable','geofence_conflict','geofence_requires_read_committed'].includes(message)?message:'geofence_conflict';
  return rejected(409,safe);
 }
 // Anchored, bounded allowlist. Never use details/hint or a bare P0001 as quota proof.
 if(code==='P0001'){
  if(message.trim()===message && (message==='quota_exceeded' || /^plan_limit_exceeded(?:$|[: ])/.test(message) || /^Plan limit exceeded for geofences \(next=[0-9]{1,20} > limit=[0-9]{1,20}\)$/.test(message)))return rejected(409,'plan_limit_exceeded');
  if(message==='Rate limit geocercas: demasiadas creaciones en 1 hora para esta organización' || message==='Abuse guard geocercas: demasiada rotación create/delete en 24 horas')return rejected(429,'geofence_rate_limit');
 }
 const transient=code.startsWith('08') || ['55P03','57014','40P01','40001','53300','57P01','PGRST000','PGRST001','PGRST002','PGRST003'].includes(code) || e?.status===429 || e?.status>=500;
 // An explicit SQL statement abort in this atomic writer is not a lost acknowledgement.
 // Connection loss, unrecognized protocol responses and shutdown remain conservative.
 if(['P0001','XX000','55P03','57014','40P01','40001','53300'].includes(code))return rejected(transient?503:500,'geofence_write_failed','technical');
 return fail(transient?503:500,'geofence_write_failed',{outcome:'unknown',automatic_retry:false});
}
function validReceipt(v,ctx,model,op){
 if(!object(v) || v.contract_version!==1 || v.kind!=='geofence_write_result' || !same(v.org_id,ctx.org_id) || !same(v.actor_id,ctx.user_id) || v.model!==model || v.action!==op.action || !isUuid(v.id) || op.id&&!same(v.id,op.id))return false;
 if(v.mode!==({create:'created',update:'updated',delete:'deactivated'})[op.action])return false;
 const row=v.item;
 if(!object(row) || !same(row.id,v.id) || !same(row.org_id,ctx.org_id) || !same(row.updated_by,ctx.user_id))return false;
 if(model==='geofences' && (!object(row.geojson) || typeof row.name!=='string'))return false;
 if(model==='geocercas' && (typeof row.name!=='string' || !isUuid(row.tenant_id)))return false;
 if(op.action==='create' && !same(model==='geofences'?row.user_id:row.created_by,ctx.user_id))return false;
 if(op.action==='delete' && (row.active!==false || model==='geocercas'&&(row.is_deleted!==true || row.activa!==false || row.activo!==false)))return false;
 return true;
}
export async function writeGeofenceRequest({context:ctx,createClient,url,serviceKey,raw,model}){
 if(!ctx?.manager || !['owner','admin'].includes(ctx.role) || !isUuid(ctx.user_id) || !isUuid(ctx.org_id))return fail(403,'forbidden');
 if(!['upsert','create','update','delete'].includes(String(raw?.action || 'upsert').toLowerCase()))return fail(400,'invalid_action');
 // Explicit deployment gate defaults OFF, and can never enable an old DML path.
 if(process.env.GEOFIELD_GEOFENCE_WRITES_ENABLED!=='true')return unavailable();
 let target;try{target=new URL(url);}catch{return unavailable();}
 if(process.env.VERCEL_ENV==='production' || target.protocol!=='https:' || target.host!==HOST || target.username || target.password || target.pathname!=='/' || target.search || target.hash || !serviceKey)return unavailable();
 let op;try{op=prepare(raw,model);}catch(e){return fail(e.publicStatus||400,e.publicCode||'invalid_request');}
 let db;
 try{db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},db:{schema:'public'}});}catch{return unavailable();}
 try{
  const ready=await db.rpc('read_geofence_write_contract',{});
  if(ready?.error)return sqlError(ready.error,false);
  if(ready?.data?.contract_version!==1 || ready.data.kind!=='geofence_write_contract' || ready.data.revision!=='evolution-2b5a-v1' || ready.data.ready!==true)return unavailable();
 }catch{return unavailable();}
 let response;
 try{response=await db.rpc('write_geofence_authorized',{p_org:ctx.org_id,p_actor:ctx.user_id,p_model:model,p_action:op.action,p_id:op.id,p_data:op.data});}
 catch{return fail(503,'geofence_write_failed',{outcome:'unknown',automatic_retry:false});}
 if(response?.error)return sqlError(response.error,true);
 if(!validReceipt(response?.data,ctx,model,op))return fail(502,'geofence_write_result_invalid',{outcome:'unknown',automatic_retry:false});
 const receipt=response.data;
 return {status:200,body:{ok:true,item:receipt.item,items:[receipt.item],...(op.action==='delete'?{deleted:1}:{saved:1}),mode:receipt.mode,receipt,automatic_retry:false}};
}
