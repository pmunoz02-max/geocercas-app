import React,{useState,useEffect,useRef,useId} from 'react';
import {NavLink,useLocation} from 'react-router-dom';
import {Home,BriefcaseBusiness,CalendarDays,Radio,ChartNoAxesCombined,Settings2,Menu,X,ChevronDown} from 'lucide-react';
import {groupNavigation,routeActive,navigationWords} from '../lib/navigationGroups';
const icons={home:Home,work:BriefcaseBusiness,shifts:CalendarDays,tracking:Radio,analysis:ChartNoAxesCombined,management:Settings2};
const focus='focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2';
export default function GroupedNavigation({tabs=[],label,language='es',tracker=false}){
 const {pathname,search}=useLocation(),w=navigationWords[language]||navigationWords.es,groups=groupNavigation(tabs),[open,setOpen]=useState(null),[mobile,setMobile]=useState(false),toggle=useRef(null),lastGroup=useRef(null),id=useId();
 const active=groups.find(g=>g.items.some(tab=>routeActive(pathname,tab.path)))?.id;
 const visible=groups.find(g=>g.id===open&&g.id!=='home');
 useEffect(()=>{setOpen(null);setMobile(false);},[pathname,search]);
 const link=(tab)=> <NavLink key={tab.path} to={tab.path} onClick={()=>{setOpen(null);setMobile(false);}} className={'min-w-0 rounded-xl border px-4 py-3 text-sm font-semibold break-words '+focus+' '+(routeActive(pathname,tab.path)?'border-emerald-800 bg-emerald-700 !text-white':'border-emerald-100 bg-white !text-slate-800 hover:border-emerald-500 hover:bg-emerald-50')}>{label(tab)}</NavLink>;
 if(tracker)return <nav aria-label={w.primary} className="flex flex-wrap gap-2 border-b border-emerald-100 bg-white p-4" data-top-tabs="grouped-tracker">{(Array.isArray(tabs)?tabs:[]).filter(tab=>typeof tab?.path==='string'&&tab.path).map(link)}</nav>;
 return <div className="border-b border-emerald-100 bg-white text-slate-900" data-top-tabs="grouped-v1" onKeyDown={e=>{if(e.key==='Escape'){setOpen(null);setMobile(false);if(mobile)toggle.current?.focus();else lastGroup.current?.focus();}}}>
  <div className="mx-auto max-w-7xl px-4 py-3">
   <button ref={toggle} type="button" className={'flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-200 px-4 py-2 font-semibold md:hidden '+focus} aria-expanded={mobile} aria-controls={id+'-groups'} onClick={()=>setMobile(!mobile)}>{mobile?<X size={19} aria-hidden="true"/>:<Menu size={19} aria-hidden="true"/>}{mobile?w.close:w.menu}</button>
   <nav id={id+'-groups'} aria-label={w.primary} className={(mobile?'grid':'hidden')+' mt-3 grid-cols-2 gap-2 md:mt-0 md:flex md:flex-wrap'}>
    {groups.map(g=>{const Icon=icons[g.id],on=active===g.id;return g.id==='home'?g.items.map(tab=><NavLink key={tab.path} to={tab.path} onClick={()=>{setMobile(false);setOpen(null);}} className={'flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold '+focus+' '+(on?'bg-emerald-700 !text-white':'!text-slate-700 hover:bg-emerald-50')}><Icon size={18} aria-hidden="true"/>{label(tab)}</NavLink>):<button key={g.id} type="button" aria-current={on?'true':undefined} aria-expanded={visible?.id===g.id} aria-controls={id+'-panel'} onClick={event=>{lastGroup.current=event.currentTarget;setOpen(open===g.id?null:g.id);setMobile(false);}} className={'flex min-h-[44px] min-w-0 items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold '+focus+' '+(on?'bg-emerald-700 text-white':visible?.id===g.id?'bg-emerald-50 text-emerald-900':'text-slate-700 hover:bg-emerald-50')}><Icon size={18} aria-hidden="true"/>{w[g.id]}<ChevronDown size={14} aria-hidden="true"/></button>;})}
   </nav>
   {visible&&<nav id={id+'-panel'} aria-label={w.modules+': '+w[visible.id]} className="mt-3 grid grid-cols-1 gap-2 border-t border-emerald-100 pt-3 sm:grid-cols-2 lg:grid-cols-3">{visible.items.map(link)}</nav>}
  </div>
 </div>;
}
