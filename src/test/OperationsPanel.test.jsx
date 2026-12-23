import React from 'react';
import {beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup,configure} from '@testing-library/react';
import {indexedDB} from 'fake-indexeddb';
import OperationsPanel from '../components/OperationsPanel';
import {records,queueOperation,cacheOperations} from '../lib/operationsOffline';
configure({asyncUtilTimeout:5000});
const api=vi.hoisted(()=>vi.fn());
const prepare=vi.hoisted(()=>vi.fn());
vi.mock('../lib/visitDrafts',()=>({prepareVisitPhoto:prepare}));
vi.mock('../lib/operationsTransport',()=>({operationsTransport:()=>api}));
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));
const org='11111111-1111-4111-8111-111111111111',user='22222222-2222-4222-8222-222222222222',scope=org+':'+user,id='33333333-3333-4333-8333-333333333333';
const list={manager:false,settings:{enabled:true},items:[{id,title:'Inspect equipment',status:'in_progress',target_quantity:10}],next_cursor:null};
const d={order:list.items[0],participants:[],unit:{symbol:'u',decimal_places:2}},e={items:[{id:'session',actor_id:user,state:'active',version:1}],totals:{}},p={items:[],totals:{scope:'own',declared:0,approved:0,rejected:0}};
beforeEach(async()=>{cleanup();globalThis.indexedDB=indexedDB;await new Promise(resolve=>{const r=indexedDB.deleteDatabase('geofield-operations-v1');r.onsuccess=resolve;});prepare.mockReset();prepare.mockResolvedValue({base64:'image-bytes',type:'image/png',attached_at:'2026-11-28T05:00:00Z',location:null});api.mockReset();api.mockImplementation(async(body,q)=>{if(body)throw Error('offline');return q?.mode==='order'?d:q?.mode==='execution_device'?e:q?.mode==='progress_device'?p:list;});});
describe('Operations interface and durable drafts',()=>{
 it('renders tracker order and scoped totals, then preserves an offline declaration',async()=>{render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:/Inspect equipment/}));await screen.findByText('Solo tus avances');fireEvent.change(screen.getByLabelText('Cantidad incremental'),{target:{value:'2.25'}});fireEvent.click(screen.getByRole('button',{name:'Guardar avance en este dispositivo'}));await waitFor(async()=>expect((await records(scope)).filter(x=>x.type==='operation')).toHaveLength(1));const row=(await records(scope)).find(x=>x.type==='operation');expect(row.body.data.quantity).toBe(2.25);expect(row.body.data.expected_version).toBe(1);cleanup();render(<OperationsPanel orgId={org} identityUser={user}/>);await screen.findByText(/Pendientes en este dispositivo: 1/);});
 it('does not expose previous identity drafts or cached orders after an account change',async()=>{await queueOperation(scope,{org_id:org,operation_id:id,action:'record_progress',data:{quantity:7}});api.mockRejectedValue(Error('offline'));render(<OperationsPanel orgId={org} identityUser="another-user"/>);await screen.findByText(/No se pudo completar/);expect(screen.queryByText(/Pendientes en este dispositivo/)).not.toBeInTheDocument();expect((await records(scope)).filter(x=>x.type==='operation')).toHaveLength(1);});
 it('opens cached details offline without claiming server confirmation',async()=>{await cacheOperations(scope,'list',list);await cacheOperations(scope,'order:'+id,{d,e,p});api.mockRejectedValue(Error('offline'));render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:/Inspect equipment/}));await screen.findByText('Solo tus avances');expect(screen.getByText(/pueden estar desactualizados/)).toBeInTheDocument();expect(screen.getByText(/horas del dispositivo/)).toBeInTheDocument();});
 it('uses only the matching own session cache when reopening an order offline',async()=>{
  await cacheOperations(scope,'list',list);
  await cacheOperations(scope,'order:'+id,{d,e:{items:[{...e.items[0],work_order_id:id,org_id:org}],totals:{}},p});
  await cacheOperations(scope,'session:'+id,{id:'other-session',work_order_id:id,org_id:org,actor_id:'other-worker',version:99,state:'active'});
  await cacheOperations(scope,'session:session',{id:'session',work_order_id:id,org_id:org,actor_id:user,version:3,state:'active'});
  api.mockRejectedValue(Error('offline'));render(<OperationsPanel orgId={org} identityUser={user}/>);
  fireEvent.click(await screen.findByRole('button',{name:/Inspect equipment/}));await screen.findByText('Solo tus avances');
  const online=vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
  try{fireEvent.change(screen.getByLabelText('Cantidad incremental'),{target:{value:'2'}});fireEvent.click(screen.getByRole('button',{name:'Guardar avance en este dispositivo'}));await waitFor(async()=>expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(1));expect((await records(scope)).find(r=>r.type==='operation').body.data.expected_version).toBe(3);}finally{online.mockRestore();}
 });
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

 it('prevents saving before the selected photo has finished preparing',async()=>{
  let ready;prepare.mockImplementation(()=>new Promise(resolve=>{ready=resolve;}));render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:/Inspect equipment/}));await screen.findByText('Solo tus avances');
  fireEvent.change(screen.getByLabelText(/Fotos JPG/),{target:{files:[new File(['image'],'test.png',{type:'image/png'})]}});await screen.findByText('Preparando foto; espera antes de guardar…');expect(screen.getByRole('button',{name:'Guardar avance en este dispositivo'})).toBeDisabled();expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(0);
  ready({base64:'prepared-image',type:'image/png'});await waitFor(()=>expect(screen.getByRole('button',{name:'Guardar avance en este dispositivo'})).not.toBeDisabled());expect(screen.getByText(/\(1\/3\)/)).toBeInTheDocument();
 });
 it('attaches a photo to a confirmed entry without queuing another quantity',async()=>{
  const entry={id:'entry-existing',session_id:'session',declared_quantity:1,approved_quantity:null,review_status:'pending',note:'Existing entry'};api.mockImplementation(async(body,q)=>q?.mode==='order'?d:q?.mode==='execution_device'?e:q?.mode==='progress_device'?{...p,items:[entry]}:list);
  render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:/Inspect equipment/}));const input=await screen.findByLabelText('Adjuntar foto a este avance (no añade cantidad)');const online=vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
  try{fireEvent.change(input,{target:{files:[new File(['image'],'evidence.png',{type:'image/png'})]}});await waitFor(async()=>expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(1));const row=(await records(scope)).find(r=>r.type==='operation');expect(row.body.action).toBe('attach_photo');expect(row.body.data.progress_id).toBe(entry.id);expect(row.body.data.quantity).toBeUndefined();expect(row.body.data.photo.base64).toBe('image-bytes');expect(row.orderId).toBe(id);expect(api.mock.calls.filter(c=>c[0])).toHaveLength(0);}finally{online.mockRestore();}
 });

});


