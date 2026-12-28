import { beforeEach, describe, expect, it, vi } from 'vitest';
import {fixture,request,ORG,OTHER,FENCE} from '../test/geofenceAuthorizationFixture.js';
const h=vi.hoisted(()=>({f:null}));
vi.mock('@supabase/supabase-js',()=>({createClient:(...args)=>h.f.create(...args)}));
vi.stubEnv('SUPABASE_URL','https://mujwsfhkocsuuahlrssn.supabase.co');
vi.stubEnv('SUPABASE_ANON_KEY','test-anon');
const handler=(await import('../../api/geofences.js')).default;
beforeEach(()=>{h.f=fixture();vi.stubEnv('VERCEL_ENV','preview');});
describe('geofence deletion organization isolation - pending SQL contract',()=>{
 it('uses the explicit organization and blocks mutation until SQL exists',async()=>{const r=await request(handler,{method:'POST',body:{action:'delete',orgId:ORG,id:FENCE}});expect(r.statusCode).toBe(503);expect(r.body.error).toBe('geofence_write_contract_unavailable');expect(h.f.state.calls.filter(x=>x.table==='memberships')[0].filters).toContainEqual(['org_id',ORG]);expect(h.f.state.writes).toEqual([]);});
 it('reads a string body once and resolves org_id',async()=>{const r=await request(handler,{method:'POST',body:JSON.stringify({action:'delete',org_id:ORG,id:FENCE})});expect(r.statusCode).toBe(503);expect(h.f.state.writes).toEqual([]);});
 it('rejects missing explicit membership without fallback',async()=>{const r=await request(handler,{method:'POST',org:OTHER,body:{action:'delete',orgId:OTHER,id:FENCE}});expect(r.statusCode).toBe(403);expect(h.f.state.writes).toEqual([]);});
 it('preserves referenced history without attempting deletion or deactivation',async()=>{const before=structuredClone(h.f.state.tables);const r=await request(handler,{method:'POST',body:{action:'delete',orgId:ORG,id:FENCE}});expect(r.statusCode).toBe(503);expect(h.f.state.writes).toEqual([]);expect(h.f.state.tables).toEqual(before);});
});
