import {it, expect} from 'vitest';
import {trackerReaderAccess} from '../lib/authorizedEntitlements';
it('Preview map reader is independent of administrative billing and quota availability',()=>{
 expect(trackerReaderAccess({readerLoading:false,canReadTrackerDashboard:true,loading:true,error:'entitlements_unavailable',canInviteTrackers:false},true))
  .toEqual({loading:false,error:'',allowed:true});
});
it('missing authenticated read capability is never supplied by commercial rights',()=>{
 expect(trackerReaderAccess({readerLoading:false,canReadTrackerDashboard:false,canInviteTrackers:true},true).allowed).toBe(false);
});
it('keeps the current production presentation contract',()=>{
 expect(trackerReaderAccess({loading:false,error:'old-error',canInviteTrackers:false,canReadTrackerDashboard:true},false))
  .toEqual({loading:false,error:'old-error',allowed:false});
});
