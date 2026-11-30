import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import IncidentReports from '../components/IncidentReports';
import {incidentWords} from '../lib/incidentWords';
vi.mock('../components/IncidentVisualizations',()=>({IncidentMap:()=>null,IncidentObservationChart:()=>null}));
afterEach(cleanup);
const rows=[{id:'old',title:'Anterior',category:'other',observed_at:'2026-11-30T10:00:00Z',status:'closed',severity:'low'}, {id:'new',title:'Flota histórica',category:'other',observed_at:'2026-11-30T11:00:00Z',status:'closed',severity:'low',catalog_selection:{category:{id:'root',code:'fleet',label_es:'Flotas originales',version:1},subcategory:{id:'child',code:'tires',label_es:'Neumáticos',version:1}}}];
it('shows historical labels and resets child filtering when the root classification changes',async()=>{
 const request=vi.fn(async()=>({ok:true,json:async()=>({user_id:'u',items:rows,next:null})}));
 render(<IncidentReports org="o" user="u" request={request} words={incidentWords.es} language="es" onOpen={()=>{}} catalog/>);
 await screen.findByText('Resultados: 2');
 expect(request.mock.calls[0][0]).toContain('catalog=1');
 expect(screen.getByText('Flotas originales / Neumáticos')).toBeTruthy();
 const root=screen.getByLabelText(incidentWords.es.category), child=screen.getByLabelText('Subcategoría (opcional)');
 fireEvent.change(root,{target:{value:'catalog:root'}});fireEvent.change(child,{target:{value:'child'}});
 expect(screen.getByText('Resultados: 1')).toBeTruthy();
 fireEvent.change(root,{target:{value:'legacy:other'}});
 expect(child.value).toBe('');expect(screen.getByText('Resultados: 1')).toBeTruthy();expect(screen.queryByText('Flota histórica')).toBeNull();
});
it('keeps the previous reader as the default and cancels stale requests',async()=>{
 let release;const request=vi.fn(()=>new Promise(resolve=>{release=resolve;}));
 const view=render(<IncidentReports org="o" user="u" request={request} words={incidentWords.en} language="en" onOpen={()=>{}}/>);
 await waitFor(()=>expect(request).toHaveBeenCalled());
 expect(request.mock.calls[0][0]).not.toContain('catalog=');
 view.unmount();expect(request.mock.calls[0][1].signal.aborted).toBe(true);
 release({ok:true,json:async()=>({user_id:'u',items:rows,next:null})});
});
