import React,{useState} from 'react';
import {useAuthSafe} from '@/context/auth.js';
import {useTranslation} from 'react-i18next';
import {productivityWords} from '../lib/productivityWords';
import ProductivityWorkspace from '../components/ProductivityWorkspace';
import ProductivityPanel from '../components/ProductivityPanel';
import UnattendedPilot from '../components/UnattendedPilot';
import ExternalDeclarationsReport from '../components/ExternalDeclarationsReport';
import ExternalCsvPreview from '../components/ExternalCsvPreview';
import InternalReportDeliveries from '../components/InternalReportDeliveries';
import OperationsUsage from '../components/OperationsUsage';
import AutomationRecurrences from '../components/AutomationRecurrences';
import AutomationHistory from '../components/AutomationHistory';
import AutomationSchedules from '../components/AutomationSchedules';
import AutomationDispatch from '../components/AutomationDispatch';

function ScopedWorkspace({org,user,language}){
 const [deliveryArtifact,setDeliveryArtifact]=useState(null),props={orgId:org,userId:user,language};
 return <ProductivityWorkspace language={language} content={{
  daily:<ProductivityPanel orgId={org} userId={user}/>,
  reports:<><AutomationHistory {...props} onDeliveryArtifact={setDeliveryArtifact}/><InternalReportDeliveries {...props} artifact={deliveryArtifact}/></>,
  imports:<><ExternalCsvPreview {...props}/><ExternalDeclarationsReport {...props}/></>,
  usage:<OperationsUsage {...props}/>,
  advanced:<><AutomationSchedules {...props}/><AutomationDispatch {...props}/><AutomationRecurrences {...props}/><UnattendedPilot {...props}/></>
 }}/>;
}
export default function ProductivityPage(){
 const auth=useAuthSafe(),{i18n}=useTranslation(),language=i18n.language?.slice(0,2)||'es',w=productivityWords[language]||productivityWords.es;
 const org=auth.currentOrgId||auth.currentOrg?.id||auth.orgId,role=String(auth.currentRole||auth.role||auth.currentOrg?.role||'').toLowerCase();
 if(!import.meta.env.DEV&&window.location.hostname!=='preview.tugeocercas.com')return null;
 if(window.AndroidBridge||window.Android||!['owner','admin'].includes(role))return <p role="alert" className="p-6 text-red-700">{w.forbidden}</p>;
 return <ScopedWorkspace key={org+':'+auth.user?.id} org={org} user={auth.user?.id} language={language}/>;
}
