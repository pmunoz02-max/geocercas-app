import React from 'react';
import {Link, useOutletContext} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useAuthSafe} from '@/context/auth.js';
import ShiftsPanel from '../components/ShiftsPanel';
import {shiftsWords} from '../lib/shiftsWords';
const captureLinkWords={
 es:{title:'Entradas y salidas declaradas',description:'Consulta los fichajes de tu equipo y descarga sus recibos. Las jornadas y su revisión se conservan en esta pantalla.',action:'Consultar fichajes del equipo'},
 en:{title:'Declared entries and exits',description:'View your team’s clock-ins and clock-outs and download their receipts. Shifts and their review remain on this page.',action:'View team clock-ins'},
 fr:{title:'Entrées et sorties déclarées',description:'Consultez les pointages de votre équipe et téléchargez leurs reçus. Les journées et leur révision restent sur cette page.',action:'Consulter les pointages de l’équipe'}
};
export default function ShiftsPage(){
 const auth=useAuthSafe(),{i18n}=useTranslation(),context=useOutletContext();
 const language=String(i18n.resolvedLanguage||i18n.language||'es').slice(0,2),w=shiftsWords[language]||shiftsWords.es,words=captureLinkWords[language]||captureLinkWords.es;
 const org=auth.currentOrgId||auth.currentOrg?.id||auth.orgId,role=String(auth.currentRole||auth.role||auth.currentOrg?.role||'').toLowerCase();
 if(!import.meta.env.DEV&&window.location.hostname!=='preview.tugeocercas.com')return null;
 if(window.AndroidBridge||window.Android||!['owner','admin'].includes(role))return <p role="alert" className="p-6 text-red-700">{w.readOnly}</p>;
 const capturesAvailable=context?.navigationTabs?.some(tab=>tab.path==='/fichajes');
 return <>
  {capturesAvailable&&<section className="mx-auto my-4 max-w-7xl rounded-2xl border border-emerald-100 bg-white p-5 text-slate-900">
   <h2 className="font-semibold">{words.title}</h2>
   <p className="mt-2 text-sm leading-6 text-slate-600">{words.description}</p>
   <Link className="mt-3 inline-block rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2" to={'/fichajes?lang='+language}>{words.action}</Link>
  </section>}
  <ShiftsPanel key={org+':'+auth.user?.id} orgId={org} userId={auth.user?.id}/>
 </>;
}
