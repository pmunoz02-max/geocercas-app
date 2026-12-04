import {beforeEach,it,expect,vi} from 'vitest';import {IDBFactory} from 'fake-indexeddb';
import {clearIndexedDb} from '../pages/Logout';
import {captureScope,reserveCapture,captureRecords,cacheCapturePlans,cachedCapturePlans,CAPTURE_DB} from '../lib/shiftCaptureQueue';
vi.mock('../lib/supabaseClient.js',()=>({supabase:{auth:{}}}));
const org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001',id='30000000-0000-4000-8000-000000000001',scope=captureScope(org,user),body={org_id:org,operation_id:id,data:{shift_plan_id:id,expected_plan_version:2,capture_kind:'check_in',declared_at:'2026-12-04T10:00:00.000Z',location_status:'unavailable',latitude:null,longitude:null,accuracy_m:null}};
beforeEach(()=>{globalThis.indexedDB=new IDBFactory();});
it('real logout cleanup preserves captures and drops preparation',async()=>{await cacheCapturePlans(scope,[],true);await reserveCapture(scope,body);await clearIndexedDb();expect((await captureRecords(scope))[0].body).toEqual(body);expect(await cachedCapturePlans(scope)).toBeNull();});
it('real logout preserves a capture DB if its retention read fails',async()=>{await reserveCapture(scope,body);const original=indexedDB.open.bind(indexedDB),spy=vi.spyOn(indexedDB,'open').mockImplementation((name,...args)=>{if(name===CAPTURE_DB)throw Error('blocked');return original(name,...args);});await clearIndexedDb();spy.mockRestore();expect((await captureRecords(scope))[0].body).toEqual(body);});
