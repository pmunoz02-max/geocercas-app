import {it,expect,vi,afterEach} from 'vitest';
import {prepareFormsOfflineShell} from '../lib/formsOfflineShell';
import {prepareShiftCaptureShell} from '../lib/shiftCaptureShell';
import {prepareIncidentOfflineShell} from '../lib/incidentResponseOfflineShell';
afterEach(()=>vi.unstubAllGlobals());
it.each([
 ['Forms',prepareFormsOfflineShell,'forms-shell-1','GEOFIELD_CHECK_FORMS_SHELL'],
 ['Shifts',prepareShiftCaptureShell,'shift-capture-shell-1','GEOFIELD_CHECK_SHIFT_CAPTURE_SHELL'],
 ['Incidents',prepareIncidentOfflineShell,'incident-shell-1','GEOFIELD_CHECK_INCIDENT_SHELL']
])('prepares %s on the active immutable snapshot; never activates waiting or rewrites cached documents',async(_label,prepare,protocol,type)=>{
 const waiting={postMessage:vi.fn()},active={postMessage:vi.fn((message,ports)=>{ports[0].receiver.onmessage({data:{protocol,cache:'geofield-operations-shell-v5-'+'a'.repeat(64),ready:true}});})};
 const registration={active,waiting,update:vi.fn().mockResolvedValue(undefined)},sw={controller:null,register:vi.fn().mockResolvedValue(registration)};
 class Channel{constructor(){this.port1={close:vi.fn(),onmessage:null};this.port2={receiver:this.port1};}}
 vi.stubGlobal('MessageChannel',Channel);vi.stubGlobal('location',{hostname:'preview.tugeocercas.com'});vi.stubGlobal('navigator',{serviceWorker:sw});vi.stubGlobal('fetch',vi.fn());vi.stubGlobal('caches',{open:vi.fn()});
 await expect(prepare()).resolves.toMatchObject({ready:true});expect(waiting.postMessage).not.toHaveBeenCalled();expect(active.postMessage.mock.calls.every(c=>c[0].type===type)).toBe(true);expect(fetch).not.toHaveBeenCalled();expect(caches.open).not.toHaveBeenCalled();
});
