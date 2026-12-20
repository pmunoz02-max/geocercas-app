import {it,expect,vi} from 'vitest';
import {planUsageQuery,planUsageResponse,planUsageMetrics,trackerCapacityRow,reportUsageResponse,storageUsageResponse} from '../../lib/plan-usage.js';
import {createPlanUsageHandler} from '../../server/operations/plan-usage-api.js';
const org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001';
function source(){return {schema_version:1,kind:'plan_usage',org_id:org,user_id:user,queried_at:'2026-12-19T15:00:00+00:00',from:'2026-12-01T00:00:00+00:00',reset_at:'2027-01-01T00:00:00+00:00',metrics:Object.fromEntries(planUsageMetrics.map(k=>[k,{status:['records','geofences'].includes(k)?'measured':'not_measured',value:k==='records'?'1':k==='geofences'?'0':null}])),components:{forms:'1',incidents:'0',actions:'0',visits:'0',progress:'0',captures:'0'},enforcement_enabled:false,billing_changed:false};}
it('accepts a UTC calendar month, preserves unknown counters and rejects corrupt totals or another organization',()=>{
 const q=planUsageQuery({org_id:org}),s=source();expect(planUsageResponse(s,q,user)).toBe(s);
 for(const edit of [v=>v.org_id=user,v=>v.metrics.gpsPoints.value='0',v=>v.metrics.records.value='2',v=>v.reset_at='2026-12-31T00:00:00Z',v=>v.enforcement_enabled=true]){const v=structuredClone(s);edit(v);expect(()=>planUsageResponse(v,q,user)).toThrow('invalid_source');}
});
function response(){return {setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()};}
function request(){return {method:'GET',query:{route:'plan-usage',org_id:org},headers:{authorization:'Bearer synthetic','x-usage-user':user}};}
it('binds the RPC to the authenticated manager and rejects runtime identities, mutations and wrong-org data',async()=>{
 const rpc=vi.fn(()=>({abortSignal:async()=>({data:source()})}));
 const identify=vi.fn(async()=>({manager:true,userId:user}));
 const h=createPlanUsageHandler({makeDb:()=>({rpc}),identify,preview:()=>true});
 let r=response();await h(request(),r);expect(r.status).toHaveBeenCalledWith(200);expect(rpc).toHaveBeenCalledWith('read_organization_plan_usage',{p_org:org,p_actor:user});
 for(const mutate of [q=>q.headers['x-tracker-runtime']='1',q=>q.headers['x-usage-user']=org,q=>q.method='POST']){rpc.mockClear();const q=request();mutate(q);r=response();await h(q,r);expect(r.status.mock.calls[0][0]).toBeGreaterThanOrEqual(400);expect(rpc).not.toHaveBeenCalled();}
 rpc.mockImplementation(()=>({abortSignal:async()=>({data:{...source(),org_id:user}})}));r=response();await h(request(),r);expect(r.status).toHaveBeenCalledWith(503);
 identify.mockResolvedValue({manager:false,userId:user});rpc.mockClear();r=response();await h(request(),r);expect(r.status).toHaveBeenCalledWith(403);expect(rpc).not.toHaveBeenCalled();
});
it('keeps the read unavailable in Production and reports a missing installation safely',async()=>{
 const makeDb=vi.fn();let r=response();await createPlanUsageHandler({makeDb,preview:()=>false})(request(),r);expect(r.status).toHaveBeenCalledWith(404);expect(makeDb).not.toHaveBeenCalled();
 const h=createPlanUsageHandler({makeDb:()=>({rpc:()=>({abortSignal:async()=>({error:{code:'42883'}})})}),identify:async()=>({manager:true,userId:user}),preview:()=>true});r=response();await h(request(),r);expect(r.json).toHaveBeenCalledWith({error:'usage_not_ready'});
});
it('keeps an unavailable tracker count distinct from zero and binds it to the organization',()=>{
 expect(trackerCapacityRow(null,org)).toBeNull();expect(trackerCapacityRow({org_id:org,trackers_used:null},org)).toBeNull();
 expect(trackerCapacityRow({org_id:org,trackers_used:0},org)).toBe('0');expect(trackerCapacityRow({org_id:org,trackers_used:'12'},org)).toBe('12');
 for(const value of [0.5,-1,Number.MAX_SAFE_INTEGER+1,'-1','0.0'])expect(()=>trackerCapacityRow({org_id:org,trackers_used:value},org)).toThrow('invalid_source');
 expect(()=>trackerCapacityRow({org_id:user,trackers_used:1},org)).toThrow('invalid_source');
 const v=source();v.metrics.trackers={status:'measured',value:'2'};
 expect(()=>planUsageResponse(v,planUsageQuery({org_id:org}),user)).toThrow('invalid_source');
 expect(planUsageResponse(v,planUsageQuery({org_id:org,include:'trackers'}),user)).toBe(v);
});
it('reads tracker capacity only after authorization and explicit opt-in, preserving legacy clients',async()=>{
 let row={org_id:org,trackers_used:2},error=null;
 const maybeSingle=vi.fn(async()=>({data:row,error})),abortSignal=vi.fn(()=>({maybeSingle})),eq=vi.fn(()=>({abortSignal})),select=vi.fn(()=>({eq})),from=vi.fn(()=>({select}));
 const db={rpc:()=>({abortSignal:async()=>({data:source()})}),from};
 const identify=vi.fn(async()=>({manager:true,userId:user}));
 const h=createPlanUsageHandler({makeDb:()=>db,identify,preview:()=>true});
 let r=response();await h(request(),r);expect(from).not.toHaveBeenCalled();expect(r.json.mock.calls[0][0].metrics.trackers.status).toBe('not_measured');
 const q=request();q.query.include='trackers';r=response();await h(q,r);expect(from).toHaveBeenCalledWith('v_billing_panel');expect(select).toHaveBeenCalledWith('org_id,trackers_used');expect(eq).toHaveBeenCalledWith('org_id',org);expect(r.json.mock.calls[0][0].metrics.trackers.value).toBe('2');
 row=null;r=response();await h(q,r);expect(r.json.mock.calls[0][0].metrics.trackers).toEqual({status:'not_measured',value:null});
 error={code:'42P01'};r=response();await h(q,r);expect(r.json.mock.calls[0][0].metrics.trackers.status).toBe('not_measured');
 error=null;row={org_id:user,trackers_used:9};r=response();await h(q,r);expect(r.status).toHaveBeenCalledWith(503);
 from.mockClear();identify.mockResolvedValue({manager:false,userId:user});r=response();await h(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(from).not.toHaveBeenCalled();
});
it('binds generated report counts to the same organization, actor and usage snapshot',()=>{
 const base=source(),q=planUsageQuery({org_id:org,include:'reports'});
 const report={kind:'report_usage',org_id:org,user_id:user,as_of:base.queried_at,from:base.from,count:'0'};
 expect(reportUsageResponse(report,base,q,user)).toBe('0');
 for(const edit of [v=>v.org_id=user,v=>v.user_id=org,v=>v.as_of='2026-12-19T15:00:01Z',v=>v.from='2026-11-01T00:00:00Z',v=>v.count=null]){const v={...report};edit(v);expect(()=>reportUsageResponse(v,base,q,user)).toThrow('invalid_source');}
 base.metrics.generatedReports={status:'measured',value:'0'};expect(planUsageResponse(base,q,user)).toBe(base);expect(()=>planUsageResponse(base,planUsageQuery({org_id:org}),user)).toThrow('invalid_source');
});
it('uses only the read RPC for opted-in reports and keeps missing installation unknown',async()=>{
 let payload={kind:'report_usage',org_id:org,user_id:user,as_of:source().queried_at,from:source().from,count:'2'},error=null;
 const rpc=vi.fn((name)=>({abortSignal:async()=>name==='read_organization_plan_usage'?{data:source()}:{data:payload,error}}));
 const identify=vi.fn(async()=>({manager:true,userId:user}));const h=createPlanUsageHandler({makeDb:()=>({rpc}),identify,preview:()=>true});
 const q=request();q.query.include='reports';let r=response();await h(q,r);expect(rpc).toHaveBeenLastCalledWith('read_organization_report_usage',{p_org:org,p_actor:user,p_as_of:source().queried_at});expect(r.json.mock.calls[0][0].metrics.generatedReports.value).toBe('2');
 error={code:'PGRST202'};r=response();await h(q,r);expect(r.json.mock.calls[0][0].metrics.generatedReports).toEqual({status:'not_measured',value:null});
 error=null;payload={...payload,org_id:user};r=response();await h(q,r);expect(r.status).toHaveBeenCalledWith(503);
 rpc.mockClear();identify.mockResolvedValue({manager:false,userId:user});r=response();await h(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(rpc).not.toHaveBeenCalled();
});
it('distinguishes complete storage metadata from missing sizes, binding identity, scope and observation time',()=>{
 const base=source(),q=planUsageQuery({org_id:org,include:'storage'}),value={kind:'storage_usage',org_id:org,user_id:user,observed_at:'2026-12-19T15:00:01Z',scope:'managed_work_files_v1',objects:'1',missing_sizes:'0',status:'measured',bytes:'9007199254740993'};
 const metric=storageUsageResponse(value,base,q,user);expect(metric.value).toBe('9007199254740993');base.metrics.storageBytes=metric;expect(planUsageResponse(base,q,user)).toBe(base);
 const missing={...value,missing_sizes:'1',status:'not_measured',bytes:null};expect(storageUsageResponse(missing,base,q,user).value).toBeNull();
 for(const edit of [v=>v.org_id=user,v=>v.user_id=org,v=>v.scope='all_files',v=>v.observed_at='2026-12-19T14:59:59Z',v=>v.observed_at='2026-12-19T15:02:00Z',v=>v.missing_sizes='1']){const bad={...value};edit(bad);expect(()=>storageUsageResponse(bad,base,q,user)).toThrow('invalid_source');}
 expect(()=>planUsageResponse(base,planUsageQuery({org_id:org}),user)).toThrow('invalid_source');
});
it('uses only the aggregate storage RPC after authorization and leaves a missing RPC unmeasured',async()=>{
 let payload={kind:'storage_usage',org_id:org,user_id:user,observed_at:'2026-12-19T15:00:01Z',scope:'managed_work_files_v1',objects:'0',missing_sizes:'0',status:'measured',bytes:'0'},error=null;
 const rpc=vi.fn(name=>({abortSignal:async()=>name==='read_organization_plan_usage'?{data:source()}:{data:payload,error}}));
 const identify=vi.fn(async()=>({manager:true,userId:user}));const h=createPlanUsageHandler({makeDb:()=>({rpc}),identify,preview:()=>true});
 const q=request();q.query.include='storage';let r=response();await h(q,r);expect(rpc).toHaveBeenLastCalledWith('read_organization_storage_usage',{p_org:org,p_actor:user});expect(r.json.mock.calls[0][0].metrics.storageBytes.value).toBe('0');
 error={code:'PGRST202'};r=response();await h(q,r);expect(r.json.mock.calls[0][0].metrics.storageBytes).toEqual({status:'not_measured',value:null});
 error=null;payload={...payload,org_id:user};r=response();await h(q,r);expect(r.status).toHaveBeenCalledWith(503);
 rpc.mockClear();identify.mockResolvedValue({manager:false,userId:user});r=response();await h(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(rpc).not.toHaveBeenCalled();
});
