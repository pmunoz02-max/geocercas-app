// Current assignment metadata, never evidence of a performed or historical task.
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export function coverageActivities(rows){
 if(!Array.isArray(rows)||rows.length>2000)throw Error('coverage_incomplete');
 const ids=new Set();return rows.map(r=>{if(!uuid(r?.id)||ids.has(r.id)||(r.name!==null&&typeof r.name!=='string')||!(r.active===null||typeof r.active==='boolean'))throw Error('coverage_incomplete');ids.add(r.id);return {id:r.id,label:r.name,active:r.active};});
}
export function selectCoverageActivity(dataset,rows,activity){
 if(dataset?.complete!==true||dataset.has_more!==false||!Array.isArray(dataset.items)||!Array.isArray(rows)||rows.length>2000||!uuid(activity?.id))throw Error('coverage_incomplete');
 const assignments=new Map();for(const row of rows){if(!uuid(row?.id)||assignments.has(row.id)||!(row.activity_id===null||uuid(row.activity_id)))throw Error('coverage_incomplete');assignments.set(row.id,row.activity_id);}
 let unknown=0;const items=[];
 for(const item of dataset.items){if(!assignments.has(item.assignment_id))throw Error('coverage_context_changed');const id=assignments.get(item.assignment_id);if(id===null)unknown++;if(id===activity.id)items.push(item);}
 return {dataset:{...dataset,items},context:{id:activity.id,label:activity.label,active:activity.active,scope:'current_assignment_activity',base_received:dataset.items.length,selected_received:items.length,other_activity:dataset.items.length-items.length-unknown,unknown_activity:unknown,excluded_without_receipt_unscoped:dataset.excluded_without_receipt}};
}
export function validateCoverageActivityResult(value,selected=null){
 const c=value?.activity_filter;
 if(!selected){if(c!==undefined)throw Error('coverage_incomplete');return;}
 if(!c||c.id!==selected||c.scope!=='current_assignment_activity'||!(c.label===null||typeof c.label==='string')||!(c.active===null||typeof c.active==='boolean')||!['base_received','selected_received','other_activity','unknown_activity','excluded_without_receipt_unscoped'].every(k=>Number.isSafeInteger(c[k])&&c[k]>=0)||c.base_received!==c.selected_received+c.other_activity+c.unknown_activity||value.summary?.received!==c.selected_received||value.summary?.excluded_without_receipt!==null)throw Error('coverage_incomplete');
}
