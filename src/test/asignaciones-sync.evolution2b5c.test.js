import { afterEach, expect, it, vi } from 'vitest';
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }));
import { createClient } from '@supabase/supabase-js';
import handler from '../../api/asignaciones.js';
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it.each(['inactive', 'active'])('PATCH %s synchronizes the tracker state and preserves references', async status => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-test');
  vi.stubEnv('SUPABASE_SERVICE_KEY', 'service-test');
  const current = { id:'assignment-test', org_id:'org-test', personal_id:'person-test', user_id:'tracker-test', geofence_id:'geofence-test', activity_id:'activity-test', start_time:'2026-12-28T05:00:00Z', end_time:'2026-12-29T04:59:00Z', status:'active', estado:'activa', frequency_minutes:5 };
  let patch, synchronized;
  const userDb = { from(table) {
    const q = { select(){return q;}, eq(){return q;}, update(fields){patch=fields;return q;}, single:async()=>({data:patch?{...current,...patch}:current,error:null}), maybeSingle:async()=>({data:{user_id:'tracker-test'},error:null}), then(resolve,reject){return Promise.resolve({data:[],error:null}).then(resolve,reject);} };
    expect(['asignaciones','personal']).toContain(table);
    return q;
  }};
  const adminDb = { from(table) {
    expect(table).toBe('tracker_assignments');
    const q = { delete(){return q;}, eq(){return q;}, is(){return q;}, insert(rows){synchronized=rows[0];return q;}, select(){return q;}, single:async()=>({data:{id:'tracker-assignment-test'},error:null}), then(resolve,reject){return Promise.resolve({error:null}).then(resolve,reject);} };
    return q;
  }};
  createClient.mockImplementation((_url,key)=>key==='service-test'?adminDb:userDb);
  const res={setHeader:vi.fn(),end:vi.fn()};
  await handler({method:'PATCH',body:{id:current.id,org_id:current.org_id,status},headers:{authorization:'Bearer synthetic-test'}},res);
  expect(res.statusCode).toBe(200);
  expect(JSON.parse(res.end.mock.calls[0][0])).toMatchObject({ok:true,tracker_sync_ok:true});
  expect(patch).toMatchObject({status,estado:status==='active'?'activa':'inactiva'});
  expect(synchronized).toMatchObject({active:status==='active',org_id:current.org_id,tenant_id:current.org_id,tracker_user_id:current.user_id,geofence_id:current.geofence_id,activity_id:current.activity_id,frequency_minutes:5});
  expect(current.status).toBe('active');
  expect(current.estado).toBe('activa');
});
