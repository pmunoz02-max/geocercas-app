import React from 'react';
import {useAuthSafe} from '@/context/auth.js';
import OperationsPanel from '../components/OperationsPanel';
export default function OperationsPage(){const auth=useAuthSafe(),org=auth.currentOrgId||auth.currentOrg?.id||auth.orgId;if(!import.meta.env.DEV&&window.location.hostname!=="preview.tugeocercas.com")return null;return <OperationsPanel key={org+':'+auth.user?.id} orgId={org} identityUser={auth.user?.id}/>;}
