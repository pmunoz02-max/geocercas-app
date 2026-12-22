import {describe,it,expect,vi} from 'vitest';
import {createAuthRouter} from '../../api/auth/index.js';
import {createOperationsHandler} from '../../server/operations/index.js';
import {createFormsHandler} from '../../server/forms/index.js';
const org='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
const actor={userId:'49715346-0f7b-4f81-9286-c27000263c0b',manager:true};
const req=(route='operations')=>({method:'GET',query:{route,org_id:org},headers:{authorization:'Bearer synthetic'}});
const response=()=>({headers:{},setHeader:vi.fn(function(k,v){this.headers[k]=v;}),status:vi.fn(function(s){this.statusCode=s;return this;}),json:vi.fn(function(b){this.body=b;this.headersSent=true;return this;})});
const secret=Object.assign(new Error('SQL SECRET synthetic credential'),{detail:'private SQL',stack:'private stack',code:'XX000'});
const safe={ok:false,error:'AUTH_INDEX_EXCEPTION'};
describe('FIX-02G.4C.5C.1 outer boundary',()=>{
 for(const route of ['operations','forms']){
  for(const asyncFailure of [false,true])it(`${route}: catches ${asyncFailure?'async':'sync'} failures without diagnostics`,async()=>{
   const fn=asyncFailure?async()=>{await Promise.resolve();throw secret;}:()=>{throw secret;};
   const res=response();await createAuthRouter(async()=>fn)(req(route),res);
   expect(res.statusCode).toBe(500);expect(res.body).toEqual(safe);expect(res.json).toHaveBeenCalledTimes(1);
  });
 }
 it('redacts loader failures',async()=>{const res=response();await createAuthRouter(async()=>{throw secret;})(req(),res);expect(res.body).toEqual(safe);});
 it.each([null,undefined,'private SQL',42,{message:'secret',detail:'SQL'}])('does not inspect thrown value %j',async(value)=>{
  const res=response();await createAuthRouter(async()=>()=>{throw value;})(req(),res);expect(res.body).toEqual(safe);
 });
 it('does not invoke diagnostic getters',async()=>{const res=response();const value={get message(){throw Error('must not read');}};await createAuthRouter(async()=>()=>{throw value;})(req(),res);expect(res.body).toEqual(safe);});
 it('awaits rejection from a thenable',async()=>{const res=response();await createAuthRouter(async()=>()=>({then(_resolve,reject){reject(secret);}}))(req(),res);expect(res.body).toEqual(safe);});
 it.each(['headersSent','writableEnded','finished','destroyed'])('does not write after %s',async(flag)=>{
  const res=response();await createAuthRouter(async()=>async()=>{res[flag]=true;throw secret;})(req(),res);expect(res.status).not.toHaveBeenCalled();expect(res.json).not.toHaveBeenCalled();
 });
 it('does not send twice after success then rejection',async()=>{const res=response();await createAuthRouter(async()=>async(_req,r)=>{r.status(202).json({accepted:true});await Promise.resolve();throw secret;})(req(),res);expect(res.statusCode).toBe(202);expect(res.body).toEqual({accepted:true});expect(res.json).toHaveBeenCalledTimes(1);});
 it('preserves asynchronous return and response contracts',async()=>{const res=response();const value=await createAuthRouter(async()=>async(_req,r)=>{await Promise.resolve();r.setHeader('X-Test','kept');r.status(201).json({id:'original'});return 'result';})(req(),res);expect(value).toBe('result');expect(res.statusCode).toBe(201);expect(res.headers['X-Test']).toBe('kept');expect(res.body).toEqual({id:'original'});});
 it('preserves route-not-found and avoids loading',async()=>{const load=vi.fn();const res=response();await createAuthRouter(load)(req('unknown'),res);expect(res.statusCode).toBe(404);expect(res.body).toMatchObject({ok:false,error:'AUTH_ROUTE_NOT_FOUND',got:'unknown'});expect(res.body.expected).toContain('forms');expect(load).not.toHaveBeenCalled();});
 it('preserves missing-handler contract',async()=>{const res=response();await createAuthRouter(async()=>null)(req(),res);expect(res.statusCode).toBe(500);expect(res.body).toEqual({ok:false,error:'AUTH_HANDLER_LOAD_FAILED',route:'operations'});});
});
describe.each([['operations',createOperationsHandler],['forms',createFormsHandler]])('%s real consumer through router', (route,factory)=>{
 const run=async({error=null,data={items:[]},identify=async()=>actor,method='GET',headers={authorization:'Bearer synthetic'}}={})=>{
  const rpc=vi.fn(async()=>({data,error}));const consumer=factory({makeDb:()=>({rpc}),identify,preview:()=>true,stage2c:true});
  const request={...req(route),method,headers};const res=response();await createAuthRouter(async()=>consumer)(request,res);return res;
 };
 it('preserves success and cache header',async()=>{const res=await run();expect(res.statusCode).toBe(200);expect(res.body).toEqual({items:[]});expect(res.headers['Cache-Control']).toBe('no-store');});
 it.each([['42501',403,'request_failed'],['57014',503,'retry_later'],['XX000',500,'request_failed'],['22007',422,'request_failed']])('preserves safe database error %s',async(code,status,error)=>{const res=await run({error:{...secret,code,message:'private SQL'}});expect(res.statusCode).toBe(status);expect(res.body).toEqual({error});expect(res.json).toHaveBeenCalledTimes(1);});
 it('preserves forbidden',async()=>{const res=await run({identify:async()=>null});expect(res.statusCode).toBe(403);expect(res.body).toEqual({error:'forbidden'});});
 it('preserves authentication required',async()=>{const res=await run({headers:{}});expect(res.statusCode).toBe(401);expect(res.body).toEqual({error:'authentication_required'});});
 it('preserves method not allowed',async()=>{const res=await run({method:'DELETE'});expect(res.statusCode).toBe(405);expect(res.body).toEqual({error:'method_not_allowed'});});
 it('catches failures before consumer try block',async()=>{const consumer=factory({preview:()=>{throw secret;},makeDb:vi.fn()});const res=response();await createAuthRouter(async()=>consumer)(req(route),res);expect(res.statusCode).toBe(500);expect(res.body).toEqual(safe);});
});