describe('FIX-03 public transport diagnostics in Operations UI',()=>{
 it.each([[401,'Inicia sesión de nuevo'],[503,'El servidor no pudo completar'],[409,'Conflicto: se conserva'],[403,'Acceso o datos rechazados']])('renders safe HTTP %s without internal detail',async(status,text)=>{
  const error=Object.assign(Error('SQL secret'),{status,code:'request_failed',detail:'private'});api.mockRejectedValue(error);
  render(<OperationsPanel orgId={org} identityUser={user}/>);expect(await screen.findByText(new RegExp(text))).toBeInTheDocument();expect(document.body.textContent).not.toMatch(/SQL secret|private/);
 });
 it('clears translated transport failure after a successful refresh',async()=>{
  api.mockRejectedValue(Object.assign(Error('network_error'),{code:'network_error'}));render(<OperationsPanel orgId={org} identityUser={user}/>);await screen.findByText(/No se pudo conectar con el servidor/);
  api.mockResolvedValue({...list,settings:{enabled:false},items:[]});fireEvent.click(screen.getByRole('button',{name:'Actualizar y sincronizar'}));await waitFor(()=>expect(screen.queryByText(/No se pudo conectar con el servidor/)).not.toBeInTheDocument());
 });
});


describe('FIX-05 integrated receipt-driven feedback',()=>{
 it('shows one processing notice then one green confirmation for a valid configuration receipt',async()=>{
  const {operationsReceipt}=await import('./operationsReceiptFixture');let finish;
  api.mockImplementation(async(body,q)=>{if(body)return new Promise(resolve=>{finish=()=>resolve(operationsReceipt(body,user));});return q?.mode==='setup'||q?.mode==='units'||q?.mode==='crews'?{items:[],next_cursor:null}:{manager:true,settings:{enabled:false,timezone:'UTC'},items:[]};});
  render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:'Activar Operations'}));
  await screen.findByText(/Configuración de Operations: Procesando/);expect(document.querySelector('[data-feedback-tone="success"]')).toBeNull();expect(api.mock.calls.filter(c=>c[0])).toHaveLength(1);
  finish();await screen.findByText(/Configuración de Operations: Confirmado por el servidor con recibo válido/);expect(document.querySelectorAll('[data-feedback-tone="success"]')).toHaveLength(1);expect(api.mock.calls.filter(c=>c[0])).toHaveLength(1);
 });
 it('a malformed successful response shows red and preserves the queued operation',async()=>{
  api.mockImplementation(async(body,q)=>body?{ok:true}:q?.mode==='setup'||q?.mode==='units'||q?.mode==='crews'?{items:[],next_cursor:null}:{manager:true,settings:{enabled:false,timezone:'UTC'},items:[]});
  render(<OperationsPanel orgId={org} identityUser={user}/>);fireEvent.click(await screen.findByRole('button',{name:'Activar Operations'}));
  await screen.findByText(/Configuración de Operations: La respuesta del servidor no es válida/);expect(document.querySelector('[data-feedback-tone="success"]')).toBeNull();const row=(await records(scope)).find(r=>r.type==='operation');expect(row.state).toBe('pending');expect(row.body.action).toBe('configure');expect(api.mock.calls.filter(c=>c[0])).toHaveLength(1);
 });
});
