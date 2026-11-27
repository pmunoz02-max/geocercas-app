import {beforeEach,describe,it,expect,vi} from 'vitest';
import {createOperationsHandler,identifyOperationsActor,operationsPreview} from '../../server/operations/index.js';
const org='11111111-1111-4111-8111-111111111111',user='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333';
let db,identify,handler;
const response=()=>({setHeader:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn()});
const request=(extra={})=>({method:'GET',query:{org_id:org},headers:{authorization:'Bearer session'},...extra});
const post=(extra={})=>request({method:'POST',body:{org_id:org,operation_id:id,action:'save_order',data:{id}},...extra});
beforeEach(()=>{db={rpc:vi.fn().mockResolvedValue({data:{ok:true}})};identify=vi.fn().mockResolvedValue({userId:user,manager:true});handler=createOperationsHandler({makeDb:()=>db,identify,preview:()=>true});});
describe('operations API boundary',()=>{
 it.each(['production','development',undefined])('blocks environment %s before authentication',async env=>{
  const old={env:process.env.VERCEL_ENV,url:process.env.SUPABASE_URL};
  try{if(env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=env;process.env.SUPABASE_URL='https://mujwsfhkocsuuahlrssn.supabase.co';expect(operationsPreview()).toBe(false);}
  finally{if(old.env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old.env;if(old.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=old.url;}
 });
 it('requires the exact Preview project and allows only an optional trailing slash',()=>{
  const old={env:process.env.VERCEL_ENV,url:process.env.SUPABASE_URL};
  try{process.env.VERCEL_ENV='preview';process.env.SUPABASE_URL='https://mujwsfhkocsuuahlrssn.supabase.co/';expect(operationsPreview()).toBe(true);process.env.SUPABASE_URL='https://wpaixkvokdkudymgjoua.supabase.co';expect(operationsPreview()).toBe(false);}
  finally{if(old.env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old.env;if(old.url===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=old.url;}
 });
 it('does not construct a client outside Preview',async()=>{const makeDb=vi.fn(),res=response();await createOperationsHandler({makeDb,preview:()=>false})(request(),res);expect(res.status).toHaveBeenCalledWith(404);expect(makeDb).not.toHaveBeenCalled();});
 it('requires authentication and prevents unsupported methods',async()=>{for(const [req,status] of [[request({headers:{}}),401],[request({method:'DELETE'}),405]]){const res=response();await handler(req,res);expect(res.status).toHaveBeenCalledWith(status);}expect(db.rpc).not.toHaveBeenCalled();});
 it.each([null,[],{},'{','null','[]'])('rejects malformed POST %j',async body=>{const res=response();await handler(post({body}),res);expect(res.status).toHaveBeenCalledWith(400);expect(db.rpc).not.toHaveBeenCalled();});
 it('rejects injected actors rather than trusting body identities',async()=>{const res=response();await handler(post({body:{...post().body,user_id:id}}),res);expect(res.status).toHaveBeenCalledWith(400);expect(identify).not.toHaveBeenCalled();});
 it('passes server-verified identity and stable operation unchanged',async()=>{const req=post({body:JSON.stringify(post().body)});await handler(req,response());expect(db.rpc).toHaveBeenCalledWith('save_operations_core',{p_org:org,p_actor:user,p_operation:id,p_action:'save_order',p_data:{id}});});
 it('denies tracker and native writes before calling SQL',async()=>{for(const actor of [{userId:user,manager:false},{userId:user,manager:true}]){identify.mockResolvedValue(actor);const res=response();await handler(post({headers:{authorization:'Bearer session','x-tracker-runtime':'1'}}),res);expect(res.status).toHaveBeenCalledWith(403);}expect(db.rpc).not.toHaveBeenCalled();});
 it('allows tracker reads and passes runtime context',async()=>{identify.mockResolvedValue({userId:user,manager:false});await handler(request({headers:{authorization:'Bearer runtime','x-tracker-runtime':'1'}}),response());expect(db.rpc).toHaveBeenCalledWith('read_operations_core',expect.objectContaining({p_actor:user,p_runtime:true,p_mode:'orders'}));});
 it.each(['units','events'])('denies tracker access to %s',async mode=>{identify.mockResolvedValue({userId:user,manager:false});const res=response();await handler(request({query:{org_id:org,mode,...(mode==='events'?{id}:{})}}),res);expect(res.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();});
 it('denies an invalid identity or changed expected user',async()=>{identify.mockResolvedValue(null);const first=response();await handler(request(),first);expect(first.status).toHaveBeenCalledWith(403);identify.mockResolvedValue({userId:user,manager:true});const second=response();await handler(request({headers:{authorization:'Bearer session','x-operations-user':id}}),second);expect(second.status).toHaveBeenCalledWith(403);expect(db.rpc).not.toHaveBeenCalled();});
 it.each([{mode:'sql'},{mode:'order'},{mode:'order',id,cursor:id},{mode:'units',id},{cursor:'not-uuid'},{limit:'99999'},{org_id:[org]}])('rejects invalid query %j',async query=>{const res=response();await handler(request({query:{org_id:org,...query}}),res);expect(res.status.mock.calls[0][0]).toBe(400);expect(db.rpc).not.toHaveBeenCalled();});
 it('passes valid UUID cursor and never fetches a global table',async()=>{await handler(request({query:{org_id:org,mode:'events',id,cursor:id}}),response());expect(db.rpc).toHaveBeenCalledWith('read_operations_core',expect.objectContaining({p_id:id,p_cursor:id,p_mode:'events'}));});
 it('rejects non-JSON and oversized bodies before authentication',async()=>{for(const [req,status] of [[post({headers:{'content-type':'text/plain'}}),415],[post({body:{...post().body,data:{notes:'x'.repeat(66000)}}}),413]]){const res=response();await handler(req,res);expect(res.status).toHaveBeenCalledWith(status);}expect(identify).not.toHaveBeenCalled();});
 it.each(['42883','42P01','PGRST202','PGRST205'])('fails closed when schema is not installed (%s)',async code=>{db.rpc.mockResolvedValue({error:{code,message:'private details'}});const res=response();await handler(request(),res);expect(res.status).toHaveBeenCalledWith(503);expect(res.json).toHaveBeenCalledWith({error:'operations_not_ready'});});
 it.each(['55P03','57014','40P01'])('makes transient SQL %s safely retryable',async code=>{db.rpc.mockResolvedValue({error:{code,message:'private'}});const req=post(),res=response();await handler(req,res);expect(res.status).toHaveBeenCalledWith(503);expect(res.json).toHaveBeenCalledWith({error:'retry_later'});expect(db.rpc.mock.calls[0][1].p_operation).toBe(id);});
 it.each([['42501','forbidden',403],['PT409','version_conflict',409],['PT409','operation_conflict',409],['40001','version_conflict',409],['40001','operation_conflict',409],['P0002','not_found',404],['23503','internal constraint name',422],['XX000','private stack',500]])('sanitizes SQL %s',async(code,message,status)=>{db.rpc.mockResolvedValue({error:{code,message,details:'private'}});const res=response();await handler(post(),res);expect(res.status).toHaveBeenCalledWith(status);expect(JSON.stringify(res.json.mock.calls)).not.toContain('private');});
 it('does not acknowledge empty RPC responses',async()=>{db.rpc.mockResolvedValue({data:null});const res=response();await handler(post(),res);expect(res.status).toHaveBeenCalledWith(503);});
});
describe('real identity adapter',()=>{
 function identityDb({runtime=false,role='admin',active=true,compatRole=role,expired=false}={}){
  const filters=[];
  const db={auth:{getUser:vi.fn().mockResolvedValue({data:{user:{id:user}}})},from:vi.fn(table=>{
   const q={select:()=>q,eq:(...args)=>{filters.push([table,...args]);return q;},is:()=>q,maybeSingle:async()=>({data:table==='tracker_runtime_sessions'?{org_id:org,tracker_user_id:user,expires_at:expired?'2000-01-01':new Date(Date.now()+60000).toISOString(),revoked_at:null}:table==='memberships'?{role:compatRole}:{role,is_active:active}})};return q;
  })};return {db,filters,runtime};
 }
 it('uses org_members and rejects inactive canonical membership',async()=>{const {db,filters}=identityDb({active:false});expect(await identifyOperationsActor(db,'token',org,false)).toBeNull();expect(filters).toContainEqual(['org_members','org_id',org]);expect(filters).toContainEqual(['org_members','user_id',user]);});
 it('does not inherit an old compatibility administrator role',async()=>{const {db}=identityDb({role:'tracker',compatRole:'owner'});expect(await identifyOperationsActor(db,'token',org,false)).toEqual({userId:user,manager:false});});
 it('rejects runtime owner privilege and expired runtime',async()=>{for(const options of [{role:'owner',compatRole:'tracker'},{role:'tracker',expired:true}]){const {db}=identityDb(options);expect(await identifyOperationsActor(db,'runtime',org,true)).toBeNull();}});
 it('accepts a valid runtime tracker',async()=>{const {db}=identityDb({role:'tracker'});expect(await identifyOperationsActor(db,'runtime',org,true)).toEqual({userId:user,manager:false});});
});
