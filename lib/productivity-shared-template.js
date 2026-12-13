// Definition only. This module grants no access and performs no network calls.
import {productivityQuery} from './productivity-query.js';
import {productivityComparisonQuery} from './productivity-comparison.js';
import {instant} from './automation-primitives.js';
const bad=()=>{throw Error('invalid_template');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function sharedProductivityDefinition(value,org,now=Date.now()){
 try{
  if(!exact(value,['schema_version','kind','query','output'])||value.schema_version!==1||!['summary','comparison'].includes(value.kind))bad();
  const o=value.output;
  if(!exact(o,['format','language','time_zone'])||!['csv','xlsx','pdf'].includes(o.format)||!['es','en','fr'].includes(o.language)||typeof o.time_zone!=='string'||o.time_zone.length>100||! /^(UTC|[A-Za-z_+-]+(?:\/[A-Za-z0-9_+-]+)+)$/.test(o.time_zone))bad();
  new Intl.DateTimeFormat('en',{timeZone:o.time_zone});
  const q=value.query,compare=value.kind==='comparison';
  if(!exact(q,compare?['order_ids','group_by','a','b']:['order_ids','group_by','period'])||!['order','person','crew','activity','geofence'].includes(q.group_by)||!Array.isArray(q.order_ids)||q.order_ids.length<1||q.order_ids.length>50||q.order_ids.some(x=>typeof x!=='string'))bad();
  const period=p=>{if(!exact(p,['from','to']))bad();const from=instant(p.from),to=instant(p.to);if(from.micro>=to.micro)bad();return {from:from.text,to:to.text};};
  const base=productivityQuery({org_id:org,order_ids:q.order_ids.join(','),group_by:q.group_by});
  let query={order_ids:base.orders,group_by:base.groupBy};
  if(compare){const a=period(q.a),b=period(q.b);productivityComparisonQuery({org_id:org,mode:'compare',order_ids:base.orders.join(','),group_by:base.groupBy,a_from:a.from,a_to:a.to,b_from:b.from,b_to:b.to},now);query={...query,a,b};}
  else query={...query,period:q.period===null?null:period(q.period)};
  const normalized={schema_version:1,kind:value.kind,query,output:{format:o.format,language:o.language,time_zone:o.time_zone}};
  if(new TextEncoder().encode(JSON.stringify(normalized)).length>16384)bad();return normalized;
 }catch{bad();}
}
