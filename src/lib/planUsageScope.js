export const usageScopeWords={
 es:{geofences:'Geocercas',effective:'Derechos efectivos verificados',unknown:'Derechos sin verificar',partial:'Medido en alcance parcial',measured:'Medido',not_measured:'Sin medicion',reference:'Referencia informativa; no es un derecho contratado'},
 en:{geofences:'Geofences',effective:'Verified effective entitlements',unknown:'Unverified entitlements',partial:'Measured within partial scope',measured:'Measured',not_measured:'Not measured',reference:'Informational reference; not a contracted entitlement'},
 fr:{geofences:'Geofences',effective:'Droits effectifs verifies',unknown:'Droits non verifies',partial:'Mesure sur un perimetre partiel',measured:'Mesure',not_measured:'Non mesure',reference:'Reference indicative ; pas un droit contractuel'}
};
export function effectiveRights(row,org){
 if(!row||row.org_id!==org||!['org_entitlements','org_entitlements+org_billing'].includes(row.__source)||typeof row.plan_code!=='string'||!row.plan_code||!['max_trackers','max_geocercas'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0))return null;
 return {__source:row.__source,org_id:org,plan_code:row.plan_code,max_trackers:row.max_trackers,max_geocercas:row.max_geocercas};
}
export function measurementScope(key,metric){
 if(metric.status!=='measured')return {status:'not_measured',scope:'unknown'};
 return {status:['storageBytes','records'].includes(key)?'partial':'measured',scope:key==='storageBytes'?'managed_work_files_v1':key==='records'?'six_confirmed_record_sources':key==='trackers'?'active_assignment_identities':key==='generatedReports'?'confirmed_generator_artifacts':'active_canonical_catalog'};
}
