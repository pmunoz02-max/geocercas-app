import React from 'react';
import {useTranslation} from 'react-i18next';
import {useAuthSafe} from '@/context/auth.js';
import CoveragePanel from '../components/CoveragePanel';
import {coverageWords} from '../lib/coverageWords';
export default function CoveragePage(){const auth=useAuthSafe(),{i18n}=useTranslation(),w=coverageWords[i18n.language?.slice(0,2)]||coverageWords.es,org=auth.currentOrgId||auth.currentOrg?.id||auth.orgId,role=String(auth.currentRole||auth.role||auth.currentOrg?.role||'').toLowerCase();if(!import.meta.env.DEV&&window.location.hostname!=='preview.tugeocercas.com')return null;if(window.AndroidBridge||window.Android)return <p className="p-6">{w.webOnly}</p>;if(!['owner','admin'].includes(role))return <p role="alert" className="p-6 text-red-700">{w.forbidden}</p>;return <CoveragePanel key={org+':'+auth.user?.id} orgId={org} userId={auth.user?.id}/>;}
