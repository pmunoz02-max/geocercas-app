import React from 'react';
import {createRoot} from 'react-dom/client';
import './index.css';
import IncidentResponsesOffline from './components/IncidentResponsesOffline';
const allowed=location.hostname==='preview.tugeocercas.com'||import.meta.env.DEV;
createRoot(document.getElementById('root')).render(allowed?<IncidentResponsesOffline/>:<p>GeoField — captura no disponible.</p>);
