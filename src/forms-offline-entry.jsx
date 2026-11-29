import React from 'react';
import {createRoot} from 'react-dom/client';
import './index.css';
import FormsOfflineCapture from './components/FormsOfflineCapture';
import {formsStage2cReady} from '../lib/forms-stage';
const allowed=location.hostname==='preview.tugeocercas.com'||import.meta.env.DEV;
createRoot(document.getElementById('root')).render(formsStage2cReady&&allowed?<FormsOfflineCapture/>:<p>GeoField — captura no disponible.</p>);
