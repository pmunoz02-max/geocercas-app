import crypto from 'node:crypto';

// Separate boundary for the future reconciliation API; existing consumers are unchanged.
const identifier = value => typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const same = (a,b) => identifier(a) && identifier(b) && a.toLowerCase() === b.toLowerCase();
const roles = new Set(['owner','admin','tracker']);
const rejectedTokens = new Set(['bad_jwt','invalid_jwt','jwt_expired','session_not_found','session_expired','user_not_found','refresh_token_not_found']);
const unavailableCodes = new Set(['ECONNREFUSED','ECONNRESET','ETIMEDOUT','ENOTFOUND','EAI_AGAIN','UND_ERR_CONNECT_TIMEOUT','57014','55P03','40P01','53300','53400','57P01','57P02','57P03','PGRST000','PGRST001','PGRST002','PGRST003','PGRST202','PGRST205','42P01','42883']);
const failure = (status,error) => ({ok:false,status,error});
function unavailable(error) {
 return error && (unavailableCodes.has(error.code) || String(error.code || '').startsWith('08') || error.status === 429 || error.status >= 500 || error.name === 'AuthRetryableFetchError' || ['TypeError: fetch failed','FetchError: request failed'].includes(error.message) || unavailableCodes.has(error.cause?.code));
}
function dependencyFailure(error) {
 return unavailable(error) ? failure(503,'identity_unavailable') : failure(500,'request_failed');
}
function invalidToken(error) {
 return error && (rejectedTokens.has(error.code) || error.status === 401 || error.status === 403);
}

export async function resolveReconciliationIdentity(db, request, organization, {now = Date.now} = {}) {
 try {
  // Never use body.actor/body.runtime or the client runtime/user headers.
  const authorization=request?.headers?.authorization;
  const token=typeof authorization==='string' && /^Bearer ([^\s]+)$/i.exec(authorization)?.[1];
  if(!token)return failure(401,'authentication_required');
  if(!identifier(organization))return failure(400,'invalid_org');
  const org=organization.toLowerCase();
  const auth=await db.auth.getUser(token);
  if(!auth || typeof auth!=='object')return failure(503,'identity_unavailable');
  let userId,runtime=false;
  if(auth.error && !invalidToken(auth.error))return dependencyFailure(auth.error);
  if(!auth.error && !auth.data?.user)return failure(503,'identity_unavailable');
  if(!auth.error && auth.data?.user){
   if(!identifier(auth.data.user.id))return failure(500,'request_failed');
   userId=auth.data.user.id.toLowerCase();
  } else {
   // A runtime credential is established by its persisted, active session, never a flag.
   const session=await db.from('tracker_runtime_sessions')
    .select('org_id,tracker_user_id,expires_at,revoked_at,active')
    .eq('access_token_hash',crypto.createHash('sha256').update(token).digest('hex')).eq('active',true).maybeSingle();
   if(!session || typeof session!=='object')return failure(503,'identity_unavailable');
   if(session.error)return dependencyFailure(session.error);
   const row=session.data;
   if(!row || row.active!==true || row.revoked_at!==null || !Number.isFinite(Date.parse(row.expires_at)) || Date.parse(row.expires_at)<=now())return failure(401,'authentication_required');
   if(!identifier(row.tracker_user_id) || !identifier(row.org_id))return failure(500,'request_failed');
   if(!same(row.org_id,org))return failure(403,'forbidden');
   userId=row.tracker_user_id.toLowerCase();runtime=true;
  }
  const organizationResult=await db.from('organizations').select('id,active,suspended').eq('id',org).maybeSingle();
  if(!organizationResult)return failure(503,'identity_unavailable');
  if(organizationResult.error)return dependencyFailure(organizationResult.error);
  const organizationRow=organizationResult.data;
  if(!organizationRow || !same(organizationRow.id,org) || organizationRow.active!==true || organizationRow.suspended!==false)return failure(403,'forbidden');
  // Do not use maybeSingle for memberships: a user may hold several active roles.
  const membership=await db.from('memberships').select('org_id,user_id,role,revoked_at').eq('org_id',org).eq('user_id',userId).is('revoked_at',null);
  if(!membership)return failure(503,'identity_unavailable');
  if(membership.error)return dependencyFailure(membership.error);
  if(!Array.isArray(membership.data))return failure(503,'identity_unavailable');
  const active=membership.data.filter(row=>same(row.org_id,org)&&same(row.user_id,userId)&&row.revoked_at===null);
  if(!active.some(row=>roles.has(row.role)&&(!runtime||row.role==='tracker')))return failure(403,'forbidden');
  const canonical=await db.from('org_members').select('org_id,user_id,role,is_active').eq('org_id',org).eq('user_id',userId).eq('is_active',true);
  if(!canonical)return failure(503,'identity_unavailable');
  if(canonical.error)return dependencyFailure(canonical.error);
  if(!Array.isArray(canonical.data))return failure(503,'identity_unavailable');
  const current=canonical.data.filter(row=>same(row.org_id,org)&&same(row.user_id,userId)&&row.is_active===true);
  const currentRoles=new Set(current.map(row=>row.role));
  // Ambiguous canonical roles must never select the most privileged row.
  if(currentRoles.size!==1)return failure(403,'forbidden');
  const role=[...currentRoles][0];
  if(!roles.has(role)||(runtime&&role!=='tracker'))return failure(403,'forbidden');
  return {ok:true,context:Object.freeze({orgId:org,userId,runtime,role,manager:!runtime&&['owner','admin'].includes(role)})};
 } catch(error) {
  return dependencyFailure(error);
 }
}
