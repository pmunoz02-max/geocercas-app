// Combined independent audit. No prior fixtures, schema constants or expectations imported.
import {describe,it,expect} from 'vitest';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {validateHistoricalReconciliation as validate} from '../../server/operations/reconciliationValidation.js';
const directory='supabase/verification/operations_reconciliation_fix02g4c5c3c/';
const oracle=JSON.parse(fs.readFileSync(directory+'oracle-results.json','utf8'));
const writers=JSON.parse(fs.readFileSync(directory+'writer-contracts.json','utf8'));
const id='00000000-0000-0000-0000-000000000001';
const brand=new WeakMap();
function scalar(lex){const v=Object.freeze(Object.create(null));brand.set(v,lex);return v;}
const numberText=v=>v!==null&&typeof v==='object'&&brand.has(v)?brand.get(v):typeof v==='number'?String(v):null;
const options={numberText};
const photo=location=>({org_id:id,operation_id:id,action:'attach_photo',data:{id,progress_id:id,sha256:'a'.repeat(64),mime_type:'image/png',byte_size:1,attached_at:'2000-01-01',location}});
const req=(action,data)=>({org_id:id,operation_id:id,action,data});
function freeze(v){if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;}
function lift(v){if(typeof v==='number')return scalar(String(v));if(Array.isArray(v))return v.map(lift);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,lift(x)]));return v;}
function snapshot(v){if(v&&typeof v==='object'&&brand.has(v))return {numericLexeme:brand.get(v)};if(Array.isArray(v))return v.map(snapshot);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,snapshot(x)]));return v;}

