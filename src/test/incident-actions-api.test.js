import {beforeEach,expect,it,vi} from 'vitest';
import fs from 'node:fs';
import {createIncidentActionsHandler} from '../../server/incident-actions/index.js';
import {correctiveActionCommand,correctiveActionRead,validateCorrectiveActionResponse} from '../../lib/incident-actions.js';
const org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001',id='30000000-0000-4000-8000-000000000001',incident='40000000-0000-4000-8000-000000000001',op='50000000-0000-4000-8000-000000000001';
const stamp='2026-11-30T10:00:00.123456+00:00';
const data={id,incident_id:incident,expected_version:0,expected_incident_version:1,title:' Repair tire ',description:'Fleet action',status:'pending',responsible_id:null,due_at:null,due_timezone:null,resolution_note:'',reason:' Inspection '};
const row=(extra={})=>({id,org_id:org,incident_id:incident,title:'Repair tire',description:'Fleet action',status:'pending',responsible_id:null,responsible_snapshot:null,due_at:null,due_timezone:null,resolution_note:'',finished_at:null,version:1,created_by:user,updated_by:user,created_at:stamp,updated_at:stamp,...extra});
const page=(items=[row()])=>({incident_id:incident,items,has_more:false,next_id:null});
const req=(method='GET')=>({method,headers:{authorization:'Bearer verified','content-type':'application/json'},query:{org_id:org,incident_id:incident},body:method==='POST'?{org_id:org,operation_id:op,action:'save',data:{...data}}:undefined});
const res=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
let db,identify,handler;
beforeEach(()=>{db={rpc:vi.fn().mockResolvedValue({data:page()})};identify=vi.fn().mockResolvedValue({userId:user,manager:true});handler=createIncidentActionsHandler({makeDb:()=>db,identify,preview:()=>true});});
it('routes through existing function and remains unavailable outside Preview',async()=>{
 expect(JSON.parse(fs.readFileSync('vercel.json')).routes.find(r=>r.src==='/api/incident-actions').dest).toBe('/api/auth?route=incident-actions');
 expect(fs.readFileSync('api/auth/index.js','utf8')).toContain('../../server/incident-actions/index.js');
 const makeDb=vi.fn(),r=res();await createIncidentActionsHandler({makeDb,preview:()=>false})(req(),r);expect(r.status).toHaveBeenCalledWith(404);expect(makeDb).not.toHaveBeenCalled();
});
it('uses verified identity for list and no-store envelope',async()=>{
 const r=res();await handler(req(),r);expect(db.rpc).toHaveBeenCalledWith('read_incident_corrective_actions',{p_org:org,p_actor:user,p_incident:incident,p_after:null});
 expect(r.setHeader).toHaveBeenCalledWith('Cache-Control','no-store, private');expect(r.json).toHaveBeenCalledWith({...page(),schema_version:1,kind:'incident_corrective_actions',org_id:org,user_id:user});
});
it('saves normalized command once with the original operation id',async()=>{
 db.rpc.mockResolvedValue({data:{ok:true,operation_id:op,incident_version:1,action:row()}});const r=res();await handler(req('POST'),r);
 expect(db.rpc).toHaveBeenCalledWith('save_incident_corrective_action',{p_org:org,p_actor:user,p_operation:op,p_data:{...data,title:'Repair tire',reason:'Inspection'}});expect(r.status).toHaveBeenCalledWith(200);expect(db.rpc).toHaveBeenCalledTimes(1);
});
it.each([false,true])('denies trackers and runtime before RPC runtime=%s',async runtime=>{
 identify.mockResolvedValue({userId:user,manager:false});const q=req();if(runtime)q.headers['x-tracker-runtime']='1';const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();
});
it.each([null,{userId:'bad',manager:true},{userId:user,manager:false}])('fails closed identity %j',async actor=>{identify.mockResolvedValue(actor);const r=res();await handler(req(),r);expect(r.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();});
it('rejects changed expected user',async()=>{const q=req();q.headers['x-incident-actions-user']=id;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();});
it.each(['actor','p_actor','user_id','snapshot','created_by','updated_by','created_at','finished_at','version','org_id'])('rejects forged command %s',async key=>{
 const q=req('POST');q.body.data[key]=user;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();
});
it.each(['actor','user_id','manager'])('rejects forged envelope %s',async key=>{const q=req('POST');q.body[key]=user;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);});
it.each([['title',' '],['title','x'.repeat(201)],['description','x'.repeat(4001)],['status','resolved'],['status','completed'],['expected_version',-1],['expected_version','0'],['expected_version',0.5],['expected_incident_version',0],['responsible_id',''],['due_at','infinity'],['due_at','2026-02-30T12:00:00Z'],['due_at','2026-12-01T12:00:00-05:00'],['due_timezone','America/Guayaquil'],['id','bad'],['incident_id',null]])('rejects invalid %s=%j',async(key,value)=>{
 const q=req('POST');q.body.data[key]=value;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();
});
it.each(['reason','resolution_note','due_at','due_timezone','expected_version','responsible_id'])('requires explicit field %s',key=>{const d={...data};delete d[key];expect(()=>correctiveActionCommand(d)).toThrow();});
it('validates resolution, Unicode and deadlines',()=>{
 expect(()=>correctiveActionCommand({...data,expected_version:1,status:'completed'})).toThrow('resolution_required');
 expect(correctiveActionCommand({...data,expected_version:1,status:'completed',resolution_note:'Fixed'}).status).toBe('completed');
 expect(correctiveActionCommand({...data,title:'🚚'.repeat(200),due_at:stamp,due_timezone:'America/Guayaquil'}).title).toHaveLength(400);
 expect(()=>correctiveActionCommand({...data,due_at:stamp,due_timezone:'Bad/Zone'})).toThrow();
 expect(()=>correctiveActionCommand({...data,description:'a\0b'})).toThrow();
});
it.each([{mode:'detail'},{mode:'list',id},{mode:'detail',id,after:id},{before_version:'1'},{mode:'detail',id,before_version:'0'},{mode:['list']},{after:['x']},{mode:'responsibles',incident_id:incident},{offset:'10'}])('rejects ambiguous query %j',extra=>{expect(()=>correctiveActionRead({incident_id:incident,...extra})).toThrow();});
it('preserves bounded detail and directory cursors',async()=>{
 const q=req();q.query={org_id:org,mode:'detail',incident_id:incident,id,before_version:'2'};db.rpc.mockResolvedValue({data:{state:row(),events:[],has_more:false,next_version:null}});const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(200);expect(db.rpc).toHaveBeenCalledWith('read_incident_corrective_action',{p_org:org,p_actor:user,p_incident:incident,p_id:id,p_before_version:2});
 q.query={org_id:org,mode:'responsibles'};db.rpc.mockResolvedValue({data:{items:[],has_more:false,next_id:null}});await handler(q,res());expect(db.rpc).toHaveBeenLastCalledWith('list_incident_responsibles',{p_org:org,p_actor:user,p_after:null});
});
it.each([[q=>q.method='DELETE',405],[q=>delete q.headers.authorization,401],[q=>q.headers.authorization=['Bearer verified'],401],[q=>q.body='{',400],[q=>q.body='x'.repeat(65537),413],[q=>q.headers['content-type']='text/plain',415],[q=>q.body.org_id='bad',400],[q=>q.body.operation_id=null,400],[q=>q.body.action='delete',400]])('rejects invalid transport',async(change,status)=>{const q=req('POST');change(q);const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(status);expect(db.rpc).not.toHaveBeenCalled();});
it.each([['PT409','operation_conflict',409,'operation_conflict'],['PT409','action_version_conflict',409,'action_version_conflict'],['42501','forbidden',403,'forbidden'],['22023','resolution_required',422,'resolution_required'],['22023','incident_closed',422,'incident_closed'],['PGRST202','secret name',503,'actions_not_ready'],['55P03','internal lock',503,'retry_later'],['40001','internal serialization',503,'retry_later'],['XX000','secret SQL',500,'request_failed'],['23514','internal constraint',422,'request_failed']])('maps %s/%s safely',async(code,message,status,error)=>{db.rpc.mockResolvedValue({error:{code,message}});const r=res();await handler(req(),r);expect(r.status).toHaveBeenCalledWith(status);expect(r.json).toHaveBeenCalledWith({error});});
it('does not retry timeouts or regenerate operation identities',async()=>{const abortSignal=vi.fn().mockRejectedValue({name:'TimeoutError'});db.rpc.mockReturnValue({abortSignal});const r=res();await handler(req('POST'),r);expect(abortSignal).toHaveBeenCalledWith(expect.any(AbortSignal));expect(db.rpc).toHaveBeenCalledTimes(1);expect(r.json).toHaveBeenCalledWith({error:'retry_later'});});
it.each([null,[],{},page([row({org_id:user})]),page([row({incident_id:id})]),page([row({responsible_snapshot:{}})]),{...page(),has_more:true},page([row(),row()])])('rejects malformed/scoped response %j',async value=>{db.rpc.mockResolvedValue({data:value});const r=res();await handler(req(),r);expect(r.status).toHaveBeenCalledWith(503);expect(r.json).toHaveBeenCalledWith({error:'invalid_action_response'});});
it('bounds response size',async()=>{db.rpc.mockResolvedValue({data:{padding:'x'.repeat(1000001)}});const r=res();await handler(req(),r);expect(r.status).toHaveBeenCalledWith(413);});
it('validates audit identity and matching revisions',()=>{
 const e={org_id:org,incident_id:incident,action_id:id,version:1,operation_id:op,actor_id:user,before_state:{},after_state:row(),reason:'Created',received_at:stamp};
 const v={state:row(),events:[e],has_more:false,next_version:null},context={org,incident,id,mode:'detail'};
 expect(()=>validateCorrectiveActionResponse(v,context)).not.toThrow();
 for(const extra of [{org_id:user},{action_id:op},{version:2},{after_state:row({version:2})},{received_at:'infinity'}])expect(()=>validateCorrectiveActionResponse({...v,events:[{...e,...extra}]},context)).toThrow('invalid_action_response');
});
it('canonicalizes UUID input without changing the operation payload fields',()=>{
 const capital='ABCDEFAB-1234-4234-8234-ABCDEFABCDEF';
 expect(correctiveActionCommand({...data,id:capital,responsible_id:capital}).id).toBe(capital.toLowerCase());
 expect(correctiveActionRead({incident_id:capital,after:capital}).params).toEqual({p_incident:capital.toLowerCase(),p_after:capital.toLowerCase()});
});
it.each([{version:2},{incident_id:id},{org_id:user}])('rejects incorrect save result %j',async extra=>{
 db.rpc.mockResolvedValue({data:{ok:true,operation_id:op,incident_version:1,action:row(extra)}});const r=res();await handler(req('POST'),r);expect(r.status).toHaveBeenCalledWith(503);
});
