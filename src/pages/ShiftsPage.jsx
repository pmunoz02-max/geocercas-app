import React from 'react';
import {useTranslation} from 'react-i18next';
import {useAuthSafe} from '@/context/auth.js';
import ShiftsPanel from '../components/ShiftsPanel';
import {shiftsWords} from '../lib/shiftsWords';
export default function ShiftsPage(){const auth=useAuthSafe(),{i18n}=useTranslation(),w=shiftsWords[i18n.language?.slice(0,2)]||shiftsWords.es,org=auth.currentOrgId||auth.currentOrg?.id||auth.orgId,role=String(auth.currentRole||auth.role||auth.currentOrg?.role||'').toLowerCase();if(!import.meta.env.DEV&&window.location.hostname!=='preview.tugeocercas.com')return null;if(window.AndroidBridge||window.Android||!['owner','admin'].includes(role))return <p role="alert" className="p-6 text-red-700">{w.readOnly}</p>;return <ShiftsPanel key={org+':'+auth.user?.id} orgId={org} userId={auth.user?.id}/>;}
