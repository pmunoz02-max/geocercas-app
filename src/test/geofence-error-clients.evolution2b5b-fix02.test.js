import {afterEach,describe,it,expect,vi} from 'vitest';
vi.mock('../lib/supabaseClient',()=>({supabase:{auth:{getSession:async()=>({data:{session:{access_token:'synthetic-token'}},error:null})}}}));
import {upsertGeofence} from '../lib/geofencesApi.js';
import {upsertGeocerca} from '../lib/geocercasApi.js';
afterEach(()=>vi.unstubAllGlobals());
for(const [name,save] of [['canonical',upsertGeofence],['legacy',upsertGeocerca]])describe(name+' preserves public error contract',()=>{
 for(const [status,error,outcome,code] of [[409,'plan_limit_exceeded','rejected','P0001'],[429,'geofence_rate_limit','rejected','P0001'],[503,'geofence_write_failed','unknown',undefined],[503,'geofence_write_contract_unavailable','not_attempted',undefined]])it(error+outcome,async()=>{const body={ok:false,error,outcome,code,automatic_retry:false};const fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify(body),{status}));vi.stubGlobal('fetch',fetch);let thrown;try{await save({org_id:'synthetic-org',id:'same-uuid',name:'Unchanged'});}catch(e){thrown=e;}expect(thrown).toMatchObject({status,message:error,outcome,automatic_retry:false,code:code??error,payload:JSON.parse(JSON.stringify(body))});expect(fetch).toHaveBeenCalledTimes(1);const sent=JSON.parse(fetch.mock.calls[0][1].body);expect(sent.id).toBe('same-uuid');expect(sent.name).toBe('Unchanged');});
 it('does not retry a network failure',async()=>{const error=TypeError('synthetic network');const fetch=vi.fn().mockRejectedValue(error);vi.stubGlobal('fetch',fetch);await expect(save({org_id:'synthetic-org',name:'Unchanged'})).rejects.toBe(error);expect(fetch).toHaveBeenCalledTimes(1);});
});
