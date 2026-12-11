import {it,expect,vi} from 'vitest';
import {createClient} from '@supabase/supabase-js';
import {createCoverageHandler} from '../../server/gps-coverage/index.js';
const org='11111111-1111-4111-8111-111111111111',user='22222222-2222-4222-8222-222222222222',fence='33333333-3333-4333-8333-333333333333',from='2026-11-28T00:00:00.000Z',to='2026-11-28T01:00:00.000Z';
const geometry={type:'MultiPolygon',coordinates:[[[[0,0],[2,0],[2,2],[0,2],[0,0]],[[0.5,0.5],[1,0.5],[1,1],[0.5,1],[0.5,0.5]]]]};
const response=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
async function run({membershipRole='owner',active=true,authError=false,activityFilter=false}={}){
 const fetcher=vi.fn(async(url,options={})=>{const u=new URL(url);let value;
  if(u.pathname==='/auth/v1/user'){if(authError)return new Response(JSON.stringify({msg:'invalid JWT'}),{status:401,headers:{'Content-Type':'application/json'}});value={id:user,aud:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};}
  else if(u.pathname==='/rest/v1/memberships'){expect(u.searchParams.get('org_id')).toBe('eq.'+org);expect(u.searchParams.get('revoked_at')).toBe('is.null');value=[{role:membershipRole}];}
  else if(u.pathname==='/rest/v1/org_members'){expect(u.searchParams.get('org_id')).toBe('eq.'+org);value=[{role:'owner',is_active:active}];}
  else if(u.pathname==='/rest/v1/geofences'){expect(new Headers(options.headers).get('Accept')).toBe('application/geo+json');expect(u.searchParams.get('select')).toContain('geom');expect(u.searchParams.get('org_id')).toBe('eq.'+org);value={type:'FeatureCollection',features:[{type:'Feature',properties:{id:fence,name:'Canonical shape'},geometry}]};}
  else if(u.pathname==='/rest/v1/activities'){expect(u.searchParams.get('org_id')).toBe('eq.'+org);value=[{id:'55555555-5555-4555-8555-555555555555',name:'Assigned activity',active:true}];}
  else if(u.pathname==='/rest/v1/asignaciones'){expect(u.searchParams.get('org_id')).toBe('eq.'+org);value=[{id:'44444444-4444-4444-8444-444444444444',activity_id:'55555555-5555-4555-8555-555555555555'}];}
  else if(u.pathname==='/rest/v1/rpc/read_gps_coverage_page'){const args=JSON.parse(options.body);expect(args.p_actor).toBe(user);expect(args.p_org).toBe(org);value={schema_version:1,source:'assigned_route_positions',historical_scope:'current_assignments_and_geometry',snapshot_at:'2026-11-28T02:00:00.123456+00:00',context_hash:'a'.repeat(32),window_from:from,window_to:to,has_more:false,next_cursor:null,excluded_without_receipt:0,items:[{id:'point',org_id:org,user_id:user,geofence_id:fence,assignment_id:'44444444-4444-4444-8444-444444444444',lat:1.5,lng:1.5,accuracy:5,is_mock:false,source:'native',recorded_at:from,created_at:'2026-11-28T01:30:00Z'}]};}
  else throw Error('Unexpected network request '+u.pathname);
  return new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json','Content-Range':'0-0/1'}});
 });
 const db=createClient('https://preview-fixture.supabase.co','public-fixture-key',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:fetcher}}),handler=createCoverageHandler({makeDb:()=>db,preview:()=>true}),reply=response();
 await handler({method:'GET',query:{org_id:org,mode:'analyze',from,to,...(activityFilter?{activity:'55555555-5555-4555-8555-555555555555'}:{})},headers:{authorization:'Bearer fixture-user-token','x-coverage-user':user}},reply);
 return {reply,fetcher};
}
it('uses the installed SDK for Auth verification, scoped memberships, canonical GeoJSON and read RPCs',async()=>{const {reply,fetcher}=await run();expect(reply.status).toHaveBeenCalledWith(200);expect(reply.json.mock.calls[0][0].geofences[0].geojson).toEqual(geometry);expect(reply.json.mock.calls[0][0].summary.accepted).toBe(1);expect(fetcher.mock.calls.filter(([u])=>new URL(u).pathname==='/auth/v1/user')).toHaveLength(2);});
it.each([{membershipRole:'viewer'},{active:false},{authError:true}])('refuses inconsistent membership or invalid Auth before returning any coordinates %j',async options=>{const {reply,fetcher}=await run(options);expect(reply.status).toHaveBeenCalledWith(403);expect(reply.json).toHaveBeenCalledWith({error:'forbidden'});expect(fetcher.mock.calls.some(([u])=>new URL(u).pathname==='/rest/v1/geofences')).toBe(false);});

it('reads both scoped activity catalogs through the installed SDK before and after the GPS snapshot',async()=>{const {reply,fetcher}=await run({activityFilter:true});expect(reply.status).toHaveBeenCalledWith(200);expect(reply.json.mock.calls[0][0].activity_filter).toMatchObject({id:'55555555-5555-4555-8555-555555555555',selected_received:1,scope:'current_assignment_activity'});expect(fetcher.mock.calls.filter(([url])=>new URL(url).pathname==='/rest/v1/asignaciones')).toHaveLength(2);});
