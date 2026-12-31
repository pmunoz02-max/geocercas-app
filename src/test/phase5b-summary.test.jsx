import React from 'react';
import {render, screen, cleanup} from '@testing-library/react';
import {afterEach, beforeEach, it, expect, vi} from 'vitest';
const data=vi.hoisted(()=>({auth:null,state:null}));
vi.mock('../context/auth.js',()=>({useAuth:()=>data.auth}));
vi.mock('../hooks/useOrgEntitlements',()=>({default:()=>data.state}));
import ServerEntitlementsSummary from '../components/ServerEntitlementsSummary';
beforeEach(()=>{
 vi.stubEnv('MODE','development');
 data.auth={ready:true,authenticated:true,user:{id:'user'},currentOrgId:'org',currentRole:'owner'};
 data.state={loading:false,error:'',entitlements:{org_id:'org',plan_code:'enterprise_100',max_trackers:87,max_geocercas:250,__source:'org_entitlements'}};
});
afterEach(()=>{cleanup();vi.unstubAllEnvs();});
it.each(['es','en','fr'])('shows real quotas independently of subscription prices in %s',language=>{
 render(<ServerEntitlementsSummary language={language}/>);
 expect(screen.getByText(/87 trackers/)).toHaveTextContent('enterprise_100');
});
it('never presents a foreign or fallback row as verified rights',()=>{
 const {rerender}=render(<ServerEntitlementsSummary/>);
 data.auth={...data.auth,currentOrgId:'other'};rerender(<ServerEntitlementsSummary/>);
 expect(screen.queryByText(/87 trackers/)).not.toBeInTheDocument();
 expect(screen.getByText('Derechos sin verificar')).toBeInTheDocument();
});
it('tracker does not require an administrative billing summary',()=>{
 data.auth={...data.auth,currentRole:'tracker'};const {container}=render(<ServerEntitlementsSummary/>);
 expect(container).toBeEmptyDOMElement();
});
