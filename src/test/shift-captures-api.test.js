import {it,expect,vi} from 'vitest';
import {createShiftCapturesHandler,captureResponse,captureError} from '../../server/shifts/captures.js';
const org='10000000-0000-4000-8000-000000000001',actor='20000000-0000-4000-8000-000000000001',plan='30000000-0000-4000-8000-000000000001',operation='40000000-0000-4000-8000-000000000001';
const data={shift_plan_id:plan,expected_plan_version:2,capture_kind:'check_in',declared_at:'2026-12-04T10:00:00.000Z',location_status:'unavailable',latitude:null,longitude:null,accuracy_m:null};
const capture={id:'50000000-0000-4000-8000-000000000001',org_id:org,shift_plan_id:plan,personal_id:'60000000-0000-4000-8000-000000000001',actor_id:actor,operation_id:operation,capture_kind:'check_in',declared_at:data.declared_at,received_at:'2026-12-04T17:00:00.000Z',plan_version:2,plan_time_zone:'America/Guayaquil',planned_start:'2026-12-04T10:00:00.000Z',planned_end:'2026-12-04T18:00:00.000Z',location_status:'unavailable',latitude:null,longitude:null,accuracy_m:null};
const receipt=()=>({schema_version:1,kind:'declared_shift_capture_only',org_id:org,actor_id:actor,capture:{...capture}});
const request=()=>({method:'POST',query:{route:'shift-captures'},headers:{authorization:'Bearer synthetic-token','content-type':'application/json','x-shifts-user':actor},body:{org_id:org,operation_id:operation,data:{...data}}});
const response=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
function setup({result=receipt(),identity={userId:actor,manager:false},error,preview=true}={}){
 const rpc=vi.fn(()=>({abortSignal:vi.fn(async()=>({data:result,error}))})),identify=vi.fn(async()=>identity);
 return {rpc,identify,handler:createShiftCapturesHandler({makeDb:()=>({rpc}),identify,preview:()=>preview})};
}
it('POST derives actor and passes no client authority to SQL',async()=>{const s=setup(),r=response();await s.handler(request(),r);expect(r.status).toHaveBeenCalledWith(200);expect(s.rpc).toHaveBeenCalledExactlyOnceWith('save_shift_capture',{p_org:org,p_actor:actor,p_runtime_hash:null,p_operation:operation,p_data:data});expect(r.setHeader).toHaveBeenCalledWith('Cache-Control','no-store, private');});
it('runtime header verifies identity and passes only SHA256',async()=>{const s=setup(),r=response(),q=request();q.headers['x-tracker-runtime']='1';await s.handler(q,r);expect(s.identify).toHaveBeenCalledWith(expect.anything(),'synthetic-token',org,true);const params=s.rpc.mock.calls[0][1];expect(params.p_runtime_hash).toMatch(/^[a-f0-9]{64}$/);expect(JSON.stringify(params)).not.toContain('synthetic-token');expect(r.status).toHaveBeenCalledWith(200);});
it('GET recovers receipt for server actor',async()=>{const s=setup(),r=response(),q=request();q.method='GET';q.query={org_id:org,operation_id:operation};delete q.body;await s.handler(q,r);expect(s.rpc).toHaveBeenCalledWith('read_shift_captures',{p_org:org,p_actor:actor,p_runtime_hash:null,p_shift:null,p_operation:operation});expect(r.status).toHaveBeenCalledWith(200);});
it('GET plan returns bounded declared captures only',async()=>{const result={schema_version:1,kind:'declared_shift_capture_only',org_id:org,actor_id:actor,shift_plan_id:plan,items:[capture]},s=setup({result}),r=response(),q=request();q.method='GET';q.query={org_id:org,shift_plan_id:plan};delete q.body;await s.handler(q,r);expect(r.status).toHaveBeenCalledWith(200);});
it.each([
 [q=>delete q.headers.authorization,401],
 [q=>q.method='DELETE',405],
 [q=>q.headers['x-tracker-runtime']='true',400],
 [q=>q.headers['x-shifts-user']=org,403],
 [q=>q.headers['content-type']='text/plain',415],
 [q=>q.body.actor_id=org,400],
 [q=>q.body.data.personal_id=org,400],
 [q=>q.body.data.expected_plan_version=0,400],
 [q=>q.query.extra='x',400],
 [q=>q.query.route='other',400],
 [q=>q.body='x'.repeat(8193),413],
 [q=>{q.method='GET';q.query={org_id:org,operation_id:operation};},400],
 [q=>{q.method='GET';delete q.body;q.query={org_id:org,operation_id:operation,shift_plan_id:plan};},400]
])('rejects envelope %#',async(change,status)=>{const s=setup(),r=response(),q=request();change(q);await s.handler(q,r);expect(r.status).toHaveBeenCalledWith(status);expect(s.rpc).not.toHaveBeenCalled();});
it('rejects Production before credentials',async()=>{const s=setup({preview:false}),r=response();await s.handler(request(),r);expect(r.status).toHaveBeenCalledWith(404);expect(s.identify).not.toHaveBeenCalled();});
it('rejects missing identity and manager runtime',async()=>{for(const identity of [null,{userId:actor,manager:true}]){const s=setup({identity}),r=response(),q=request();q.headers['x-tracker-runtime']='1';await s.handler(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(s.rpc).not.toHaveBeenCalled();}});
it.each([
 v=>v.org_id=actor,v=>v.capture.actor_id=org,v=>v.capture.payload_sha256='private',v=>v.capture.operation_id=org,v=>v.capture.plan_version=3,v=>v.capture.latitude=1,v=>v.extra=true,v=>v.capture.declared_at='invalid',v=>v.capture.capture_kind='check_out'
])('rejects corrupt RPC result %#',async mutate=>{const result=receipt();mutate(result);const s=setup({result}),r=response();await s.handler(request(),r);expect(r.status).toHaveBeenCalledWith(503);expect(r.json).toHaveBeenCalledWith({error:'invalid_response'});});
it.each([['PT409','operation_conflict',409],['42501','forbidden',403],['P0002','not_found',404],['22023','invalid_capture_time',422],['PGRST202','private detail',503],['57014','internal query',503]])('maps SQL %s safely',async(code,message,status)=>{const s=setup({error:{code,message}}),r=response();await s.handler(request(),r);expect(r.status).toHaveBeenCalledWith(status);expect(JSON.stringify(r.json.mock.calls)).not.toContain('internal query');expect(JSON.stringify(r.json.mock.calls)).not.toContain('private detail');});
it('unknown diagnostics remain private',()=>expect(captureError({code:'XX000',message:'secret'})).toEqual([500,'request_failed']));
it('bound collection rejects duplicate captures',()=>{const v={schema_version:1,kind:'declared_shift_capture_only',org_id:org,actor_id:actor,shift_plan_id:plan,items:[capture,capture]};expect(()=>captureResponse(v,org,actor,{shift:plan})).toThrow('invalid_response');});
it('GET own plans binds server actor and cursor',async()=>{const result={schema_version:1,kind:'own_shift_capture_plans',org_id:org,actor_id:actor,enabled:true,items:[],has_more:false,next_cursor:null},s=setup({result}),r=response(),q=request();q.method='GET';delete q.body;q.query={org_id:org,mode:'plans',cursor:plan};await s.handler(q,r);expect(r.status).toHaveBeenCalledWith(200);expect(s.rpc).toHaveBeenCalledWith('list_shift_capture_plans',{p_org:org,p_actor:actor,p_runtime_hash:null,p_cursor:plan});});
it('own plans rejects forged organization response',async()=>{const result={schema_version:1,kind:'own_shift_capture_plans',org_id:actor,actor_id:actor,enabled:true,items:[],has_more:false,next_cursor:null},s=setup({result}),r=response(),q=request();q.method='GET';delete q.body;q.query={org_id:org,mode:'plans'};await s.handler(q,r);expect(r.status).toHaveBeenCalledWith(503);});
