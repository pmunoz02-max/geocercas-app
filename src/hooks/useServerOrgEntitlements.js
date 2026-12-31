import {useCallback, useEffect, useRef, useState} from 'react';
import {supabase} from '@/lib/supabaseClient.js';
import {useAuth} from '@/context/auth.js';
import {resolveAuthorizedEntitlements} from '../lib/authorizedEntitlements';

export default function useServerOrgEntitlements(enabled) {
  const auth = useAuth();
  const {ready, authenticated, currentOrgId: orgId, currentRole} = auth;
  const actor = auth.user?.id || auth.session?.user?.id || null;
  const token = auth.session?.access_token || null;
  const role = String(currentRole || '').toLowerCase();
  const canRead = Boolean(ready && authenticated && actor && orgId && ['owner', 'admin', 'tracker'].includes(role));
  const administrative = canRead && ['owner', 'admin'].includes(role);
  // Bind the visible snapshot to this authenticated actor/session/org/role.
  const [state, setState] = useState(null);
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    if (!enabled || !administrative) return;
    const context = {actor, orgId, role, token};
    setState({...context, loading: true, entitlements: null, error: ''});
    try {
      const [rightsResult, billingResult] = await Promise.all([
        supabase.from('org_entitlements').select('org_id,plan_code,max_trackers,max_geocercas').eq('org_id', orgId).maybeSingle(),
        supabase.from('org_billing').select('org_id,plan_status,cancel_at_period_end').eq('org_id', orgId).maybeSingle()
          .then(result => result, () => ({data: null, error: true})),
      ]);
      if (request !== sequence.current) return;
      const entitlements = !rightsResult.error && resolveAuthorizedEntitlements(rightsResult.data,
        billingResult.error ? null : billingResult.data, orgId);
      setState({...context, loading: false, entitlements: entitlements || null,
        error: entitlements ? '' : 'entitlements_unavailable'});
    } catch {
      if (request === sequence.current) setState({...context, loading: false, entitlements: null, error: 'entitlements_unavailable'});
    }
  }, [enabled, administrative, actor, orgId, role, token]);
  useEffect(() => {
    refresh();
    return () => { sequence.current += 1; };
  }, [refresh]);
  const matches = administrative && state?.actor === actor && state?.orgId === orgId && state?.role === role && state?.token === token;
  const entitlements = matches ? state.entitlements : null;
  const loading = Boolean(enabled && administrative && (!matches || state.loading));
  const planCode = entitlements?.plan_code ?? null;
  const status = String(entitlements?.plan_status ?? '').toLowerCase();
  const isActive = ['active', 'trialing', 'trial', 'paid', 'current', 'approved'].includes(status);
  const normalizedPlanStatus = isActive ? 'active' : status === 'free' ? 'free' :
    ['canceled', 'cancelled', 'expired', 'past_due', 'inactive'].includes(status) ? 'inactive' : 'unknown';
  return {loading, error: matches ? state.error : '', entitlements, source: entitlements?.__source ?? 'unknown',
    refresh, orgId: orgId ?? null, planCode, planStatusRaw: entitlements?.plan_status ?? null,
    normalizedPlanStatus, statusLabelKey: normalizedPlanStatus, isActive,
    maxTrackers: entitlements?.max_trackers ?? null, maxGeocercas: entitlements?.max_geocercas ?? null,
    cancellationScheduled: entitlements?.cancel_at_period_end === true,
    // No consumption or subscription-status inference: the invitation endpoint revalidates admission.
    canInviteTrackers: Boolean(!loading && administrative && entitlements && entitlements.max_trackers > 0),
    canReadTrackerDashboard: canRead, readerLoading: !ready,
    isFree: planCode === 'free', isStarter: planCode === 'starter' && isActive,
    isPro: planCode === 'pro' && isActive, isEnterprise: ['enterprise', 'enterprise_100'].includes(planCode) && isActive,
    isElite: planCode === 'elite' && isActive, isElitePlus: planCode === 'elite_plus' && isActive};
}
