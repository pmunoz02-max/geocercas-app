import React from 'react';
import {Link,useLocation} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {routeActive} from '../lib/navigationGroups';
const related={
 '/operaciones':['/actividades','/asignaciones'],
 '/dashboard':['/geocerca','/cobertura-gps'],
 '/cobertura-gps':['/geocerca','/dashboard'],
 '/reportes':['/dashboard-costs'],
 '/dashboard-costs':['/reportes'],
 '/incidencias':['/mapa-incidencias'],
 '/mapa-incidencias':['/incidencias'],
};
const words={
 es:{title:'Funciones relacionadas',setup:'Prepara actividades y asignaciones sin cambiar las órdenes existentes.',tracking:'Configura las zonas o consulta las observaciones GPS; definir una zona no acredita trabajo realizado.',analysis:'Alterna entre el detalle de asistencia/costos y su panel de análisis.',incidents:'Alterna entre el registro de incidencias y su consulta en el mapa.'},
 en:{title:'Related functions',setup:'Prepare activities and assignments without changing existing orders.',tracking:'Configure zones or view GPS observations; defining a zone does not certify work performed.',analysis:'Switch between attendance/cost details and their analysis dashboard.',incidents:'Switch between incident records and their map view.'},
 fr:{title:'Fonctions associées',setup:'Préparez activités et affectations sans modifier les ordres existants.',tracking:'Configurez les zones ou consultez les observations GPS ; définir une zone ne certifie pas le travail réalisé.',analysis:'Passez du détail de présence/coûts à son tableau d’analyse.',incidents:'Passez du registre des incidents à leur consultation sur la carte.'},
};
export default function RelatedModules({tabs=[],tracker=false}){
 const {pathname,search}=useLocation(),{t,i18n}=useTranslation();
 if(tracker||new URLSearchParams(search).get('notabs')==='1')return null;
 const source=Object.keys(related).find(path=>routeActive(pathname,path));
 if(!source||!tabs.some(tab=>tab.path===source))return null;
 const items=related[source].map(path=>tabs.find(tab=>tab.path===path)).filter(Boolean);
 if(!items.length)return null;
 const language=String(i18n.resolvedLanguage||i18n.language||'es').slice(0,2),lang=words[language]?language:'es',w=words[lang];
 const kind=source==='/operaciones'?'setup':['/dashboard','/cobertura-gps'].includes(source)?'tracking':['/reportes','/dashboard-costs'].includes(source)?'analysis':'incidents';
 return <nav aria-label={w.title} className="mb-5 rounded-xl border border-emerald-100 bg-white p-4 text-slate-900">
  <h2 className="text-sm font-semibold">{w.title}</h2>
  <p className="mt-1 text-sm leading-6 text-slate-600">{w[kind]}</p>
  <div className="mt-3 flex flex-wrap gap-2">{items.map(tab=><Link key={tab.path} to={tab.path+'?lang='+lang} className="rounded-lg border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2">{t(tab.labelKey)}</Link>)}</div>
 </nav>;
}
