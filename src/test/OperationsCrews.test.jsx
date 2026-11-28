import React from 'react';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import OperationsCrews,{readCrewPages} from '../components/OperationsCrews';
import {operationsWords} from '../lib/operationsWords';
afterEach(cleanup);
const crew={id:'crew',name:'Alpha',active:true,version:2},person={id:'person',nombre:'Worker',apellido:'One'},part={id:'participant',personal_id:'person',active:true};
const base={w:operationsWords.es,people:[person],disabled:false,refreshKey:1,onWrite:vi.fn()};
const api=()=>vi.fn(async(_,q)=>({items:q.mode==='crews'?[crew]:q.mode==='crew_members'?[{id:'membership',personal_id:'person',joined_at:'2026-11-28T00:00:00Z',left_at:null}]:[{participant_id:'participant',crew_id:'crew',crew_name_snapshot:'Historical Alpha'}],next_cursor:null}));
describe('Crew management and historical attribution',()=>{
 it('shows the frozen name and offers no binding change on published orders',async()=>{render(<OperationsCrews {...base} api={api()} detail={{order:{id:'order',status:'ready',title:'Published',version:3},participants:[part]}}/>);await screen.findByText(/Worker One · Historical Alpha/);expect(screen.queryByRole('button',{name:'Guardar atribución'})).not.toBeInTheDocument();});
 it('binds an existing draft participant using the order version',async()=>{const write=vi.fn();render(<OperationsCrews {...base} onWrite={write} api={api()} detail={{order:{id:'order',status:'draft',title:'Draft',version:3},participants:[part]}}/>);const save=await screen.findByRole('button',{name:'Guardar atribución'});await waitFor(()=>expect(save).not.toBeDisabled());fireEvent.click(save);expect(write).toHaveBeenCalledWith('bind_participant_crew',{id:'participant',expected_version:3,crew_id:'crew'});});
 it('retains membership history and uses the crew version to end membership',async()=>{const write=vi.fn();render(<OperationsCrews {...base} onWrite={write} api={api()}/>);await waitFor(()=>expect(screen.getByLabelText('Cuadrilla')).not.toBeDisabled());fireEvent.change(screen.getByLabelText('Cuadrilla'),{target:{value:'crew'}});const end=await screen.findByRole('button',{name:'Finalizar pertenencia'});fireEvent.click(end);expect(write).toHaveBeenCalledWith('set_crew_member',{id:'crew',expected_version:2,personal_id:'person',active:false});});
 it('fails closed for malformed pagination instead of silently dropping duplicates',async()=>{const call=vi.fn(async()=>({items:[crew],next_cursor:'repeat'}));await expect(readCrewPages(call,'crews')).rejects.toThrow('duplicate');});
 it('cancels a delayed read after identity or order is removed',async()=>{let resolve;let current=true;const call=vi.fn(()=>new Promise(r=>{resolve=r;}));const result=readCrewPages(call,'crews',null,()=>current);current=false;resolve({items:[crew],next_cursor:null});await expect(result).rejects.toThrow('cancelled');});
});
