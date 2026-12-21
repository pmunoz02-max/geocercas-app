import React from 'react';
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {indexedDB} from 'fake-indexeddb';
import OperationsCrews,{readCrewPages} from '../components/OperationsCrews';
import {operationsWords} from '../lib/operationsWords';
import {cacheOperations,cachedOperations} from '../lib/operationsOffline';
afterEach(cleanup);
const crew={id:'crew',name:'Alpha',active:true,version:2},person={id:'person',nombre:'Worker',apellido:'One'},part={id:'participant',personal_id:'person',active:true};
const base={w:operationsWords.es,people:[person],disabled:false,refreshKey:1,onWrite:vi.fn()};
const api=()=>vi.fn(async(_,q)=>({items:q.mode==='crews'?[crew]:q.mode==='crew_members'?[{id:'membership',personal_id:'person',joined_at:'2026-11-28T00:00:00Z',left_at:null}]:[{participant_id:'participant',crew_id:'crew',crew_name_snapshot:'Historical Alpha'}],next_cursor:null}));
const org='00000000-0000-4000-8000-000000000001',user='00000000-0000-4000-8000-000000000002',scope=org+':'+user;
beforeEach(async()=>{globalThis.indexedDB=indexedDB;await new Promise(resolve=>{const request=indexedDB.deleteDatabase('geofield-operations-v1');request.onsuccess=resolve;});});
describe('Crew management and historical attribution',()=>{
 it('shows the frozen name and offers no binding change on published orders',async()=>{render(<OperationsCrews {...base} api={api()} detail={{order:{id:'order',status:'ready',title:'Published',version:3},participants:[part]}}/>);await screen.findByText(/Worker One · Historical Alpha/);expect(screen.queryByRole('button',{name:'Guardar atribución'})).not.toBeInTheDocument();});
 it('binds an existing draft participant using the order version',async()=>{const write=vi.fn();render(<OperationsCrews {...base} onWrite={write} api={api()} detail={{order:{id:'order',status:'draft',title:'Draft',version:3},participants:[part]}}/>);const save=await screen.findByRole('button',{name:'Guardar atribución'});await waitFor(()=>expect(save).not.toBeDisabled());fireEvent.click(save);expect(write).toHaveBeenCalledWith('bind_participant_crew',{id:'participant',expected_version:3,crew_id:'crew'});});
 it('retains membership history and uses the crew version to end membership',async()=>{const write=vi.fn();render(<OperationsCrews {...base} onWrite={write} api={api()}/>);await waitFor(()=>expect(screen.getByLabelText('Cuadrilla')).not.toBeDisabled());fireEvent.change(screen.getByLabelText('Cuadrilla'),{target:{value:'crew'}});const end=await screen.findByRole('button',{name:'Finalizar pertenencia'});fireEvent.click(end);expect(write).toHaveBeenCalledWith('set_crew_member',{id:'crew',expected_version:2,personal_id:'person',active:false});});
 it('fails closed for malformed pagination instead of silently dropping duplicates',async()=>{const call=vi.fn(async()=>({items:[crew],next_cursor:'repeat'}));await expect(readCrewPages(call,'crews')).rejects.toThrow('duplicate');});
 it('cancels a delayed read after identity or order is removed',async()=>{let resolve;let current=true;const call=vi.fn(()=>new Promise(r=>{resolve=r;}));const result=readCrewPages(call,'crews',null,()=>current);current=false;resolve({items:[crew],next_cursor:null});await expect(result).rejects.toThrow('cancelled');});
 it('persists complete authorized crew reads in the supplied scope',async()=>{
  render(<OperationsCrews {...base} scope={scope} api={api()}/>);
  await waitFor(async()=>expect(await cachedOperations(scope,'crew:crew')).toMatchObject({id:'crew',org_id:org,name:'Alpha',version:2}));
  expect(await cachedOperations(org+':other','crew:crew')).toBeUndefined();
 });
 it('does not regress a newer confirmed crew version from a stale authorized read',async()=>{
  await cacheOperations(scope,'crew:crew',{id:'crew',org_id:org,name:'Newer',active:false,version:3});
  render(<OperationsCrews {...base} scope={scope} api={api()}/>);
  await waitFor(()=>expect(screen.getByLabelText('Cuadrilla')).not.toBeDisabled());
  expect(await cachedOperations(scope,'crew:crew')).toMatchObject({name:'Newer',active:false,version:3});
  expect(screen.getByText('Newer · Inactiva')).toBeInTheDocument();
 });
 it('does not cache a partial crew pagination',async()=>{
  const call=vi.fn(async(_,q)=>q.mode==='crews'?{items:[crew],next_cursor:'repeat'}:{items:[],next_cursor:null});
  render(<OperationsCrews {...base} scope={scope} api={call}/>);
  await screen.findByRole('alert');
  expect(await cachedOperations(scope,'crew:crew')).toBeUndefined();
 });
});
