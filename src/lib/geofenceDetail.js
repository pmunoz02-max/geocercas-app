// Read-only consumer of the certified 2C catalog. Route UUIDs are model-specific.
import { readGeocercasCatalog } from './geocercasScreenCatalog';
const equal = (a,b) => typeof a==='string' && typeof b==='string' && a.toLowerCase()===b.toLowerCase();
export async function readGeofenceDetail({id,model,orgId,actorId,signal}) {
 if (!id || !orgId || !actorId || !['geofences','geocercas'].includes(model)) throw Error('detail_identity_required');
 const rows=await readGeocercasCatalog({orgId,actorId,signal});
 if (signal?.aborted) throw Error('detail_cancelled');
 const matches=rows.filter(row => model==='geofences'
  ? row.catalog_model==='geofences' && equal(row.id,id)
  : row.catalog_model==='geofences' && equal(row.source_geocerca_id,id) || row.catalog_model==='geocercas' && equal(row.id,id));
 if (matches.length!==1) throw Error('detail_identity_unavailable');
 return matches[0];
}
