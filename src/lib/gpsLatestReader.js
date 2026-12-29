// Read-only, bounded snapshots. Share only identical in-flight authenticated reads.
// No completed-result cache, persistent storage, credentials in logs, or server-side bypass.
const columns = 'id, org_id, user_id, personal_id, lat, lng, accuracy, speed, heading, battery, source, recorded_at, created_at';
export function createGpsLatestReader({db, getIdentity = () => null, maxPending = 16}) {
  if (!Number.isInteger(maxPending) || maxPending < 1 || maxPending > 64) throw Error('invalid_gps_read_capacity');
  const pending = new Map();
  return async function readLatestGpsRows(orgId, {limit = 500, coordinatesRequired = false} = {}) {
    if (!orgId) return [];
    if (typeof orgId !== 'string' || orgId.length > 128 || !Number.isInteger(limit) || limit < 1 || limit > 1000 || typeof coordinatesRequired !== 'boolean') throw Error('invalid_gps_read_options');
    const identity = getIdentity();
    const share = typeof identity === 'string' && identity.length > 0;
    const key = share ? JSON.stringify([identity, orgId, limit, coordinatesRequired]) : null;
    let work = share ? pending.get(key) : null;
    if (!work) {
      work = Promise.resolve().then(async () => {
        if (getIdentity() !== identity) throw Error('gps_read_context_changed');
        let query = db.from('tracker_positions').select(columns).eq('org_id', orgId);
        if (coordinatesRequired) query = query.not('lat', 'is', null).not('lng', 'is', null);
        const {data, error} = await query.order('recorded_at', {ascending: false, nullsFirst: false}).limit(limit);
        if (getIdentity() !== identity) throw Error('gps_read_context_changed');
        if (error) throw error;
        if (!Array.isArray(data) || data.length > limit || data.some(row => !row || row.org_id !== orgId)) throw Error('invalid_gps_snapshot');
        return data;
      });
      if (share && pending.size < maxPending) {
        pending.set(key, work);
        const release = () => { if (pending.get(key) === work) pending.delete(key); };
        work.then(release, release);
      }
    }
    const rows = await work;
    // Even a previously attached caller cannot receive data after sign-out/account change.
    if (getIdentity() !== identity) throw Error('gps_read_context_changed');
    // Callers get independent objects; sharing does not couple their presentation state.
    return rows.map(row => ({...row}));
  };
}
