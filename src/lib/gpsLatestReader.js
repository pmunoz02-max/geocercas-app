// Read-only bounded snapshot; not a complete per-tracker administrative catalog.
import {createGpsReadPool} from './gpsReadPool.js';
const columns = 'id, org_id, user_id, personal_id, lat, lng, accuracy, speed, heading, battery, source, recorded_at, created_at';
export function createGpsLatestReader({db, getIdentity = () => null, maxPending = 16}) {
  const read = createGpsReadPool({maxPending, overflow: 'unshared', defer: true});
  return async function readLatestGpsRows(orgId, {limit = 500, coordinatesRequired = false} = {}) {
    if (!orgId) return [];
    if (typeof orgId !== 'string' || orgId.length > 128 || !Number.isInteger(limit) || limit < 1 || limit > 1000 || typeof coordinatesRequired !== 'boolean') throw Error('invalid_gps_read_options');
    const identity = getIdentity();
    const key = typeof identity === 'string' && identity.length > 0 ? JSON.stringify([identity, orgId, limit, coordinatesRequired]) : null;
    const check = () => { if (getIdentity() !== identity) throw Error('gps_read_context_changed'); };
    return read({key, check, load: async () => {
      check();
      let query = db.from('tracker_positions').select(columns).eq('org_id', orgId);
      if (coordinatesRequired) query = query.not('lat', 'is', null).not('lng', 'is', null);
      const {data, error} = await query.order('recorded_at', {ascending: false, nullsFirst: false}).limit(limit);
      check();
      if (error) throw error;
      if (!Array.isArray(data) || data.length > limit || data.some(row => !row || row.org_id !== orgId)) throw Error('invalid_gps_snapshot');
      return data;
    }});
  };
}
