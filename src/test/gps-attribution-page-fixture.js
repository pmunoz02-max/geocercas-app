import {org,id,sample} from './gps-observed-attribution-fixture.js';
export {org,id};
export const secret='local-test-only-signing-key-'.repeat(3);
export const from='2026-12-11T18:00:00.000Z',to='2026-12-11T19:30:00.000Z';
export const query={org_id:org,mode:'attribution_page',user:id,from,to,limit:'2'};
export const request={org,user:id,from,to,maxAccuracy:50,limit:2,cursor:null};
export function page(){const a=sample(),b=sample();a.position.recorded_at='2026-12-11T19:00:00.000002+00:00';b.position.recorded_at='2026-12-11T19:00:00.000001+00:00';b.position.id=org;
 return {schema_version:1,policy_version:1,kind:'gps_attribution_page',org_id:org,user_id:id,from_at:from,to_at:to,received_before:a.snapshot_at,snapshot_at:a.snapshot_at,time_basis:'declared_recorded_at_unverified',consistency:'statement_snapshot_only',max_accuracy_m:50,limit:2,items:[a,b],page_counts:{resolved:2,ambiguous:0,unmatched:0,unknown:0,excluded:0},has_more:true,next:{before_at:b.position.recorded_at,before_id:b.position.id}};}
export function finalPage(){const p=page();p.has_more=false;p.next=null;return p;}
