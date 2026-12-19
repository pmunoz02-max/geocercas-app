import {it,expect,vi} from 'vitest';
import {planUsageQuery,planUsageResponse,planUsageMetrics} from '../../lib/plan-usage.js';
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
