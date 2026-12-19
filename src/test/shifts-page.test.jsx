import {MemoryRouter} from 'react-router-dom';
import React from 'react';import {it,expect,vi,afterEach} from 'vitest';import {render,screen,cleanup} from '@testing-library/react';import {shiftsWords} from '../lib/shiftsWords';
const navigation=vi.hoisted(()=>({navigationTabs:[]}));
vi.mock('react-router-dom',async original=>({...await original(),useOutletContext:()=>navigation}));
const auth=vi.hoisted(()=>({currentRole:'tracker',currentOrgId:'org',user:{id:'user'}}));
vi.mock('@/context/auth.js',()=>({useAuthSafe:()=>auth}));vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));vi.mock('../components/ShiftsPanel',()=>({default:({orgId,userId})=><div>{orgId+':'+userId}</div>}));import ShiftsPage from '../pages/ShiftsPage';
afterEach(()=>{cleanup();delete window.Android;auth.currentRole='tracker';navigation.navigationTabs=[];});
it('denies tracker and viewer before rendering data',()=>{for(const role of ['tracker','viewer']){auth.currentRole=role;const v=render(<ShiftsPage/>);expect(screen.getByRole('alert')).toHaveTextContent('Solo owner/admin');expect(screen.queryByText('org:user')).not.toBeInTheDocument();v.unmount();}});
it('allows a web administrator but rejects a native bridge',()=>{auth.currentRole='owner';const v=render(<ShiftsPage/>);expect(screen.getByText('org:user')).toBeInTheDocument();v.unmount();window.Android={};render(<ShiftsPage/>);expect(screen.getByRole('alert')).toBeInTheDocument();});
it('keeps ES EN FR messages aligned',()=>{expect(Object.keys(shiftsWords.es).sort()).toEqual(Object.keys(shiftsWords.en).sort());expect(Object.keys(shiftsWords.es).sort()).toEqual(Object.keys(shiftsWords.fr).sort());});

it('offers only an already-authorized capture route to managers',()=>{auth.currentRole='admin';navigation.navigationTabs=[{path:'/fichajes'}];render(<MemoryRouter><ShiftsPage/></MemoryRouter>);expect(screen.getByRole('link',{name:'Consultar fichajes del equipo'})).toHaveAttribute('href','/fichajes?lang=es');expect(screen.getByText('org:user')).toBeInTheDocument();});
it('does not introduce capture access when absent from the authorized inventory',()=>{auth.currentRole='admin';render(<MemoryRouter><ShiftsPage/></MemoryRouter>);expect(screen.queryByRole('link')).not.toBeInTheDocument();});
