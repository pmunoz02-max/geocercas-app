import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
vi.mock('../hooks/useOrgEntitlements',()=>({default:()=>({loading:false,error:null,entitlements:{org_id:'org',plan_code:'enterprise_100',max_trackers:87,max_geocercas:250,__source:'org_entitlements'}})}));
vi.mock('../lib/planUsage',()=>({planUsageClient:()=>vi.fn()}));
import PlanUsagePanel from '../components/PlanUsagePanel';
afterEach(cleanup);
it.each(['es','en','fr'])('shows actual server rights independently of comparison cards in %s',language=>{
 const {rerender}=render(<PlanUsagePanel orgId="org" userId="user" language={language}/>);expect(screen.getByText(/enterprise_100/)).toBeInTheDocument();expect(screen.getByText(/87 trackers/)).toBeInTheDocument();
 rerender(<PlanUsagePanel orgId="other" userId="user" language={language}/>);expect(screen.queryByText(/enterprise_100/)).toBeNull();
});
