import {describe, it, expect} from 'vitest';
import {authorizedRights, resolveAuthorizedEntitlements, quotaAssessment, quotaInteger, serverRightsEnabled} from '../lib/authorizedEntitlements';
import {effectiveRights, measurementScope} from '../lib/planUsageScope';
const row = {org_id:'org', plan_code:'enterprise_100', max_trackers:87, max_geocercas:250};
describe('Phase 5B authorized limits', () => {
  it.each(['free', 'pro', 'enterprise', 'enterprise_100'])('preserves server limits and %s without catalog inference', plan_code => {
    const original = {...row, plan_code};
    const result = resolveAuthorizedEntitlements(original, {org_id:'org', tracker_limit_override:999, plan_status:'active', cancel_at_period_end:true}, 'org');
    expect(result.max_trackers).toBe(87); expect(result.plan_code).toBe(plan_code);
    expect(result.cancel_at_period_end).toBe(true); expect(original).toEqual({...row, plan_code});
    expect(effectiveRights(result, 'org')).toEqual(authorizedRights(result, 'org'));
  });
  it.each([null, '', ' ', false, NaN, -1, 1.5, '1e3', Number.MAX_SAFE_INTEGER+1])('does not invent a zero quota from %s', value => {
    expect(quotaInteger(value)).toBeNull();
    expect(resolveAuthorizedEntitlements({...row,max_trackers:value},null,'org')).toBeNull();
  });
  it('keeps zero, overrides and finite large limits', () => {
    for (const n of [0,1,87,9999]) expect(resolveAuthorizedEntitlements({...row,max_trackers:n},null,'org').max_trackers).toBe(n);
    expect(quotaInteger('100')).toBe(100);
  });
  it('never grants rights from billing-only, proposals, mismatched organizations or missing fields', () => {
    expect(resolveAuthorizedEntitlements(null,{org_id:'org',plan_code:'enterprise_100'},'org')).toBeNull();
    expect(resolveAuthorizedEntitlements({...row,org_id:'other'},null,'org')).toBeNull();
    expect(effectiveRights({...row,__source:'billing_fallback'},'org')).toBeNull();
    expect(resolveAuthorizedEntitlements({...row,max_geocercas:undefined},null,'org')).toBeNull();
    expect(resolveAuthorizedEntitlements(row,{org_id:'other',plan_status:'active'},'org').plan_status).toBeNull();
  });
  it.each(['unknown','partial','not_measured'])('never blocks %s consumption', status => {
    expect(quotaAssessment({limit:2,used:99,status,scope:'memberships',requiredScope:'memberships'})).toMatchObject({blocks:false,remaining:null,state:'unknown'});
  });
  it('distinguishes assignments from invitation membership counts; only matching measured scope can block', () => {
    expect(quotaAssessment({limit:2,used:2,status:'measured',scope:'active_assignment_identities',requiredScope:'active_tracker_memberships'}).blocks).toBe(false);
    expect(quotaAssessment({limit:2,used:2,status:'measured',scope:'active_tracker_memberships',requiredScope:'active_tracker_memberships'}).blocks).toBe(true);
    expect(quotaAssessment({limit:2,used:null,status:'measured',scope:'m',requiredScope:'m'}).blocks).toBe(false);
    expect(quotaAssessment({limit:2,used:1,status:'measured',scope:'m',requiredScope:'m'})).toMatchObject({remaining:1,state:'available'});
  });
  it('preserves partial measurement semantics for CSV consumers', () => {
    expect(measurementScope('records',{status:'measured'}).status).toBe('partial');
    expect(measurementScope('storageBytes',{status:'measured'}).status).toBe('partial');
    expect(measurementScope('gpsPoints',{status:'not_measured'}).status).toBe('not_measured');
  });
  it('gates changes to Preview/local development without changing Production or DEMO', () => {
    expect(serverRightsEnabled('preview.tugeocercas.com','production')).toBe(true);
    expect(serverRightsEnabled('localhost','development')).toBe(true);
    for(const host of ['tugeocercas.com','www.tugeocercas.com','demo.tugeocercas.com']) expect(serverRightsEnabled(host,'production')).toBe(false);
  });
});
