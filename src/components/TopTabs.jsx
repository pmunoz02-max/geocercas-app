import React from 'react';
import {useLocation} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useAuth} from '@/context/auth.js';
import GroupedNavigation from './GroupedNavigation';
export default function TopTabs({tabs=[]}){
 const {search}=useLocation(),{t,i18n}=useTranslation(),auth=useAuth();
 if(new URLSearchParams(search).get('notabs')==='1')return null;
 const role=String(auth.currentRole||auth.role||'').toLowerCase(),items=Array.isArray(tabs)?tabs:[];
 const label=tab=>{const value=t(tab.labelKey||'',{defaultValue:''});return typeof value==='string'&&value&&value!==tab.labelKey?value:String(tab.path).split('/').filter(Boolean).at(-1)?.replaceAll('-',' ')||'—';};
 return <GroupedNavigation tabs={items} label={label} language={String(i18n.resolvedLanguage||i18n.language||'es').slice(0,2)} tracker={role==='tracker'||items.some(tab=>tab.path==='/tracker-gps')}/>;
}
