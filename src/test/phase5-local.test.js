import {it,expect,vi} from 'vitest';
import {createGpsAdminLatestReader} from '../lib/gpsAdminLatestReader';
import {createTrackingLatestHandler} from '../../server/operations/tracking-latest-api.js';
import {effectiveRights,measurementScope} from '../lib/planUsageScope';
import {trackingPage} from '../../lib/tracking-latest.js';
const org='10000000-0000-4000-8000-000000000001',actor='20000000-0000-4000-8000-000000000001';
const u=n=>'30000000-0000-4000-8000-'+String(n).padStart(12,'0');
const row=n=>({id:u(n),org_id:org,user_id:u(n),lat:0,lng:0,recorded_at:'2026-12-30T00:00:00Z'});
const page=(n,more=false)=>({schema_version:1,kind:'tracking_latest_page',org_id:org,actor_id:actor,items:[row(n)],has_more:more,next_user:more?u(n):null,snapshot_at:'2026-12-30T01:00:00Z'});
it('collects consecutive pages, shares only inflight scoped requests and preserves source',async()=>{
 const context={orgId:org,userId:actor,token:'synthetic'},p=page(1,true),q=page(2);const request=vi.fn(async()=>new Response(JSON.stringify(request.mock.calls.length===1?p:q)));
 const read=createGpsAdminLatestReader({request,getContext:()=>context});const [a,b]=await Promise.all([read(org),read(org)]);expect(a.map(r=>r.user_id)).toEqual([u(1),u(2)]);expect(request).toHaveBeenCalledTimes(2);a[0].lat=5;expect(b[0].lat).toBe(0);expect(p.items[0].lat).toBe(0);expect(request.mock.calls[1][0]).toContain('after_user=');
});
it('does not fallback after denial and rejects account/org changes and exhausted pagination',async()=>{
 let context={orgId:org,userId:actor,token:'one'};const denied=vi.fn(async()=>new Response('{}',{status:403}));await expect(createGpsAdminLatestReader({request:denied,getContext:()=>context})(org)).rejects.toMatchObject({status:403});expect(denied).toHaveBeenCalledTimes(1);
 const request=async()=>{context={...context,userId:u(9)};return new Response(JSON.stringify(page(1)));};await expect(createGpsAdminLatestReader({request,getContext:()=>context})(org)).rejects.toThrow('gps_read_context_changed');
 context={orgId:org,userId:actor,token:'one'};await expect(createGpsAdminLatestReader({request:async()=>new Response(JSON.stringify(page(1,true))),getContext:()=>context,maxPages:1})(org)).rejects.toThrow('gps_page_limit');
 context.orgId=u(9);await expect(createGpsAdminLatestReader({request:denied,getContext:()=>context})(org)).rejects.toThrow('gps_read_context_changed');
});
it('rejects mixed tenants, corrupt pages, repeated cursors, duplicate users and invalid coordinates',()=>{
 for(const edit of [p=>p.org_id=actor,p=>p.actor_id=org,p=>p.items.push(row(1)),p=>p.items[0].lat=91,p=>p.next_user=u(9),p=>p.items[0].org_id=actor]){const p=page(1);edit(p);expect(()=>trackingPage(p,org,actor)).toThrow();}
 expect(()=>trackingPage(page(1,true),org,actor,u(1))).toThrow();
});
const response=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
const req=()=>({method:'GET',query:{route:'tracking-latest',org_id:org},headers:{authorization:'Bearer test','x-gps-user':actor}});
it('HTTP binds service RPC to authenticated actor and enforces preview, scope and runtime rejection',async()=>{
 const rpc=vi.fn(()=>({abortSignal:async()=>({data:page(1)})})),identify=vi.fn(async()=>({manager:true,userId:actor}));const h=createTrackingLatestHandler({makeDb:()=>({rpc}),identify,preview:()=>true});let r=response();await h(req(),r);expect(r.status).toHaveBeenCalledWith(200);expect(rpc).toHaveBeenCalledWith('read_tracking_latest_preview',{p_org:org,p_actor:actor,p_limit:500,p_after_user:null});
 for(const mutate of [q=>q.headers['x-tracker-runtime']='1',q=>q.headers['x-gps-user']=org,q=>q.query.after_user='bad',q=>q.method='POST',q=>delete q.headers.authorization]){rpc.mockClear();r=response();const q=req();mutate(q);await h(q,r);expect(r.status.mock.calls[0][0]).toBeGreaterThanOrEqual(400);expect(rpc).not.toHaveBeenCalled();}
 rpc.mockClear();identify.mockResolvedValue({manager:false,userId:actor});r=response();await h(req(),r);expect(r.status).toHaveBeenCalledWith(403);expect(rpc).not.toHaveBeenCalled();
 r=response();await createTrackingLatestHandler({makeDb:()=>{throw Error('no')},preview:()=>false})(req(),r);expect(r.status).toHaveBeenCalledWith(404);
});
it('HTTP rejects corrupt responses and safely maps revocation and dependency failures',async()=>{
 for(const result of [{data:{...page(1),org_id:actor}},{error:{code:'42501',message:'internal secret'}},{error:{code:'PGRST202',message:'SQL secret'}}]){const h=createTrackingLatestHandler({makeDb:()=>({rpc:()=>({abortSignal:async()=>result})}),identify:async()=>({manager:true,userId:actor}),preview:()=>true});const r=response();await h(req(),r);expect(r.status).toHaveBeenCalledWith(result.error?.code==='42501'?403:503);expect(JSON.stringify(r.json.mock.calls)).not.toContain('secret');}
});
it('separates authoritative entitlements from proposals/fallbacks and identifies partial measurements',()=>{
 const r={org_id:org,plan_code:'enterprise_100',max_trackers:100,max_geocercas:250,__source:'org_entitlements'};expect(effectiveRights(r,org).max_trackers).toBe(100);expect(effectiveRights(r,actor)).toBeNull();expect(effectiveRights({...r,__source:'billing_fallback'},org)).toBeNull();expect(effectiveRights({...r,max_trackers:NaN},org)).toBeNull();
 expect(measurementScope('storageBytes',{status:'measured'})).toEqual({status:'partial',scope:'managed_work_files_v1'});expect(measurementScope('gpsPoints',{status:'not_measured'}).status).toBe('not_measured');expect(measurementScope('records',{status:'measured'}).status).toBe('partial');expect(measurementScope('geofences',{status:'measured'}).status).toBe('measured');
});

it('reads 501 trackers across the SQL page boundary, never a global observation limit',async()=>{
 const first={...page(1,true),items:Array.from({length:500},(_,i)=>row(i+1)),next_user:u(500)};
 const request=vi.fn(async()=>new Response(JSON.stringify(request.mock.calls.length===1?first:page(501))));
 const read=createGpsAdminLatestReader({request,getContext:()=>({orgId:org,userId:actor,token:'test'})});expect(await read(org)).toHaveLength(501);expect(request.mock.calls[1][0]).toContain(encodeURIComponent(u(500)));
});
it('rejects role change while a shared page is pending',async()=>{
 let context={orgId:org,userId:actor,token:'test',role:'admin'},resolve;
 const request=()=>new Promise(r=>resolve=r),read=createGpsAdminLatestReader({request,getContext:()=>context});
 const a=read(org),b=read(org);context={...context,role:'tracker'};resolve(new Response(JSON.stringify(page(1))));
 const results=await Promise.allSettled([a,b]);expect(results.every(r=>r.status==='rejected')).toBe(true);
});
