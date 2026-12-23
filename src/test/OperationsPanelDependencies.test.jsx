import React from 'react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {indexedDB} from 'fake-indexeddb';
import OperationsPanel from '../components/OperationsPanel';
import OperationsCrews from '../components/OperationsCrews';
import {operationsWords} from '../lib/operationsWords';
import {acknowledgeOperation,cachedOperations,flushOperations,markOperation,queueOperation,records} from '../lib/operationsOffline';
import * as offline from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';

const api=vi.hoisted(()=>vi.fn());
vi.mock('../lib/operationsTransport',()=>({operationsTransport:()=>api}));
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:'es'}})}));
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const org=uuid(1),user=uuid(2),scope=org+':'+user,activity=uuid(10),kg=uuid(11),otherUnit=uuid(12),orderId=uuid(13),crewA=uuid(14),crewB=uuid(15),person=uuid(16),participant=uuid(17);
const operation=(n,action,data)=>({org_id:org,operation_id:uuid(n),action,data});
const unit=()=>operation(100,'create_unit',{id:kg,code:'kg',label:'Kilograms',symbol:'kg',dimension:'mass',decimal_places:2});
const managerList={manager:true,settings:{enabled:true,timezone:'UTC'},items:[],next_cursor:null};
const trackerList={manager:false,settings:{enabled:true},items:[{id:orderId,title:'Order',status:'in_progress',target_quantity:10,version:1}],next_cursor:null};
const detail={order:trackerList.items[0],participants:[],unit:{symbol:'u',decimal_places:2}};
const execution={items:[{id:'session',actor_id:user,state:'active',version:1}],totals:{}};
const progress={items:[],totals:{scope:'own',declared:0,approved:0,rejected:0}};
const crewRows=[{id:crewA,name:'Alpha',active:true,version:2},{id:crewB,name:'Beta',active:true,version:2}];

function managerApi(){
 api.mockImplementation(async(body,q)=>{
  if(body)return operationsReceipt(body,user);
  if(q?.mode==='setup')return {items:q.kind==='activities'?[{id:activity,name:'Activity'}]:q.kind==='units'?[{id:kg,label:'Kilograms',symbol:'kg',decimal_places:2},{id:otherUnit,label:'Other',symbol:'u',decimal_places:2}]:[],next_cursor:null};
  if(q?.mode==='crews')return {items:crewRows,next_cursor:null};
  if(q?.mode==='crew_members'||q?.mode==='crew_bindings')return {items:[],next_cursor:null};
  return managerList;
 });
}

async function historicalKg(){
 const row=await queueOperation(scope,unit());
 await markOperation(row,'conflict','request_failed');
 return (await records(scope)).find(r=>r.type==='operation');
}

async function fillOrder(unitId=otherUnit){
 fireEvent.change(screen.getByLabelText('Título'),{target:{value:'New order'}});
 fireEvent.change(screen.getByLabelText('Actividad'),{target:{value:activity}});
 fireEvent.change(screen.getByLabelText('Unidad'),{target:{value:unitId}});
 fireEvent.change(screen.getByLabelText('Meta'),{target:{value:'2'}});
}

