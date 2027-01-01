import React from 'react';
import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
const mock=vi.hoisted(()=>({auth:{},language:'es'}));
vi.mock('@/context/auth.js',()=>({useAuth:()=>mock.auth}));
vi.mock('react-i18next',()=>({useTranslation:()=>({t:k=>k,i18n:{language:mock.language}})}));
import RequireOrg from '../components/RequireOrg';
import {organizationContextWords} from '../lib/organizationContextWords';
function mount(){render(<MemoryRouter initialEntries={['/geocercas']}><Routes><Route path="/geocercas" element={<RequireOrg><p>authorized child</p></RequireOrg>}/><Route path="/onboarding/create-org" element={<p>onboarding</p>}/><Route path="/login" element={<p>login</p>}/></Routes></MemoryRouter>);}
beforeEach(()=>{mock.language='es';mock.auth={loading:false,ready:true,initialized:true,isLoggedIn:true,currentOrg:null,organizations:[],selectOrg:vi.fn(),refreshSession:vi.fn()};});
afterEach(cleanup);
it.each(['es','en','fr'])('denied/unavailable in %s never means no membership',language=>{mock.language=language;mock.auth.organizationStatus='unavailable';mount();expect(screen.getByRole('alert')).toHaveTextContent(organizationContextWords[language].unavailable);expect(screen.queryByText('onboarding')).toBeNull();fireEvent.click(screen.getByText(organizationContextWords[language].retry));expect(mock.auth.refreshSession).toHaveBeenCalledOnce();});
it('denied does not auto-select first org',()=>{mock.auth.organizationStatus='denied';mock.auth.organizations=[{id:'stale'}];mount();expect(screen.getByRole('alert')).toHaveTextContent(organizationContextWords.es.denied);expect(mock.auth.selectOrg).not.toHaveBeenCalled();});
it('only verified absence enters existing onboarding',()=>{mock.auth.organizationStatus='absent';mount();expect(screen.getByText('onboarding')).toBeInTheDocument();});
it('verified current organization renders child',()=>{mock.auth.organizationStatus='ready';mock.auth.currentOrg={id:'own'};mount();expect(screen.getByText('authorized child')).toBeInTheDocument();});
it('loading context does not redirect or render protected children',()=>{mock.auth.organizationStatus='loading';mount();expect(screen.queryByText('onboarding')).toBeNull();expect(screen.queryByText('authorized child')).toBeNull();});
it('missing login keeps existing login behavior',()=>{mock.auth.isLoggedIn=false;mock.auth.organizationStatus='absent';mount();expect(screen.getByText('login')).toBeInTheDocument();});
it('all locales cover the same context outcomes',()=>{for(const lang of ['en','fr'])expect(Object.keys(organizationContextWords[lang])).toEqual(Object.keys(organizationContextWords.es));});
