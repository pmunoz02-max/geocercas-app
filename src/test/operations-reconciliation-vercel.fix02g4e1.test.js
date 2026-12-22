// @vitest-environment node
import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {PassThrough,Readable} from 'node:stream';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createOperationsReconciliationHandler} from '../../server/operations/reconciliationApi.js';
import {previewEnv,identityDb,envelope,samples} from './historicalJsonFixture.js';
import {cases,fullResponse} from './reconciliationEndpointFixture.js';

// Execute the actual lazy-parser and stream-replay functions shipped with the
// installed Vercel Node runtime, without starting its dev server or copying it.
const runtime=readFileSync('node_modules/@vercel/node/dist/dev-server.mjs','utf8');
function section(start,end){const i=runtime.indexOf(start),j=runtime.indexOf(end,i);if(i<0||j<i)throw Error('Vercel helper layout changed');return runtime.slice(i,j);}
const helpers=runInNewContext(section('function getBodyParser(', 'function getQueryParser(')+section('function setLazyProp(', 'function createETag(')+section('function restoreBody(', 'async function readBody(')+';({getBodyParser,setLazyProp,restoreBody})',{
 PassThrough,Buffer,JSON,normalizeContentType:s=>s?.split(';')[0].trim().toLowerCase()||'text/plain',parseQS:()=>{throw Error('unexpected MIME');},ApiError:class extends Error{},
});
const request=cases.find(c=>c.request.action==='save_order').request;
const raw=JSON.stringify(request).replace('"target_quantity":10','"target_quantity":90071992547409.123456');
function response(){return {statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v;},end(text){this.text=text;this.writableEnded=true;}};}
function handler(output=JSON.stringify(fullResponse(request)).replace('"target_quantity":10','"target_quantity":90071992547409.123456'),db=identityDb()){
 const fetchImpl=vi.fn(async()=>new Response(output,{headers:{'content-type':'application/json'}}));
 const writes=vi.fn(()=>{throw Error('write forbidden');});db.rpc=writes;db.storage={from:writes};
 return {run:createOperationsReconciliationHandler({env:previewEnv,makeDb:()=>db,fetchImpl,readTimeoutMs:30}),fetchImpl,writes};
}
function replay(source=raw){
 const req=Readable.from([]);Object.assign(req,{method:'POST',url:'/api/operations-reconciliation',headers:{authorization:'Bearer synthetic','content-type':'application/json','content-length':String(Buffer.byteLength(source))},rawHeaders:[],query:{},complete:true});
 helpers.restoreBody(req,Buffer.from(source));
 const parser=vi.fn(helpers.getBodyParser(Buffer.from(source),'application/json'));
 helpers.setLazyProp(req,'body',parser);return {req,parser};
}

