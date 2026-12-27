import React from 'react';import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {createOperationsUpdateMonitor,operationsUpdateWords} from '../lib/operationsUpdate';
import OperationsUpdateNotice from '../components/OperationsUpdateNotice';
function fixture({waiting=null,host='preview.tugeocercas.com',online=()=>true}={}){
 const events=new EventTarget(),registration=Object.assign(new EventTarget(),{waiting,installing:null,update:vi.fn().mockResolvedValue(undefined)}),sw={register:vi.fn().mockResolvedValue(registration)},onState=vi.fn();
 const monitor=createOperationsUpdateMonitor({sw,host,events,online,onState});return {events,registration,sw,onState,monitor};
}
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('registers without HTTP cache and detects an already waiting worker',async()=>{const x=fixture({waiting:{}});await x.monitor.check();expect(x.sw.register).toHaveBeenCalledWith('/operations-sw.js',{scope:'/',updateViaCache:'none'});expect(x.onState).toHaveBeenLastCalledWith('waiting');x.monitor.stop();});
it('detects later installations and waiting states without messages or reloads',async()=>{const x=fixture();await x.monitor.check();const worker=Object.assign(new EventTarget(),{state:'installing',postMessage:vi.fn()});x.registration.installing=worker;x.registration.dispatchEvent(new Event('updatefound'));expect(x.onState).toHaveBeenLastCalledWith('installing');x.registration.waiting=worker;x.registration.installing=null;worker.state='installed';worker.dispatchEvent(new Event('statechange'));expect(x.onState).toHaveBeenLastCalledWith('waiting');expect(worker.postMessage).not.toHaveBeenCalled();x.monitor.stop();});
it('keeps a waiting update visible after a network failure',async()=>{const x=fixture({waiting:{}});await x.monitor.check();x.registration.update.mockRejectedValue(Error('offline secret'));await x.monitor.check();expect(x.onState).toHaveBeenLastCalledWith('waiting');x.monitor.stop();});
it('reports installation failures safely',async()=>{const x=fixture();await x.monitor.check();x.registration.update.mockRejectedValue(Error('internal'));await x.monitor.check();expect(x.onState).toHaveBeenLastCalledWith('error');x.monitor.stop();});
it.each(['app.tugeocercas.com','localhost'])('never registers outside Preview: %s',async host=>{const x=fixture({host});await x.monitor.check();expect(x.sw.register).not.toHaveBeenCalled();x.monitor.stop();});
it('does not request updates offline',async()=>{const x=fixture({online:()=>false});await x.monitor.check();expect(x.sw.register).not.toHaveBeenCalled();x.monitor.stop();});
it('deduplicates requests in one tab and throttles wake events',async()=>{const x=fixture();await Promise.all([x.monitor.check(),x.monitor.check(),x.monitor.check()]);expect(x.registration.update).toHaveBeenCalledTimes(1);for(const event of ['focus','pageshow','online'])x.events.dispatchEvent(new Event(event));expect(x.registration.update).toHaveBeenCalledTimes(1);x.monitor.stop();});
it('multiple tabs independently see waiting and never activate it',async()=>{const waiting={postMessage:vi.fn()},a=fixture({waiting}),b=fixture({waiting});await Promise.all([a.monitor.check(),b.monitor.check()]);expect(a.onState).toHaveBeenLastCalledWith('waiting');expect(b.onState).toHaveBeenLastCalledWith('waiting');expect(waiting.postMessage).not.toHaveBeenCalled();a.monitor.stop();b.monitor.stop();});
it('ignores late registration after unmount and removes listeners',async()=>{let resolve;const events=new EventTarget(),onState=vi.fn(),register=vi.fn(()=>new Promise(r=>resolve=r));const x=createOperationsUpdateMonitor({sw:{register},host:'preview.tugeocercas.com',events,onState});x.stop();resolve(Object.assign(new EventTarget(),{update:vi.fn()}));await Promise.resolve();events.dispatchEvent(new Event('focus'));expect(onState).not.toHaveBeenCalled();expect(register).toHaveBeenCalledTimes(1);});
it.each(['es','en','fr'])('shows comprehensible %s notice and only checks on click',async language=>{
 const registration=Object.assign(new EventTarget(),{waiting:{postMessage:vi.fn()},update:vi.fn().mockResolvedValue(undefined)});
 vi.stubGlobal('location',{hostname:'preview.tugeocercas.com'});vi.stubGlobal('navigator',{onLine:true,serviceWorker:{register:vi.fn().mockResolvedValue(registration)}});
 const clear=vi.spyOn(Storage.prototype,'clear'),write=vi.spyOn(Storage.prototype,'setItem');
 render(<OperationsUpdateNotice language={language}/>);await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent(operationsUpdateWords[language].waiting));
 fireEvent.click(screen.getByRole('button',{name:operationsUpdateWords[language].check}));await waitFor(()=>expect(registration.update).toHaveBeenCalledTimes(2));expect(registration.waiting.postMessage).not.toHaveBeenCalled();expect(clear).not.toHaveBeenCalled();expect(write).not.toHaveBeenCalled();
});
