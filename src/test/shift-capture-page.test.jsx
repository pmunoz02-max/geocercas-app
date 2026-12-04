import React from 'react';import {it,expect,vi,afterEach} from 'vitest';import {render,screen,cleanup} from '@testing-library/react';
const auth=vi.hoisted(()=>({currentRole:'tracker',currentOrgId:'org',user:{id:'user'}}));
vi.mock('@/context/auth.js',()=>({useAuthSafe:()=>auth}));vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));vi.mock('../components/ShiftCapturesPanel',()=>({default:({orgId,userId})=><div>{orgId+':'+userId}</div>}));
import Page from '../pages/ShiftCapturesPage';
afterEach(()=>{cleanup();auth.currentRole='tracker';delete window.Android;});
it.each(['tracker','owner','admin'])('permits %s web route',role=>{auth.currentRole=role;render(<Page/>);expect(screen.getByText('org:user')).toBeInTheDocument();});
it('rejects viewer and native runtime before panel rendering',()=>{auth.currentRole='viewer';let v=render(<Page/>);expect(screen.getByRole('alert')).toBeInTheDocument();v.unmount();auth.currentRole='tracker';window.Android={};render(<Page/>);expect(screen.getByRole('alert')).toBeInTheDocument();expect(screen.queryByText('org:user')).toBeNull();});
