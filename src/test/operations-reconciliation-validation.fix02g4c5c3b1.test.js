// Regressions for AUD-01/AUD-02 only; previous audit expectations remain untouched.
import {describe,it,expect} from 'vitest';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {validateHistoricalReconciliation as validate} from '../../server/operations/reconciliationValidation.js';
const oracle=JSON.parse(fs.readFileSync('supabase/verification/operations_reconciliation_fix02g4c5c3b1/oracle-results.json','utf8'));
const id='00000000-0000-0000-0000-000000000001',ref='ffffffff-ffff-ffff-ffff-ffffffffffff';
const scalar=lexeme=>Object.freeze({originalNumericText:lexeme});
const numberText=v=>v&&typeof v==='object'&&Object.hasOwn(v,'originalNumericText')?v.originalNumericText:typeof v==='number'?String(v):null;
const photo=()=>({id,progress_id:ref,sha256:'a'.repeat(64),mime_type:'image/jpeg',byte_size:1,attached_at:'2000-01-01',location:null});
const request=(action,data)=>({org_id:ref,operation_id:id,action,data});
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
describe('PostgreSQL 17.11 exponent, zero and scale oracle',()=>{
 for(const c of oracle.cases.filter(c=>c.kind==='number')){
  it(`nested numeric acceptance ${c.value}`,()=>{const data=photo();data.location={n:scalar(c.value)};const expected=c.postgres.ok&&c.postgres.text_length<59000;expect(validate(request('attach_photo',data),{numberText}).ok).toBe(expected);});
  it(`quantity semantics ${c.value}`,()=>{const data={id,work_order_id:ref,session_id:ref,expected_version:1,quantity:scalar(c.value)};expect(validate(request('record_progress',data),{numberText}).ok).toBe(c.postgres.quantity_valid===true);});
  it(`zero/nonnegative crew version bigint ${c.value}`,()=>{const expected=c.postgres.bigint_ok===true&&BigInt(c.postgres.bigint)>=0n;expect(validate(request('save_crew',{id,expected_version:scalar(c.value),name:'Sintética',active:false}),{numberText}).ok).toBe(expected);});
  it(`original representation preserved on accept/reject ${c.value}`,()=>{const data=photo();data.location={n:scalar(c.value)};const r=freeze(request('attach_photo',data)),original=JSON.stringify(r);validate(r,{numberText});expect(JSON.stringify(r)).toBe(original);expect(r.data.location.n.originalNumericText).toBe(c.value);});
 }
});
describe('exact PostgreSQL jsonb textual size, including trailing scale zeros',()=>{
 for(const c of oracle.cases.filter(c=>c.kind==='jsonb_size'))for(const v of c.variants)it(`${c.token} at ${v.postgres.bytes} bytes`,()=>{
  const data=JSON.parse(c.value.replace(c.token,'0')); // fixture only, no production transport
  data.location.n=scalar(c.token);data.location.padding='x'.repeat(c.padding+v.delta);
  const r=freeze(request('attach_photo',data)),original=JSON.stringify(r);
  expect(validate(r,{numberText}).ok).toBe(v.postgres.bytes<=60000);expect(JSON.stringify(r)).toBe(original);
 });
});
describe('bounded numeric calculation without payload coercion',()=>{
 it('never coerces a historical numeric scalar to a native number',()=>{
  const n={originalNumericText:'1.2345670'};
  Object.defineProperty(n,Symbol.toPrimitive,{value(){throw Error('must not coerce');}});
  const data={id,work_order_id:ref,session_id:ref,expected_version:1,quantity:n};
  expect(validate(request('record_progress',data),{numberText}).ok).toBe(true);expect(n.originalNumericText).toBe('1.2345670');
 });
 it('large valid zero exponent does not allocate an exponent-sized power',()=>{
  const script=`import {validateHistoricalReconciliation as v} from './server/operations/reconciliationValidation.js';const n={lex:'0e1073741823'},numberText=x=>x===n?n.lex:typeof x==='number'?String(x):null;let ok=true;for(let i=0;i<100;i++)ok=ok&&v({org_id:'${ref}',operation_id:'${id}',action:'save_crew',data:{id:'${id}',name:'zero',active:false,expected_version:n}},{numberText}).ok;console.log(ok);`;
  const result=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:process.cwd(),timeout:2000,maxBuffer:1024});expect(result.error).toBeUndefined();expect(result.status).toBe(0);expect(result.stdout.toString().trim()).toBe('true');
 });
 it('nonzero huge integer is rejected before bigint expansion',()=>{
  const data={id,work_order_id:ref,expected_version:scalar('1e131071')};expect(validate(request('pause',data),{numberText}).ok).toBe(false);
 });
});
