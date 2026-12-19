import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,useLocation} from 'react-router-dom';
import PlansProposal from '../../src/components/PlansProposal';
import '../../src/index.css';
function Review(){const {search}=useLocation(),params=new URLSearchParams(search);return <PlansProposal language={params.get('lang')||'es'} view={params.get('view')==='billing'?'billing':'plans'} localHarness/>;}
createRoot(document.getElementById('root')).render(<BrowserRouter><Review/></BrowserRouter>);
