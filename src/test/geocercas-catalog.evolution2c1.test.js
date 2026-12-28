import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const auth = vi.hoisted(() => ({ getSession:vi.fn() }));
vi.mock('../lib/supabaseClient', () => ({ supabase:{auth} }));
import { composeGeocercasCatalog, readGeocercasCatalog, catalogState, catalogMapShape } from '../lib/geocercasScreenCatalog';
const session = { data:{session:{access_token:'synthetic-token',user:{id:'actor-a'}}},error:null };
const polygon = {type:'Polygon',coordinates:[[[0,0],[2,0],[2,2],[0,0]],[[0.2,0.2],[0.3,0.2],[0.3,0.3],[0.2,0.2]]]};
const row = (id, extra={}) => ({id,org_id:'org-a',name:'Same name',active:true,...extra});
beforeEach(() => { auth.getSession.mockReset().mockResolvedValue(session); });
afterEach(() => vi.unstubAllGlobals());
const response = (body,status=200) => ({ok:status===200,status,json:async()=>body});
function wire(c=[], l=[], details={}) {
 const fetcher=vi.fn(async url=>{const u=new URL(url,'https://local.test'); if(u.pathname==='/api/geofences')return response({ok:true,items:c});if(u.searchParams.get('action')==='get')return response({ok:true,item:details[u.searchParams.get('id')]});return response({ok:true,items:l});});
 vi.stubGlobal('fetch',fetcher);return fetcher;
}
const read = () => readGeocercasCatalog({orgId:'org-a',actorId:'actor-a'});
describe('composition and original data',()=>{
 it('uses canonical UUID/geometry/state for an explicit unique source and retains unmatched legacy',()=>{
  const c=[row('canonical',{source_geocerca_id:'legacy-linked',active:false,geojson:polygon})];
  const l=[row('legacy-linked'),row('orphan',{lat:0,lng:0,radius_m:25})];
  const before=structuredClone({c,l});const out=composeGeocercasCatalog('org-a',c,l);
  expect(out.map(r=>r.id)).toEqual(['canonical','orphan']);expect(out[0].active).toBe(false);expect(out[0].geojson).toEqual(polygon);expect({c,l}).toEqual(before);
 });
 it('does not link equal names or coincident UUIDs across models',()=>{
  const out=composeGeocercasCatalog('org-a',[row('same')],[row('same'),row('another')]);
  expect(out).toHaveLength(3);expect(new Set(out.map(r=>r.catalog_key)).size).toBe(3);
 });
 it('does not hide a legacy row with ambiguous multiple canonical sources',()=>expect(composeGeocercasCatalog('org-a',[row('g1',{source_geocerca_id:'l'}),row('g2',{source_geocerca_id:'l'})],[row('l')])).toHaveLength(3));
 it('matches explicit UUID source case without changing either original UUID',()=>{
  const out=composeGeocercasCatalog('ORG-A',[row('UPPER',{source_geocerca_id:'LEGACY'})],[row('legacy')]);expect(out.map(r=>r.id)).toEqual(['UPPER']);
 });
 it.each([[[],[row('bad',{org_id:'org-b'})]],[[row('bad',{org_id:'org-b'})],[]]])('rejects mixed organizations', (c,l)=>expect(()=>composeGeocercasCatalog('org-a',c,l)).toThrow('catalog_scope_invalid'));
 it.each([[{active:false},'inactive'],[{is_deleted:true,active:true},'deleted'],[{active:false,activo:true},'discrepant'],[{},'unknown']])('preserves state %j as %s',(r,state)=>expect(catalogState(r)).toBe(state));
 it('retains exact circles and complete polygons',()=>{expect(catalogMapShape({lat:0,lng:0,radius_m:15})).toEqual({type:'circle',center:[0,0],radius:15});expect(catalogMapShape({geojson:polygon}).geometry).toBe(polygon);});
});
describe('authorized read-only transport',()=>{
 it('loads both authorized catalogs and details for orphan geometry, exclusively GET',async()=>{
  const f=wire([row('g',{source_geocerca_id:'linked'})],[row('linked'),row('orphan')],{orphan:row('orphan',{geojson:polygon,active:false})});
  const out=await read();expect(out).toHaveLength(2);expect(out[1].geojson).toEqual(polygon);expect(out[1].active).toBe(false);
  for(const [url,options] of f.mock.calls){expect(options.method).toBe('GET');expect(options.headers.Authorization).toBe('Bearer synthetic-token');expect(new URL(url,'https://local').searchParams.get('orgId')).toBe('org-a');expect(options.body).toBeUndefined();}
  expect(f.mock.calls.some(([url])=>url.includes('id=linked'))).toBe(false);
 });
 it('does not accept a partial catalog after one source fails',async()=>{vi.stubGlobal('fetch',vi.fn(async url=>url.includes('/api/geofences')?response({ok:false},403):response({ok:true,items:[row('l')]})));await expect(read()).rejects.toThrow('catalog_unavailable');});
 it('rejects invalid list responses',async()=>{wire(null,[]);await expect(read()).rejects.toThrow('catalog_scope_invalid');});
 it('does not pretend capped lists are complete',async()=>{wire(Array.from({length:1000},(_,i)=>row('g'+i)),[]);await expect(read()).rejects.toThrow('catalog_incomplete');});
 it.each([null,{...row('l'),org_id:'org-b'},row('other')])('rejects missing/cross-scope/wrong-identity detail',async detail=>{wire([],[row('l')],{l:detail});await expect(read()).rejects.toThrow();});
 it('rejects an unexpected actor before any request',async()=>{const f=wire();auth.getSession.mockResolvedValue({data:{session:{access_token:'x',user:{id:'actor-b'}}}});await expect(read()).rejects.toThrow('catalog_identity_required');expect(f).not.toHaveBeenCalled();});
 it('rejects a session change while loading',async()=>{wire();auth.getSession.mockResolvedValueOnce(session).mockResolvedValueOnce({data:{session:{user:{id:'actor-b'},access_token:'x'}}});await expect(read()).rejects.toThrow('catalog_identity_required');});
 it('honors cancellation without publishing rows',async()=>{wire();const controller=new AbortController();controller.abort();await expect(readGeocercasCatalog({orgId:'org-a',actorId:'actor-a',signal:controller.signal})).rejects.toThrow('catalog_cancelled');});
});

