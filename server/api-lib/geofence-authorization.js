// User-JWT authorization and reads. Privileged mutations live only in geofence-write.js.
// No service-role client, runtime credential fallback, writes, or identity repair here.
const PREVIEW = 'mujwsfhkocsuuahlrssn.supabase.co';
const uuid = x => typeof x === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
const same = (a,b) => uuid(a) && uuid(b) && a.toLowerCase() === b.toLowerCase();
const failure = (status,error) => ({ok:false,status,error});
const roles = new Set(['owner','admin','tracker']);
const transientCodes = new Set(['ECONNRESET','ECONNREFUSED','ETIMEDOUT','ENOTFOUND','EAI_AGAIN','57014','55P03','53300','57P01','PGRST000','PGRST001','PGRST002','PGRST003','PGRST202','PGRST205','42P01','42883']);
function dependency(error) {
 const temporary = error && (transientCodes.has(error.code) || String(error.code || '').startsWith('08') || error.status === 429 || error.status >= 500 || error.name === 'AuthRetryableFetchError' || error instanceof TypeError);
 return failure(temporary ? 503 : 500,temporary ? 'authorization_unavailable' : 'request_failed');
}
export function geofenceCookie(req,name) {
 const entry=String(req.headers?.cookie || '').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));
 if(!entry)return null;
 try{return decodeURIComponent(entry.slice(name.length+1));}catch{return null;}
}
function credential(req) {
 const header=req.headers?.authorization ?? req.headers?.Authorization;
 if(header!==undefined){if(typeof header!=='string')return null;const match=/^Bearer ([^\s]+)$/i.exec(header);return match?.[1] || null;}
 for(const name of ['tg_at','sb-access-token','sb:token','access_token','supabase-auth-token']) {
  let value=geofenceCookie(req,name);if(!value)continue;
  try {
   if(value.startsWith('base64-'))value=Buffer.from(value.slice(7),'base64').toString('utf8');
   const parsed=JSON.parse(value);if(typeof parsed?.access_token==='string')return parsed.access_token;
  }catch{/* Plain existing access-token cookie. */}
  if(value.split('.').length===3)return value;
 }
 return null;
}
function requestedOrganization(req,payload) {
 const url=new URL(req.url || '/', 'http://localhost');
 const values=['org_id','orgId'].flatMap(key=>url.searchParams.getAll(key));
 for(const source of [payload,payload?.item])for(const key of ['org_id','orgId'])if(source?.[key]!==undefined&&source[key]!==null)values.push(source[key]);
 if(req.headers?.['x-org-id']!==undefined)values.push(req.headers['x-org-id']);
 if(values.some(x=>!uuid(x)))return failure(400,'invalid_org');
 const ids=new Set(values.map(x=>x.toLowerCase()));
 if(ids.size>1)return failure(400,'org_id_mismatch');
 return {ok:true,org:ids.size?[...ids][0]:null};
}

