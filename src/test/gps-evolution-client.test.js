import {beforeEach,afterEach,it,expect,vi} from 'vitest';
vi.mock('../lib/supabaseClient',()=>({supabase:{},getMemoryAccessToken:()=>null}));
import {upsertPositionCompat} from '../lib/trackerApi.js';
beforeEach(()=>{localStorage.setItem('tracker_access_token','test-runtime-token-only');vi.spyOn(console,'log').mockImplementation(()=>{});});
afterEach(()=>{localStorage.clear();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('sends the same original timestamp/UUID on retries without logging bearer headers',async()=>{
 const fetcher=vi.fn(async()=>({ok:true,status:200,json:async()=>({ok:true,stored:true,duplicate:true})}));vi.stubGlobal('fetch',fetcher);
 const body=Object.freeze({lat:0,lng:0,at:'2026-01-01T00:00:00.123456-05:00',client_position_id:'fb5ee4ca-e874-436a-80f1-3c4fd37ed065'});
 await upsertPositionCompat(body);await upsertPositionCompat(body);
 expect(fetcher).toHaveBeenCalledTimes(2);for(const [,request] of fetcher.mock.calls)expect(JSON.parse(request.body)).toMatchObject({recorded_at:body.at,client_position_id:body.client_position_id});
 expect(JSON.stringify(console.log.mock.calls)).not.toContain('test-runtime-token-only');
});
it('propagates non-storage and malformed acknowledgements as errors',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,status:200,json:async()=>({ok:true,stored:false})})));
 await expect(upsertPositionCompat({lat:0,lng:0})).rejects.toThrow('position_not_stored');
});
