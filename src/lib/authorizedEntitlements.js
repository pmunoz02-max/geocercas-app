// Presentation/admission hints only. The server remains the authorization authority.
export function serverRightsEnabled(hostname = globalThis.location?.hostname, mode = import.meta.env.MODE) {
  return hostname === 'preview.tugeocercas.com' || (mode === 'development' && ['localhost', '127.0.0.1', '[::1]'].includes(hostname));
}
export function quotaInteger(value) {
  if (typeof value === 'string' && !/^(0|[1-9][0-9]*)$/.test(value)) return null;
  if (!['number', 'string'].includes(typeof value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}
export function authorizedRights(row, orgId) {
  if (!orgId || row?.org_id !== orgId || !['org_entitlements', 'org_entitlements+org_billing'].includes(row.__source) ||
      typeof row.plan_code !== 'string' || !row.plan_code.trim() ||
      ['max_trackers', 'max_geocercas'].some(key => quotaInteger(row[key]) === null)) return null;
  return {__source: row.__source, org_id: orgId, plan_code: row.plan_code,
    max_trackers: quotaInteger(row.max_trackers), max_geocercas: quotaInteger(row.max_geocercas)};
}
export function resolveAuthorizedEntitlements(row, billing, orgId) {
  // org_entitlements already includes tracker_limit_override. Do not merge a second limit.
  const candidate = row && {...row, __source: 'org_entitlements'};
  const rights = authorizedRights(candidate, orgId);
  if (!rights) return null;
  const matchingBilling = billing?.org_id === orgId ? billing : null;
  return {...rights, __source: matchingBilling ? 'org_entitlements+org_billing' : 'org_entitlements',
    plan_status: matchingBilling?.plan_status ?? row.plan_status ?? null,
    cancel_at_period_end: matchingBilling?.cancel_at_period_end === true};
}
export function quotaAssessment({limit, used, status = 'unknown', scope, requiredScope}) {
  const cap = quotaInteger(limit), count = quotaInteger(used);
  if (cap === null || count === null || status !== 'measured' || !requiredScope || scope !== requiredScope)
    return {state: 'unknown', blocks: false, remaining: null, pct: null};
  return {state: count >= cap ? 'reached' : 'available', blocks: count >= cap,
    remaining: Math.max(0, cap - count), pct: cap === 0 ? (count > 0 ? 100 : 0) : Math.min(100, count / cap * 100)};
}
export const entitlementWords = {
  es: {unknown: 'Derechos sin verificar', verified: 'Límites verificados por el servidor',
    usageUnknown: 'Uso no verificado. El servidor comprobará el cupo al enviar; este dato no bloquea la solicitud.',
    assignmentScope: 'Trackers con asignación activa; no equivale al cupo de invitaciones.'},
  en: {unknown: 'Unverified entitlements', verified: 'Server-verified limits',
    usageUnknown: 'Unverified usage. The server will check capacity on submission; this reading does not block the request.',
    assignmentScope: 'Trackers with an active assignment; this is not the invitation quota.'},
  fr: {unknown: 'Droits non vérifiés', verified: 'Limites vérifiées par le serveur',
    usageUnknown: 'Usage non vérifié. Le serveur contrôlera le quota lors de l’envoi ; cette mesure ne bloque pas la demande.',
    assignmentScope: 'Trackers avec affectation active ; ce n’est pas le quota d’invitations.'},
};

export function trackerReaderAccess(state, enabled = serverRightsEnabled()) {
  return enabled ? {loading: state.readerLoading, error: '', allowed: state.canReadTrackerDashboard === true} :
    {loading: state.loading, error: state.error, allowed: state.canInviteTrackers};
}
