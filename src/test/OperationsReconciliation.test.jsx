import React from 'react';
import {File as NativeFile} from 'node:buffer';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup,act} from '@testing-library/react';
import OperationReconciliation from '../components/OperationReconciliation';
import {operationsReconciliationWords as words} from '../lib/operationsReconciliationWords';
const org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001',scope=org+':'+user;
const operation='30000000-0000-4000-8000-000000000001';
const record=Object.freeze({key:scope+':op:'+operation,scope,revision:'revision-1',state:'conflict',body:Object.freeze({org_id:org,operation_id:operation,action:'publish',data:Object.freeze({id:operation,expected_version:1})}),photos:Object.freeze([]),error:'historic'});
const result=(status='inconclusive',reason=null,row=record)=>({status,reason,scope:row.scope,operationId:row.body.operation_id,revision:row.revision,readOnly:true,canDispatch:false,localStateChanged:false});
const view=(query,extra={})=><OperationReconciliation record={record} scope={scope} query={query} language="es" {...extra}/>;
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
afterEach(()=>{cleanup();vi.restoreAllMocks();});

describe('5C reusable manual conflict diagnostic',()=>{
 for(const language of ['es','en','fr'])for(const status of ['confirmed','absent','discrepant','inconclusive'])it(`renders ${status} in ${language} without changing the record`,async()=>{
  const before=structuredClone(record),query=vi.fn(async()=>result(status));render(view(query,{language}));expect(query).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:words[language].query}));const box=await screen.findByRole('status');expect(box).toHaveTextContent(words[language][status]);expect(box).toHaveTextContent(words[language][status+'Help']);expect(query).toHaveBeenCalledExactlyOnceWith(record.key,undefined);expect(record).toEqual(before);
 });
 it('shows the missing original reason rather than constructing a payload',async()=>{
  const query=vi.fn(async()=>result('inconclusive','historical_payload_required'));render(view(query));fireEvent.click(screen.getByRole('button',{name:words.es.query}));expect(await screen.findByRole('status')).toHaveTextContent(words.es.historical_payload_required);expect(query.mock.calls[0][1]).toBeUndefined();
 });
 it('uses original file text verbatim, including CRLF, spaces and numeric lexemes',async()=>{
  const query=vi.fn(async()=>result('absent')),raw='{\r\n "original":90071992547409.123456, "scale":2.000000\r\n}'.replaceAll('\\r','\r').replaceAll('\\n','\n');
  render(view(query));const file=new NativeFile([raw],'original.json',{type:'application/json'});fireEvent.change(screen.getByLabelText(words.es.file),{target:{files:[file]}});
  await screen.findByText(words.es.fileReady);expect(query).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:words.es.query}));await screen.findByRole('status');expect(query.mock.calls[0]).toEqual([record.key,raw]);
 });
 it('blocks duplicate clicks synchronously and allows a later manual check',async()=>{
  const d=deferred(),query=vi.fn(()=>d.promise);render(view(query));const button=screen.getByRole('button',{name:words.es.query});fireEvent.click(button);fireEvent.click(button);await waitFor(()=>expect(query).toHaveBeenCalledTimes(1));expect(button).toBeDisabled();
  await act(async()=>d.resolve(result('absent')));expect(button).not.toBeDisabled();fireEvent.click(button);await waitFor(()=>expect(query).toHaveBeenCalledTimes(2));
 });
 it('shares one in-flight query between duplicate views of the same operation',async()=>{
  const d=deferred(),query=vi.fn(()=>d.promise);render(<>{view(query)}{view(query)}</>);for(const button of screen.getAllByRole('button',{name:words.es.query}))fireEvent.click(button);
  await waitFor(()=>expect(query).toHaveBeenCalledTimes(1));await act(async()=>d.resolve(result('confirmed')));expect(screen.getAllByRole('status')).toHaveLength(2);
 });
 it('does not reuse an in-flight result for a changed original file',async()=>{
  const d=deferred(),query=vi.fn(()=>d.promise);render(<>{view(query)}{view(query)}</>);
  fireEvent.change(screen.getAllByLabelText(words.es.file)[1],{target:{files:[new NativeFile(['{}'],'original.json')]}});await screen.findByText(words.es.fileReady);
  const buttons=screen.getAllByRole('button',{name:words.es.query});fireEvent.click(buttons[0]);await waitFor(()=>expect(query).toHaveBeenCalledTimes(1));fireEvent.click(buttons[1]);expect(await screen.findByRole('status')).toHaveTextContent(words.es.query_in_progress);expect(query).toHaveBeenCalledTimes(1);await act(async()=>d.resolve(result('absent')));
 });
 it('ignores an old result after a revision change',async()=>{
  const d=deferred(),query=vi.fn(()=>d.promise),{rerender}=render(view(query));fireEvent.click(screen.getByRole('button',{name:words.es.query}));await waitFor(()=>expect(query).toHaveBeenCalledTimes(1));rerender(view(query,{record:{...record,revision:'revision-2'}}));await act(async()=>d.resolve(result('confirmed')));expect(screen.queryByRole('status')).not.toBeInTheDocument();
 });
 it('drops local input and old diagnostics when scope changes',async()=>{
  const d=deferred(),query=vi.fn(()=>d.promise),{rerender}=render(view(query));fireEvent.click(screen.getByRole('button',{name:words.es.query}));await waitFor(()=>expect(query).toHaveBeenCalledTimes(1));const nextScope=org+':another-user';rerender(view(query,{scope:nextScope,record:{...record,key:nextScope+':op:'+operation,scope:nextScope}}));await act(async()=>d.resolve(result('confirmed')));expect(screen.queryByRole('status')).not.toBeInTheDocument();
 });
 it('resets pending UI when the query capability changes',async()=>{
  const d=deferred(),query=vi.fn(()=>d.promise),{rerender}=render(view(query));fireEvent.click(screen.getByRole('button',{name:words.es.query}));await waitFor(()=>expect(query).toHaveBeenCalledTimes(1));rerender(view(vi.fn(async()=>result())));expect(screen.getByRole('button',{name:words.es.query})).not.toBeDisabled();await act(async()=>d.resolve(result('confirmed')));expect(screen.queryByRole('status')).not.toBeInTheDocument();
 });
 for(const change of ['HTTP_200','scope','operation','revision','dispatch','local_state','read_only','unknown'])it(`invalid result is inconclusive: ${change}`,async()=>{
  let value=result('confirmed');if(change==='HTTP_200')value={status:200,ok:true};if(change==='scope')value.scope='foreign';if(change==='operation')value.operationId='foreign';if(change==='revision')value.revision='foreign';if(change==='dispatch')value.canDispatch=true;if(change==='local_state')value.localStateChanged=true;if(change==='read_only')value.readOnly=false;if(change==='unknown')value.status='unexpected';
  render(view(vi.fn(async()=>value)));fireEvent.click(screen.getByRole('button',{name:words.es.query}));const box=await screen.findByRole('status');expect(box).toHaveTextContent(words.es.inconclusive);expect(box.querySelector('strong')).not.toHaveTextContent(words.es.confirmed);
 });
 it('uses safe translated text for an unexpected rejection and permits manual retry',async()=>{
  const query=vi.fn().mockRejectedValueOnce(Error('SQL stack token secret')).mockResolvedValue(result('absent'));render(view(query));fireEvent.click(screen.getByRole('button',{name:words.es.query}));expect(await screen.findByRole('status')).toHaveTextContent(words.es.unavailable);expect(document.body.textContent).not.toMatch(/SQL stack|token secret/);fireEvent.click(screen.getByRole('button',{name:words.es.query}));await waitFor(()=>expect(screen.getByRole('status').querySelector('strong')).toHaveTextContent(words.es.absent));expect(query).toHaveBeenCalledTimes(2);
 });
 it('never automatically queries when mounting, changing language or reading a file',async()=>{
  const query=vi.fn(async()=>result()),{rerender}=render(view(query));rerender(view(query,{language:'fr'}));fireEvent.change(screen.getByLabelText(words.fr.file),{target:{files:[new NativeFile(['{}'],'original.json')]}});await screen.findByText(words.fr.fileReady);expect(query).not.toHaveBeenCalled();
 });
 for(const file of [{name:'large.json',size:262145,arrayBuffer:vi.fn()},{name:'bad.json',size:1,arrayBuffer:async()=>new Uint8Array([255]).buffer}])it(`rejects unreadable original ${file.name} without querying`,async()=>{
  const query=vi.fn();render(view(query));fireEvent.change(screen.getByLabelText(words.es.file),{target:{files:[file]}});expect(await screen.findByRole('status')).toHaveTextContent(words.es.original_unreadable);expect(query).not.toHaveBeenCalled();
 });
 it('does not expose a query for a record from another scope',()=>{render(view(vi.fn(),{scope:'another-scope'}));expect(screen.queryByRole('button')).not.toBeInTheDocument();});
 it('disables querying during another operation or when capability is unavailable',()=>{
  const {rerender}=render(view(vi.fn(),{disabled:true}));expect(screen.getByRole('button')).toBeDisabled();rerender(view(undefined));expect(screen.getByRole('button')).toBeDisabled();
 });
 it('has matching ES/EN/FR translation keys with no raw fallback errors',()=>{const keys=Object.keys(words.es).sort();for(const language of ['en','fr'])expect(Object.keys(words[language]).sort()).toEqual(keys);for(const w of Object.values(words))for(const text of Object.values(w))expect(typeof text==='string'&&text.length>0).toBe(true);});
});
