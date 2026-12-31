import {it,expect,vi} from 'vitest';
import {createTrackingHealthHandler} from '../../server/operations/tracking-health-api.js';
import {trackerHealthResponse,trackerHealthQuery} from '../../lib/tracker-health.js';
const org='10000000-0000-4000-8000-000000000001',actor='20000000-0000-4000-8000-000000000001',subject='30000000-0000-4000-8000-000000000001';
const at='2026-12-31T00:00:00Z';
const request=()=>({method:'GET',headers:{authorization:'Bearer synthetic','x-health-user':actor},query:{route:'tracking-health',org_id:org,tracker_user_id:subject}});
const response=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
function fixture(results={}){
 const selects=[],filters=[],tables=[];
 const db={rpc:vi.fn(()=>{throw Error('No RPC allowed');}),from:vi.fn(table=>{tables.push(table);const q={select:vi.fn(fields=>{selects.push(fields);return q;}),eq:vi.fn((k,v)=>{filters.push([table,k,v]);return q;}),order:vi.fn(()=>q),limit:vi.fn(()=>q),abortSignal:vi.fn(()=>q),maybeSingle:vi.fn(async()=>results[table]||{data:table==='tracker_positions'?{org_id:org,user_id:subject,recorded_at:at,created_at:at}:{org_id:org,tracker_user_id:subject,last_seen_at:at}})};return q;})};
 const identify=vi.fn(async()=>({manager:true,userId:actor}));
 return {db,identify,selects,filters,tables,handler:createTrackingHealthHandler({makeDb:()=>db,identify,preview:()=>true,now:()=>at})};
}
it('reads metadata from two scoped sources, never writes, invokes RPC or accesses Storage',async()=>{
 const f=fixture(),res=response();await f.handler(request(),res);expect(res.status).toHaveBeenCalledWith(200);
 expect(f.tables).toEqual(['tracker_runtime_sessions','tracker_positions']);
 expect(f.selects).toEqual(['org_id,tracker_user_id,last_seen_at','org_id,user_id,recorded_at,created_at']);
 expect(f.filters).toEqual(expect.arrayContaining([['tracker_positions','org_id',org],['tracker_positions','user_id',subject],['tracker_runtime_sessions','org_id',org],['tracker_runtime_sessions','tracker_user_id',subject]]));
 expect(f.identify).toHaveBeenCalledTimes(2);expect(f.db.rpc).not.toHaveBeenCalled();
 const v=res.json.mock.calls[0][0];expect(v.service).toEqual({state:'unknown'});expect(v.synchronization).toEqual({state:'unknown',pending:null});
 expect(v.communication.state).toBe('observed');expect(v.persistence.state).toBe('observed');
 expect(JSON.stringify(v)).not.toMatch(/lat|lng|token|email|source.*payload/);
});
it('communication without GPS is valid evidence, not a failed or inactive worker',async()=>{
 const f=fixture({tracker_positions:{data:null}}),res=response();await f.handler(request(),res);
 const v=res.json.mock.calls[0][0];expect(v.communication.state).toBe('observed');expect(v.persistence.state).toBe('no_evidence');expect(JSON.stringify(v)).not.toMatch(/offline|inactive|failed/);
});
it('stored GPS does not prove a running service, current communication or empty queue',async()=>{
 const f=fixture({tracker_runtime_sessions:{data:null}}),res=response();await f.handler(request(),res);
 const v=res.json.mock.calls[0][0];expect(v.persistence.state).toBe('observed');expect(v.communication.state).toBe('no_evidence');expect(v.service.state).toBe('unknown');expect(v.synchronization.pending).toBeNull();
});
it.each([null,{code:'42P01',message:'private SQL'}])('keeps missing versus unavailable evidence separate (%j)',async error=>{
 const f=fixture({tracker_runtime_sessions:error?{error}:{data:null}}),res=response();await f.handler(request(),res);
 expect(res.json.mock.calls[0][0].communication.state).toBe(error?'unavailable':'no_evidence');expect(JSON.stringify(res.json.mock.calls)).not.toContain('private SQL');
});
it.each(['org_id','tracker_user_id'])('rejects a mismatched communication %s rather than release it',async key=>{
 const f=fixture({tracker_runtime_sessions:{data:{org_id:org,tracker_user_id:subject,last_seen_at:at,[key]:actor}}}),res=response();await f.handler(request(),res);expect(res.status).toHaveBeenCalledWith(503);expect(res.json).toHaveBeenCalledWith({error:'tracker_health_unavailable'});
});
it.each(['org_id','user_id'])('rejects foreign persistence %s',async key=>{
 const f=fixture({tracker_positions:{data:{org_id:org,user_id:subject,recorded_at:at,created_at:at,[key]:actor}}}),res=response();await f.handler(request(),res);expect(res.status).toHaveBeenCalledWith(503);
});
it('does not upgrade default legacy health flags or GPS age into service evidence',async()=>{
 const f=fixture({tracker_positions:{data:{org_id:org,user_id:subject,recorded_at:'2020-01-01T00:00:00Z',created_at:null,service_running:true,status:'active',lat:99,lng:99}}}),res=response();await f.handler(request(),res);
 const v=res.json.mock.calls[0][0];expect(v.persistence.captured_at).toBe('2020-01-01T00:00:00Z');expect(v.service.state).toBe('unknown');expect(v.pipeline).toEqual({evaluation:'unknown',events:'unknown'});expect(v).not.toHaveProperty('lat');
});
it('invalid timestamps remain unavailable, without a fake absent position',async()=>{
 const f=fixture({tracker_positions:{data:{org_id:org,user_id:subject,recorded_at:'invalid',created_at:at}}}),res=response();await f.handler(request(),res);expect(res.json.mock.calls[0][0].persistence.state).toBe('unavailable');
});
it('revocation during the read drops all results',async()=>{
 const f=fixture();f.identify.mockResolvedValueOnce({manager:true,userId:actor}).mockResolvedValueOnce(null);const res=response();await f.handler(request(),res);expect(res.status).toHaveBeenCalledWith(403);expect(res.json).toHaveBeenCalledWith({error:'forbidden'});
});
it.each([false,true])('tracker can only query its own identity, runtime=%s',async runtime=>{
 const f=fixture();f.identify.mockResolvedValue({manager:false,userId:subject});const req=request();req.headers['x-health-user']=subject;if(runtime)req.headers['x-tracker-runtime']='1';
 let res=response();await f.handler(req,res);expect(res.status).toHaveBeenCalledWith(200);expect(f.identify.mock.calls[0][3]).toBe(runtime);
 f.db.from.mockClear();req.query.tracker_user_id=actor;res=response();await f.handler(req,res);expect(res.status).toHaveBeenCalledWith(403);expect(f.db.from).not.toHaveBeenCalled();
});
it('rejects a runtime manager and spoofed actor before querying health',async()=>{
 for(const mutate of [q=>q.headers['x-tracker-runtime']='1',q=>q.headers['x-health-user']=subject]){const f=fixture(),req=request(),res=response();mutate(req);await f.handler(req,res);expect(res.status).toHaveBeenCalledWith(403);expect(f.db.from).not.toHaveBeenCalled();}
});
it('never falls back after permission rejection',async()=>{
 const f=fixture({tracker_positions:{error:{code:'42501',message:'SECRET SQL'}}}),res=response();await f.handler(request(),res);expect(res.status).toHaveBeenCalledWith(403);expect(res.json).toHaveBeenCalledWith({error:'forbidden'});expect(f.tables).toHaveLength(2);
});
it.each(['method','token','uuid','body','extra'])('rejects invalid %s before database reads',async kind=>{
 const f=fixture(),req=request(),res=response();
 if(kind==='method')req.method='POST';if(kind==='token')delete req.headers.authorization;if(kind==='uuid')req.query.tracker_user_id='bad';if(kind==='body')req.body={lat:1};if(kind==='extra')req.query.actor=actor;
 await f.handler(req,res);expect(res.status.mock.calls[0][0]).toBeGreaterThanOrEqual(400);expect(f.db.from).not.toHaveBeenCalled();expect(f.identify).not.toHaveBeenCalled();
});
it('is disabled outside exact Preview configuration',async()=>{
 const makeDb=vi.fn(),res=response();await createTrackingHealthHandler({makeDb,preview:()=>false})(request(),res);expect(res.status).toHaveBeenCalledWith(404);expect(makeDb).not.toHaveBeenCalled();
});
it('normalizes unexpected asynchronous dependency failures',async()=>{
 const f=fixture(),res=response();f.identify.mockRejectedValue(Error('coords=secret; SQL stack'));await f.handler(request(),res);expect(res.json).toHaveBeenCalledWith({error:'tracker_health_unavailable'});
});
it('response contract rejects extra coordinates, invented service/queue confirmation and actor mismatch',async()=>{
 const f=fixture(),res=response();await f.handler(request(),res);const v=res.json.mock.calls[0][0];
 for(const corrupted of [{...v,lat:1},{...v,actor_id:subject},{...v,service:{state:'running'}},{...v,synchronization:{state:'complete',pending:0}},{...v,communication:{...v.communication,token:'private'}}]) expect(()=>trackerHealthResponse(corrupted,org,actor,subject)).toThrow();
 expect(()=>trackerHealthQuery({org_id:org,tracker_user_id:subject,lat:0})).toThrow();
});

it.each(['1','2026-12-31T00:00:00','2026-02-30T00:00:00Z'])('rejects ambiguous or invalid historical date %s',async recorded_at=>{
 const f=fixture({tracker_positions:{data:{org_id:org,user_id:subject,recorded_at,created_at:at}}}),res=response();await f.handler(request(),res);expect(res.json.mock.calls[0][0].persistence.state).toBe('unavailable');
});
