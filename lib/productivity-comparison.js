import {productivityQuery} from './productivity-query.js';
import {validateProductivity,exactQuantity} from './productivity-result.js';
import {instant} from './automation-primitives.js';
export const comparisonMetrics=['declared','approved','pending_review','rejected','unapproved_after_review'];
const fail=()=>{throw Error('invalid_comparison');};
export function productivityComparisonQuery(q,now=Date.now()){
 if(!q||q.mode!=='compare'||Object.keys(q).some(k=>!['route','org_id','mode','order_ids','group_by','a_from','a_to','b_from','b_to'].includes(k))||Object.values(q).some(v=>typeof v!=='string')||q.route!==undefined&&q.route!=='productivity')fail();
 const periods=['a','b'].map(k=>({from:instant(q[k+'_from']).text,to:instant(q[k+'_to']).text}));
 const base=productivityQuery({org_id:q.org_id,order_ids:q.order_ids,group_by:q.group_by,...periods[0]});
 if(periods.some(p=>instant(p.from).micro>=instant(p.to).micro)||instant(periods[0].to).micro>instant(periods[1].from).micro||instant(periods[1].to).micro>BigInt(now)*1000n)fail();
 return {org:base.org,orders:base.orders,groupBy:base.groupBy,a:periods[0],b:periods[1]};
}
function number(s){if(typeof s!=='string'||!/^\d{1,30}(?:\.\d{1,6})?$/.test(s))fail();const [a,b='']=s.split('.');return BigInt(a)*1000000n+BigInt(b.padEnd(6,'0'));}
function text(n){const sign=n<0n?'-':'',v=n<0n?-n:n,f=(v%1000000n).toString().padStart(6,'0').replace(/0+$/,'');return sign+(v/1000000n).toString()+(f?'.'+f:'');}
export function signedProductivityQuantity(s,language){if(typeof s!=='string'||! /^-?\d+(?:\.\d{1,6})?$/.test(s))fail();return (s.startsWith('-')?'-':'')+exactQuantity(s.replace(/^-/,'') ,language);}
const query=(q,p)=>({order_ids:q.orders.join(','),group_by:q.groupBy,...p});
export function comparisonRows(a,b){
 const unit=new Map(),rows=new Map();
 for(const [side,report] of [['a',a],['b',b]])for(const r of report.rows){
  const signature=JSON.stringify([r.unit_symbol,r.decimal_places]);if(unit.has(r.unit_id)&&unit.get(r.unit_id)!==signature)fail();unit.set(r.unit_id,signature);
  const amounts=Object.fromEntries(comparisonMetrics.map(k=>[k,number(r[k])]));if(amounts.declared!==amounts.approved+amounts.pending_review+amounts.rejected+amounts.unapproved_after_review)fail();
  for(const n of Object.values(amounts))if(n%(10n**BigInt(6-r.decimal_places)))fail();
  const key=JSON.stringify([r.unit_id,r.dimension_id]);if(!rows.has(key))rows.set(key,{unit_id:r.unit_id,dimension_id:r.dimension_id,unit_symbol:r.unit_symbol,decimal_places:r.decimal_places,a:null,b:null});rows.get(key)[side]=r;
 }
 if(rows.size>10000)fail();
 return [...rows.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,r])=>{
  const metrics=Object.fromEntries(comparisonMetrics.map(k=>{const a=number(r.a?.[k]??'0'),b=number(r.b?.[k]??'0');return [k,{a:text(a),b:text(b),delta:text(b-a)}];}));
  const a=number(metrics.approved.a),delta=number(metrics.approved.b)-a;let percent=null;
  if(a!==0n){const abs=delta<0n?-delta:delta,n=(abs*10000n+a/2n)/a;percent=(delta<0n&&n!==0n?'-':'')+(n/100n).toString()+'.'+(n%100n).toString().padStart(2,'0');}
  return {unit_id:r.unit_id,dimension_id:r.dimension_id,unit_symbol:r.unit_symbol,decimal_places:r.decimal_places,a_present:r.a!==null,b_present:r.b!==null,metrics,approved_change_percent:percent,percentage_reason:a===0n?'zero_baseline':null};
 });
}
export function makeProductivityComparison(a,b,q,user){
 validateProductivity(a,q.org,user,query(q,q.a));validateProductivity(b,q.org,user,query(q,q.b));
 if(a.generated_at!==b.generated_at||JSON.stringify([...a.source_versions].sort((x,y)=>x.order_id.localeCompare(y.order_id)))!==JSON.stringify([...b.source_versions].sort((x,y)=>x.order_id.localeCompare(y.order_id))))fail();
 return {schema_version:1,kind:'operations_productivity_comparison',org_id:q.org,user_id:user,group_by:q.groupBy,time_basis:'server_received_at',consistency:'single_source_read',generated_at:a.generated_at,a,b,rows:comparisonRows(a,b)};
}
export function validateProductivityComparison(value,q,user){try{
 const expected=makeProductivityComparison(value.a,value.b,q,user);
 if(Object.keys(value).length!==Object.keys(expected).length||Object.keys(expected).some(k=>!Object.hasOwn(value,k)))fail();
 for(const k of Object.keys(expected))if(k!=='a'&&k!=='b'&&JSON.stringify(value[k])!==JSON.stringify(expected[k]))fail();return value;
}catch{throw Error('invalid_response');}}
export const comparisonPeriodQuery=query;