it('keeps a valid geometry alias when another alias is malformed',()=>expect(catalogMapShape({geojson:'invalid',polygon_geojson:polygon})?.geometry).toBe(polygon));
it('does not invent a circle radius for incomplete legacy data',()=>expect(catalogMapShape({lat:0,lng:0})).toBeNull());
it('preserves Point circle coordinates with an explicit radius',()=>expect(catalogMapShape({geojson:{type:'Point',coordinates:[2,1]},radius_m:10})).toEqual({type:'circle',center:[1,2],radius:10}));
it('bounds concurrent legacy detail requests',async()=>{
 let running=0,max=0;
 const legacy=Array.from({length:9},(_,i)=>row('l'+i));
 vi.stubGlobal('fetch',vi.fn(async url=>{const u=new URL(url,'https://local');if(u.pathname==='/api/geofences')return response({ok:true,items:[]});if(u.searchParams.get('action')==='list')return response({ok:true,items:legacy});running++;max=Math.max(max,running);await new Promise(resolve=>setTimeout(resolve,0));running--;return response({ok:true,item:row(u.searchParams.get('id'))});}));
 expect(await read()).toHaveLength(9);expect(max).toBeLessThanOrEqual(4);
});

it.each(['Feature','FeatureCollection'])('renders explicitly tagged historical circle metadata from %s without changing the payload',type=>{
 const feature={type:'Feature',properties:{shape:'circle',center:{lat:0,lng:1},radius_m:1500},geometry:polygon};
 const row={geojson:type==='Feature'?feature:{type:'FeatureCollection',features:[feature]}};
 const before=structuredClone(row);
 expect(catalogMapShape(row)).toEqual({type:'circle',center:[0,1],radius:1500});
 expect(row).toEqual(before);
});
it('never collapses a mixed collection into its first circle',()=>{
 const geometry={type:'FeatureCollection',features:[{type:'Feature',properties:{shape:'circle',center:{lat:0,lng:0},radius_m:10},geometry:polygon},{type:'Feature',properties:{},geometry:polygon}]};
 expect(catalogMapShape({geojson:geometry})).toEqual({type:'geojson',geometry});
});
it('retains original polygon when circle metadata is incomplete',()=>{
 const geometry={type:'Feature',properties:{shape:'circle',radius_m:10},geometry:polygon};
 expect(catalogMapShape({geojson:geometry})).toEqual({type:'geojson',geometry});
});
