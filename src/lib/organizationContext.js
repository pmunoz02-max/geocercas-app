// Organization context is a projection of authenticated memberships, never an authorization grant.
const roles = new Set(['owner', 'admin', 'tracker']);
const roleOf = value => typeof value === 'string' ? value.trim().toLowerCase() : null;
export const emptyOrganizationContext = status => ({status, organizations: [], currentOrg: null, role: null});
export function organizationFailure(error, status) {
  const code = String(error?.code || '');
  const http = Number(status || error?.status || 0);
  return http === 401 || http === 403 || ['42501','PGRST301','PGRST302','PGRST303'].includes(code)
    ? 'denied' : 'unavailable';
}
export function trackerOrganizationHint(path, search = '') {
  if (!/^\/tracker(?:[-/]|$)/.test(path)) return null;
  const params = new URLSearchParams(search);
  const ids = ['org_id','organization_id','orgId'].flatMap(k => params.getAll(k));
  if (!ids.length) return null;
  return ids.every(Boolean) && new Set(ids).size === 1 ? ids[0] : false;
}
export function resolveOrganizationContext(data, {actorId, preferredOrgId, trackerOrgId, selectedOrgId, trackerMode = false} = {}) {
  if (!actorId || data?.user?.id !== actorId) return emptyOrganizationContext('denied');
  if (data?.memberships_error) return emptyOrganizationContext(organizationFailure(data.memberships_error));
  const rows = data?.organizations ?? data?.orgs;
  if (!Array.isArray(rows)) return emptyOrganizationContext('unavailable');
  const byId = new Map();
  for (const row of rows) {
    const id = row?.id ?? row?.org_id;
    const role = roleOf(row?.role ?? row?.currentRole ?? row?.app_role);
    if (typeof id !== 'string' || !id || !roles.has(role)) return emptyOrganizationContext('denied');
    if (byId.has(id) && byId.get(id).role !== role) return emptyOrganizationContext('denied');
    byId.set(id, {...row, id, role});
  }
  const organizations = [...byId.values()];
  if (!organizations.length) return emptyOrganizationContext('absent');
  const serverId = data.current_org_id ?? data.currentOrgId ?? data.org_id ?? data.orgId;
  let currentOrg;
  if (trackerMode && trackerOrgId !== null && trackerOrgId !== undefined) {
    currentOrg = byId.get(trackerOrgId);
    if (currentOrg?.role !== 'tracker') return emptyOrganizationContext('denied');
  } else {
    const selected = byId.get(selectedOrgId);
    const preferred = byId.get(preferredOrgId);
    const server = byId.get(serverId);
    currentOrg = selected || (trackerMode ? server?.role === 'tracker' && server : preferred?.role !== 'tracker' && preferred)
      || (trackerMode ? organizations.find(o => o.role === 'tracker') : server)
      || organizations.find(o => o.role !== 'tracker') || organizations[0];
    if (trackerMode && currentOrg?.role !== 'tracker') return emptyOrganizationContext('denied');
  }
  return {status: 'ready', organizations, currentOrg, role: currentOrg.role};
}
// SDK fallback is only for an authenticated browser session without an HTTP cookie.
// It uses the same active memberships source under RLS; no legacy or metadata roles.
export async function readClientOrganizationContext(db, actorId) {
  try {
    const identity = await db.auth.getUser();
    if (identity?.error) return emptyOrganizationContext(organizationFailure(identity.error));
    if (!actorId || identity?.data?.user?.id !== actorId) return emptyOrganizationContext('denied');
    const result = await db.from('memberships').select('org_id,role,is_default,revoked_at')
      .eq('user_id', actorId).is('revoked_at', null).order('is_default', {ascending: false});
    if (result.error) return emptyOrganizationContext(organizationFailure(result.error, result.status));
    if (!Array.isArray(result.data)) return emptyOrganizationContext('unavailable');
    const organizations = result.data.filter(row => row.revoked_at === null)
      .map(row => ({id: row.org_id, role: row.role, is_default: row.is_default}));
    const context = resolveOrganizationContext({user: {id: actorId}, organizations}, {actorId});
    if (context.status !== 'ready') return context;
    // Names are optional display metadata, not evidence of permission.
    const metadata = await db.from('organizations').select('id,name,slug').in('id', context.organizations.map(o => o.id));
    const byId = new Map((metadata.error || !Array.isArray(metadata.data) ? [] : metadata.data).map(o => [o.id, o]));
    return {...context, organizations: context.organizations.map(o => ({...o, name: byId.get(o.id)?.name || '', slug: byId.get(o.id)?.slug || null}))};
  } catch { return emptyOrganizationContext('unavailable'); }
}

// A successful selection must be re-read through its authenticated source.
// Missing HTTP cookies may use the verified SDK; HTTP denials/outages never do.
export async function readOrganizationSelection(db, actorId, response, selectedOrgId) {
  if (!response?.ok) return emptyOrganizationContext(organizationFailure(null, response?.status));
  let payload = response.data;
  if (payload?.authenticated === false && !payload.reason) {
    const sdk = await readClientOrganizationContext(db, actorId);
    if (sdk.status !== 'ready') return sdk;
    payload = {user: {id: actorId}, organizations: sdk.organizations, current_org_id: selectedOrgId};
  } else if (payload?.authenticated !== true) {
    return emptyOrganizationContext(payload?.reason ? 'denied' : 'unavailable');
  }
  const result = resolveOrganizationContext(payload, {actorId, selectedOrgId});
  if (result.status === 'ready' && result.currentOrg.id !== selectedOrgId) return emptyOrganizationContext('denied');
  return {...result, payload};
}
