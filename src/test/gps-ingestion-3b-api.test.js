import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let handler, fetcher, inserted;
const req = body => ({ method: 'POST', headers: { authorization: 'Bearer mock-runtime' }, body: { lat: 0, lng: 0, accuracy: 4.7, ...body } });
const response = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn() });

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('SUPABASE_URL', 'https://example.invalid');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-only');
  vi.spyOn(console, 'log').mockImplementation(() => {});
  inserted = null;
  fetcher = vi.fn(async (url, options = {}) => {
    const path = new URL(url).pathname;
    let rows;
    if (path.endsWith('/tracker_runtime_sessions')) rows = [{ id: 'session', org_id: 'org', tracker_user_id: 'user', active: true, expires_at: new Date(Date.now()+60000).toISOString() }];
    else if (path.endsWith('/memberships')) rows = [{user_id:'user'}];
    else if (path.endsWith('/personal')) rows = [{id:'person'}];
    else if (path.endsWith('/asignaciones')) rows = [{id:'assignment',org_id:'org',user_id:'user',personal_id:'person',geofence_id:'geofence',status:'active'}];
    else if (path.endsWith('/geofences')) rows = [{id:'geofence',org_id:'org',lat:0,lng:0,radius_m:100,active:true}];
    else if (path.endsWith('/tracker_positions') && options.method === 'GET') rows = [];
    else if (path.endsWith('/tracker_positions') && options.method === 'POST') { inserted = JSON.parse(options.body)[0]; rows = [{id:'position'}]; }
    else throw new Error('Unexpected request '+path);
    return {ok:true,status:200,json:async()=>rows,text:async()=>JSON.stringify(rows)};
  });
  vi.stubGlobal('fetch', fetcher);
  handler = (await import('../../api/send-position.js')).default;
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });

describe('3B disabled-by-default API integration',()=>{
 const at='2026-12-01T00:00:00.123456Z',id='fb5ee4ca-e874-436a-80f1-3c4fd37ed065';
 function enable(){vi.stubEnv('GEOFIELD_GPS_3B_ENABLED','true');vi.stubEnv('VERCEL_ENV','preview');vi.stubEnv('VERCEL_GIT_COMMIT_REF','preview');vi.stubEnv('SUPABASE_URL','https://mujwsfhkocsuuahlrssn.supabase.co');}
 it('uses only one RPC after auth, preserving original payload',async()=>{
  enable();const original=fetcher.getMockImplementation();let raw;
  fetcher.mockImplementation(async(url,options={})=>{
   if(new URL(url).pathname.endsWith('/rpc/ingest_tracker_observation_preview')){raw=JSON.parse(options.body);return {ok:true,status:200,json:async()=>({schema_version:1,kind:'tracker_ingest_receipt',ok:true,stored:true,duplicate:false,receipt_id:id,position_id:id,org_id:'org',user_id:'user',recorded_at:at,idempotency:'client_uuid',evaluation:'processing_time_context',events_created:0})};}
   return original(url,options);
  });
  const payload={lat:0,lng:0,accuracy:4.7,at,client_position_id:id},res=response();await handler(req(payload),res);
  expect(res.status).toHaveBeenCalledWith(200);expect(raw.p_sample).toEqual(payload);expect(inserted).toBeNull();expect(fetcher.mock.calls.some(([url])=>new URL(url).pathname.endsWith('/geofences'))).toBe(false);
 });
 it('does not fall back to independent inserts if the SQL contract is absent',async()=>{
  enable();const original=fetcher.getMockImplementation();fetcher.mockImplementation(async(url,options)=>new URL(url).pathname.endsWith('/rpc/ingest_tracker_observation_preview')?{ok:false,status:404,json:async()=>({code:'PGRST202',message:'internal detail'})}:original(url,options));
  const res=response();await handler(req({at,client_position_id:id}),res);expect(res.status).toHaveBeenCalledWith(503);expect(inserted).toBeNull();expect(res.json).toHaveBeenCalledWith({ok:false,error:'gps_ingestion_unavailable'});
 });
});
