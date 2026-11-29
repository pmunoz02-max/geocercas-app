import React from 'react';
import {useAuthSafe} from '@/context/auth.js';
import FormsPanel from '../components/FormsPanel';
import {formsStage2bReady} from '../lib/formsStage';
export default function FormsPage(){const auth=useAuthSafe(),org=auth.currentOrgId||auth.currentOrg?.id||auth.orgId;if(!formsStage2bReady||window.AndroidBridge||window.Android||(!import.meta.env.DEV&&window.location.hostname!=='preview.tugeocercas.com'))return null;return <FormsPanel key={org+':'+auth.user?.id} orgId={org} userId={auth.user?.id} userLabel={auth.user?.email} orgLabel={auth.currentOrg?.name}/>;}
