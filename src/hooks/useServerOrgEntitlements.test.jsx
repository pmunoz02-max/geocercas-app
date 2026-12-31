import {act, cleanup, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, afterEach, it, expect, vi} from 'vitest';
const mocks = vi.hoisted(() => ({auth:null, from:vi.fn()}));
vi.mock('@/context/auth.js',()=>({useAuth:()=>mocks.auth}));
vi.mock('@/lib/supabaseClient.js',()=>({supabase:{from:(...args)=>mocks.from(...args)}}));
import useServerOrgEntitlements from './useServerOrgEntitlements';
const rights = {org_id:'org',plan_code:'enterprise_100',max_trackers:87,max_geocercas:250};
function response(handler) {mocks.from.mockImplementation(table=>({select:()=>({eq:(_,org)=>({maybeSingle:()=>Promise.resolve(handler(table,org))})})}));}
beforeEach(()=>{
  mocks.auth={ready:true,authenticated:true,user:{id:'actor'},session:{access_token:'local-test'},currentOrgId:'org',currentRole:'owner'};
  mocks.from.mockReset(); response(table=>({data:table==='org_entitlements'?rights:{org_id:'org',plan_status:'active',tracker_limit_override:777},error:null}));
});
afterEach(cleanup);
it('uses server limits without recomputing overrides and permits server-authorized admission',async()=>{
 const {result}=renderHook(()=>useServerOrgEntitlements(true));
 await waitFor(()=>expect(result.current.loading).toBe(false));
 expect(result.current.maxTrackers).toBe(87);expect(result.current.canInviteTrackers).toBe(true);
 expect(result.current.canReadTrackerDashboard).toBe(true);
 expect(mocks.from.mock.calls.map(a=>a[0])).toEqual(['org_entitlements','org_billing']);
});
it('billing unavailable does not destroy an independently authorized limits view',async()=>{
 response(table=>table==='org_entitlements'?{data:rights}:{error:{message:'private SQL details'}});
 const {result}=renderHook(()=>useServerOrgEntitlements(true));await waitFor(()=>expect(result.current.loading).toBe(false));
 expect(result.current.maxTrackers).toBe(87);expect(result.current.planStatusRaw).toBeNull();expect(result.current.error).toBe('');
});
it.each(['tracker','external','unknown'])('does not query administrative billing as %s',async currentRole=>{
 mocks.auth={...mocks.auth,currentRole}; const {result}=renderHook(()=>useServerOrgEntitlements(true));
 expect(mocks.from).not.toHaveBeenCalled();expect(result.current.maxTrackers).toBeNull();
 expect(result.current.canReadTrackerDashboard).toBe(currentRole==='tracker');expect(result.current.canInviteTrackers).toBe(false);
});
it.each(['actor','org','role','token','logout'])('discards a pending snapshot on %s change',async change=>{
 const releases=[]; mocks.from.mockImplementation(()=>({select:()=>({eq:()=>({maybeSingle:()=>new Promise(r=>{releases.push(r);})})})}));
 const {result,rerender}=renderHook(()=>useServerOrgEntitlements(true));
 // Both reads are pending; subsequent requests return the newly authorized context only.
 const oldReleases=[...releases];
 if(change==='actor')mocks.auth={...mocks.auth,user:{id:'other'}};
 if(change==='org')mocks.auth={...mocks.auth,currentOrgId:'other-org'};
 if(change==='role')mocks.auth={...mocks.auth,currentRole:'tracker'};
 if(change==='token')mocks.auth={...mocks.auth,session:{access_token:'refreshed'}};
 if(change==='logout')mocks.auth={...mocks.auth,authenticated:false,user:null};
 response(()=>({data:null}));rerender();
 expect(result.current.maxTrackers).toBeNull();expect(result.current.canInviteTrackers).toBe(false);
 await act(async()=>oldReleases.forEach(release=>release({data:rights})));expect(result.current.maxTrackers).toBeNull();
});
it('unknown rights neither become Free nor zero and never expose dependency errors',async()=>{
 response(()=>({error:{message:'secret SQL context'}}));const {result}=renderHook(()=>useServerOrgEntitlements(true));
 await waitFor(()=>expect(result.current.loading).toBe(false));expect(result.current.planCode).toBeNull();
 expect(result.current.maxTrackers).toBeNull();expect(result.current.error).toBe('entitlements_unavailable');
 expect(result.current.canReadTrackerDashboard).toBe(true);
});
it('refresh clears stale limits instead of treating a cached value as authorization',async()=>{
 const {result}=renderHook(()=>useServerOrgEntitlements(true));await waitFor(()=>expect(result.current.maxTrackers).toBe(87));
 response(()=>({data:null}));await act(async()=>result.current.refresh());expect(result.current.maxTrackers).toBeNull();
});
it('disabled mode performs no reads',()=>{renderHook(()=>useServerOrgEntitlements(false));expect(mocks.from).not.toHaveBeenCalled();});