describe('4E.1 Vercel lazy body versus original replay stream',()=>{
 it('reproduces the original trigger and proves the original bytes are still available',async()=>{
  const {req}=replay();expect(typeof Object.getOwnPropertyDescriptor(req,'body').get).toBe('function');
  // This is what the old req.body guard did: it invoked JSON.parse and rounded.
  expect(typeof req.body).toBe('object');expect(req.body.data.target_quantity).toBe(90071992547409.12);
  const chunks=[];req.on('data',chunk=>chunks.push(chunk));await once(req,'end');
  expect(Buffer.concat(chunks).toString()).toBe(raw);expect(raw).toContain('90071992547409.123456');
 });
 it('never invokes the Vercel getter and forwards exact original data to the only reader RPC',async()=>{
  const {req,parser}=replay(),res=response(),h=handler();await h.run(req,res);
  expect(res.statusCode,res.text).toBe(200);expect(parser).not.toHaveBeenCalled();expect(h.fetchImpl).toHaveBeenCalledTimes(1);
  const [url,options]=h.fetchImpl.mock.calls[0];expect(url).toBe(previewEnv.SUPABASE_URL+'/rest/v1/rpc/read_operations_reconciliation');
  expect(options.body).toContain('90071992547409.123456');expect(h.writes).not.toHaveBeenCalled();
  expect(typeof Object.getOwnPropertyDescriptor(req,'body').get).toBe('function');
 });
 for(const sample of samples)it(`keeps family ${sample.family} raw data and numeric lexemes`,async()=>{
  const source=envelope(sample.action,sample.data),{req,parser}=replay(source),res=response(),q=cases.find(c=>c.request.action===sample.action).request,h=handler(JSON.stringify(fullResponse(q)));
  await h.run(req,res);expect(parser).not.toHaveBeenCalled();expect(h.fetchImpl).toHaveBeenCalledTimes(1);
  expect(h.fetchImpl.mock.calls[0][1].body).toContain('"p_data":'+sample.data);expect(h.writes).not.toHaveBeenCalled();
 });
 it('does not turn a duplicate key into last-write-wins JSON',async()=>{
  const {req,parser}=replay(raw.replace('"target_quantity":','"target_quantity":1,"target_quantity":')),res=response(),h=handler();
  await h.run(req,res);expect(res.statusCode).toBe(400);expect(parser).not.toHaveBeenCalled();expect(h.fetchImpl).not.toHaveBeenCalled();
 });
 it('normalizes malformed JSON without invoking the throwing Vercel parser',async()=>{
  const {req,parser}=replay('{'),res=response(),h=handler();await h.run(req,res);
  expect(res.statusCode).toBe(400);expect(res.text).not.toMatch(/stack|Invalid JSON|SyntaxError/);expect(parser).not.toHaveBeenCalled();
 });
 it('rejects a consumed parsed body rather than reconstructing it',async()=>{
  const {req,parser}=replay(),res=response(),h=handler();void req.body;
  await h.run(req,res);expect(res.statusCode).toBe(400);expect(parser).toHaveBeenCalledTimes(1);expect(h.fetchImpl).not.toHaveBeenCalled();
 });
 it('accepts own raw string and Buffer body values unchanged',async()=>{
  for(const value of [raw,Buffer.from(raw)]){const {req}=replay(),res=response(),h=handler();Object.defineProperty(req,'body',{value,configurable:true});await h.run(req,res);expect(res.statusCode).toBe(200);expect(h.fetchImpl.mock.calls[0][1].body).toContain('90071992547409.123456');}
 });
 it('rejects unavailable raw bytes safely and cannot fall back to the getter',async()=>{
  const {req,parser}=replay();req.on=()=>req;req.once=()=>req;const res=response(),h=handler();await h.run(req,res);
  expect(res.statusCode).toBe(400);expect(parser).not.toHaveBeenCalled();expect(h.fetchImpl).not.toHaveBeenCalled();
 });
 it('enforces the byte limit on the replay stream before any identity or RPC call',async()=>{
  const {req,parser}=replay(' '.repeat(262145));delete req.headers['content-length'];const res=response(),h=handler();await h.run(req,res);
  expect(res.statusCode).toBe(413);expect(parser).not.toHaveBeenCalled();expect(h.fetchImpl).not.toHaveBeenCalled();
 });
 it('real local HTTP with Vercel helpers reproduces the cloud adapter boundary',async()=>{
  const h=handler(),seen=[];const server=createServer(async(req,res)=>{
   const chunks=[];for await(const chunk of req)chunks.push(chunk);const original=Buffer.concat(chunks);
   helpers.restoreBody(req,original);const parser=vi.fn(helpers.getBodyParser(original,req.headers['content-type']));helpers.setLazyProp(req,'body',parser);
   await h.run(req,res);seen.push(parser.mock.calls.length);
  });server.listen(0,'127.0.0.1');await once(server,'listening');
  try{const r=await fetch(`http://127.0.0.1:${server.address().port}/api/operations-reconciliation`,{method:'POST',headers:{authorization:'Bearer synthetic','content-type':'application/json'},body:raw});
   expect(r.status,await r.text()).toBe(200);expect(seen).toEqual([0]);expect(h.fetchImpl.mock.calls[0][1].body).toContain('90071992547409.123456');
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
 });
});