beforeEach(async()=>{
 cleanup();globalThis.indexedDB=indexedDB;api.mockReset();
 await new Promise(resolve=>{const request=indexedDB.deleteDatabase('geofield-operations-v1');request.onsuccess=resolve;});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

describe('Operations UI dependency regressions',()=>{
 it('creates an independent order and allows crews despite a historical kg conflict',async()=>{
  const historical=await historicalKg();managerApi();
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  await screen.findByText('Administración');
  fireEvent.click(screen.getByText('Administración'));
  await screen.findByText('Kilograms (kg)');
  await screen.findByText(/Pendientes en este dispositivo: 1/);
  await fillOrder();
  expect(screen.getByRole('button',{name:'Crear orden'})).not.toBeDisabled();
  expect(screen.getByRole('button',{name:'Crear cuadrilla'})).not.toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Crear orden'}));
  await waitFor(()=>expect(api.mock.calls.filter(c=>c[0]?.action==='save_order')).toHaveLength(1));
  const sent=api.mock.calls.find(c=>c[0]?.action==='save_order')[0];
  expect(sent).toMatchObject({org_id:org,action:'save_order',data:{title:'New order',activity_id:activity,unit_id:otherUnit,target_quantity:2}});
  expect(sent.operation_id).not.toBe(historical.body.operation_id);
  expect((await records(scope)).filter(r=>r.type==='operation')).toEqual([historical]);
  expect(api.mock.calls.some(c=>c[0]?.action==='create_unit')).toBe(false);
  await screen.findByText(/Orden de trabajo: Confirmado por el servidor con recibo válido/);
 });

 it('does not claim a dependent order was saved when kg is conflicted',async()=>{
  const historical=await historicalKg();managerApi();
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  await screen.findByText('Administración');fireEvent.click(screen.getByText('Administración'));
  await screen.findByText('Kilograms (kg)');await screen.findByText(/Pendientes en este dispositivo: 1/);await fillOrder(kg);
  const button=screen.getByRole('button',{name:'Crear orden'});
  expect(button).toBeDisabled();
  expect(screen.getByText(operationsWords.es.dependencyBlocked)).toBeInTheDocument();
  fireEvent.submit(button.closest('form'));
  await waitFor(()=>expect(screen.getAllByText(operationsWords.es.dependencyBlocked).length).toBeGreaterThan(0));
  expect(screen.queryByText('Guardado localmente; falta confirmar sincronización.')).not.toBeInTheDocument();
  expect(api.mock.calls.some(c=>c[0]?.action==='save_order')).toBe(false);
  expect((await records(scope)).filter(r=>r.type==='operation')).toEqual([historical]);
 });

 it('does not disable a different crew but blocks the crew and binding that depend on a conflict',async()=>{
  const failed={key:'crew-failed',scope,type:'operation',state:'conflict',error:'version_conflict',body:operation(101,'save_crew',{id:crewA,expected_version:2,name:'Alpha',active:true})};
  const onWrite=vi.fn(),crewApi=vi.fn(async(_,q)=>q.mode==='crews'?{items:crewRows,next_cursor:null}:q.mode==='crew_members'?{items:[],next_cursor:null}:{items:[{participant_id:participant,crew_id:crewA,crew_name_snapshot:'Alpha'}],next_cursor:null});
  render(<OperationsCrews api={crewApi} people={[]} detail={{order:{id:orderId,title:'Draft',status:'draft',version:3},participants:[{id:participant,personal_id:person,active:true}]}} refreshKey={1} disabled={false} outbox={[failed]} scope={scope} onWrite={onWrite} w={operationsWords.es}/>);
  await waitFor(()=>expect(screen.getByRole('button',{name:'Crear cuadrilla'})).not.toBeDisabled());
  fireEvent.change(screen.getAllByLabelText('Cuadrilla')[0],{target:{value:crewA}});
  await waitFor(()=>expect(screen.getByRole('button',{name:'Guardar nombre'})).toBeDisabled());
  expect(screen.getByRole('button',{name:'Guardar atribución'})).toBeDisabled();
  fireEvent.change(screen.getAllByLabelText('Cuadrilla')[0],{target:{value:crewB}});
  await waitFor(()=>expect(screen.getByRole('button',{name:'Guardar nombre'})).not.toBeDisabled());
  const binding=screen.getAllByLabelText('Cuadrilla')[1];
  fireEvent.change(binding,{target:{value:crewB}});
  await waitFor(()=>expect(screen.getByRole('button',{name:'Guardar atribución'})).not.toBeDisabled());
  fireEvent.click(screen.getByRole('button',{name:'Guardar atribución'}));
  expect(onWrite).toHaveBeenCalledWith('bind_participant_crew',{id:participant,expected_version:3,crew_id:crewB});
 });

 it('does not block tracker progress for the historical administrative conflict',async()=>{
  const historical=await historicalKg();
  api.mockImplementation(async(body,q)=>{if(body)return operationsReceipt(body,user);return q?.mode==='order'?detail:q?.mode==='execution_device'?execution:q?.mode==='progress_device'?progress:trackerList;});
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  fireEvent.click(await screen.findByRole('button',{name:/Order/}));
  await screen.findByText('Solo tus avances');
  expect(screen.getByRole('button',{name:'Guardar avance en este dispositivo'})).not.toBeDisabled();
  fireEvent.change(screen.getByLabelText('Cantidad incremental'),{target:{value:'2'}});
  fireEvent.click(screen.getByRole('button',{name:'Guardar avance en este dispositivo'}));
  await waitFor(()=>expect(api.mock.calls.filter(c=>c[0]?.action==='record_progress')).toHaveLength(1));
  expect((await records(scope)).filter(r=>r.type==='operation')).toEqual([historical]);
 });

 it('archives a historical binding by UUID without archiving the currently selected order',async()=>{
  const binding=operation(101,'bind_participant_crew',{id:participant,crew_id:crewA,expected_version:2});
  const pending=operation(102,'record_progress',{id:uuid(18),session_id:'session',work_order_id:orderId,expected_version:1,quantity:2});
  const row=await queueOperation(scope,binding);await markOperation(row,'conflict','version_conflict');await queueOperation(scope,pending);
  api.mockImplementation(async(body,q)=>{if(body)return {ok:true};return q?.mode==='order'?detail:q?.mode==='execution_device'?execution:q?.mode==='progress_device'?progress:trackerList;});
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  fireEvent.click(await screen.findByRole('button',{name:/Order/}));
  await screen.findByText('Solo tus avances');
  await screen.findByText(/Pendientes en este dispositivo: 2/);
  fireEvent.click(screen.getByRole('button',{name:'Archivar esta operación'}));
  await waitFor(async()=>expect((await records(scope)).find(r=>r.body?.operation_id===binding.operation_id).type).toBe('archive'));
  expect(confirm).toHaveBeenCalledWith(operationsWords.es.archiveOperationConfirm);
  expect((await records(scope)).find(r=>r.body?.operation_id===pending.operation_id)).toMatchObject({type:'operation',state:'pending'});
  expect((await records(scope)).find(r=>r.body?.operation_id===binding.operation_id).orderId).toBeUndefined();
 });

 it('archives a historical save_order by its operation UUID, not its order ID',async()=>{
  const save=operation(101,'save_order',{id:orderId,title:'Historical',unit_id:otherUnit,activity_id:activity,target_quantity:2});
  const dependent=operation(102,'publish',{id:orderId,expected_version:1});
  const row=await queueOperation(scope,save);await markOperation(row,'conflict','request_failed');await queueOperation(scope,dependent);
  api.mockImplementation(async(body,q)=>{if(body)return {ok:true};return q?.mode==='order'?detail:q?.mode==='execution_device'?execution:q?.mode==='progress_device'?progress:trackerList;});
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  await screen.findByText(/Pendientes en este dispositivo: 2/);
  fireEvent.click(screen.getByRole('button',{name:'Archivar esta operación'}));
  await waitFor(async()=>expect((await records(scope)).find(r=>r.body?.operation_id===save.operation_id).type).toBe('archive'));
  expect(confirm).toHaveBeenCalledWith(operationsWords.es.archiveOperationConfirm);
  expect((await records(scope)).find(r=>r.body?.operation_id===dependent.operation_id)).toMatchObject({type:'operation',state:'pending'});
 });

 it('atomically rejects a second tab declaring the same projected session version',async()=>{
  api.mockImplementation(async(body,q)=>{if(body)return {ok:true};return q?.mode==='order'?detail:q?.mode==='execution_device'?execution:q?.mode==='progress_device'?progress:trackerList;});
  render(<><div data-testid="tab-a"><OperationsPanel orgId={org} identityUser={user}/></div><div data-testid="tab-b"><OperationsPanel orgId={org} identityUser={user}/></div></>);
  const a=within(screen.getByTestId('tab-a')),b=within(screen.getByTestId('tab-b'));
  fireEvent.click(await a.findByRole('button',{name:/Order/}));fireEvent.click(await b.findByRole('button',{name:/Order/}));
  await a.findByText('Solo tus avances');await b.findByText('Solo tus avances');
  const online=vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
  try{
   fireEvent.change(a.getByLabelText('Cantidad incremental'),{target:{value:'2'}});
   fireEvent.change(b.getByLabelText('Cantidad incremental'),{target:{value:'3'}});
   fireEvent.click(a.getByRole('button',{name:'Guardar avance en este dispositivo'}));
   fireEvent.click(b.getByRole('button',{name:'Guardar avance en este dispositivo'}));
   await waitFor(async()=>expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(1));
   await waitFor(()=>expect(a.queryByText(operationsWords.es.dependencyPending)||b.queryByText(operationsWords.es.dependencyPending)).not.toBeNull());
   expect(api.mock.calls.filter(call=>call[0]?.action==='record_progress')).toHaveLength(0);
  }finally{online.mockRestore();}
 });

 it('shows an atomic crew rejection returned by the parent after a stale local snapshot',async()=>{
  const failed={key:'crew-failed',scope,type:'operation',state:'pending',body:operation(101,'save_crew',{id:crewA,expected_version:2,name:'Alpha',active:true})};
  const onWrite=vi.fn().mockResolvedValue({queued:false,blocker:{row:failed,reason:'pending'}});
  const crewApi=vi.fn(async(_,q)=>q.mode==='crews'?{items:crewRows,next_cursor:null}:{items:[],next_cursor:null});
  render(<OperationsCrews api={crewApi} people={[]} refreshKey={1} disabled={false} outbox={[failed]} scope={scope} onWrite={onWrite} w={operationsWords.es}/>);
  await waitFor(()=>expect(screen.getByRole('button',{name:'Crear cuadrilla'})).not.toBeDisabled());
  fireEvent.change(screen.getAllByLabelText('Cuadrilla')[0],{target:{value:crewA}});
  await waitFor(()=>expect(screen.getByRole('button',{name:'Guardar nombre'})).toBeDisabled());
  fireEvent.submit(screen.getByRole('button',{name:'Guardar nombre'}).closest('form'));
  await waitFor(()=>expect(screen.getByText(operationsWords.es.dependencyPending)).toBeInTheDocument());
  expect(onWrite).toHaveBeenCalledWith('save_crew',{id:crewA,expected_version:2,name:'Alpha',active:true});
  expect(screen.getByText(operationsWords.es.crewNotSaved)).toBeInTheDocument();
 });

 it('shows a distinct crew message when the parent could not save the operation',async()=>{
  const onWrite=vi.fn().mockResolvedValue({queued:false,blocker:{reason:'not_saved'}});
  const crewApi=vi.fn(async()=>({items:[],next_cursor:null}));
  render(<OperationsCrews api={crewApi} people={[]} refreshKey={1} disabled={false} scope={scope} onWrite={onWrite} w={operationsWords.es}/>);
  await waitFor(()=>expect(screen.getByRole('button',{name:'Crear cuadrilla'})).not.toBeDisabled());
  fireEvent.change(screen.getByLabelText('Nombre de la nueva cuadrilla'),{target:{value:'New crew'}});
  fireEvent.click(screen.getByRole('button',{name:'Crear cuadrilla'}));
  await screen.findByText(operationsWords.es.crewNotSaved);
  expect(onWrite).toHaveBeenCalledTimes(1);
 });

 it('refreshes catalog, orders, detail and crews after a partial flush failure',async()=>{
  const failed=unit(),independent=operation(101,'save_order',{id:uuid(18),title:'Independent',unit_id:otherUnit,activity_id:activity,target_quantity:2});
  await queueOperation(scope,failed);await queueOperation(scope,independent);
  let refreshed=false;
  api.mockImplementation(async(body,q)=>{
   if(body){if(body.action==='create_unit')throw Object.assign(Error('request_failed'),{status:409,code:'request_failed'});return operationsReceipt(body,user);}
   if(q?.mode==='setup')return {items:q.kind==='activities'?[{id:activity,name:refreshed?'Refreshed activity':'Initial activity'}]:q.kind==='units'?[{id:otherUnit,label:refreshed?'Refreshed unit':'Initial unit',symbol:'u'}]:[],next_cursor:null};
   if(q?.mode==='crews')return {items:refreshed?[{id:crewA,name:'Refreshed crew',active:true,version:2}]:[],next_cursor:null};
   if(q?.mode==='crew_members'||q?.mode==='crew_bindings')return {items:[],next_cursor:null};
   if(q?.mode==='order')return {...detail,order:{...detail.order,title:refreshed?'Refreshed order':'Initial order'}};
   if(q?.mode==='execution_device')return execution;if(q?.mode==='progress_device')return progress;
   return {...managerList,items:[{...detail.order,title:refreshed?'Refreshed order':'Initial order'}]};
  });
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  fireEvent.click(await screen.findByRole('button',{name:/Initial order/}));
  await waitFor(()=>expect(screen.getAllByText('Initial order')).toHaveLength(2));
  fireEvent.click(screen.getByText('Administración'));
  await screen.findByText('Initial unit (u)');
  refreshed=true;fireEvent.click(screen.getByRole('button',{name:'Actualizar y sincronizar'}));
  await waitFor(()=>expect(screen.getAllByText('Refreshed order')).toHaveLength(2));
  await screen.findByText('Refreshed unit (u)');await screen.findByText('Refreshed crew');
  await screen.findByText(operationsWords.es.syncPartial);expect(screen.queryByText(operationsWords.es.crewSyncPartial)).not.toBeInTheDocument();
  expect((await cachedOperations(scope,'list')).items[0].title).toBe('Refreshed order');
  expect((await cachedOperations(scope,'order:'+orderId)).d.order.title).toBe('Refreshed order');
  expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(1);
 });

 it('distinguishes pending, conflict and complete synchronization',async()=>{
  api.mockImplementation(async(body,q)=>{if(body)throw Object.assign(Error('retry_later'),{status:503,code:'retry_later'});return q?.mode==='setup'?{items:[],next_cursor:null}:managerList;});
  await queueOperation(scope,operation(101,'save_order',{id:uuid(18),title:'Pending',unit_id:otherUnit,activity_id:activity,target_quantity:2}));
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  await screen.findByText('Administración');
  fireEvent.click(screen.getByRole('button',{name:'Actualizar y sincronizar'}));
  await screen.findByText(operationsWords.es.syncPending);
  await markOperation((await records(scope)).find(r=>r.type==='operation'),'conflict','request_failed');
  fireEvent.click(screen.getByRole('button',{name:'Actualizar y sincronizar'}));
  await waitFor(()=>expect(screen.getAllByRole('alert').some(el=>el.textContent.includes(operationsWords.es.conflict))).toBe(true));
  await waitFor(()=>expect(screen.queryByText(operationsWords.es.syncPending)).not.toBeInTheDocument());
  const row=(await records(scope)).find(r=>r.type==='operation');
  await import('../lib/operationsOffline').then(mod=>mod.archiveOperationsOrder(scope,row.body.operation_id));
  fireEvent.click(screen.getByRole('button',{name:'Actualizar y sincronizar'}));
  await screen.findByText(operationsWords.es.feedbackRefreshed);
 });

 it('shows partial and permanent conflict in Panel and Crews when a transient error happens first',async()=>{
  const pending=operation(101,'save_order',{id:uuid(18),title:'Pending',unit_id:otherUnit,activity_id:activity,target_quantity:2}),permanent=unit();
  await queueOperation(scope,pending);await queueOperation(scope,permanent);
  api.mockImplementation(async(body,q)=>{if(body){if(body.action==='save_order')throw Object.assign(Error('retry_later'),{status:503,code:'retry_later'});throw Object.assign(Error('request_failed'),{status:409,code:'request_failed'});}return q?.mode==='setup'||q?.mode==='crews'||q?.mode==='crew_members'||q?.mode==='crew_bindings'?{items:[],next_cursor:null}:managerList;});
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  await screen.findByText('Administración');
  fireEvent.click(screen.getByRole('button',{name:'Actualizar y sincronizar'}));
  await screen.findByText(operationsWords.es.syncPartial);
  await waitFor(()=>expect(screen.getAllByRole('alert').some(el=>el.textContent.includes(operationsWords.es.conflict))).toBe(true));
  expect(screen.queryByText(operationsWords.es.crewSyncPartial)).not.toBeInTheDocument();
  expect(screen.queryByText(operationsWords.es.crewSyncConflict)).not.toBeInTheDocument();
  expect((await records(scope)).filter(row=>row.type==='operation').map(row=>row.state).sort()).toEqual(['conflict','pending']);
 });

 it('reports an enqueue storage failure as not saved rather than local success',async()=>{
  managerApi();render(<OperationsPanel orgId={org} identityUser={user}/>);
  await screen.findByText('Administración');fireEvent.click(screen.getByText('Administración'));
  await screen.findByText('Kilograms (kg)');await fillOrder();
  const enqueue=vi.spyOn(offline,'enqueueOperation').mockRejectedValueOnce(Error('QuotaExceededError'));
  try{
   fireEvent.click(screen.getByRole('button',{name:'Crear orden'}));
   await waitFor(()=>expect(screen.getAllByText(operationsWords.es.notSaved).length).toBeGreaterThan(0));
   expect(screen.queryByText('Guardado localmente; falta confirmar sincronización.')).not.toBeInTheDocument();
  }finally{enqueue.mockRestore();}
 });

 it('shows pending and rejected photos separately and archives only the rejected evidence after confirmation',async()=>{
  const parent=operation(101,'record_progress',{id:uuid(18),session_id:'session',work_order_id:orderId,expected_version:1,quantity:2});
  const first={id:uuid(30),operation_id:uuid(31),photo:{base64:'first'}},second={id:uuid(32),operation_id:uuid(33),photo:{base64:'second'}};
  const row=await queueOperation(scope,parent,[first,second]);await acknowledgeOperation(row,operationsReceipt(parent,user));
  await flushOperations(scope,async sent=>{if(sent.operation_id===first.operation_id)throw Object.assign(Error('operation_conflict'),{status:409,code:'operation_conflict'});throw Object.assign(Error('retry_later'),{status:503,code:'retry_later'});}).catch(()=>{});
  api.mockImplementation(async(body,q)=>{if(body)return {ok:true};return q?.mode==='order'?detail:q?.mode==='execution_device'?execution:q?.mode==='progress_device'?progress:trackerList;});
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  await screen.findByText(/Foto rechazada/);await screen.findByText(/Foto pendiente/);await screen.findByText(/409 · operation_conflict/);
  expect(screen.queryByRole('button',{name:'Archivar esta operación'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Archivar foto rechazada'}));
  expect(confirm).toHaveBeenCalledWith(operationsWords.es.archivePhotoConfirm);
  expect((await records(scope)).find(r=>r.body?.operation_id===parent.operation_id).photos).toHaveLength(2);
  confirm.mockReturnValue(true);fireEvent.click(screen.getByRole('button',{name:'Archivar foto rechazada'}));
  await screen.findByText(/Evidencia fotográfica archivada/);
  const retained=(await records(scope)).find(r=>r.body?.operation_id===parent.operation_id);
  expect(retained).toMatchObject({type:'operation',state:'photos',body:parent,photos:[second],archivedPhotos:[{id:first.id,photo:first.photo,error:{status:409,code:'operation_conflict'}}]});
 });

 it('archives only a rejected standalone photo operation and keeps its parent progress',async()=>{
  const parent=operation(101,'record_progress',{id:uuid(18),session_id:'session',work_order_id:orderId,expected_version:1,quantity:2});
  const attachment=operation(102,'attach_photo',{id:uuid(30),progress_id:parent.data.id,photo:{base64:'standalone',type:'image/png'}});
  await queueOperation(scope,parent);const row=await queueOperation(scope,attachment);await markOperation(row,'denied','invalid_photo',422);
  api.mockImplementation(async(body,q)=>{if(body)return {ok:true};return q?.mode==='order'?detail:q?.mode==='execution_device'?execution:q?.mode==='progress_device'?progress:trackerList;});
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
  render(<OperationsPanel orgId={org} identityUser={user}/>);
  await screen.findByText(/Foto rechazada/);
  expect(screen.queryByRole('button',{name:'Archivar esta operación'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Archivar foto rechazada'}));
  await waitFor(async()=>expect((await records(scope)).find(r=>r.body?.operation_id===attachment.operation_id).type).toBe('archive'));
  expect(confirm).toHaveBeenCalledWith(operationsWords.es.archivePhotoConfirm);
  expect((await records(scope)).find(r=>r.body?.operation_id===parent.operation_id)).toMatchObject({type:'operation',state:'pending'});
  expect(screen.getByText(/Evidencia fotográfica archivada/)).toBeInTheDocument();
 });
});
