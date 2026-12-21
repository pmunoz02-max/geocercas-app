import {formsStage2bReady} from './formsStage';

export const navigationCatalog={
 inicio:{path:'/inicio',labelKey:'app.tabs.inicio'},
 geocerca:{path:'/geocerca',labelKey:'app.tabs.geocerca'},
 personal:{path:'/personal',labelKey:'app.tabs.personal'},
 actividades:{path:'/actividades',labelKey:'app.tabs.actividades'},
 asignaciones:{path:'/asignaciones',labelKey:'app.tabs.asignaciones'},
 forms:{path:'/formularios',labelKey:'app.tabs.forms'},
 operations:{path:'/operaciones',labelKey:'app.tabs.operations'},
 shifts:{path:'/jornadas',labelKey:'app.tabs.shifts'},
 shiftCaptures:{path:'/fichajes',labelKey:'app.tabs.shiftCaptures'},
 productivity:{path:'/productividad',labelKey:'app.tabs.productivity'},
 gpsCoverage:{path:'/cobertura-gps',labelKey:'app.tabs.gpsCoverage'},
 visitas:{path:'/visitas',labelKey:'app.tabs.visitas'},
 incidents:{path:'/incidencias',labelKey:'app.tabs.incidents'},
 incidentMap:{path:'/mapa-incidencias',labelKey:'app.tabs.incidentMap'},
 planificacion:{path:'/planificacion',labelKey:'app.tabs.planificacion'},
 benchmarking:{path:'/benchmarking',labelKey:'app.tabs.benchmarking'},
 reportes:{path:'/reportes',labelKey:'app.tabs.reportes'},
 panelCostos:{path:'/dashboard-costs',labelKey:'app.tabs.panelCostos'},
 tracker:{path:'/dashboard',labelKey:'app.tabs.tracker'},
 trackerGps:{path:'/tracker-gps',labelKey:'app.tabs.tracker'},
 invitarTracker:{path:'/invitar-tracker',labelKey:'app.tabs.invitarTracker'},
 pricing:{path:'/pricing',labelKey:'app.tabs.pricing'},
 billing:{path:'/billing',labelKey:'app.tabs.billing'},
 admins:{path:'/admins',labelKey:'app.tabs.admins'},
 resources:{path:'/recursos',labelKey:'app.tabs.resources'}
};
for(const tab of Object.values(navigationCatalog))Object.freeze(tab);
Object.freeze(navigationCatalog);

export const navigationTab=(key,overrides={})=>({...navigationCatalog[key],...overrides});

export function resolveResourcesPath(value){
 const lang=String(value||'es').toLowerCase().trim().slice(0,2);
 if(lang==='fr')return '/ressources';
 if(lang==='es')return '/recursos';
 return '/resources';
}

const operationsAvailable=typeof window!=='undefined'&&(window.location.hostname==='preview.tugeocercas.com'||import.meta.env.DEV);
const formsAvailable=operationsAvailable&&formsStage2bReady&&!window.AndroidBridge&&!window.Android;
const capturesAvailable=operationsAvailable&&!window.AndroidBridge&&!window.Android;
const incidentsAvailable=typeof window!=='undefined'&&['preview.tugeocercas.com','app.tugeocercas.com'].includes(window.location.hostname);

export function buildTabs({role,isAppRoot,isAdmin,resourcesPath,availability={}}){
 const r=String(role||'').toLowerCase(),flags={
  operations:operationsAvailable,forms:formsAvailable,captures:capturesAvailable,incidents:incidentsAvailable,
  native:typeof window==='undefined'||(!window.AndroidBridge&&!window.Android),...availability
 };
 if(r==='tracker')return [
  navigationTab('trackerGps'),
  ...(flags.forms?[navigationTab('forms')]:[]),
  ...(flags.operations?[navigationTab('operations')]:[]),
  ...(flags.captures?[navigationTab('shiftCaptures')]:[]),
  ...(flags.incidents?[navigationTab('incidents')]:[])
 ];
 const tabs=[
  navigationTab('inicio'),navigationTab('geocerca'),navigationTab('personal'),navigationTab('actividades'),navigationTab('asignaciones'),
  ...(flags.forms?[navigationTab('forms')]:[]),
  ...(flags.operations?[navigationTab('operations')]:[]),
  ...(flags.operations&&flags.native&&['owner','admin'].includes(r)?[navigationTab('shifts')]:[]),
  ...(flags.captures&&['owner','admin'].includes(r)?[navigationTab('shiftCaptures')]:[]),
  ...(flags.operations&&flags.native&&['owner','admin'].includes(r)?[navigationTab('productivity')]:[]),
  ...(flags.forms&&['owner','admin'].includes(r)?[navigationTab('gpsCoverage')]:[]),
  navigationTab('visitas'),
  ...(flags.incidents?[navigationTab('incidents')]:[]),
  ...(flags.incidents&&['owner','admin'].includes(r)?[navigationTab('incidentMap')]:[]),
  navigationTab('planificacion'),navigationTab('benchmarking'),navigationTab('reportes'),navigationTab('panelCostos')
 ];
 if(isAdmin)tabs.push(navigationTab('tracker'),navigationTab('invitarTracker'),navigationTab('pricing'),navigationTab('billing'));
 else tabs.push(navigationTab('tracker'));
 if(isAppRoot)tabs.push(navigationTab('admins'));
 tabs.push(navigationTab('resources',{path:resourcesPath}));
 return tabs;
}
