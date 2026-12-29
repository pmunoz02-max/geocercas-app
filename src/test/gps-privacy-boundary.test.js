import {describe,it,expect,vi,afterEach} from 'vitest';
import {forwardLegacyGps} from '../../lib/gps-legacy-forward.js';
import {ingestGps3B} from '../../server/api-lib/gps-ingestion.js';
const preview='https://mujwsfhkocsuuahlrssn.supabase.co';
const raw=' {"lat":0,"lng":0,"recorded_at":"2026-12-29T10:00:00.123456Z","client_position_id":"30000000-0000-4000-8000-000000000001"} ';
const request=(body=raw,headers={'x-runtime-token':'existing-runtime'})=>new Request('https://example.invalid/functions/v1/send_position',{method:'POST',headers,body});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();vi.resetModules();});
describe('Legacy GPS adapter cannot independently store coordinates',()=>{
 it('forwards original bytes and stable UUID only to the Preview canonical receiver',async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({ok:true,stored:true,duplicate:true}),{status:200}));
  const result=await forwardLegacyGps(request(),{supabaseUrl:preview,fetchImpl:fetcher});expect(result.status).toBe(200);
  expect(fetcher).toHaveBeenCalledOnce();const [url,options]=fetcher.mock.calls[0];expect(url).toBe('https://preview.tugeocercas.com/api/send-position');
  expect(new TextDecoder().decode(options.body)).toBe(raw);expect(options.headers.Authorization).toBe('Bearer existing-runtime');expect(options.headers.apikey).toBeUndefined();
 });
 it('does not acknowledge a privacy exclusion',async()=>{const r=await forwardLegacyGps(request(),{supabaseUrl:preview,fetchImpl:async()=>Response.json({ok:true,stored:false,reason:'outside_assigned_geofence'})});expect(await r.json()).toEqual({ok:true,stored:false,reason:'position_not_stored'});});
 it('preserves 422 without converting privacy policy to an auth failure or leaking detail',async()=>{const r=await forwardLegacyGps(request(),{supabaseUrl:preview,fetchImpl:async()=>Response.json({ok:false,stored:false,error:'gps_privacy_restricted',detail:'SECRET SQL'},{status:422})});expect(r.status).toBe(422);expect(await r.json()).toEqual({ok:false,stored:false,error:'gps_privacy_restricted'});});
 it('rejects contradictory runtime identities before transport',async()=>{const fetcher=vi.fn();const r=await forwardLegacyGps(request(raw,{'x-runtime-token':'one',authorization:'Bearer another'}),{supabaseUrl:preview,fetchImpl:fetcher});expect(r.status).toBe(409);expect(fetcher).not.toHaveBeenCalled();});
 it('does not expose unexpected success details',async()=>{const r=await forwardLegacyGps(request(),{supabaseUrl:preview,fetchImpl:async()=>Response.json({ok:true,stored:true,detail:'SECRET'})});expect(await r.json()).toEqual({ok:true,stored:true});});
 it('retains the legitimate old success contract without inventing a receipt',async()=>{const r=await forwardLegacyGps(request(),{supabaseUrl:preview,fetchImpl:async()=>Response.json({ok:true})});expect(await r.json()).toEqual({ok:true});});
 it('fails closed outside Preview',async()=>{const fetcher=vi.fn();expect((await forwardLegacyGps(request(),{supabaseUrl:'https://different.invalid',fetchImpl:fetcher})).status).toBe(404);expect(fetcher).not.toHaveBeenCalled();});
 it('bounds the streamed body before forwarding',async()=>{const fetcher=vi.fn();expect((await forwardLegacyGps(request('x'.repeat(65537)),{supabaseUrl:preview,fetchImpl:fetcher})).status).toBe(413);expect(fetcher).not.toHaveBeenCalled();});
 it('preserves a 503 network outcome with no false confirmation',async()=>{const r=await forwardLegacyGps(request(),{supabaseUrl:preview,fetchImpl:async()=>{throw Error('INTERNAL');}});expect(r.status).toBe(503);expect(await r.json()).toEqual({ok:false,error:'gps_ingestion_unavailable'});});
 it('does not confirm malformed successful JSON',async()=>{const r=await forwardLegacyGps(request(),{supabaseUrl:preview,fetchImpl:async()=>new Response('not json',{status:200})});expect(r.status).toBe(502);});
});
describe('Privacy errors preserve the original pending operation',()=>{
 it.each([['PT422','gps_privacy_restricted',422],['PT503','gps_privacy_unavailable',503]])('3B normalizes %s safely',async(code,message,status)=>{
  vi.stubEnv('GEOFIELD_GPS_3B_ENABLED','true');vi.stubEnv('SUPABASE_URL',preview);vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','synthetic-key');vi.stubEnv('VERCEL_ENV','preview');vi.stubEnv('VERCEL_GIT_COMMIT_REF','preview');
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,status:400,json:async()=>({code,message,details:'SECRET'})})));
  const body=Object.freeze(JSON.parse(raw));const result=await ingestGps3B({body,orgId:'org',userId:'user',runtimeToken:'existing'});expect(result.status).toBe(status);expect(result.body).toEqual({ok:false,error:message});expect(body.recorded_at).toBe('2026-12-29T10:00:00.123456Z');
 });
 it.each([['PT422',422,'gps_privacy_restricted'],['PT503',503,'gps_privacy_unavailable']])('3A handles SQL %s without session-clearing 403',async(code,status,message)=>{
  vi.stubEnv('SUPABASE_URL','https://example.invalid');vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','synthetic-key');vi.stubEnv('GEOFIELD_GPS_3B_ENABLED','false');vi.spyOn(console,'log').mockImplementation(()=>{});
  let inserted;
  vi.stubGlobal('fetch',vi.fn(async(url,options={})=>{
   const path=new URL(url).pathname;let rows;
   if(path.endsWith('/tracker_runtime_sessions'))rows=[{id:'s',org_id:'org',tracker_user_id:'user',active:true,expires_at:new Date(Date.now()+60000).toISOString()}];
   else if(path.endsWith('/memberships'))rows=[{user_id:'user'}];
   else if(path.endsWith('/personal'))rows=[{id:'p'}];
   else if(path.endsWith('/asignaciones'))rows=[{id:'a',org_id:'org',user_id:'user',geofence_id:'f',status:'active'}];
   else if(path.endsWith('/geofences'))rows=[{id:'f',org_id:'org',lat:0,lng:0,radius_m:100,active:true}];
   else if(path.endsWith('/tracker_positions')&&options.method==='POST'){inserted=JSON.parse(options.body);return {ok:false,status:422,text:async()=>JSON.stringify({code,message:'INTERNAL SQL',details:'SECRET'})};}
   else if(path.endsWith('/tracker_positions'))rows=[];else throw Error('unexpected');
   return {ok:true,status:200,json:async()=>rows,text:async()=>JSON.stringify(rows)};
  }));
  const {default:handler}=await import('../../api/send-position.js');const res={status:vi.fn().mockReturnThis(),json:vi.fn()};const body=JSON.parse(raw);
  await handler({method:'POST',headers:{authorization:'Bearer existing'},body},res);expect(res.status).toHaveBeenCalledWith(status);expect(res.json).toHaveBeenCalledWith({ok:false,stored:false,error:message});expect(inserted[0].client_position_id).toBe(body.client_position_id);
 });
});
