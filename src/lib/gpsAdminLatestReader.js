import {trackingPage} from '../../lib/tracking-latest.js';
import {createGpsReadPool} from './gpsReadPool.js';
export function createGpsAdminLatestReader({request, getContext, maxPages = 20}) {
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 20) throw Error('invalid_gps_read_capacity');
  const read = createGpsReadPool({maxPending: 16, overflow: 'reject'});
  return async function readLatest(org) {
    const context = getContext(), actor = context?.userId;
    const key = JSON.stringify([org, actor, context?.token, context?.role]);
    const check = () => {
      const c = getContext();
      if (!actor || c?.userId !== actor || c?.token !== context.token || c?.orgId !== org || c?.role !== context.role) throw Error('gps_read_context_changed');
    };
    check();
    return read({key, check, load: async () => {
      let after = null;
      const rows = [], controller = new AbortController(), timer = setTimeout(() => controller.abort(), 25000);
      try {
        for (let page = 0; page < maxPages; page++) {
          check();
          const res = await request('/api/auth?' + new URLSearchParams({route: 'tracking-latest', org_id: org, ...(after ? {after_user: after} : {})}), {
            method: 'GET', cache: 'no-store', headers: {Authorization: 'Bearer ' + context.token, 'x-gps-user': actor}, signal: controller.signal
          });
          check();
          if (!res.ok) throw Object.assign(Error('gps_read_failed'), {status: res.status});
          const text = await res.text();
          if (text.length > 1000000) throw Error('invalid_gps_snapshot');
          const value = trackingPage(JSON.parse(text), org, actor, after);
          check(); rows.push(...value.items);
          if (!value.has_more) return rows;
          after = value.next_user;
        }
        throw Error('gps_page_limit');
      } finally { clearTimeout(timer); }
    }});
  };
}
