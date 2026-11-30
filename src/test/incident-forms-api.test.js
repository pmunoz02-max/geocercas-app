import {beforeEach,expect,it,vi} from 'vitest';
import fs from 'node:fs';
import {createIncidentFormsHandler} from '../../server/incident-forms/index.js';
import {incidentFormCommand,incidentFormRead,validateIncidentFormResponse} from '../../lib/incident-forms.js';
const org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001',id='30000000-0000-4000-8000-000000000001',cat='40000000-0000-4000-8000-000000000001',op='50000000-0000-4000-8000-000000000001';
const stamp='2026-11-30T10:00:00.123456+00:00';
const data={id,category_id:cat,subcategory_id:null,form_id:cat,form_version_id:cat,schema_hash:'a'.repeat(64),expected_revision:0,active:true,reason:' Pilot '};
const row=(extra={})=>({id,org_id:org,category_id:cat,subcategory_id:null,form_id:cat,form_version_id:cat,schema_hash:'a'.repeat(64),active:true,revision:1,created_by:user,created_at:stamp,updated_at:stamp,...extra});
const page=(items=[row()])=>({items,has_more:false,next_id:null});
const req=(method='GET')=>({method,headers:{authorization:'Bearer verified','content-type':'application/json'},query:{org_id:org},body:method==='POST'?{org_id:org,operation_id:op,action:'save',data:{...data}}:undefined});
const res=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
let db,identify,handler;
beforeEach(()=>{db={rpc:vi.fn().mockResolvedValue({data:page()})};identify=vi.fn().mockResolvedValue({userId:user,manager:true});handler=createIncidentFormsHandler({makeDb:()=>db,identify,preview:()=>true});});
it('uses existing function router and Preview-only gate',async()=>{
 expect(JSON.parse(fs.readFileSync('vercel.json')).routes.find(r=>r.src==='/api/incident-forms').dest).toBe('/api/auth?route=incident-forms');
 expect(fs.readFileSync('api/auth/index.js','utf8')).toContain('../../server/incident-forms/index.js');
 const makeDb=vi.fn(),r=res();await createIncidentFormsHandler({makeDb,preview:()=>false})(req(),r);expect(r.status).toHaveBeenCalledWith(404);expect(makeDb).not.toHaveBeenCalled();
});
it('uses verified manager identity and no-store envelope',async()=>{
 const r=res();await handler(req(),r);expect(db.rpc).toHaveBeenCalledWith('read_incident_form_bindings',{p_org:org,p_actor:user,p_mode:'list',p_id:null,p_after:null,p_before_revision:null});
 expect(r.setHeader).toHaveBeenCalledWith('Cache-Control','no-store, private');expect(r.json).toHaveBeenCalledWith({...page(),schema_version:1,kind:'incident_form_bindings',org_id:org,user_id:user});
});
it('preserves operation UUID and expected revision in one call',async()=>{
 db.rpc.mockResolvedValue({data:{ok:true,operation_id:op,binding:row()}});const r=res();await handler(req('POST'),r);
 expect(db.rpc).toHaveBeenCalledWith('save_incident_form_binding',{p_org:org,p_actor:user,p_operation:op,p_data:{...data,reason:'Pilot'}});expect(r.status).toHaveBeenCalledWith(200);expect(db.rpc).toHaveBeenCalledTimes(1);
});
it.each([null,{userId:'bad',manager:true},{userId:user,manager:false}])('denies invalid/nonmanager actor %j',async actor=>{identify.mockResolvedValue(actor);const r=res();await handler(req(),r);expect(r.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();});
it.each(['1','0','',true])('rejects runtime header %j before identity',async runtime=>{const q=req();q.headers['x-tracker-runtime']=runtime;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(identify).not.toHaveBeenCalled();});
it('denies changed expected user',async()=>{const q=req();q.headers['x-incident-forms-user']=id;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();});
it.each(['actor','user_id','snapshot','created_by','updated_at','revision','org_id'])('rejects forged command field %s',async key=>{const q=req('POST');q.body.data[key]=user;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();});
it.each(['actor','user_id','manager'])('rejects forged envelope %s',async key=>{const q=req('POST');q.body[key]=user;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();});
it.each([['id','bad'],['category_id',null],['subcategory_id',''],['form_id',[]],['form_version_id','bad'],['schema_hash','A'.repeat(64)],['schema_hash','a'.repeat(63)],['expected_revision',-1],['expected_revision',1.5],['expected_revision','0'],['expected_revision',1e15],['active','true'],['active',null],['reason',' '],['reason','x'.repeat(2001)],['reason','a\0b']])('rejects invalid %s=%j',async(key,value)=>{const q=req('POST');q.body.data[key]=value;const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();});
it.each(Object.keys(data))('requires explicit %s',key=>{const d={...data};delete d[key];expect(()=>incidentFormCommand(d)).toThrow();});
it('normalizes UUID case and Unicode reason length',()=>{
 expect(incidentFormCommand({...data,id:id.toUpperCase(),reason:' 😀 '.repeat(500)}).reason).toBe(' 😀 '.repeat(500).trim());
 expect(incidentFormRead({mode:'detail',id,before_revision:'2'}).params).toEqual({p_mode:'detail',p_id:id,p_after:null,p_before_revision:2});
});
it.each([{mode:'detail'},{mode:'list',id},{mode:'detail',id,after:id},{before_revision:'1'},{mode:'detail',id,before_revision:'0'},{mode:['list']},{after:['x']},{offset:'10'},{mode:'detail',id,before_revision:'1.2'},{mode:'detail',id,before_revision:2}])('rejects ambiguous query %j',q=>{expect(()=>incidentFormRead(q)).toThrow();});
it.each([[q=>q.method='DELETE',405],[q=>delete q.headers.authorization,401],[q=>q.headers.authorization=['Bearer verified'],401],[q=>q.body='{',400],[q=>q.body='x'.repeat(16385),413],[q=>q.headers['content-type']='text/plain',415],[q=>q.body.org_id='bad',400],[q=>q.body.operation_id=null,400],[q=>q.body.action='delete',400]])('rejects invalid transport',async(change,status)=>{const q=req('POST');change(q);const r=res();await handler(q,r);expect(r.status).toHaveBeenCalledWith(status);expect(db.rpc).not.toHaveBeenCalled();});
it.each([['PT409','operation_conflict',409,'operation_conflict'],['PT409','incident_form_revision_conflict',409,'incident_form_revision_conflict'],['42501','forbidden',403,'forbidden'],['42501','module_disabled',403,'module_disabled'],['22023','incident_form_not_accepting',422,'incident_form_not_accepting'],['PGRST202','secret function',503,'incident_forms_not_ready'],['42P01','secret table',503,'incident_forms_not_ready'],['55P03','internal lock',503,'retry_later'],['40001','serialization',503,'retry_later'],['XX000','secret SQL',500,'request_failed'],['23505','secret constraint',409,'request_failed']])('safe error %s/%s',async(code,message,status,error)=>{db.rpc.mockResolvedValue({error:{code,message}});const r=res();await handler(req(),r);expect(r.status).toHaveBeenCalledWith(status);expect(r.json).toHaveBeenCalledWith({error});});
it('keeps timeout retry explicit with original operation',async()=>{const abortSignal=vi.fn().mockRejectedValue({name:'TimeoutError'});db.rpc.mockReturnValue({abortSignal});const r=res();await handler(req('POST'),r);expect(abortSignal).toHaveBeenCalledWith(expect.any(AbortSignal));expect(db.rpc).toHaveBeenCalledTimes(1);expect(r.json).toHaveBeenCalledWith({error:'retry_later'});});
it.each([null,[],{},page([row({org_id:user})]),page([row({schema_hash:'bad'})]),page([row({revision:0})]),page([row({active:'true'})]),page([row({created_by:null})]),{...page(),has_more:true},page([row(),row()])])('fails closed on invalid response %j',async value=>{db.rpc.mockResolvedValue({data:value});const r=res();await handler(req(),r);expect(r.status).toHaveBeenCalledWith(503);expect(r.json).toHaveBeenCalledWith({error:'invalid_binding_response'});});
it.each([{revision:2},{category_id:id},{org_id:user},{active:false}])('rejects mismatched save response %j',async extra=>{db.rpc.mockResolvedValue({data:{ok:true,operation_id:op,binding:row(extra)}});const r=res();await handler(req('POST'),r);expect(r.status).toHaveBeenCalledWith(503);});
it('bounds responses',async()=>{db.rpc.mockResolvedValue({data:{padding:'x'.repeat(1000001)}});const r=res();await handler(req(),r);expect(r.status).toHaveBeenCalledWith(413);});
it('validates audit identity and revision cursor',()=>{
 const e={org_id:org,binding_id:id,revision:1,operation_id:op,actor_id:user,before_state:{},after_state:row(),reason:'Created',received_at:stamp};
 const v={state:row(),events:[e],has_more:false,next_revision:null},context={org,read:incidentFormRead({mode:'detail',id})};
 expect(()=>validateIncidentFormResponse(v,context)).not.toThrow();
 for(const extra of [{org_id:user},{binding_id:op},{revision:2},{after_state:row({revision:2})}])expect(()=>validateIncidentFormResponse({...v,events:[{...e,...extra}]},context)).toThrow();
});
