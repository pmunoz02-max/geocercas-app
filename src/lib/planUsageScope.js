import {authorizedRights} from './authorizedEntitlements';
export const usageScopeWords={
 es:{geofences:'Geocercas',effective:'Derechos efectivos verificados',unknown:'Derechos sin verificar',partial:'Medido en alcance parcial',measured:'Medido',not_measured:'Sin medicion',reference:'Referencia informativa; no es un derecho contratado'},
 en:{geofences:'Geofences',effective:'Verified effective entitlements',unknown:'Unverified entitlements',partial:'Measured within partial scope',measured:'Measured',not_measured:'Not measured',reference:'Informational reference; not a contracted entitlement'},
 fr:{geofences:'Geofences',effective:'Droits effectifs verifies',unknown:'Droits non verifies',partial:'Mesure sur un perimetre partiel',measured:'Mesure',not_measured:'Non mesure',reference:'Reference indicative ; pas un droit contractuel'}
};
export function effectiveRights(row,org){return authorizedRights(row,org);}
export function measurementScope(key,metric){
 if(metric.status!=='measured')return {status:'not_measured',scope:'unknown'};
 return {status:['storageBytes','records'].includes(key)?'partial':'measured',scope:key==='storageBytes'?'managed_work_files_v1':key==='records'?'six_confirmed_record_sources':key==='trackers'?'active_assignment_identities':key==='generatedReports'?'confirmed_generator_artifacts':'active_canonical_catalog'};
}
