import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {readFileSync} from 'node:fs';
const metric=vi.hoisted(()=>({insert:vi.fn(async()=>({error:null}))}));
vi.mock('../lib/supabaseClient',()=>({supabase:{from:()=>({insert:metric.insert})},getMemoryAccessToken:()=>null}));
import {upsertPositionCompat} from '../lib/trackerApi';
beforeEach(()=>{localStorage.clear();localStorage.setItem('tracker_access_token','synthetic-runtime-only');metric.insert.mockClear();});afterEach(()=>{localStorage.clear();vi.unstubAllGlobals();});
it.each([true,undefined])('GPS acknowledgement telemetry excludes locations and distinguishes receipt=%s',async stored=>{
 vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({ok:true,...(stored===undefined?{}:{stored})}))));
 const sample=Object.freeze({orgId:'org',userId:'user',lat:25.1234567,lng:75.7654321,at:'2026-12-31T00:00:00Z',client_position_id:'30000000-0000-4000-8000-000000000001'});
 await upsertPositionCompat(sample);expect(metric.insert).toHaveBeenCalledOnce();const event=metric.insert.mock.calls[0][0];
 expect(event.meta).toEqual({signal:'position_request_acknowledged',persistence:stored?'explicit_receipt':'legacy_ack'});
 expect(JSON.stringify(event)).not.toMatch(/25.1234567|75.7654321|lat|lng|coordinate/);
 const sent=JSON.parse(fetch.mock.calls[0][1].body);expect(sent).toMatchObject({lat:sample.lat,lng:sample.lng,client_position_id:sample.client_position_id,recorded_at:sample.at});
});
it('privacy exclusion never emits acknowledgement telemetry',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>Response.json({ok:true,stored:false,reason:'outside_assigned_geofence'})));
 await expect(upsertPositionCompat({orgId:'org',userId:'user',lat:25,lng:75})).rejects.toThrow('position_not_stored');expect(metric.insert).not.toHaveBeenCalled();
});
it('diagnostic boundaries do not log raw GPS rows or SQL response bodies',()=>{
 const dashboard=readFileSync('src/pages/TrackerDashboard.jsx','utf8'),server=readFileSync('api/send-position.js','utf8');
 expect(dashboard).not.toMatch(/latestRows raw|fallbackRows raw|finalRows raw|latest_lat:/);
 expect(server).not.toMatch(/body:.*responseJson|fatal["'], error|body:.*slice/);
});
