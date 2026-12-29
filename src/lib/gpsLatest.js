import {gpsTimestamp} from '../../lib/gps-sample.js';
// PostgreSQL capture times can have microseconds: Date alone loses ordering.
function micros(at) {
  if (!gpsTimestamp(at)) return null;
  const fraction=/\.(\d+)/.exec(at)?.[1] || '';
  return BigInt(Date.parse(at))*1000n + BigInt(fraction.padEnd(6,'0').slice(3));
}
export function mergeLatestGpsRows(rows, incoming, orgId) {
  if (!incoming || incoming.org_id!==orgId || !incoming.user_id) return rows;
  if (typeof incoming.lat!=='number' || typeof incoming.lng!=='number' || !Number.isFinite(incoming.lat) || !Number.isFinite(incoming.lng) || Math.abs(incoming.lat)>90 || Math.abs(incoming.lng)>180) return rows;
  const time=micros(incoming.recorded_at);
  if (time===null) return rows; // Receipt time is not acquisition evidence.
  const index=rows.findIndex(row=>row.user_id===incoming.user_id);
  if (index<0) return [...rows,incoming];
  const current=rows[index], oldTime=micros(current.recorded_at);
  if (oldTime!==null && (time<oldTime || time===oldTime && incoming.id!==current.id)) return rows;
  const next=[...rows];next[index]={...current,...incoming};return next;
}
