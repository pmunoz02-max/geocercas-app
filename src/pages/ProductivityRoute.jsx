import React,{lazy,Suspense} from 'react';
import {useTranslation} from 'react-i18next';
const Page=lazy(()=>import('./ProductivityPage'));
const words={es:{loading:'Cargando Productividad…',error:'No se pudo abrir Productividad. Los demás módulos siguen disponibles.',reload:'Volver a cargar'},en:{loading:'Loading Productivity…',error:'Could not open Productivity. Other modules remain available.',reload:'Reload'},fr:{loading:'Chargement de la productivité…',error:'Impossible d’ouvrir la productivité. Les autres modules restent disponibles.',reload:'Recharger'}};
export class ProductivityBoundary extends React.Component{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(error){console.error('[Productivity module]',error);}
 render(){const w=this.props.words||words.es;return this.state.failed?<section className="m-6 space-y-3 rounded-xl border border-red-200 bg-white p-4"><p role="alert" className="text-red-700">{w.error}</p><button type="button" className="rounded-xl border px-4 py-2" onClick={()=>window.location.reload()}>{w.reload}</button></section>:this.props.children;}
}
export default function ProductivityRoute(){const {i18n}=useTranslation(),w=words[i18n.language?.slice(0,2)]||words.es;return <ProductivityBoundary words={w}><Suspense fallback={<p role="status" className="p-6">{w.loading}</p>}><Page/></Suspense></ProductivityBoundary>;}