describe('actual PostgreSQL writer contracts, independent synthetic requests',()=>{
 it('contains all 17 actions and all five families from real local RPC calls',()=>{expect(new Set(writers.cases.map(c=>c.request.action)).size).toBe(17);expect([...new Set(writers.cases.map(c=>c.family))].sort()).toEqual(['C','D','E','P','W']);expect(writers.cases.every(c=>c.ok&&c.hash_matches)).toBe(true);});
 for(const [i,c] of writers.cases.entries()){
  it(`${i}: SQL accepted ${c.request.action}/${c.family} also validates without mutation`,()=>{const r=freeze(structuredClone(c.request)),before=JSON.stringify(r);expect(validate(r)).toMatchObject({ok:true,family:c.family});expect(JSON.stringify(r)).toBe(before);});
  it(`${i}: ${c.request.action}/${c.family} supports privately branded lossless scalars`,()=>{const r=freeze(lift(c.request)),before=JSON.stringify(snapshot(r));expect(validate(r,options)).toMatchObject({ok:true,family:c.family});expect(JSON.stringify(snapshot(r))).toBe(before);});
 }
 for(const c of writers.cases.filter((c,i,a)=>a.findIndex(x=>x.request.action===c.request.action)===i))it(`${c.request.action}: rejects extra field in actual accepted contract`,()=>{const r=structuredClone(c.request);r.data.extra='not permitted';expect(validate(r).ok).toBe(false);});
});
describe('joint numeric/structure/identity-of-representation oracle',()=>{
 for(const c of oracle.cases.filter(c=>c.kind==='number'&&!c.label)){
  it(`nested array numeric ${c.value}`,()=>{const n=scalar(c.value),r=freeze(photo({a:[n,{same:n}]})),before=JSON.stringify(snapshot(r));const expected=c.postgres.ok&&c.postgres.text_length<29000;expect(validate(r,options).ok).toBe(expected);expect(JSON.stringify(snapshot(r))).toBe(before);});
  it(`numeric action quantity ${c.value}`,()=>{const r=freeze(req('record_progress',{id,work_order_id:id,session_id:id,expected_version:scalar('1'),quantity:scalar(c.value)}));expect(validate(r,options).ok).toBe(c.postgres.quantity_valid===true);});
 }
 for(const c of oracle.cases.filter(c=>c.kind==='jsonb_size'))for(const variant of c.variants)it(`exact PostgreSQL size ${c.token}/${variant.postgres.bytes}`,()=>{
  const data=JSON.parse(c.value.replaceAll(c.token,'0'));
  // Fixture includes independent numeric occurrences; combine scalar caching with arrays.
  data.location.n=scalar(c.token);data.location.padding='x'.repeat(c.padding+variant.delta);
  const r=freeze(req('attach_photo',data)),before=JSON.stringify(snapshot(r));expect(validate(r,options).ok).toBe(variant.postgres.bytes<=60000);expect(JSON.stringify(snapshot(r))).toBe(before);
 });
 it('branded scalar seam cannot be spoofed by client-looking marker objects',()=>{
  for(const fake of [{originalNumericText:'1'},{lex:'1'},{numericLexeme:'1'}])expect(validate(req('record_progress',{id,work_order_id:id,session_id:id,expected_version:1,quantity:fake}),options).ok).toBe(false);
 });
 it('preserves absent vs null fields through branded validation',()=>{const c=writers.cases.find(c=>c.request.action==='save_order');const r=lift(c.request);r.data.expected_version=null;r.data.geofence_id=null;expect(validate(r,options).ok).toBe(true);expect(Object.hasOwn(r.data,'scheduled_start')).toBe(false);expect(r.data.expected_version).toBeNull();expect(r.data.geofence_id).toBeNull();});
});
describe('combined structural attacks without foreign methods',()=>{
 it('hidden getter with numeric siblings never executes or mutates',()=>{let calls=0;const location={n:scalar('0e1073741823')};Object.defineProperty(location,'hidden',{get(){calls++;location.n=scalar('9');return 1;},enumerable:false});const n=location.n;expect(validate(photo(location),options).ok).toBe(false);expect(calls).toBe(0);expect(location.n).toBe(n);});
 it('array getter with numeric siblings never executes',()=>{let calls=0;const a=[scalar('1e-6')];Object.defineProperty(a,'1',{enumerable:true,get(){calls++;return 1;}});expect(validate(photo({a}),options).ok).toBe(false);expect(calls).toBe(0);});
 it('Proxy in a shared numeric graph activates no trap',()=>{let calls=0;const proxy=new Proxy({},{get(){calls++;throw Error('trap');},ownKeys(){calls++;throw Error('trap');},getPrototypeOf(){calls++;throw Error('trap');}});const shared={n:scalar('0.01e2'),proxy};expect(validate(photo({a:shared,b:shared}),options).ok).toBe(false);expect(calls).toBe(0);});
 it('sparse array compensated with a branded numeric property is rejected unchanged',()=>{const a=[scalar('1')];a.length=2;a.extra=scalar('2');expect(validate(photo({a}),options).ok).toBe(false);expect(Object.hasOwn(a,'1')).toBe(false);expect(a.length).toBe(2);});
 it('deep cached graph with scaled numbers remains bounded',()=>{const leaf={number:scalar('0e-16383')};let n=leaf;for(let i=0;i<35;i++)n={a:n,b:n};const r=photo({n});expect(validate(r,options).ok).toBe(false);expect(brand.get(leaf.number)).toBe('0e-16383');});
 it('cumulative lexeme work is limited without changing scalars',()=>{const lex='0e'+'0'.repeat(150000)+'1',a=scalar(lex),b=scalar(lex);const result=validate(photo({a,b}),options);expect(result.ok).toBe(false);expect(result.issues.some(x=>x.code==='json_work_budget')).toBe(true);expect(brand.get(a)).toBe(lex);expect(brand.get(b)).toBe(lex);});
 it('numeric adapter remains a separate trusted boundary, not a field of requests',()=>{const r=photo({n:scalar('1')});r.numberText=()=>{throw Error('must not execute');};expect(validate(r,options).ok).toBe(false);});
});
describe('bounded-process numeric resource regression',()=>{
 it('combined structural attacks stay within the isolated memory/time guard',()=>{
  const result=spawnSync(process.execPath,['--max-old-space-size=96',directory+'combined-resource-probe.mjs'],{cwd:process.cwd(),timeout:4000,maxBuffer:4096});expect(result.error).toBeUndefined();expect(result.status).toBe(0);const metrics=JSON.parse(result.stdout.toString());expect(metrics.results.every(r=>r.ok===false)).toBe(true);expect(metrics.rss_after-metrics.rss_before).toBeLessThan(64*1024*1024);expect(metrics.traps).toBe(0);
 });
 it('rejects the oversized numeric coefficient within the existing resource guardrail',()=>{
  const c=oracle.cases.find(c=>c.label==='interior_zero_run_100000');expect(c.postgres.ok).toBe(true);expect(c.postgres.text_length).toBe(100002);
  const result=spawnSync(process.execPath,['--max-old-space-size=96',directory+'numeric-resource-probe.mjs'],{cwd:process.cwd(),timeout:2000,maxBuffer:4096});
  expect(result.error?.code).not.toBe('ETIMEDOUT');expect(result.status).toBe(0);const lines=result.stdout.toString().trim().split('\n');expect(JSON.parse(lines.at(-1)).ok).toBe(false);
 });
});
