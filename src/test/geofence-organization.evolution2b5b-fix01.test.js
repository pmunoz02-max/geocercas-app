import {describe,it,expect,vi,beforeEach} from 'vitest';
import {fixture,ORG,URL} from './geofenceAuthorizationFixture.js';
import {authorizeGeofenceRequest} from '../../server/api-lib/geofence-authorization.js';
beforeEach(()=>vi.stubEnv('VERCEL_ENV','preview'));
const check=f=>authorizeGeofenceRequest({req:{method:'GET',url:'/?org_id='+ORG,headers:{authorization:'Bearer valid'}},createClient:f.create,url:URL,anonKey:'test-anon'});
describe('FIX01 organization authorization capability',()=>{
 for(const role of ['owner','admin','tracker'])it('allows only coherent '+role+' using user JWT',async()=>{const f=fixture(role);expect((await check(f)).ctx.role).toBe(role);expect(f.state.calls.filter(x=>x.table==='organizations')).toEqual([]);expect(f.state.calls.find(x=>x.rpc==='read_geofence_organization_role').args).toEqual({p_org:ORG});expect(f.state.clients.every(x=>x.key==='test-anon')).toBe(true);expect(f.state.writes).toEqual([]);});
 for(const data of [null,{},true,[],['owner'],'admin','OWNER'])it('rejects invalid or mismatched predicate '+JSON.stringify(data),async()=>{const f=fixture();f.db.rpc.mockResolvedValue({data,error:null});expect((await check(f)).status).toBe(403);});
 it('missing SQL fails unavailable without table fallback',async()=>{const f=fixture();f.db.rpc.mockResolvedValue({error:{code:'PGRST202',message:'private internal'}});const r=await check(f);expect(r).toMatchObject({status:503,error:'authorization_unavailable'});expect(f.state.calls.some(x=>x.table==='organizations')).toBe(false);expect(JSON.stringify(r)).not.toContain('private');});
 it('permission revoked fails closed without fallback',async()=>{const f=fixture();f.db.rpc.mockResolvedValue({error:{code:'42501',message:'private'}});expect((await check(f)).status).toBe(500);expect(f.state.clients).toHaveLength(1);});
 it('second-request revocation never uses cached proof',async()=>{const f=fixture();expect((await check(f)).ok).toBe(true);f.state.tables.memberships[0].revoked_at='2026-12-28T00:00:00Z';expect((await check(f)).status).toBe(403);});
 it('revocation between preliminary membership reads and predicate denied',async()=>{const f=fixture();const rpc=f.db.rpc.getMockImplementation();f.db.rpc.mockImplementation((...args)=>{f.state.tables.memberships[0].revoked_at='2026-12-28T00:00:00Z';return rpc(...args);});expect((await check(f)).status).toBe(403);expect(f.state.writes).toEqual([]);});
});
