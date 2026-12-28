// Read-only screen adapter. No writes, correspondence repair or privileged client.
import { supabase } from './supabaseClient';
const lower = value => typeof value === 'string' ? value.toLowerCase() : '';
const fail = code => Object.assign(new Error(code), { code });
function scoped(rows, orgId) {
  if (!Array.isArray(rows) || rows.some(row => !row || typeof row.id !== 'string' || !row.id || lower(row.org_id) !== lower(orgId))) throw fail('catalog_scope_invalid');
  return rows;
}
export function composeGeocercasCatalog(orgId, canonical, legacy) {
  scoped(canonical, orgId); scoped(legacy, orgId);
  const sources = new Map();
  for (const row of canonical) if (row.source_geocerca_id) {
    const id = lower(row.source_geocerca_id);
    sources.set(id, (sources.get(id) || 0) + 1);
  }
  // Only an unambiguous explicit source suppresses the compatibility row.
  // Equal names or equal primary UUIDs across models are never a relationship.
  return [
    ...canonical.map(row => ({ ...row, catalog_model:'geofences', catalog_key:`geofences:${row.id}` })),
    ...legacy.filter(row => sources.get(lower(row.id)) !== 1).map(row => ({ ...row, catalog_model:'geocercas', catalog_key:`geocercas:${row.id}`, catalog_unmapped:true })),
  ];
}
export async function readGeocercasCatalog({ orgId, actorId, signal }) {
  if (!orgId || !actorId) throw fail('catalog_identity_required');
  const { data, error } = await supabase.auth.getSession();
  if (error || !data?.session?.access_token || lower(data.session.user?.id) !== lower(actorId)) throw fail('catalog_identity_required');
  const token = data.session.access_token;
  const get = async (model, params) => {
    const query = new URLSearchParams({ orgId, ...params });
    const response = await fetch(`/api/${model}?${query}`, { method:'GET', credentials:'include', signal, headers:{ Authorization:`Bearer ${token}` } });
    let body; try { body = await response.json(); } catch { throw fail('catalog_response_invalid'); }
    if (!response.ok || body?.ok !== true) throw fail('catalog_unavailable');
    return body;
  };
  const [c, l] = await Promise.all([
    get('geofences', { action:'list', onlyActive:'false' }),
    get('geocercas', { action:'list', onlyActive:'false', limit:'2000' }),
  ]);
  scoped(c.items, orgId); scoped(l.items, orgId);
  // Existing APIs expose no cursor/count. Never claim a possibly capped list is complete.
  if (c.items.length >= 1000 || l.items.length >= 1000) throw fail('catalog_incomplete');
  const rows = composeGeocercasCatalog(orgId, c.items, l.items);
  const legacyRows = rows.filter(row => row.catalog_model === 'geocercas');
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, legacyRows.length) }, async () => {
    while (next < legacyRows.length) {
      const row = legacyRows[next++];
      const detail = (await get('geocercas', { action:'get', id:row.id })).item;
      if (!detail || lower(detail.id) !== lower(row.id)) throw fail('catalog_incomplete');
      scoped([detail], orgId);
      Object.assign(row, detail, { catalog_model:'geocercas', catalog_key:`geocercas:${row.id}`, catalog_unmapped:true });
    }
  }));
  // A sign-out/account change during detail requests must not publish stale actor data.
  const current = await supabase.auth.getSession();
  if (current.error || lower(current.data?.session?.user?.id) !== lower(actorId) || !current.data?.session?.access_token) throw fail('catalog_identity_required');
  if (signal?.aborted) throw fail('catalog_cancelled');
  return rows;
}
export function catalogState(row) {
  if (row.is_deleted === true) return 'deleted';
  const flags = ['active','activa','activo'].filter(key => typeof row[key] === 'boolean').map(key => row[key]);
  if (new Set(flags).size > 1) return 'discrepant';
  return flags.length ? (flags[0] ? 'active' : 'inactive') : 'unknown';
}
export function catalogMapShape(row) {
  let point = null;
  for (let geometry of [row.geojson, row.polygon_geojson, row.geom, row.geometry, row.polygon]) {
    if (typeof geometry === 'string') { try { geometry = JSON.parse(geometry); } catch { continue; } }
    // Historical circles may store a polygon approximation plus explicit circle metadata.
    // Only a single explicitly tagged feature is a circle; never collapse mixed collections.
    const feature = geometry?.type === 'Feature' ? geometry : geometry?.type === 'FeatureCollection' && geometry.features?.length === 1 ? geometry.features[0] : null;
    const props = feature?.properties;
    if (props?.shape === 'circle' && [props.center?.lat,props.center?.lng,props.radius_m].every(n => typeof n === 'number' && Number.isFinite(n)) && props.radius_m > 0) return { type:'circle', center:[props.center.lat,props.center.lng], radius:props.radius_m };
    const inner = geometry?.type === 'Feature' ? geometry.geometry : geometry;
    if (['Polygon','MultiPolygon','FeatureCollection'].includes(inner?.type)) return { type:'geojson', geometry };
    if (inner?.type === 'Point') point = inner.coordinates;
    if (Array.isArray(geometry) && geometry.length >= 3) {
      const coordinates = geometry.map(p => Array.isArray(p) ? p : [p?.lat,p?.lng]);
      if (coordinates.every(p => p.length >= 2 && p.slice(0,2).every(n => typeof n === 'number' && Number.isFinite(n)))) return { type:'polygon', latlngs:coordinates };
    }
  }
  const center = [row.lat,row.lng].every(n => typeof n === 'number' && Number.isFinite(n)) ? [row.lat,row.lng] : Array.isArray(point) && point.length >= 2 && point.slice(0,2).every(n => typeof n === 'number' && Number.isFinite(n)) ? [point[1],point[0]] : null;
  if (center && typeof row.radius_m === 'number' && Number.isFinite(row.radius_m) && row.radius_m > 0) return { type:'circle', center, radius:row.radius_m };
  return null;
}
