import {coverageQuery} from './coverageClient';
import {gpsAttributionPageQuery} from '../../lib/gps-attribution-page';
export function attributionPeriodQuery(filters,org){
 const a=coverageQuery({...filters,gap:300,speed:180});
 const params={mode:'attribution_page',from:a.from,to:a.to,user:filters.person==='manual'?filters.manualUser.trim():filters.person,accuracy:a.accuracy,limit:String(Number(filters.limit))};
 gpsAttributionPageQuery({...params,org_id:org});return params;
}