export async function authorizeGeofenceRequest({req,payload=null,createClient,url,anonKey}) {
 try {
  const endpoint=new URL(url || 'http://invalid');
  if(process.env.VERCEL_ENV==='production' || endpoint.protocol!=='https:' || endpoint.hostname!==PREVIEW || endpoint.username || endpoint.password || endpoint.port)return failure(503,'preview_required');
  if(!anonKey)return failure(503,'authorization_unavailable');
  const selected=requestedOrganization(req,payload);if(!selected.ok)return selected;
  const token=credential(req);if(!token)return failure(401,'missing_token');
  // This API has never accepted opaque tracker-runtime credentials. Do not widen that contract.
  if(req.headers?.['x-tracker-runtime']!==undefined)return failure(403,'forbidden');
  const db=createClient(url,anonKey,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const auth=await db.auth.getUser(token);
  if(!auth || !auth.data && !auth.error)return failure(503,'authorization_unavailable');
  if(auth.error){
   if(auth.error.status===401 || auth.error.status===403 || ['bad_jwt','invalid_jwt','jwt_expired','session_not_found','session_expired','user_not_found'].includes(auth.error.code))return failure(401,'invalid_token');
   return dependency(auth.error);
  }
  const user=auth.data?.user;if(!uuid(user?.id))return failure(503,'authorization_unavailable');
  let mq=db.from('memberships').select('org_id,user_id,role,is_default,revoked_at').eq('user_id',user.id).is('revoked_at',null);
  if(selected.org)mq=mq.eq('org_id',selected.org);
  const memberships=await mq;if(memberships?.error)return dependency(memberships.error);
  if(!Array.isArray(memberships?.data))return failure(503,'authorization_unavailable');
  const active=memberships.data.filter(x=>same(x.user_id,user.id)&&x.revoked_at===null&&uuid(x.org_id));
  let org=selected.org;
  if(!org){
   const cookie=geofenceCookie(req,'current_org_id');
   if(cookie){if(!uuid(cookie))return failure(400,'invalid_org');org=cookie.toLowerCase();}
   else {
    const current=await db.from('user_current_org').select('org_id').eq('user_id',user.id).maybeSingle();
    if(current?.error)return dependency(current.error);
    if(!current || (current.data && !uuid(current.data.org_id)))return failure(503,'authorization_unavailable');
    if(current.data)org=current.data.org_id.toLowerCase();
    else {
     const defaults=[...new Set(active.filter(x=>x.is_default===true).map(x=>x.org_id.toLowerCase()))];
     const all=[...new Set(active.map(x=>x.org_id.toLowerCase()))];
     if(defaults.length===1)org=defaults[0];
     else if(defaults.length===0&&all.length===1)org=all[0];
     else return failure(all.length?400:403,all.length?'organization_required':'no_membership');
    }
   }
  }
  const projected=active.filter(x=>same(x.org_id,org));
  if(!projected.length)return failure(403,'no_membership');
  const canonical=await db.from('org_members').select('org_id,user_id,role,is_active').eq('org_id',org).eq('user_id',user.id).eq('is_active',true);
  if(canonical?.error)return dependency(canonical.error);
  if(!Array.isArray(canonical?.data))return failure(503,'authorization_unavailable');
  const current=canonical.data.filter(x=>same(x.org_id,org)&&same(x.user_id,user.id)&&x.is_active===true);
  const cr=new Set(current.map(x=>x.role)),pr=new Set(projected.map(x=>x.role));
  if(cr.size!==1 || pr.size!==1)return failure(403,'forbidden');
  const role=[...cr][0];if(!roles.has(role)||!pr.has(role))return failure(403,'forbidden');
  // Single authorized self-scope predicate from 2B.4: active org + coherent live memberships.
  // No organization table access, actor parameter, privileged fallback or cached permission.
  const organization=await db.rpc('read_geofence_organization_role',{p_org:org});
  if(organization?.error)return dependency(organization.error);
  if(!organization)return failure(503,'authorization_unavailable');
  if(organization.data!==role)return failure(403,'forbidden');
  const manager=role==='owner'||role==='admin';
  if(req.method==='POST'&&!manager)return failure(403,'forbidden');
  return {ok:true,ctx:Object.freeze({org_id:org,tenant_id:org,user_id:user.id,role,manager}),user,sbDb:db,env:{supabase_url:url,has_service_role:Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SERVICE_KEY)}};
 }catch(error){return dependency(error);}
}

function validDay(value) {
 return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value+'T00:00:00Z')) && new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}
export async function filterGeofenceRows({db,context,rows,legacy=false,now=new Date()}) {
 try {
  if(!Array.isArray(rows))return failure(503,'geofence_catalog_unavailable');
  const scoped=rows.filter(x=>same(x.org_id,context.org_id));
  if(context.manager)return {ok:true,items:scoped};
  const assignments=await db.from('tracker_assignments').select('org_id,tracker_user_id,geofence_id,active,start_date,end_date').eq('org_id',context.org_id).eq('tracker_user_id',context.user_id);
  if(assignments?.error)return dependency(assignments.error);
  if(!Array.isArray(assignments?.data))return failure(503,'authorization_unavailable');
  const today=now.toISOString().slice(0,10);
  const ids=new Set(assignments.data.filter(x=>same(x.org_id,context.org_id)&&same(x.tracker_user_id,context.user_id)&&(x.active===true||x.active===null)&&uuid(x.geofence_id)&&validDay(x.start_date)&&validDay(x.end_date)&&x.start_date<=today&&today<=x.end_date).map(x=>x.geofence_id.toLowerCase()));
  let fences=scoped;
  if(legacy){
   const result=await db.from('geofences').select('id,org_id,source_geocerca_id,active,is_default').eq('org_id',context.org_id).eq('active',true);
   if(result?.error)return dependency(result.error);
   if(!Array.isArray(result?.data))return failure(503,'geofence_catalog_unavailable');
   fences=result.data;
  }
  // Default access requires the already verified, coherent active tracker memberships.
  const eligible=fences.filter(x=>same(x.org_id,context.org_id)&&x.active===true&&(ids.has(String(x.id).toLowerCase())||x.is_default===true));
  const allowed=new Set(eligible.map(x=>legacy?x.source_geocerca_id:x.id).filter(uuid).map(x=>x.toLowerCase()));
  return {ok:true,items:scoped.filter(x=>uuid(x.id)&&allowed.has(x.id.toLowerCase())&&(!legacy||x.is_deleted!==true))};
 }catch(error){return dependency(error);}
}
