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

describe('Evolution 3A acquisition integrity',()=>{
 it.each([{lat:true},{lat:''},{lat:[]},{lat:{}},{lat:91},{lng:-181},{accuracy:-1},{accuracy:true},{accuracy:''},{accuracy:'invalid'}])('rejects malformed facts before persistence %j',async body=>{
  const res=response();await handler(req(body),res);expect(res.status).toHaveBeenCalledWith(400);expect(inserted).toBeNull();
 });
 it.each(['2026-02-30T12:00:00Z','yesterday','',123,'2026-12-01T12:00:00'])('does not replace invalid capture time %j',async at=>{
  const res=response();await handler(req({at}),res);expect(res.json).toHaveBeenCalledWith({ok:false,error:'invalid_recorded_at'});expect(inserted).toBeNull();
 });
 it.each(['recorded_at','recordedAt','timestamp','at'])('preserves exact historical time from %s',async field=>{
  const at='2026-04-01T10:20:30.123456-05:00';const res=response();await handler(req({[field]:at}),res);expect(inserted.recorded_at).toBe(at);
 });
 it('preserves priority of original timestamp aliases',async()=>{await handler(req({recorded_at:'2026-01-01T00:00:00Z',at:'2026-12-01T00:00:00Z'}),response());expect(inserted.recorded_at).toBe('2026-01-01T00:00:00Z');});
 it.each([{speed:0,accuracy:0},{speed:35,accuracy:1200},{speed:150,accuracy:3}])('does not impose worker or fleet thresholds %j',async sample=>{await handler(req(sample),response());expect(inserted).toMatchObject(sample);});
 it('keeps distinct observations at the same location and time',async()=>{
  const at='2026-12-01T00:00:00Z';await handler(req({at,client_position_id:'fb5ee4ca-e874-436a-80f1-3c4fd37ed065'}),response());await handler(req({at,client_position_id:'fb5ee4ca-e874-436a-80f1-3c4fd37ed066'}),response());
  expect(fetcher.mock.calls.filter(([,o])=>o.method==='POST')).toHaveLength(2);
 });
 it('handles explicit historical circles as the catalog does',async()=>{
  const original=fetcher.getMockImplementation();fetcher.mockImplementation((url,options)=>new URL(url).pathname.endsWith('/geofences') ? Promise.resolve({ok:true,json:async()=>[{id:'g',active:true,geojson:{type:'Feature',properties:{shape:'circle',center:{lat:0,lng:0},radius_m:100},geometry:{type:'Point',coordinates:[0,0]}}}]}) : original(url,options));
  await handler(req({}),response());expect(inserted).not.toBeNull();
 });
 it('does not leak unexpected internal failures',async()=>{
  const original=fetcher.getMockImplementation();fetcher.mockImplementation((url,options)=>new URL(url).pathname.endsWith('/personal') ? Promise.reject(Error('secret SQL internal')) : original(url,options));
  const res=response();await handler(req({}),res);expect(res.status).toHaveBeenCalledWith(500);expect(res.json).toHaveBeenCalledWith({ok:false,error:'send_position_proxy_failed'});
 });
});
