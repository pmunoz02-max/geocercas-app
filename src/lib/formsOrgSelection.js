// Browser Forms/Incidents/Shift Captures selection is session-local. Never persists the GPS/global org.
export function formsTrackerOrg(path,organizations,id){
 if(!['/formularios','/incidencias','/fichajes'].includes(path)||!id)return null;
 return organizations.find(o=>o?.id===id&&String(o.role).toLowerCase()==='tracker')||null;
}
export const formsOrgKey=userId=>userId?'geofield:forms-org:'+userId:null;
