const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const version=value=>Number.isSafeInteger(value)&&value>=0&&value<=999999999999999;
const priorities=['unassigned','low','normal','high','urgent'];
const fail=()=>{throw Error('invalid_report_response');};
export function reportReceipt(value){
 if(typeof value!=='string')return fail();
 const match=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(?:Z|\+00:00)$/.exec(value);
 if(!match||!Number.isFinite(Date.parse(match[1]+'Z'))||new Date(match[1]+'Z').toISOString().slice(0,19)!==match[1])return fail();
 return BigInt(Date.parse(match[1]+'Z'))*1000n+BigInt((match[2]||'').padEnd(6,'0'));
}
export function reportRowBefore(row,cursor){const a=reportReceipt(row.received_at),b=reportReceipt(cursor.before);return a<b||(a===b&&row.id.toLowerCase()<cursor.before_id.toLowerCase());}
export function validateManagementReportPage(page,org,user,cursor=null){
 if(!uuid(org)||!uuid(user)||page?.schema_version!==1||page.kind!=='incident_management_report'||page.org_id!==org||page.user_id!==user||page.manager!==true||typeof page.enabled!=='boolean'||!Array.isArray(page.items)||page.items.length>100||typeof page.has_more!=='boolean')return fail();
 reportReceipt(page.generated_at);
 if(page.has_more?(page.items.length!==100||!page.next||typeof page.next.before!=='string'||!uuid(page.next.before_id)):page.next!==null)return fail();
 const ids=new Set();let previous=cursor;
 for(const row of page.items){
  if(!row||row.org_id!==org||!uuid(row.id)||!uuid(row.author_id)||typeof row.title!=='string'||!Number.isFinite(Date.parse(row.observed_at))||typeof row.geofence_name_snapshot!=='string'||!uuid(row.geofence_id)||!['pest','disease','anomaly','other'].includes(row.category)||!['unknown','low','medium','high'].includes(row.severity)||!['detected','treating','controlled','closed'].includes(row.status)||ids.has(row.id.toLowerCase()))return fail();
  reportReceipt(row.received_at);if(previous&&!reportRowBefore(row,previous))return fail();ids.add(row.id.toLowerCase());previous={before:row.received_at,before_id:row.id};
  const m=row.management;
  if(!m||m.org_id!==org||m.incident_id!==row.id||!version(m.version)||!priorities.includes(m.priority)||!(m.responsible_id===null||uuid(m.responsible_id)))return fail();
  if(m.responsible_id===null?m.responsible_snapshot!==null:m.responsible_snapshot?.id!==m.responsible_id||typeof m.responsible_snapshot.nombre!=='string'||!(m.responsible_snapshot.apellido===null||typeof m.responsible_snapshot.apellido==='string'))return fail();
  if(m.version===0){if(m.priority!=='unassigned'||m.responsible_id!==null||m.updated_at!==null||m.updated_by!==null)return fail();}
  else{if(!uuid(m.updated_by))return fail();reportReceipt(m.updated_at);}
  if(row.catalog_selection!==null){const c=row.catalog_selection;if(!c?.category||!uuid(c.category.id)||!version(c.category.version)||c.category.version<1||typeof c.category.label_es!=='string'||typeof c.category.code!=='string')return fail();if(c.subcategory!==null&&(!uuid(c.subcategory?.id)||typeof c.subcategory.label_es!=='string'||typeof c.subcategory.code!=='string'))return fail();}
 }
 if(page.has_more){reportReceipt(page.next.before);const last=page.items.at(-1);if(page.next.before!==last.received_at||page.next.before_id!==last.id)return fail();}
 return page;
}
