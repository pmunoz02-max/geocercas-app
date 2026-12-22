import {describe,it,expect,vi} from 'vitest';
import crypto from 'node:crypto';
import {resolveReconciliationIdentity as resolve} from '../../server/operations/reconciliationIdentity.js';
const org='5500b0ab-fa37-4232-89ae-31d70ccc56a9',user='49715346-0f7b-4f81-9286-c27000263c0b',other='28b86cea-e91d-4926-8770-755fbc31a5d1';
const request={headers:{authorization:'Bearer synthetic'}};
const denied={ok:false,status:403,error:'forbidden'},unauth={ok:false,status:401,error:'authentication_required'},offline={ok:false,status:503,error:'identity_unavailable'},unexpected={ok:false,status:500,error:'request_failed'};
function fixture({runtime=false,role='tracker'}={}){
 const rows={organizations:{data:{id:org,active:true,suspended:false}},memberships:{data:[{org_id:org,user_id:user,role,revoked_at:null}]},org_members:{data:[{org_id:org,user_id:user,role,is_active:true}]},tracker_runtime_sessions:{data:runtime?{org_id:org,tracker_user_id:user,active:true,revoked_at:null,expires_at:'2099-01-01T00:00:00Z'}:null}};
 const queries=[];
 const db={auth:{getUser:vi.fn(async()=>runtime?{error:{code:'bad_jwt',status:401}}:{data:{user:{id:user}}})},from:vi.fn(table=>{
  const filters=[];queries.push({table,filters});
  const q={select:vi.fn(()=>q),eq:vi.fn((...args)=>{filters.push(args);return q;}),is:vi.fn((...args)=>{filters.push(args);return q;}),maybeSingle:vi.fn(async()=>rows[table]),then:(yes,no)=>Promise.resolve(rows[table]).then(yes,no)};return q;
 })};return {db,rows,queries};
}
describe('reconciliation identity boundary only',()=>{
 it.each([undefined,{}, {authorization:''},{authorization:'Basic x'},{authorization:['Bearer synthetic']},{authorization:'Bearer a b'}])('missing/malformed credentials: 401 (%j)',async(headers)=>{const {db}=fixture();expect(await resolve(db,{headers},org)).toEqual(unauth);expect(db.auth.getUser).not.toHaveBeenCalled();});
 it('invalid organization rejected locally without shared UUID changes',async()=>{const {db}=fixture();expect(await resolve(db,request,'invalid')).toEqual({ok:false,status:400,error:'invalid_org'});expect(db.from).not.toHaveBeenCalled();});
 it.each(['owner','admin','tracker'])('web canonical role %s',async(role)=>{const {db}=fixture({role});const result=await resolve(db,request,org);expect(result).toEqual({ok:true,context:{orgId:org,userId:user,runtime:false,role,manager:role!=='tracker'}});expect(Object.isFrozen(result.context)).toBe(true);});
 it('never trusts body or identity/runtime headers',async()=>{const {db}=fixture({role:'owner'});const req={headers:{...request.headers,'x-tracker-runtime':'1','x-operations-user':other},body:{actor:other,userId:other,runtime:true,org_id:other}};expect((await resolve(db,req,org)).context).toMatchObject({userId:user,orgId:org,runtime:false,role:'owner'});});
 it.each(['bad_jwt','jwt_expired','session_not_found'])('rejected token %s stays 401 without runtime session',async(code)=>{const {db}=fixture();db.auth.getUser.mockResolvedValue({error:{code,status:401,message:'SECRET'}});expect(await resolve(db,request,org)).toEqual(unauth);});
 it('runtime comes from verified persisted session',async()=>{const {db,queries}=fixture({runtime:true});expect((await resolve(db,request,org)).context).toMatchObject({runtime:true,userId:user,manager:false});expect(queries.find(q=>q.table==='tracker_runtime_sessions').filters).toContainEqual(['access_token_hash',crypto.createHash('sha256').update('synthetic').digest('hex')]);});
 it.each([{active:false},{revoked_at:'2026-01-01'},{expires_at:'2000-01-01T00:00:00Z'},{expires_at:'invalid'}])('rejects invalid/revoked runtime %j',async(change)=>{const {db,rows}=fixture({runtime:true});Object.assign(rows.tracker_runtime_sessions.data,change);expect(await resolve(db,request,org)).toEqual(unauth);});
 it('expired at exact boundary',async()=>{const {db,rows}=fixture({runtime:true});expect(await resolve(db,request,org,{now:()=>Date.parse(rows.tracker_runtime_sessions.data.expires_at)})).toEqual(unauth);});
 it('runtime organization mismatch is forbidden without reading other scopes',async()=>{const {db,rows,queries}=fixture({runtime:true});rows.tracker_runtime_sessions.data.org_id=other;expect(await resolve(db,request,org)).toEqual(denied);expect(queries.map(q=>q.table)).toEqual(['tracker_runtime_sessions']);});
 it.each(['owner','admin'])('runtime cannot assume %s role',async(role)=>{const {db}=fixture({runtime:true,role});expect(await resolve(db,request,org)).toEqual(denied);});
 it.each(['organizations','memberships','org_members'])('unavailable %s is 503',async(table)=>{const {db,rows}=fixture();rows[table]={error:{code:'PGRST000',message:'SQL SECRET'}};expect(await resolve(db,request,org)).toEqual(offline);});
 it('Auth unavailable does not fall back or become 403',async()=>{const {db}=fixture();db.auth.getUser.mockResolvedValue({error:{status:503,message:'SECRET'}});expect(await resolve(db,request,org)).toEqual(offline);expect(db.from).not.toHaveBeenCalled();});
 it('runtime lookup unavailable is not token rejection',async()=>{const {db,rows}=fixture({runtime:true});rows.tracker_runtime_sessions={error:{code:'57014'}};expect(await resolve(db,request,org)).toEqual(offline);});
 it.each(['ECONNRESET','ETIMEDOUT','08006'])('dependency rejection %s is 503',async(code)=>{const {db}=fixture();db.auth.getUser.mockRejectedValue(Object.assign(Error('SECRET'),{code}));expect(await resolve(db,request,org)).toEqual(offline);});
 it('AuthRetryableFetchError maps to 503',async()=>{const {db}=fixture();db.auth.getUser.mockRejectedValue({name:'AuthRetryableFetchError'});expect(await resolve(db,request,org)).toEqual(offline);});
 it('unexpected exceptions have safe public error',async()=>{const {db}=fixture();db.auth.getUser.mockRejectedValue(Error('SQL password SECRET stack'));expect(await resolve(db,request,org)).toEqual(unexpected);});
 it.each(['organizations','memberships','org_members'])('unexpected database failure %s remains 500',async(table)=>{const {db,rows}=fixture();rows[table]={error:{code:'XX000',message:'SECRET'}};expect(await resolve(db,request,org)).toEqual(unexpected);});
 it.each(['memberships','org_members'])('revocation in %s prevents access',async(table)=>{const {db,rows}=fixture();rows[table].data=[];expect(await resolve(db,request,org)).toEqual(denied);});
 it('checks revocation anew on every call',async()=>{const {db,rows}=fixture();expect((await resolve(db,request,org)).ok).toBe(true);rows.org_members.data[0].is_active=false;expect(await resolve(db,request,org)).toEqual(denied);expect(db.auth.getUser).toHaveBeenCalledTimes(2);});
 it.each(['memberships','org_members'])('rejects cross-org/user rows in %s',async(table)=>{const {db,rows}=fixture();rows[table].data[0].org_id=other;expect(await resolve(db,request,org)).toEqual(denied);rows[table].data[0].org_id=org;rows[table].data[0].user_id=other;expect(await resolve(db,request,org)).toEqual(denied);});
 it.each([{active:false},{suspended:true}])('organization disabled %j',async(change)=>{const {db,rows}=fixture();Object.assign(rows.organizations.data,change);expect(await resolve(db,request,org)).toEqual(denied);});
 it('revoked membership row is never accepted',async()=>{const {db,rows}=fixture();rows.memberships.data[0].revoked_at='2026-01-01';expect(await resolve(db,request,org)).toEqual(denied);});
 it('multiple membership roles do not upgrade canonical tracker',async()=>{const {db,rows}=fixture();rows.memberships.data.push({...rows.memberships.data[0],role:'owner'});expect((await resolve(db,request,org)).context).toMatchObject({role:'tracker',manager:false});});
 it('conflicting canonical roles fail closed',async()=>{const {db,rows}=fixture();rows.org_members.data.push({...rows.org_members.data[0],role:'owner'});expect(await resolve(db,request,org)).toEqual(denied);});
 it('unknown canonical role cannot authorize',async()=>{const {db}=fixture({role:'viewer'});expect(await resolve(db,request,org)).toEqual(denied);});
 it('queries every organization and actor explicitly',async()=>{const {db,queries}=fixture();await resolve(db,request,org);for(const q of queries.filter(q=>['memberships','org_members'].includes(q.table))){expect(q.filters).toContainEqual(['org_id',org]);expect(q.filters).toContainEqual(['user_id',user]);}});
 it('case-insensitive UUID identity without changing historical payloads',async()=>{const {db,rows}=fixture();rows.organizations.data.id=org.toUpperCase();rows.org_members.data[0].user_id=user.toUpperCase();expect((await resolve(db,request,org.toUpperCase())).ok).toBe(true);});
 it('incomplete Auth response is unavailable, not invalid credentials',async()=>{const {db}=fixture();db.auth.getUser.mockResolvedValue({data:{user:null},error:null});expect(await resolve(db,request,org)).toEqual(offline);expect(db.from).not.toHaveBeenCalled();});
 it('PostgREST fetch failure is unavailable',async()=>{const {db,rows}=fixture();rows.memberships={error:{code:'',message:'TypeError: fetch failed',details:'SECRET'}};expect(await resolve(db,request,org)).toEqual(offline);});
 it('runtime may have multiple memberships but stays tracker',async()=>{const {db,rows}=fixture({runtime:true});rows.memberships.data.push({...rows.memberships.data[0],role:'owner'});expect((await resolve(db,request,org)).context).toMatchObject({runtime:true,role:'tracker',manager:false});});
 it('runtime canonical elevation forbidden even with tracker membership',async()=>{const {db,rows}=fixture({runtime:true});rows.org_members.data[0].role='owner';expect(await resolve(db,request,org)).toEqual(denied);});
 it('runtime requires active tracker membership despite canonical tracker',async()=>{const {db,rows}=fixture({runtime:true});rows.memberships.data[0].role='admin';expect(await resolve(db,request,org)).toEqual(denied);});

});
