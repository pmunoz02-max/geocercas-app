import React from 'react';
import {useAuth} from '../context/auth.js';
import {usageScopeWords} from '../lib/planUsageScope';
import useOrgEntitlements from '../hooks/useOrgEntitlements';
import {authorizedRights, entitlementWords, serverRightsEnabled} from '../lib/authorizedEntitlements';

export default function ServerEntitlementsSummary({language = 'es'}) {
  const auth = useAuth();
  if (!serverRightsEnabled() || !auth.ready || !auth.authenticated || !auth.user?.id ||
      !auth.currentOrgId || !['owner', 'admin'].includes(String(auth.currentRole).toLowerCase())) return null;
  return <Summary key={auth.user.id + ':' + auth.currentOrgId} language={language} orgId={auth.currentOrgId}/>;
}
function Summary({language, orgId}) {
  const state = useOrgEntitlements(), w = entitlementWords[language] || entitlementWords.es;
  const rights = !state.loading && !state.error ? authorizedRights(state.entitlements, orgId) : null;
  return <section aria-live="polite" className="rounded-xl border border-emerald-200 bg-white p-4 text-sm text-emerald-950">
    {rights ? <><strong>{w.verified}</strong><p>{rights.plan_code} / {rights.max_trackers} trackers / {rights.max_geocercas} {(usageScopeWords[language] || usageScopeWords.es).geofences}</p></> : w.unknown}
  </section>;
}
