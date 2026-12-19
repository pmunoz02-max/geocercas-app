import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import RelatedModules from '../components/RelatedModules';
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'},t:key=>key.split('.').at(-1)})}));
afterEach(cleanup);
const tabs=['/operaciones','/actividades','/asignaciones','/dashboard','/geocerca','/cobertura-gps','/reportes','/dashboard-costs','/incidencias','/mapa-incidencias'].map(path=>({path,labelKey:'tabs.'+path.slice(1)}));
function view(path,props={}){return render(<MemoryRouter initialEntries={[path]}><RelatedModules tabs={tabs} {...props}/></MemoryRouter>);}
it('shows only existing authorized setup links',()=>{view('/operaciones',{tabs:tabs.filter(tab=>tab.path!=='/asignaciones')});expect(screen.getAllByRole('link')).toHaveLength(1);expect(screen.getByRole('link')).toHaveAttribute('href','/actividades?lang=es');});
it.each([['/dashboard','/geocerca'],['/reportes','/dashboard-costs'],['/incidencias','/mapa-incidencias']])('connects related modules from %s', (from,to)=>{view(from);expect(screen.getAllByRole('link').some(link=>link.getAttribute('href')===to+'?lang=es')).toBe(true);});
it('hides all shortcuts for trackers',()=>{view('/operaciones',{tracker:true});expect(screen.queryByRole('navigation')).not.toBeInTheDocument();});
it('requires the source route in the authorized inventory',()=>{view('/reportes',{tabs:tabs.filter(tab=>tab.path!=='/reportes')});expect(screen.queryByRole('navigation')).not.toBeInTheDocument();});
it.each(['/inicio','/reportes?notabs=1'])('does not show unrelated or embedded navigation on %s',path=>{view(path);expect(screen.queryByRole('navigation')).not.toBeInTheDocument();});
