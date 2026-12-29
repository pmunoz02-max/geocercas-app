import {describe,it,expect,vi,afterEach} from 'vitest';
import {renderHook,act,cleanup,waitFor} from '@testing-library/react';
vi.mock('../lib/trackerApi',()=>({fetchLatest:vi.fn(),subscribeLatest:vi.fn()}));
import {fetchLatest,subscribeLatest} from '../lib/trackerApi';
import useRealtimePositions from '../hooks/useRealtimePositions';
import {mergeLatestGpsRows} from '../lib/gpsLatest';
const row=(id,at,extra={})=>({id,org_id:'org',user_id:'u',lat:0,lng:0,recorded_at:at,...extra});
const old=row('a','2026-12-01T00:00:00.123456Z'), latest=row('b','2026-12-01T00:00:00.123457Z');
afterEach(()=>{cleanup();vi.resetAllMocks();});
describe('Latest GPS projection without historical deletion',()=>{
 it('orders microseconds without modifying original rows',()=>{const rows=Object.freeze([Object.freeze(latest)]);expect(mergeLatestGpsRows(rows,old,'org')).toBe(rows);expect(mergeLatestGpsRows([old],latest,'org')).toEqual([latest]);});
 it('compares offset timestamps as instants',()=>{expect(mergeLatestGpsRows([old],row('b','2026-11-30T19:00:00.123455-05:00'),'org')).toEqual([old]);});
 it.each([{org_id:'other'},{user_id:null},{lat:null},{lng:181},{recorded_at:null},{recorded_at:'bad'}])('does not replace current position with invalid/scope data %j',extra=>{const rows=[old];expect(mergeLatestGpsRows(rows,{...latest,...extra},'org')).toBe(rows);});
 it('keeps independent workers and vehicles',()=>{expect(mergeLatestGpsRows([old],{...latest,user_id:'vehicle'},'org')).toHaveLength(2);});
 it('does not invent an order among different points at the same instant',()=>{const rows=[old];expect(mergeLatestGpsRows(rows,{...old,id:'other',lng:1},'org')).toBe(rows);});
 it('does not let a snapshot overwrite a newer live position',async()=>{
  let resolveSnapshot,receive;const unsubscribe=vi.fn();fetchLatest.mockReturnValue(new Promise(resolve=>{resolveSnapshot=resolve;}));subscribeLatest.mockImplementation(({onInsertOrUpdate})=>{receive=onInsertOrUpdate;return {unsubscribe};});
  const {result,unmount}=renderHook(()=>useRealtimePositions('org'));
  act(()=>receive({eventType:'INSERT',new:latest}));await act(async()=>resolveSnapshot([old]));expect(result.current).toEqual([latest]);unmount();expect(unsubscribe).toHaveBeenCalledOnce();
 });
 it('ignores responses after organization changes and after cleanup',async()=>{
  const resolvers={},callbacks={};fetchLatest.mockImplementation(org=>new Promise(resolve=>{resolvers[org]=resolve;}));subscribeLatest.mockImplementation(({orgId,onInsertOrUpdate})=>{callbacks[orgId]=onInsertOrUpdate;return {unsubscribe:vi.fn()};});
  const {result,rerender,unmount}=renderHook(({org})=>useRealtimePositions(org),{initialProps:{org:'org'}});rerender({org:'new'});expect(result.current).toEqual([]);
  await act(async()=>{resolvers.org([latest]);callbacks.org({new:latest});resolvers.new([{...latest,org_id:'new'}]);});
  await waitFor(()=>expect(result.current[0]?.org_id).toBe('new'));unmount();act(()=>callbacks.new({new:old}));
 });
});
