import React from 'react';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {indexedDB} from 'fake-indexeddb';
const mocks=vi.hoisted(()=>({api:vi.fn(),language:'es'}));
vi.mock('../lib/operationsTransport',()=>({operationsTransport:()=>mocks.api}));
vi.mock('react-i18next',()=>({useTranslation:()=>({i18n:{language:mocks.language}})}));
import OperationsPanel from '../components/OperationsPanel';
import {validOperationsUnitCode,operationsUnitCodeIssue,readOperationsUnitCatalog,cachedOperationsUnitCatalog} from '../lib/operationsUnitCatalog';
import {operationsWords} from '../lib/operationsWords';
import {cacheOperations,queueOperation,markOperation,records} from '../lib/operationsOffline';
import {operationsReceipt} from './operationsReceiptFixture';
const org='11111111-1111-4111-8111-111111111111',user='22222222-2222-4222-8222-222222222222',scope=org+':'+user;
const active={id:'33333333-3333-4333-8333-333333333333',org_id:org,code:'kg',label:'Kilograms',symbol:'kg',active:true};
const inactive={...active,id:'44444444-4444-4444-8444-444444444444',code:'tm',label:'Tonnes',active:false};
const list={manager:true,settings:{enabled:true},items:[],next_cursor:null};
const catalog=items=>({scope,orgId:org,complete:true,items});
const freshBody=code=>({org_id:org,operation_id:crypto.randomUUID(),action:'create_unit',data:{id:crypto.randomUUID(),code,label:'Unit',symbol:'u',dimension:'custom',decimal_places:0}});
beforeEach(async()=>{cleanup();mocks.language='es';mocks.api.mockReset();globalThis.indexedDB=indexedDB;await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase('geofield-operations-v1');r.onsuccess=resolve;r.onerror=()=>reject(r.error);});});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
function apiWith(units=[active,inactive]){mocks.api.mockImplementation(async(body,q)=>{
 if(body)return operationsReceipt(body,user);
 if(q?.mode==='units')return {items:units,next_cursor:null};
 if(q?.mode==='setup')return {items:q.kind==='units'?units.filter(u=>u.active):[],next_cursor:null};
 if(q?.mode==='crews')return {items:[],next_cursor:null};
 return list;
});}
async function manager(){render(<OperationsPanel orgId={org} identityUser={user}/>);await screen.findByText(operationsWords[mocks.language].manager);await waitFor(()=>expect(mocks.api.mock.calls.some(c=>c[1]?.mode==='units')).toBe(true));await waitFor(()=>expect(screen.queryByText(operationsWords[mocks.language].unitCatalogUnverified)).not.toBeInTheDocument());}
const unitForm=()=>screen.getByRole('button',{name:operationsWords[mocks.language].saveUnit}).closest('form');
function fill(code){const w=operationsWords[mocks.language];fireEvent.change(screen.getByLabelText(w.code),{target:{value:code}});fireEvent.change(screen.getByLabelText(w.label),{target:{value:'New unit'}});fireEvent.change(screen.getByLabelText(w.symbol),{target:{value:'u'}});}
const writes=()=>mocks.api.mock.calls.filter(c=>c[0]);
describe('FIX-04A code and authorized catalog',()=>{
 it.each(['a','kg','prueba_1d','a'.repeat(40)])('accepts SQL-compatible exact code %s',code=>expect(validOperationsUnitCode(code)).toBe(true));
 it.each(['','Kg',' kg','kg ','a-b','1kg','é','a'.repeat(41),null,12])('rejects rather than normalizes %s',code=>expect(validOperationsUnitCode(code)).toBe(false));
 it('distinguishes active/inactive and ignores another organization',()=>{const snapshot=structuredClone([active,inactive]);expect(operationsUnitCodeIssue('kg',snapshot,org)).toBe('active');expect(operationsUnitCodeIssue('tm',snapshot,org)).toBe('inactive');expect(operationsUnitCodeIssue('new',snapshot,org)).toBeNull();expect(operationsUnitCodeIssue('kg',snapshot,'other')).toBeNull();expect(snapshot).toEqual([active,inactive]);});
 it('reads every authorized page including inactive rows',async()=>{const api=vi.fn().mockResolvedValueOnce({items:[active],next_cursor:'cursor'}).mockResolvedValueOnce({items:[inactive],next_cursor:null});expect(await readOperationsUnitCatalog(api,org)).toEqual([active,inactive]);expect(api.mock.calls[1][1]).toEqual({mode:'units',cursor:'cursor'});});
 it.each([[{...active,org_id:'other'}],[{...active,active:undefined}],[{...active,code:undefined}],[active,active]])('rejects unauthorized/incomplete catalog %j',async items=>{await expect(readOperationsUnitCatalog(async()=>({items}),org)).rejects.toThrow('invalid_response');});
 it('rejects cycles and cancellation without publishing partial success',async()=>{await expect(readOperationsUnitCatalog(async()=>({items:[],next_cursor:'same'}),org)).rejects.toThrow('incomplete');const api=vi.fn();await expect(readOperationsUnitCatalog(api,org,()=>false)).rejects.toThrow('cancelled');expect(api).not.toHaveBeenCalled();});
 it('rejects a late page after identity changes',async()=>{let resolve,current=true;const pending=readOperationsUnitCatalog(()=>new Promise(r=>{resolve=r;}),org,()=>current);current=false;resolve({items:[active],next_cursor:null});await expect(pending).rejects.toThrow('cancelled');});
 it('fences cached data by user, organization and completeness',()=>{expect(cachedOperationsUnitCatalog(catalog([active]),scope,org)).toEqual([active]);for(const value of [{...catalog([active]),scope:org+':other'},{...catalog([active]),orgId:'other'},{...catalog([active]),complete:false}])expect(cachedOperationsUnitCatalog(value,scope,org)).toEqual([]);});
});
describe('FIX-04A duplicate prevention through UI',()=>{
 for(const language of ['es','en','fr']){
  it.each([['kg','unitDuplicateActive'],['tm','unitDuplicateInactive']])(`${language} prevents existing %s without UUID reuse or reactivation`,async(code,key)=>{
   mocks.language=language;apiWith();await manager();fill(code);expect(screen.getByRole('button',{name:operationsWords[language].saveUnit})).toBeDisabled();expect(screen.getByText(operationsWords[language][key])).toBeInTheDocument();fireEvent.submit(unitForm());await waitFor(()=>expect(writes()).toHaveLength(0));expect((await records(scope)).filter(r=>r.type==='operation')).toEqual([]);expect(screen.getByLabelText(operationsWords[language].unit)).toHaveValue('');
  });
 }
 it('detects duplicate on later page and preserves historical kg/tm',async()=>{
  const historic=[];for(const code of ['kg','tm']){const r=await queueOperation(scope,freshBody(code));await markOperation(r,'conflict','request_failed',409);historic.push((await records(scope)).find(x=>x.key===r.key));}
  apiWith();let calls=0;mocks.api.mockImplementation(async(body,q)=>{if(body)return operationsReceipt(body,user);if(q?.mode==='units')return ++calls===1?{items:[active],next_cursor:'next'}:{items:[inactive],next_cursor:null};if(q?.mode==='setup'||q?.mode==='crews')return {items:[],next_cursor:null};return list;});await manager();fill('tm');expect(screen.getByText(operationsWords.es.unitDuplicateInactive)).toBeInTheDocument();fireEvent.submit(unitForm());expect(writes()).toEqual([]);for(const old of historic)expect((await records(scope)).find(r=>r.key===old.key)).toEqual(old);
 });
 it('rejects invalid code even when submit bypasses native form validation',async()=>{apiWith();await manager();fill(' KG ');fireEvent.submit(unitForm());expect(screen.getByText(operationsWords.es.unitCodeInvalid)).toBeInTheDocument();expect(writes()).toEqual([]);expect(await records(scope)).not.toContainEqual(expect.objectContaining({type:'operation'}));});
 it('creates exactly one unrelated unit with new UUIDs, preserving idempotent queue rules',async()=>{apiWith();await manager();fill('prueba_new');fireEvent.submit(unitForm());await waitFor(()=>expect(writes()).toHaveLength(1));const body=writes()[0][0];expect(body).toMatchObject({org_id:org,action:'create_unit',data:{code:'prueba_new'}});expect([active.id,inactive.id]).not.toContain(body.data.id);expect(body.operation_id).not.toBe(body.data.id);});
 it('uses scoped cached catalog offline, blocks known duplicate but allows a new pending code',async()=>{
  await cacheOperations(scope,'list',list);await cacheOperations(scope,'unitCatalog',catalog([active,inactive]));mocks.api.mockRejectedValue(Error('offline'));vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
  render(<OperationsPanel orgId={org} identityUser={user}/>);await screen.findByText('Administración');fill('kg');await screen.findByText(operationsWords.es.unitDuplicateActive);expect(screen.getByText(operationsWords.es.unitCatalogUnverified)).toBeInTheDocument();fill('offline_new');fireEvent.submit(unitForm());await waitFor(async()=>expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(1));const row=(await records(scope)).find(r=>r.type==='operation');expect(row.state).toBe('pending');expect(row.body.data.code).toBe('offline_new');expect(writes()).toHaveLength(0);await waitFor(()=>expect(screen.getByRole('button',{name:'Guardar unidad'})).toBeDisabled());fireEvent.submit(unitForm());expect((await records(scope)).filter(r=>r.type==='operation')).toHaveLength(1);
 });
 it('does not block new code when catalog is unavailable or confuse setup labels with codes',async()=>{apiWith();const base=mocks.api.getMockImplementation();mocks.api.mockImplementation(async(body,q)=>{if(q?.mode==='units')throw Error('unavailable');return base(body,q);});render(<OperationsPanel orgId={org} identityUser={user}/>);await screen.findByText('Administración');fill('new_code');expect(screen.getByText(operationsWords.es.unitCatalogUnverified)).toBeInTheDocument();fireEvent.submit(unitForm());await waitFor(()=>expect(writes()).toHaveLength(1));});
 it('refresh updates inactive status without creating or reactivating anything',async()=>{apiWith([active]);await manager();fill('kg');await screen.findByText(operationsWords.es.unitDuplicateActive);apiWith([{...active,active:false}]);fireEvent.click(screen.getByRole('button',{name:'Actualizar y sincronizar'}));await screen.findByText(operationsWords.es.unitDuplicateInactive);expect(writes()).toHaveLength(0);});
 it('a slow advisory catalog never delays ordinary synchronization',async()=>{
  apiWith();const base=mocks.api.getMockImplementation();let release;const waiting=new Promise(resolve=>{release=resolve;});mocks.api.mockImplementation(async(body,q)=>q?.mode==='units'?waiting:base(body,q));render(<OperationsPanel orgId={org} identityUser={user}/>);await screen.findByText('Administración');fireEvent.click(screen.getByRole('button',{name:'Actualizar y sincronizar'}));await screen.findByText(operationsWords.es.feedbackRefreshed);expect(screen.getByText(operationsWords.es.unitCatalogUnverified)).toBeInTheDocument();release({items:[active],next_cursor:null});await waitFor(()=>expect(screen.queryByText(operationsWords.es.unitCatalogUnverified)).not.toBeInTheDocument());
 });
 it('never requests the administrative catalog as tracker',async()=>{mocks.api.mockResolvedValue({...list,manager:false});render(<OperationsPanel orgId={org} identityUser={user}/>);await screen.findByText('No hay órdenes disponibles.');expect(mocks.api.mock.calls.some(c=>c[1]?.mode==='units')).toBe(false);});
});
