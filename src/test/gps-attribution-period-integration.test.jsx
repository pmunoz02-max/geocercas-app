import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));
vi.mock('../components/CoverageMap',()=>({default:()=>null}));
import CoveragePanel from '../components/CoveragePanel';
import {org,id,page,to} from './gps-attribution-page-fixture';
afterEach(cleanup);
it('queries historical pages before consulting a map and keeps global map filters independent',async()=>{
 const api=vi.fn(async q=>{if(q.mode==='setup')return {people:[{id,label:'Persona piloto'}],activities:[],geofences:[],latest_recorded_at:to};const p=page();p.from_at=q.from;p.to_at=q.to;p.limit=Number(q.limit);return {...p,next_cursor:'a.'+'a'.repeat(43)};});
 render(<CoveragePanel orgId={org} userId={id} transport={api}/>);await waitFor(()=>expect(screen.getByRole('button',{name:'Consultar mapa',exact:true})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Consultar historia GPS por persona'}));fireEvent.change(screen.getByLabelText('Persona de la consulta histórica'),{target:{value:id}});fireEvent.change(screen.getByLabelText('Observaciones por página'),{target:{value:'2'}});fireEvent.click(screen.getByRole('button',{name:'Consultar primera página'}));expect(await screen.findByRole('region',{name:'Resumen de esta página'})).toBeInTheDocument();
 expect(api.mock.calls.map(c=>c[0].mode)).toEqual(['setup','attribution_page']);fireEvent.change(screen.getByLabelText('Precisión máxima (m)',{exact:true}),{target:{value:'100'}});expect(screen.getByRole('region',{name:'Resumen de esta página'})).toBeInTheDocument();expect(api).toHaveBeenCalledTimes(2);
});
