import {describe,it,expect,vi} from 'vitest';
import {createGpsLatestReader} from '../lib/gpsLatestReader.js';
const row = (org='org') => ({id:'p', org_id:org, user_id:'u', lat:0, lng:0, recorded_at:'2026-12-29T15:57:11.962578Z'});
function fixture(options={}) {
 let identity='session-a'; const requests=[];
 const db={from:vi.fn(table=>{
  const request={table,filters:[]}; requests.push(request);
  const q={select:vi.fn(c=>{request.columns=c;return q;}),eq:vi.fn((...v)=>{request.filters.push(['eq',...v]);return q;}),not:vi.fn((...v)=>{request.filters.push(['not',...v]);return q;}),order:vi.fn((...v)=>{request.order=v;return q;}),limit:vi.fn(v=>{request.limit=v;return new Promise((resolve,reject)=>{request.resolve=resolve;request.reject=reject;});})}; return q;
 })};
 return {db,requests,identity:v=>{identity=v;},read:createGpsLatestReader({db,getIdentity:()=>identity,...options})};
}
const tick=async()=>{await Promise.resolve();await Promise.resolve();};
describe('Phase 4 bounded shared read-only GPS snapshots',()=>{
 it('ten identical in-flight reads perform one query without a count or writes',async()=>{
  const f=fixture(),reads=Array.from({length:10},()=>f.read('org'));await tick();expect(f.db.from).toHaveBeenCalledOnce();
  expect(f.requests[0]).toMatchObject({table:'tracker_positions',limit:500,filters:[['eq','org_id','org']]});
  f.requests[0].resolve({data:[row()],error:null});const results=await Promise.all(reads);
  expect(results).toHaveLength(10);expect(results[0]).toEqual([row()]);expect(results[0]).not.toBe(results[1]);expect(results[0][0]).not.toBe(results[1][0]);
  results[0][0].lat=12;expect(results[1][0].lat).toBe(0);
 });
 it('never reuses completed snapshots',async()=>{
  const f=fixture();const first=f.read('org');await tick();f.requests[0].resolve({data:[row()],error:null});await first;
  const second=f.read('org');await tick();expect(f.requests).toHaveLength(2);f.requests[1].resolve({data:[{...row(),id:'new'}],error:null});expect((await second)[0].id).toBe('new');
 });
 it('separates organizations and exact query parameters',async()=>{
  const f=fixture();const a=f.read('org'),b=f.read('other'),c=f.read('org',{limit:1000}),d=f.read('org',{coordinatesRequired:true});await tick();expect(f.requests).toHaveLength(4);
  expect(f.requests[3].filters).toContainEqual(['not','lat','is',null]);expect(f.requests[3].filters).toContainEqual(['not','lng','is',null]);
  f.requests.forEach(r=>r.resolve({data:[row(r.filters[0][2])],error:null}));await Promise.all([a,b,c,d]);
 });
 it('does not share when no authenticated identity is available',async()=>{
  const f=fixture();f.identity(null);const a=f.read('org'),b=f.read('org');await tick();expect(f.requests).toHaveLength(2);f.requests.forEach(r=>r.resolve({data:[],error:null}));await Promise.all([a,b]);
 });
 it('separates sessions and rejects the old session response after identity changes',async()=>{
  const f=fixture(),a=f.read('org');const rejected=expect(a).rejects.toThrow('gps_read_context_changed');await tick();f.identity('session-b');const b=f.read('org');await tick();expect(f.requests).toHaveLength(2);
  f.requests[0].resolve({data:[row()],error:null});f.requests[1].resolve({data:[{...row(),id:'b'}],error:null});await rejected;expect((await b)[0].id).toBe('b');
 });
 it('rejects a sign-out before starting a query',async()=>{
  const f=fixture(),work=f.read('org');f.identity(null);await expect(work).rejects.toThrow('gps_read_context_changed');expect(f.db.from).not.toHaveBeenCalled();
 });
 it('clears rejected work and allows a fresh read without caching errors',async()=>{
  const f=fixture();const a=f.read('org'),b=f.read('org');const failures=Promise.allSettled([a,b]);await tick();f.requests[0].resolve({data:null,error:{code:'42501'}});expect((await failures).every(r=>r.status==='rejected'&&r.reason.code==='42501')).toBe(true);
  const next=f.read('org');await tick();expect(f.requests).toHaveLength(2);f.requests[1].resolve({data:[],error:null});expect(await next).toEqual([]);
 });
 it('clears transport rejection without an unhandled cleanup promise',async()=>{
  const f=fixture(),a=f.read('org');const rejected=expect(a).rejects.toThrow('offline');await tick();f.requests[0].reject(Error('offline'));await rejected;
  const b=f.read('org');await tick();f.requests[1].resolve({data:[],error:null});await b;
 });
 it.each([0,-1,1001,1.1,Infinity,'500'])('rejects invalid row limit %s before query',async limit=>{
  const f=fixture();await expect(f.read('org',{limit})).rejects.toThrow('invalid_gps_read_options');expect(f.db.from).not.toHaveBeenCalled();
 });
 it.each([null,[row('other')],Array.from({length:501},()=>row())])('rejects an invalid, cross-org or oversized response',async data=>{
  const f=fixture(),a=f.read('org');const rejected=expect(a).rejects.toThrow('invalid_gps_snapshot');await tick();f.requests[0].resolve({data,error:null});await rejected;
 });
 it('bounds the shared registry without dropping legitimate independent reads',async()=>{
  const f=fixture({maxPending:1});const a=f.read('org'),b=f.read('other'),c=f.read('org');await tick();expect(f.requests).toHaveLength(2);
  f.requests.forEach(r=>r.resolve({data:[],error:null}));await Promise.all([a,b,c]);
 });
 it('keeps exact capture text and objects unchanged, with no time-based retention filtering',async()=>{
  const f=fixture(),original=Object.freeze({...row(),recorded_at:'2020-01-01T01:02:03.123456-05:00'}),a=f.read('org');await tick();
  f.requests[0].resolve({data:Object.freeze([original]),error:null});expect(await a).toEqual([original]);expect(f.requests[0].filters).toEqual([['eq','org_id','org']]);
 });
 it('missing organization reads nothing',async()=>{const f=fixture();expect(await f.read(null)).toEqual([]);expect(f.db.from).not.toHaveBeenCalled();});
});
