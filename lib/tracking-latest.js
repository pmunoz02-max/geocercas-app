import {uuid} from './automation-primitives.js';
export function trackingPage(v,org,actor,after=null,limit=500){
 if(!v||v.schema_version!==1||v.kind!=='tracking_latest_page'||v.org_id!==org||v.actor_id!==actor||!Array.isArray(v.items)||v.items.length>limit||typeof v.has_more!=='boolean'||!Number.isFinite(Date.parse(v.snapshot_at)))throw Error('invalid_gps_snapshot');
 let last=after;
 for(const r of v.items){if(!r||r.org_id!==org||!uuid(r.id)||!uuid(r.user_id)||(last&&r.user_id<=last)||!Number.isFinite(r.lat)||r.lat< -90||r.lat>90||!Number.isFinite(r.lng)||r.lng< -180||r.lng>180||!Number.isFinite(Date.parse(r.recorded_at)))throw Error('invalid_gps_snapshot');last=r.user_id;}
 if(v.has_more?(!last||!v.items.length||v.next_user!==last):v.next_user!==null)throw Error('invalid_gps_snapshot');
 return v;
}
