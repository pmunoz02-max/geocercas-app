// Stage 6A: deterministic calculations over complete, authorized order reports.
// This module grants no access and performs no I/O. Quantities remain decimal strings.
const SCALE=1000000n,dimensions=new Set(['order','person','crew','activity','geofence']);
const fail=code=>{throw Error(code);};
function decimal(value){
 if(typeof value==='number'&&(!Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER/1000000))fail('unsafe_quantity');
 if(!['string','number'].includes(typeof value))fail('invalid_quantity');
 const s=String(value);if(s.length>37||!/^\d{1,30}(?:\.\d{1,6})?$/.test(s))fail('invalid_quantity');
 const [whole,fraction='']=s.split('.');return BigInt(whole)*SCALE+BigInt(fraction.padEnd(6,'0'));
}
function text(value){const whole=value/SCALE,fraction=(value%SCALE).toString().padStart(6,'0').replace(/0+$/,'');return whole.toString()+(fraction?'.'+fraction:'');}
function receipt(value){
 if(typeof value!=='string')fail('invalid_receipt');
 const m=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
 if(!m||!Number.isFinite(Date.parse(m[1]+m[3])))fail('invalid_receipt');
 const calendar=Date.parse(m[1]+'Z');if(!Number.isFinite(calendar)||new Date(calendar).toISOString().slice(0,19)!==m[1])fail('invalid_receipt');
 return BigInt(Date.parse(m[1]+m[3]))*1000n+BigInt((m[2]||'').padEnd(6,'0'));
}
function key(value){if(typeof value!=='string'||!value.length||value.length>200)fail('invalid_identity');return value;}
const zero=()=>({declared:0n,approved:0n,pending_review:0n,rejected:0n,unapproved_after_review:0n});
function entryQuantities(e,precision){
 const d=decimal(e.declared_quantity);if(d<=0n||d>=100000000000000n*SCALE||d%(10n**BigInt(6-precision)))fail('invalid_quantity');
 let a=0n;if(e.review_status==='pending'){if(e.approved_quantity!==null)fail('invalid_review');}
 else if(['approved','rejected'].includes(e.review_status)){a=decimal(e.approved_quantity);if(a>d||a%(10n**BigInt(6-precision))||e.review_status==='approved'&&a<=0n||e.review_status==='rejected'&&a!==0n)fail('invalid_review');}
 else fail('invalid_review');
 return {declared:d,approved:a,pending_review:e.review_status==='pending'?d:0n,rejected:e.review_status==='rejected'?d:0n,unapproved_after_review:e.review_status==='approved'?d-a:0n};
}
function add(target,amount){for(const k of Object.keys(target))target[k]+=amount[k];}
function percent(amount,target){const hundredths=(amount*10000n+target/2n)/target;return (hundredths/100n).toString()+'.'+(hundredths%100n).toString().padStart(2,'0');}
export function operationsProductivity(reports,{orgId,groupBy='order',from=null,to=null}={}){
 key(orgId);if(!dimensions.has(groupBy))fail('invalid_dimension');
 if(!Array.isArray(reports)||reports.length>500)fail('invalid_reports');
 const start=from===null?null:receipt(from),end=to===null?null:receipt(to);
 if((start===null)!==(end===null)||start!==null&&start>=end)fail('invalid_period');
 const groups=new Map(),orders=new Set(),entries=new Set(),units=new Map();let scanned=0;
 for(const report of reports){
  const {order,unit}=report||{};if(!order||!unit||order.org_id!==orgId||unit.org_id!==orgId||order.unit_id!==unit.id)fail('identity_mismatch');
  key(order.id);key(unit.id);if(orders.has(order.id))fail('duplicate_order');orders.add(order.id);
  const precision=unit.decimal_places;if(!Number.isInteger(precision)||precision<0||precision>6)fail('invalid_unit');
  if(typeof unit.symbol!=='string'||!unit.symbol.trim()||!['count','length','area','mass','time','custom'].includes(unit.dimension))fail('invalid_unit');
  const unitSignature=JSON.stringify([unit.symbol,unit.dimension,precision]);if(units.has(unit.id)&&units.get(unit.id)!==unitSignature)fail('unit_conflict');units.set(unit.id,unitSignature);
  const target=decimal(order.target_quantity);if(target<=0n||target>=100000000000000n*SCALE||target%(10n**BigInt(6-precision)))fail('invalid_target');
  if(!Array.isArray(report.entries)||report.totals?.scope!=='order')fail('incomplete_report');
  const total=zero();
  const group=(dimensionId)=>{const id=JSON.stringify([unit.id,dimensionId]);let g=groups.get(id);if(!g){g={dimension_id:dimensionId,unit_id:unit.id,unit_symbol:unit.symbol,decimal_places:precision,quantities:zero(),entry_count:0,orders:new Set(),target:null};groups.set(id,g);}g.orders.add(order.id);return g;};
  // An empty order still has a target; targets are never attributed to individual people/crews.
  if(groupBy==='order'&&start===null)group(order.id).target=target;
  for(const e of report.entries){
   if(++scanned>100000)fail('report_limit');key(e.id);if(entries.has(e.id))fail('duplicate_entry');entries.add(e.id);
   if(e.org_id!==orgId)fail('identity_mismatch');key(e.session_id);key(e.actor_id);key(e.participant_id);
   const q=entryQuantities(e,precision);add(total,q);const received=receipt(e.recorded_at);
   if(start!==null&&(received<start||received>=end))continue;
   const dimensionId=groupBy==='order'?order.id:groupBy==='person'?e.actor_id:groupBy==='crew'?(e.crew_id||null):groupBy==='activity'?(order.activity_id||null):(order.geofence_id||null);
   if(dimensionId!==null)key(dimensionId);const g=group(dimensionId);add(g.quantities,q);g.entry_count++;
  }
  // Refuse partial reads rather than publishing a plausible but incomplete result.
  for(const [k,source]of [['declared','declared'],['approved','approved'],['pending_review','pending'],['rejected','rejected']])if(decimal(report.totals[source])!==total[k])fail('totals_mismatch');
 }
 return {schema_version:1,org_id:orgId,group_by:groupBy,time_basis:'server_received_at',period:{from,to,bounds:'[from,to)'},scope:'selected_complete_orders',order_count:orders.size,
  rows:[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,g])=>({dimension_id:g.dimension_id,unit_id:g.unit_id,unit_symbol:g.unit_symbol,decimal_places:g.decimal_places,entry_count:g.entry_count,order_count:g.orders.size,...Object.fromEntries(Object.entries(g.quantities).map(([k,v])=>[k,text(v)])),target_quantity:g.target===null?null:text(g.target),approved_completion_percent:g.target===null?null:percent(g.quantities.approved,g.target),units_per_validated_hour:null,cost_per_unit:null})),
  limitations:['no_unit_conversion','pending_review_is_not_device_queue','device_hours_not_validated','no_cost_source','period_target_not_prorated','historical_crew_ids_only']};
}
