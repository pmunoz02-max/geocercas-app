import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {nativeGpsHealth,parseNativeGpsHealth} from '../lib/nativeGpsHealth';
import NativeGpsHealthPanel from '../components/NativeGpsHealthPanel';
const org='5500b0ab-fa37-4232-89ae-31d70ccc56a9',user='49715346-0f7b-4f81-9286-c27000263c0b';
const sample=()=>({schema_version:1,kind:'native_gps_health',org_id:org,user_id:user,observed_at_ms:1700000000000,
 service:{state:'observed',foreground:true,location_updates:false},permissions:{fine:true,coarse:true,background:false,notifications:null},
 connectivity:{state:'observed',available:true,validated:false},queue:{state:'observed',pending:2,quarantined:1,coverage:'scoped_sqlite_only'},synchronization:{state:'unknown'}});
const target=()=>{const t=new EventTarget();t.location={hostname:'preview.tugeocercas.com'};t.crypto={randomUUID:()=> 'request-id'};
 t.AndroidBridge={formsIdentity:()=>JSON.stringify({org,user}),gpsHealthRequest:vi.fn((id)=>t.dispatchEvent(new CustomEvent('geofield-gps-health',{detail:{id,body:sample()}})))};return t;};
afterEach(cleanup);
describe('6B local native evidence',()=>{
 it('preserves valid payload unchanged',()=>{const a=sample(),before=JSON.stringify(a);expect(parseNativeGpsHealth(a,org,user)).toBe(a);expect(JSON.stringify(a)).toBe(before);});
 it.each(['org_id','user_id','schema_version','kind'])('rejects wrong %s',field=>{const a=sample();a[field]='wrong';expect(()=>parseNativeGpsHealth(a,org,user)).toThrow();});
 it.each(['lat','lng','token','payload'])('rejects additional %s',field=>{const a=sample();a[field]='sensitive';expect(()=>parseNativeGpsHealth(a,org,user)).toThrow();});
 it.each(['observed_at_ms','confirmed_at_ms'])('rejects unrenderable date %s safely',field=>{const a=sample();if(field==='observed_at_ms')a[field]=Number.MAX_SAFE_INTEGER;else a.synchronization={state:'observed',confirmed_at_ms:Number.MAX_SAFE_INTEGER,evidence:'explicit_stored_ack'};expect(()=>parseNativeGpsHealth(a,org,user)).toThrow();});
 it('rejects fabricated confirmation',()=>{const a=sample();a.synchronization={state:'observed',confirmed_at_ms:123,evidence:'http_200'};expect(()=>parseNativeGpsHealth(a,org,user)).toThrow();});
 it('rejects unscoped or negative queue count',()=>{for(const pending of [-1,1.5,Infinity]){const a=sample();a.queue.pending=pending;expect(()=>parseNativeGpsHealth(a,org,user)).toThrow();}});
 it('accepts unknown service queue and synchronization without zero inference',()=>{const a=sample();a.service=a.queue=a.synchronization={state:'unknown'};expect(parseNativeGpsHealth(a,org,user).queue.pending).toBeUndefined();});
 it('supports old clients without side effects',async()=>expect(await nativeGpsHealth({orgId:org,userId:user,target:{location:{hostname:'preview.tugeocercas.com'}}})).toBeNull());
 it('refuses other origins without native call',async()=>{const t=target();t.location.hostname='app.tugeocercas.com';expect(await nativeGpsHealth({orgId:org,userId:user,target:t})).toBeNull();expect(t.AndroidBridge.gpsHealthRequest).not.toHaveBeenCalled();});
 it('manual native request succeeds without HTTP',async()=>{const t=target();expect((await nativeGpsHealth({orgId:org,userId:user,target:t})).queue.pending).toBe(2);expect(t.AndroidBridge.gpsHealthRequest).toHaveBeenCalledTimes(1);});
 it('rejects another identity before calling bridge',async()=>{const t=target();await expect(nativeGpsHealth({orgId:'other',userId:user,target:t})).rejects.toThrow();expect(t.AndroidBridge.gpsHealthRequest).not.toHaveBeenCalled();});
 it('rejects identity change during reply',async()=>{const t=target();t.AndroidBridge.gpsHealthRequest=id=>{t.AndroidBridge.formsIdentity=()=>JSON.stringify({org,user:'other'});t.dispatchEvent(new CustomEvent('geofield-gps-health',{detail:{id,body:sample()}}));};await expect(nativeGpsHealth({orgId:org,userId:user,target:t})).rejects.toThrow();});
 it('times out safely for unavailable bridge',async()=>{const t=target();t.AndroidBridge.gpsHealthRequest=()=>{};await expect(nativeGpsHealth({orgId:org,userId:user,target:t,timeoutMs:1})).rejects.toThrow('native_health_unavailable');});
 it('supports cancellation without restarting GPS',async()=>{const t=target(),c=new AbortController();t.AndroidBridge.gpsHealthRequest=()=>{};const p=nativeGpsHealth({orgId:org,userId:user,target:t,signal:c.signal});c.abort();await expect(p).rejects.toThrow('native_health_cancelled');});
 it('prevents duplicate manual calls and clears results on scope change',async()=>{let resolve;const read=vi.fn(()=>new Promise(r=>resolve=r));const ui=render(<NativeGpsHealthPanel orgId={org} userId={user} read={read}/>);
 fireEvent.click(screen.getByText('Consultar dispositivo'));fireEvent.click(screen.getByText('Consultando...'));expect(read).toHaveBeenCalledTimes(1);
 ui.rerender(<NativeGpsHealthPanel orgId={org} userId="other" read={read}/>);resolve(sample());await waitFor(()=>expect(screen.queryByText('Observado:')).toBeNull());expect(screen.queryByText('2')).toBeNull();});
 it.each([['es','Consultar dispositivo'],['en','Read device'],['fr','Consulter cet appareil']])('renders localized %s manual-only panel',async(language,label)=>{const read=vi.fn(async()=>null);render(<NativeGpsHealthPanel orgId={org} userId={user} language={language} read={read}/>);expect(read).not.toHaveBeenCalled();fireEvent.click(screen.getByText(label));await waitFor(()=>expect(read).toHaveBeenCalledTimes(1));});
});
