import UnattendedPilot from '../components/UnattendedPilot';
import ExternalDeclarationsReport from '../components/ExternalDeclarationsReport';
import ExternalCsvPreview from '../components/ExternalCsvPreview';
import {useState} from 'react';
import InternalReportDeliveries from '../components/InternalReportDeliveries';
import OperationsUsage from '../components/OperationsUsage';
import AutomationRecurrences from '../components/AutomationRecurrences';
import AutomationHistory from '../components/AutomationHistory';
import AutomationSchedules from '../components/AutomationSchedules';
import AutomationDispatch from '../components/AutomationDispatch';
import React from 'react';
import {useAuthSafe} from '@/context/auth.js';
import {useTranslation} from 'react-i18next';
import {productivityWords} from '../lib/productivityWords';
import ProductivityPanel from '../components/ProductivityPanel';
export default function ProductivityPage(){const [deliveryArtifact,setDeliveryArtifact]=useState(null);const auth=useAuthSafe(),{i18n}=useTranslation(),w=productivityWords[i18n.language?.slice(0,2)]||productivityWords.es,org=auth.currentOrgId||auth.currentOrg?.id||auth.orgId,role=String(auth.currentRole||auth.role||auth.currentOrg?.role||'').toLowerCase();if(!import.meta.env.DEV&&window.location.hostname!=='preview.tugeocercas.com')return null;if(window.AndroidBridge||window.Android||!['owner','admin'].includes(role))return <p role="alert" className="p-6 text-red-700">{w.forbidden}</p>;return <><UnattendedPilot orgId={org} userId={auth.user?.id} language={i18n.language?.slice(0,2)||'es'}/><OperationsUsage orgId={org} userId={auth.user?.id} language={i18n.language?.slice(0,2)||'es'}/><ProductivityPanel key={org+':'+auth.user?.id} orgId={org} userId={auth.user?.id}/><ExternalCsvPreview orgId={org} userId={auth.user?.id} language={i18n.language?.slice(0,2)||'es'}/><ExternalDeclarationsReport orgId={org} userId={auth.user?.id} language={i18n.language?.slice(0,2)||'es'}/><InternalReportDeliveries orgId={org} userId={auth.user?.id} language={i18n.language?.slice(0,2)||'es'} artifact={deliveryArtifact?.org===org&&deliveryArtifact?.user===auth.user?.id?deliveryArtifact.value:null}/><AutomationHistory onDeliveryArtifact={value=>setDeliveryArtifact({org,user:auth.user?.id,value})} orgId={org} userId={auth.user?.id} language={i18n.language?.slice(0,2)||'es'}/><AutomationSchedules orgId={org} userId={auth.user?.id} language={i18n.language?.slice(0,2)||'es'}/><AutomationDispatch orgId={org} userId={auth.user?.id} language={i18n.language?.slice(0,2)||'es'}/><AutomationRecurrences orgId={org} userId={auth.user?.id} language={i18n.language?.slice(0,2)||'es'}/></>;}
