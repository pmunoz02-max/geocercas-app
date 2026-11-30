import {beforeEach,expect,it,vi} from 'vitest';
import fs from 'node:fs';
import {createIncidentTriageHandler,triageError} from '../../server/incident-triage/index.js';
import {triageCommand,triageRead} from '../../lib/incident-triage.js';
import {operationsPreview} from '../../server/operations/index.js';
import {reportRow,reportPage,reportOrg,reportUser} from './helpers/incidentManagementReport';
const org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001',id='30000000-0000-4000-8000-000000000001',operation='40000000-0000-4000-8000-000000000001';
const data={id,expected_version:0,expected_incident_version:1,priority:'high',responsible_id:null,reason:' Operational review '};
const req=(method='GET')=>({method,headers:{authorization:'Bearer verified','content-type':'application/json'},query:{org_id:org,id},body:method==='POST'?{org_id:org,operation_id:operation,action:'set',data:{...data}}:undefined});
const res=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
let db,identify,handler;
beforeEach(()=>{db={rpc:vi.fn().mockResolvedValue({data:{state:{version:0},events:[],has_more:false}})};identify=vi.fn().mockResolvedValue({userId:user,manager:true});handler=createIncidentTriageHandler({makeDb:()=>db,identify,preview:()=>true});});
it('reuses the Vercel function without adding another function or enabling Production',async()=>{
 expect(JSON.parse(fs.readFileSync('vercel.json')).routes.find(r=>r.src==='/api/incident-triage').dest).toBe('/api/auth?route=incident-triage');
 expect(fs.readFileSync('api/auth/index.js','utf8')).toContain('../../server/incident-triage/index.js');
 const makeDb=vi.fn(),r=res();await createIncidentTriageHandler({makeDb,preview:()=>false})(req('POST'),r);
 expect(r.status).toHaveBeenCalledWith(404);expect(makeDb).not.toHaveBeenCalled();
});
it('pins the live feature gate to the Preview project and environment',()=>{
 const old={env:process.env.VERCEL_ENV,url:process.env.SUPABASE_URL};
 try{for(const [env,url,expected] of [['preview','https://mujwsfhkocsuuahlrssn.supabase.co',true],['production','https://mujwsfhkocsuuahlrssn.supabase.co',false],['preview','https://other.supabase.co',false]]){
 process.env.VERCEL_ENV=env;process.env.SUPABASE_URL=url;expect(operationsPreview()).toBe(expected);
 }}finally{if(old.env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old.env;if(old.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=old.url;}
});
it('sends the verified actor and unchanged operation and versions to one atomic RPC',async()=>{
 const r=res();await handler(req('POST'),r);expect(r.status).toHaveBeenCalledWith(200);
 expect(db.rpc).toHaveBeenCalledExactlyOnceWith('save_incident_triage',{p_org:org,p_actor:user,p_operation:operation,p_data:{...data,reason:'Operational review'}});
 expect(r.setHeader).toHaveBeenCalledWith('Cache-Control','no-store, private');
 expect(r.json.mock.calls[0][0]).toMatchObject({schema_version:1,kind:'incident_triage',org_id:org,user_id:user});
});
it('repeats the same command without generating a new operation or silently refreshing versions',async()=>{
 const q=req('POST');await handler(q,res());await handler(q,res());expect(db.rpc.mock.calls[0]).toEqual(db.rpc.mock.calls[1]);expect(db.rpc).toHaveBeenCalledTimes(2);
});
it('reads bounded detail and uses the exclusive audit version cursor',async()=>{
 const q=req();q.query.before_version='101';const r=res();await handler(q,r);
 expect(db.rpc).toHaveBeenCalledWith('read_incident_triage',{p_org:org,p_actor:user,p_id:id,p_before_version:101});
});
it('lists eligible staff with an exclusive UUID cursor for managers only',async()=>{
 const q=req();q.query={org_id:org,mode:'responsibles',after:id};await handler(q,res());
 expect(db.rpc).toHaveBeenCalledWith('list_incident_responsibles',{p_org:org,p_actor:user,p_after:id});
});
it.each([false,true])('allows authorized tracker detail reads, runtime=%s',async runtime=>{
 identify.mockResolvedValue({userId:user,manager:false});const q=req();if(runtime)q.headers['x-tracker-runtime']='1';const r=res();await handler(q,r);
 expect(r.status).toHaveBeenCalledWith(200);expect(identify).toHaveBeenCalledWith(db,'verified',org,runtime);
});
it.each([['POST',false,false],['POST',true,true],['responsibles',false,false],['responsibles',true,true]])('denies manager operations for %s manager=%s runtime=%s',async(mode,manager,runtime)=>{
 identify.mockResolvedValue({userId:user,manager});const q=req(mode==='POST'?'POST':'GET');if(mode==='responsibles')q.query={org_id:org,mode};if(runtime)q.headers['x-tracker-runtime']='1';const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();
});
it.each([null,{userId:'invalid',manager:true},{userId:id,manager:true}])('denies missing or changed verified identity %j',async actor=>{
 identify.mockResolvedValue(actor);const q=req();q.headers['x-incident-triage-user']=user;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();
});
it.each(['actor','p_actor','user_id','status','severity','version','responsible_snapshot','org_id'])('rejects forged command field %s before auth or database calls',async key=>{
 const q=req('POST');q.body.data[key]='forged';const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(identify).not.toHaveBeenCalled();expect(db.rpc).not.toHaveBeenCalled();
});
it.each(['actor','user_id','manager','p_actor'])('rejects forged envelope field %s',async key=>{
 const q=req('POST');q.body[key]='forged';const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();
});
it.each([['priority','critical'],['priority',null],['expected_version',-1],['expected_version','0'],['expected_version',0.5],['expected_version',Number.MAX_SAFE_INTEGER],['expected_incident_version',0],['responsible_id',''],['responsible_id',false],['id','not-uuid']])('rejects invalid %s=%j',async(key,value)=>{
 const q=req('POST');q.body.data[key]=value;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();
});
it('requires explicit responsible null and both expected versions; never infers defaults',()=>{
 for(const key of ['responsible_id','expected_version','expected_incident_version']){const value={...data};delete value[key];expect(()=>triageCommand(value)).toThrow('invalid_request');}
 expect(triageCommand({...data,priority:'unassigned'})).toMatchObject({responsible_id:null,priority:'unassigned',expected_version:0});
});
it('validates reasons by code point consistently with PostgreSQL and strips surrounding whitespace',()=>{
 expect(triageCommand({...data,reason:'🚚'.repeat(2000)}).reason).toHaveLength(4000);
 for(const reason of [' ',null,true,'a\0b','🚚'.repeat(2001)])expect(()=>triageCommand({...data,reason})).toThrow('reason_required');
});
it.each([{id:null},{id:[id]},{id,after:id},{id,before_version:'0'},{id,before_version:'1.0'},{id,before_version:['1']},{id,offset:'1'},{mode:'responsibles',id},{mode:'responsibles',before_version:'1'},{mode:'responsibles',after:['x']},{mode:['detail'],id},{mode:'unknown',id}])('rejects ambiguous or unbounded query %j',async query=>{
 const q=req();q.query={org_id:org,...query};const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();
});
it('requires detail ID and preserves an empty staff cursor',()=>{expect(()=>triageRead({org_id:org})).toThrow();expect(triageRead({org_id:org,mode:'responsibles'})).toEqual({mode:'responsibles',params:{p_after:null}});});
it.each([
 [q=>q.body='{',400],[q=>q.body='a'.repeat(16385),413],[q=>q.headers['content-type']='text/plain',415],
 [q=>delete q.headers['content-type'],415],[q=>delete q.headers.authorization,401],[q=>q.headers.authorization=['Bearer verified'],401],
 [q=>q.headers.authorization='Bearer x y',401],[q=>q.method='DELETE',405],[q=>q.body.org_id='foreign',400],
 [q=>q.body.operation_id=null,400],[q=>q.body.action='transition',400]
 ])('rejects malformed transport without an RPC',async(change,status)=>{const q=req('POST');change(q);const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(status);expect(db.rpc).not.toHaveBeenCalled();});
it.each([
 ['PT409','operation_conflict',409,'operation_conflict'],['PT409','incident_version_conflict',409,'incident_version_conflict'],
 ['PT409','triage_version_conflict',409,'triage_version_conflict'],['42501','incident_unavailable',403,'incident_unavailable'],
 ['42501','module_disabled',403,'module_disabled'],['22023','responsible_unavailable',422,'responsible_unavailable'],
 ['22023','incident_closed',422,'incident_closed'],['22023','triage_unchanged',422,'triage_unchanged'],
 ['PGRST202','internal RPC name',503,'triage_not_ready'],['40001','SQL detail',503,'retry_later'],
 ['55P03','SQL detail',503,'retry_later'],['XX000','secret detail',500,'request_failed'],['23514','internal table',422,'request_failed']
 ])('maps database %s/%s safely',async(code,message,status,error)=>{db.rpc.mockResolvedValue({error:{code,message}});const r=res();await handler(req('POST'),r);expect(r.status).toHaveBeenCalledWith(status);expect(r.json).toHaveBeenCalledWith({error});expect(db.rpc).toHaveBeenCalledTimes(1);});
it('bounds RPC execution and reports timeout without regenerating or retrying commands',async()=>{
 const abortSignal=vi.fn().mockRejectedValue({name:'TimeoutError'});db.rpc.mockReturnValue({abortSignal});const r=res();await handler(req('POST'),r);expect(abortSignal).toHaveBeenCalledWith(expect.any(AbortSignal));expect(r.status).toHaveBeenCalledWith(503);expect(r.json).toHaveBeenCalledWith({error:'retry_later'});expect(db.rpc).toHaveBeenCalledTimes(1);
});
it.each([null,[],false])('fails closed on unavailable RPC response %j',async value=>{db.rpc.mockResolvedValue({data:value});const r=res();await handler(req(),r);expect(r.status).toHaveBeenCalledWith(503);});
it('limits responses and protects identity envelope from returned data',async()=>{
 db.rpc.mockResolvedValueOnce({data:{user_id:id,org_id:id,schema_version:99,kind:'forged'}});const r=res();await handler(req(),r);expect(r.json.mock.calls[0][0]).toMatchObject({user_id:user,org_id:org,schema_version:1,kind:'incident_triage'});
 db.rpc.mockResolvedValue({data:{text:'x'.repeat(1000001)}});const large=res();await handler(req(),large);expect(large.status).toHaveBeenCalledWith(413);
});
it('does not expose authentication or unexpected exception details',async()=>{identify.mockRejectedValue(Error('private token detail'));const r=res();await handler(req(),r);expect(r.json).toHaveBeenCalledWith({error:'request_failed'});expect(triageError({name:'AbortError'})).toEqual({status:503,code:'retry_later'});});
it('uses one batch RPC and one organization-scoped author query for reports',async()=>{
 identify.mockResolvedValue({userId:reportUser,manager:true});const page=reportPage([reportRow(2),reportRow(1)]);db.rpc.mockResolvedValue({data:page});const calls=[];const people={select:vi.fn().mockReturnThis(),eq:vi.fn((...args)=>{calls.push(args);return people;}),in:vi.fn().mockReturnThis(),order:vi.fn().mockResolvedValue({data:[{user_id:reportUser,nombre:'Nombre',apellido:'Autor'}]})};db.from=vi.fn(()=>people);
 const q=req();q.query={org_id:reportOrg,mode:'report'};const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(200);expect(db.rpc).toHaveBeenCalledExactlyOnceWith('read_incident_management_report',{p_org:reportOrg,p_actor:reportUser,p_before:null,p_before_id:null});expect(db.from).toHaveBeenCalledExactlyOnceWith('personal');expect(calls).toContainEqual(['org_id',reportOrg]);expect(people.in).toHaveBeenCalledWith('user_id',[reportUser]);expect(r.json.mock.calls[0][0]).toMatchObject({kind:'incident_management_report',items:[{author_name:'Nombre Autor'},{author_name:'Nombre Autor'}]});
});
it.each([[false,false],[true,true]])('rejects report reads from tracker or runtime, manager=%s runtime=%s',async(manager,runtime)=>{
 identify.mockResolvedValue({userId:user,manager});const q=req();q.query={org_id:org,mode:'report'};if(runtime)q.headers['x-tracker-runtime']='1';const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();
});
it.each([{id},{after:id},{before:'2026-11-30T10:00:00Z'},{before_id:id},{before:'infinity',before_id:id},{before:['2026-11-30T10:00:00Z'],before_id:id},{before:'2026-11-30T10:00:00+05:00',before_id:id},{before_version:'1'},{limit:'1000'}])('rejects ambiguous report cursor %j',async extra=>{
 const q=req();q.query={org_id:org,mode:'report',...extra};const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();
});
it('preserves all microseconds of the report cursor',()=>{const before='2026-11-30T10:00:00.123456+00:00';expect(triageRead({org_id:org,mode:'report',before,before_id:id})).toEqual({mode:'report',params:{p_before:before,p_before_id:id}});});
it('does not query or expose author names if the batch response identity is wrong',async()=>{
 const page=reportPage([],false,{user_id:id});db.rpc.mockResolvedValue({data:page});db.from=vi.fn();const q=req();q.query={org_id:org,mode:'report'};const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(503);expect(r.json).toHaveBeenCalledWith({error:'invalid_report_response'});expect(db.from).not.toHaveBeenCalled();
});
