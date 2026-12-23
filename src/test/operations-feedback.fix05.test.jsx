import React from 'react';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {render,renderHook,screen,fireEvent,act,waitFor,cleanup} from '@testing-library/react';
import {webcrypto} from 'node:crypto';
import OperationsFeedback,{OperationsNotice,useOperationsFeedback,feedbackErrorText} from '../components/OperationsFeedback';
import {operationsWords} from '../lib/operationsWords';
import {operationsReceipt} from './operationsReceiptFixture';
const org='11111111-1111-4111-8111-111111111111',user='22222222-2222-4222-8222-222222222222',scope=org+':'+user;
const actions=['configure','create_unit','save_order','set_participant','publish','cancel','archive','save_crew','set_crew_member','bind_participant_crew','start','pause','resume','finish','record_progress','review_progress','attach_photo'];
function body(action){return {org_id:org,operation_id:crypto.randomUUID(),action,data:{id:'entity',work_order_id:'order',participant_id:'participant',personal_id:'person',session_id:'session',progress_id:'progress',expected_version:action==='save_crew'?0:1,name:'Crew',active:true,enabled:true,timezone:'UTC',code:'u',crew_id:null,status:'approved',photo:{base64:'eA==',type:'image/png',attached_at:'2026-12-22T12:00:00Z'}}};}
beforeEach(()=>{vi.stubGlobal('crypto',webcrypto);});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();});
describe('FIX-05 receipt-gated observer, unchanged transport',()=>{
 it.each(actions)('%s turns green only after its existing receipt validator passes',async action=>{
  const input=body(action),snapshot=structuredClone(input),response=operationsReceipt(input,user),raw=vi.fn().mockResolvedValue(response);
  const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));
  act(()=>result.current.local(input,'order'));expect(result.current.entries[0].tone).toBe('pending');
  let returned;await act(async()=>{returned=await result.current.api(input);});
  await waitFor(()=>expect(result.current.entries[0]?.tone).toBe('success'));
  expect(returned).toBe(response);expect(input).toEqual(snapshot);expect(raw).toHaveBeenCalledTimes(1);expect(raw).toHaveBeenCalledWith(input,{});
 });
 it.each([{ok:true},{ok:false},null,{ok:true,operation_id:'wrong',entity:'unit',id:'entity',data:{id:'entity',org_id:org,code:'u'}}])('invalid response %j never turns green and is returned unchanged',async response=>{
  const raw=vi.fn().mockResolvedValue(response),input=body('create_unit');const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));
  let returned;await act(async()=>{returned=await result.current.api(input);});expect(returned).toBe(response);await waitFor(()=>expect(result.current.entries[0]?.tone).toBe('error'));expect(result.current.entries.some(e=>e.tone==='success')).toBe(false);
 });
 it('passes through the identical rejection without exposing message/detail',async()=>{
  const error=Object.assign(Error('private SQL secret'),{code:'invalid_quantity',status:422,detail:'sensitive'}),raw=vi.fn().mockRejectedValue(error);const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));let caught;
  await act(async()=>{try{await result.current.api(body('record_progress'));}catch(e){caught=e;}});expect(caught).toBe(error);expect(result.current.entries[0].error).toEqual({code:'invalid_quantity',status:422});expect(JSON.stringify(result.current.entries)).not.toMatch(/private|secret|sensitive/);
 });
 it('GET and read-only reconciliation are never confirmations',async()=>{
  const raw=vi.fn().mockResolvedValue({ok:true});raw.reconcileHistorical=vi.fn().mockResolvedValue({status:'confirmed',canDispatch:false});const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));await act(async()=>{await result.current.api(null,{mode:'units'});await result.current.api.reconcileHistorical('key','original');});expect(result.current.entries).toEqual([]);expect(result.current.api.reconcileHistorical).toBe(raw.reconcileHistorical);expect(raw.reconcileHistorical).toHaveBeenCalledWith('key','original');
 });
 it('rejects late UI results after a scope change without changing the API result',async()=>{
  let resolve;const input=body('create_unit'),response=operationsReceipt(input,user),raw=vi.fn(()=>new Promise(r=>{resolve=r;}));const {result,rerender}=renderHook(({s})=>useOperationsFeedback(raw,s,user),{initialProps:{s:scope}});let pending;
  act(()=>{pending=result.current.api(input);});rerender({s:org+':other'});await act(async()=>{resolve(response);expect(await pending).toBe(response);});expect(result.current.entries).toEqual([]);expect(result.current.processing).toBe(false);
 });
 it('foreign organization does not emit notices',async()=>{const input={...body('create_unit'),org_id:'other'},raw=vi.fn().mockResolvedValue(operationsReceipt(input,user));const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));await act(async()=>{await result.current.api(input);});expect(result.current.entries).toEqual([]);});
 it('one operation ID has one notice, and valid replay cannot create a second green notice',async()=>{
  const input=body('create_unit'),raw=vi.fn().mockResolvedValue(operationsReceipt(input,user));const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));act(()=>{result.current.local(input);result.current.local(input);});expect(result.current.entries).toHaveLength(1);await act(async()=>{await result.current.api(input);});act(()=>result.current.dismiss(input.operation_id));expect(result.current.entries[0].closed).toBe(true);await act(async()=>{await result.current.api(input);});expect(result.current.entries.filter(e=>!e.closed)).toEqual([]);expect(result.current.hasConfirmation).toBe(true);
 });
 it('receipt resolves an existing rejection; snapshots never manufacture success',async()=>{
  const input=body('create_unit'),raw=vi.fn().mockRejectedValueOnce(Object.assign(Error('rejected'),{code:'version_conflict',status:409})).mockResolvedValueOnce(operationsReceipt(input,user));const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));await act(async()=>{await result.current.api(input).catch(()=>{});});expect(result.current.entries[0].tone).toBe('error');act(()=>result.current.trackRows([{scope,type:'operation',body:input,state:'conflict'}]));expect(result.current.entries[0].tone).toBe('error');await act(async()=>{await result.current.api(input);});expect(result.current.entries[0].tone).toBe('success');
 });
 it.each([[422,'photo_limit'],[undefined,'network_error']])('photo error %s persists inside its parent row until archived, without mutation',async(status,code)=>{
  const input=body('attach_photo'),raw=vi.fn().mockRejectedValue(Object.assign(Error('private'),{code,status}));const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));await act(async()=>{await result.current.api(input).catch(()=>{});});
  const row={scope,type:'operation',state:'photos',body:body('record_progress'),photos:[{id:'photo',operation_id:input.operation_id,photo:input.data.photo}],photoErrors:status?{photo:{code,status}}:{}};const snapshot=structuredClone(row);
  act(()=>result.current.trackRows([row]));expect(result.current.entries[0]).toMatchObject({id:input.operation_id,tone:'error',error:{code}});expect(row).toEqual(snapshot);
  act(()=>result.current.trackRows([{...row,photos:[],archivedPhotos:row.photos}]));expect(result.current.entries).toEqual([]);
 });
 it('a retry keeps the prior error visible until a valid receipt resolves it',async()=>{
  const input=body('create_unit');let resolve;const raw=vi.fn().mockRejectedValueOnce(Object.assign(Error('retry_later'),{code:'retry_later',status:503})).mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));await act(async()=>{await result.current.api(input).catch(()=>{});});let pending;act(()=>{pending=result.current.api(input);});expect(result.current.entries[0]).toMatchObject({tone:'error',stage:'retrying',error:{code:'retry_later',status:503}});expect(result.current.processing).toBe(true);await act(async()=>{resolve(operationsReceipt(input,user));await pending;});expect(result.current.entries[0].tone).toBe('success');
 });
 it('processing lasts while a request is outstanding',async()=>{
  let finish;const input=body('create_unit'),raw=vi.fn(()=>new Promise(resolve=>{finish=resolve;}));const {result}=renderHook(()=>useOperationsFeedback(raw,scope,user));let pending;act(()=>{pending=result.current.api(input);});expect(result.current.processing).toBe(true);expect(result.current.entries[0].stage).toBe('sending');await act(async()=>{finish(operationsReceipt(input,user));await pending;});expect(result.current.processing).toBe(false);
 });
});
describe('FIX-05 reusable accessible notices in ES/EN/FR',()=>{
 for(const lang of ['es','en','fr']){
  const w=operationsWords[lang];
  it(`${lang} has specific action/error messages without internal diagnostics`,()=>{expect(Object.keys(w.feedbackActions).sort()).toEqual([...actions].sort());for(const text of Object.values(w.feedbackActions))expect(text.length).toBeGreaterThan(2);for(const [code,text] of Object.entries(w.feedbackErrors)){expect(feedbackErrorText(w,{code,status:422,message:'SQL secret'})).toBe(text);expect(text).not.toMatch(/SQL|secret|stack/);}});
  it(`${lang} green lasts exactly five seconds and does not reset on render`,()=>{
   vi.useFakeTimers();const dismiss=vi.fn(),view=render(<OperationsNotice id="receipt-1" text={w.feedbackConfirmed} tone="success" w={w} onDismiss={dismiss}/>);expect(screen.getByRole('status')).toHaveAttribute('data-feedback-tone','success');act(()=>vi.advanceTimersByTime(4999));view.rerender(<OperationsNotice id="receipt-1" text={w.feedbackConfirmed} tone="success" w={w} onDismiss={dismiss}/>);expect(screen.getByText(w.feedbackConfirmed)).toBeInTheDocument();act(()=>vi.advanceTimersByTime(1));expect(screen.queryByText(w.feedbackConfirmed)).not.toBeInTheDocument();expect(dismiss).toHaveBeenCalledTimes(1);
  });
  it(`${lang} error persists until dismissed, and pending is yellow`,()=>{
   vi.useFakeTimers();const view=render(<OperationsNotice id="bad" text={w.feedbackErrors.invalid_quantity} tone="error" w={w}/>);act(()=>vi.advanceTimersByTime(60000));expect(screen.getByRole('alert')).toHaveAttribute('data-feedback-tone','error');fireEvent.click(screen.getByRole('button',{name:w.feedbackDismiss}));expect(screen.queryByRole('alert')).not.toBeInTheDocument();view.rerender(<OperationsNotice id="local" text={w.feedbackLocal} tone="pending" w={w}/>);expect(screen.getByRole('status')).toHaveAttribute('data-feedback-tone','pending');
  });
 }
 it('changing language does not restart the five-second success clock',()=>{
  vi.useFakeTimers();const view=render(<OperationsNotice id="same-receipt" text={operationsWords.es.feedbackConfirmed} tone="success" w={operationsWords.es}/>);act(()=>vi.advanceTimersByTime(4000));view.rerender(<OperationsNotice id="same-receipt" text={operationsWords.fr.feedbackConfirmed} tone="success" w={operationsWords.fr}/>);expect(screen.getByText(operationsWords.fr.feedbackConfirmed)).toBeInTheDocument();act(()=>vi.advanceTimersByTime(1000));expect(screen.queryByRole('status')).not.toBeInTheDocument();
 });
 it('empty complete synchronization never implies a green receipt',()=>{const w=operationsWords.es;render(<OperationsFeedback feedback={{entries:[],processing:false,dismiss:vi.fn()}} message="" syncState="complete" w={w}/>);expect(screen.getByText(w.feedbackRefreshed)).toBeInTheDocument();expect(document.querySelector('[data-feedback-tone="success"]')).toBeNull();});
 it('no duplicated generic pending or error alongside its operation notice',()=>{
  const w=operationsWords.es,entry={id:'op',tone:'pending',stage:'local',action:'create_unit'},feedback={entries:[entry],dismiss:vi.fn()};const view=render(<OperationsFeedback feedback={feedback} message={w.local} syncState="pending" w={w}/>);expect(screen.getAllByRole('status')).toHaveLength(1);view.rerender(<OperationsFeedback feedback={{...feedback,entries:[{...entry,tone:'error',error:{code:'invalid_quantity',status:422}}]}} message={w.denied} syncState="conflict" syncConflict w={w}/>);expect(screen.getAllByRole('alert')).toHaveLength(1);expect(screen.queryByText(w.denied)).not.toBeInTheDocument();
 });
 it('closing an error does not resurrect a generic conflict banner',()=>{const w=operationsWords.es;render(<OperationsFeedback feedback={{entries:[{id:'op',tone:'error',closed:true,error:{code:'version_conflict'}}],dismiss:vi.fn()}} message={w.conflict} syncState="conflict" syncConflict w={w}/>);expect(screen.queryByRole('alert')).not.toBeInTheDocument();});
});
