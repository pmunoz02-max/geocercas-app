import React from 'react';
import {beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup,configure} from '@testing-library/react';
import {indexedDB} from 'fake-indexeddb';
import OperationsPanel from '../components/OperationsPanel';
import {records,queueOperation,cacheOperations} from '../lib/operationsOffline';
configure({asyncUtilTimeout:5000});
const api=vi.hoisted(()=>vi.fn());
vi.mock('../lib/operationsTransport',()=>({operationsTransport:()=>api}));
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));
const org='11111111-1111-4111-8111-111111111111',user='22222222-2222-4222-8222-222222222222',scope=org+':'+user,id='33333333-3333-4333-8333-333333333333';
const list={manager:false,settings:{enabled:true},items:[{id,title:'Inspect equipment',status:'in_progress',target_quantity:10}],next_cursor:null};
const d={order:list.items[0],participants:[],unit:{symbol:'u',decimal_places:2}},e={items:[{id:'session',actor_id:user,state:'active',version:1}],totals:{}},p={items:[],totals:{scope:'own',declared:0,approved:0,rejected:0}};
beforeEach(async()=>{cleanup();globalThis.indexedDB=indexedDB;await new Promise(resolve=>{const r=indexedDB.deleteDatabase('geofield-operations-v1');r.onsuccess=resolve;});api.mockReset();api.mockImplementation(async(body,q)=>{if(body)throw Error('offline');return q?.mode==='order'?d:q?.mode==='execution_device'?e:q?.mode==='progress_device'?p:list;});});
describe('Operations interface and durable drafts',()=>{
 it('renders tracker order and scoped totals, then preserves an offline declaration',async()=>{render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:/Inspect equipment/}));await screen.findByText('Solo tus avances');fireEvent.change(screen.getByLabelText('Cantidad incremental'),{target:{value:'2.25'}});fireEvent.click(screen.getByRole('button',{name:'Guardar avance en este dispositivo'}));await waitFor(async()=>expect((await records(scope)).filter(x=>x.type==='operation')).toHaveLength(1));const row=(await records(scope)).find(x=>x.type==='operation');expect(row.body.data.quantity).toBe(2.25);expect(row.body.data.expected_version).toBe(1);cleanup();render(<OperationsPanel orgId={org} identityUser={user}/>);await screen.findByText(/Pendientes en este dispositivo: 1/);});
 it('does not expose previous identity drafts or cached orders after an account change',async()=>{await queueOperation(scope,{org_id:org,operation_id:id,action:'record_progress',data:{quantity:7}});api.mockRejectedValue(Error('offline'));render(<OperationsPanel orgId={org} identityUser="another-user"/>);await screen.findByText(/No se pudo completar/);expect(screen.queryByText(/Pendientes en este dispositivo/)).not.toBeInTheDocument();expect((await records(scope)).filter(x=>x.type==='operation')).toHaveLength(1);});
 it('opens cached details offline without claiming server confirmation',async()=>{await cacheOperations(scope,'list',list);await cacheOperations(scope,'order:'+id,{d,e,p});api.mockRejectedValue(Error('offline'));render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:/Inspect equipment/}));await screen.findByText('Solo tus avances');expect(screen.getByText(/pueden estar desactualizados/)).toBeInTheDocument();expect(screen.getByText(/horas del dispositivo/)).toBeInTheDocument();});
 it('clears an old network warning after a successful refresh while keeping Operations disabled',async()=>{
  const disabled={...list,settings:{enabled:false},items:[]};await cacheOperations(scope,'list',disabled);api.mockRejectedValue(Error('offline'));
  render(<OperationsPanel orgId={org} identityUser={user}/>);await screen.findByText(/No se pudo completar/);
  api.mockResolvedValue(disabled);fireEvent.click(screen.getByRole('button',{name:'Actualizar y sincronizar'}));
  await waitFor(()=>expect(screen.queryByText(/No se pudo completar/)).not.toBeInTheDocument());
  expect(screen.getByText('Operations está desactivado.')).toBeInTheDocument();expect((await records(scope)).filter(x=>x.type==='operation')).toHaveLength(0);
 });

 it('saves offline locally and releases the button without waiting for a network request',async()=>{
  render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:/Inspect equipment/}));await screen.findByText('Solo tus avances');
  const online=vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
  api.mockImplementation(async body=>{if(body)return new Promise(()=>{});return list;});
  try{fireEvent.change(screen.getByLabelText('Cantidad incremental'),{target:{value:'1'}});fireEvent.click(screen.getByRole('button',{name:'Guardar avance en este dispositivo'}));await waitFor(async()=>expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(1));await waitFor(()=>expect(screen.getByRole('button',{name:'Guardar avance en este dispositivo'})).not.toBeDisabled());expect(api.mock.calls.filter(c=>c[0])).toHaveLength(0);}finally{online.mockRestore();}
 });

 it('requires explicit intent before another declaration when a local advance is pending',async()=>{
  render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:/Inspect equipment/}));await screen.findByText('Solo tus avances');
  const online=vi.spyOn(navigator,'onLine','get').mockReturnValue(false),confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
  try{const save=screen.getByRole('button',{name:'Guardar avance en este dispositivo'});fireEvent.change(screen.getByLabelText('Cantidad incremental'),{target:{value:'1'}});fireEvent.click(save);await waitFor(()=>expect(save).not.toBeDisabled());await waitFor(async()=>expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(1));fireEvent.change(screen.getByLabelText('Cantidad incremental'),{target:{value:'1'}});fireEvent.click(save);expect(confirm).toHaveBeenCalledTimes(1);expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(1);confirm.mockReturnValue(true);fireEvent.click(save);await waitFor(async()=>expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(2));}finally{online.mockRestore();confirm.mockRestore();}
 });

});
