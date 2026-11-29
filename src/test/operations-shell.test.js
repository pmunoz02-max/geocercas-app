import {describe,it,expect,vi} from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync('public/operations-sw.js','utf8');
function setup(host='preview.tugeocercas.com'){
 const events={},cache={addAll:vi.fn(),put:vi.fn(),match:vi.fn()},caches={open:vi.fn().mockResolvedValue(cache),match:vi.fn(),keys:vi.fn().mockResolvedValue([]),delete:vi.fn()},fetch=vi.fn();
 vm.runInNewContext(code,{self:{location:{hostname:host,origin:'https://'+host},addEventListener:(name,fn)=>{events[name]=fn;}},caches,fetch,URL,Error});return {events,cache,caches,fetch};
}
describe('Preview shell cache boundaries',()=>{
 it.each(['/api/operations','/api/auth','https://private.supabase.co/storage/v1/object/sign/private?token=secret'])('never intercepts protected %s',address=>{const x=setup(),respondWith=vi.fn();x.events.fetch({request:{url:new URL(address,'https://preview.tugeocercas.com').href,method:'GET',headers:new Headers(),mode:'navigate'},respondWith});expect(respondWith).not.toHaveBeenCalled();});
 it('never runs on Production or development',()=>{for(const host of ['app.tugeocercas.com','localhost']){const x=setup(host),waitUntil=vi.fn();x.events.install({waitUntil});expect(waitUntil).not.toHaveBeenCalled();}});
 it('preloads hashed application assets and shell without caching API data',async()=>{const x=setup(),response={ok:true,clone:()=>({text:async()=>'<script src="/assets/main-a.js"></script><link href="/assets/main-b.css"/><a href="/api/private">x</a>'})};x.fetch.mockResolvedValue(response);let work;x.events.install({waitUntil:p=>{work=p;}});await work;expect(x.cache.addAll).toHaveBeenCalledWith(['/assets/main-a.js','/assets/main-b.css']);expect(x.cache.put).toHaveBeenCalledWith('/operaciones',response);});
 it('serves the warmed shell only for approved offline routes',async()=>{const x=setup();x.fetch.mockRejectedValue(Error('offline'));x.caches.match.mockResolvedValue('cached');let response;x.events.fetch({request:{url:'https://preview.tugeocercas.com/operaciones',method:'GET',mode:'navigate',headers:new Headers()},respondWith:p=>{response=p;}});expect(await response).toBe('cached');expect(x.caches.match).toHaveBeenCalledWith('/operaciones');});
});

it('serves only the prepared offline Forms document on a navigation failure',async()=>{const x=setup();x.fetch.mockRejectedValue(Error('offline'));x.caches.match.mockResolvedValue('offline form shell');let response;x.events.fetch({request:{url:'https://preview.tugeocercas.com/forms-offline.html',method:'GET',mode:'navigate',headers:new Headers()},respondWith:p=>{response=p;}});expect(await response).toBe('offline form shell');expect(x.caches.match).toHaveBeenCalledWith('/forms-offline.html');});
it('does not intercept signed Forms evidence or Forms API data',()=>{const x=setup(),respondWith=vi.fn();for(const url of ['https://mujwsfhkocsuuahlrssn.supabase.co/storage/v1/object/sign/private?token=x','https://preview.tugeocercas.com/api/forms?mode=photo'])x.events.fetch({request:{url,method:'GET',mode:'navigate',headers:new Headers()},respondWith});expect(respondWith).not.toHaveBeenCalled();});
