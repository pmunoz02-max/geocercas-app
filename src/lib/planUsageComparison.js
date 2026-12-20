export function referenceLimit(plan,key){
 const cap=key==='storageBytes'?Math.round(plan.storageGb*1e9):key==='transferBytes'?Math.round(plan.transferGb*1e9):plan[key];
 if(!Number.isSafeInteger(cap)||cap<0)throw Error('invalid_plan');return cap;
}
export function usageComparison(metric,cap){
 const measured=metric.status==='measured',value=measured?BigInt(metric.value):null,limit=BigInt(cap);
 if(!measured)return {measured:false,value:null,remaining:null,state:'not_measured',percent:null};
 const remaining=value>=limit?0n:limit-value;
 const state=value>=limit?'limit':value*100n>=limit*95n?'near':value*100n>=limit*80n?'warning':'normal';
 const scaled=cap>0?value*10000n/limit:null;
 const percent=scaled===null?null:String(scaled/100n)+'.'+String(scaled%100n).padStart(2,'0');
 return {measured:true,value,remaining,state,percent};
}
