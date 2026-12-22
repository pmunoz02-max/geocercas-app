// Independent audit fixtures. Do not import the implementation's schema/constants/fixtures.
import {describe,it,expect} from 'vitest';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {validateHistoricalReconciliation as validate,historicalUuid} from '../../server/operations/reconciliationValidation.js';
const folder='supabase/verification/operations_reconciliation_fix02g4c5c3a/';
const oracle=JSON.parse(fs.readFileSync(folder+'oracle-results.json','utf8'));
const uuid='ffffffff-ffff-ffff-ffff-ffffffffffff';
const id='00000000-0000-0000-0000-000000000001';
const fixtures={
 configure:{enabled:false,timezone:'UTC'},
 create_unit:{id,code:'tm',label:'Tonelada',symbol:'tm',dimension:'mass',decimal_places:6},
 save_order:{id,expected_version:null,activity_id:uuid,geofence_id:null,planning_item_id:null,unit_id:uuid,title:'Original',notes:'',target_quantity:1,priority:'normal',scheduled_start:null,scheduled_end:null},
 set_participant:{id,expected_version:'1',participant_id:uuid,personal_id:uuid,assignment_id:null,active:false},
 publish:{id,expected_version:1},cancel:{id,expected_version:1},archive:{id,expected_version:1},
 save_crew:{id,expected_version:0,name:'Original',active:false},
 set_crew_member:{id,expected_version:1,personal_id:uuid,active:false},
 bind_participant_crew:{id,expected_version:1,crew_id:null},
 start:{id,work_order_id:uuid,participant_id:uuid},
 pause:{id,work_order_id:uuid,expected_version:1},resume:{id,work_order_id:uuid,expected_version:1},finish:{id,work_order_id:uuid,expected_version:1},
 record_progress:{id,work_order_id:uuid,session_id:uuid,expected_version:1,quantity:1,note:''},
 review_progress:{id,work_order_id:uuid,expected_version:1,status:'rejected',approved_quantity:0,review_note:'Motivo'},
 attach_photo:{id,progress_id:uuid,sha256:'a'.repeat(64),mime_type:'image/jpeg',byte_size:1,attached_at:'2000-01-01',location:null},
};
const request=(action,data=structuredClone(fixtures[action]))=>({org_id:uuid,operation_id:id,action,data});
const scalar=lexeme=>Object.freeze({auditNumber:lexeme});
const numberText=v=>v&&typeof v==='object'&&Object.hasOwn(v,'auditNumber')?v.auditNumber:typeof v==='number'?String(v):null;
function freeze(v){if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;}

describe('independent SQL schema parity: 17 actions',()=>{
 for(const [action,data] of Object.entries(fixtures)){
  it(`${action}: complete allowed-field fixture and absent/null preservation`,()=>{const r=freeze(request(action));const before=JSON.stringify(r);expect(validate(r).ok).toBe(true);expect(JSON.stringify(r)).toBe(before);});
  it(`${action}: rejects unknown top-level payload field`,()=>{const r=request(action);r.data.unapproved=true;expect(validate(r).ok).toBe(false);});
 }
 it('allowed keys match the CASE in the actual reconciliation SQL',()=>{
  const sql=fs.readFileSync('supabase/migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql','utf8');
  const segment=sql.slice(sql.indexOf('allowed:=CASE p_action'),sql.indexOf("IF base_data-allowed"));
  const listed=Object.fromEntries([...segment.matchAll(/WHEN '([^']+)' THEN ARRAY\[([^\]]+)\]/g)].map(m=>[m[1],[...m[2].matchAll(/'([^']+)'/g)].map(x=>x[1])]));
  for(const [action,data] of Object.entries(fixtures))expect(Object.keys(data).sort(),action).toEqual((listed[action]||['id','expected_version']).sort());
 });
});
describe('actual PostgreSQL 17.11 differential UUID/regex results',()=>{
 for(const c of oracle.cases.filter(c=>c.kind==='uuid'))it(`uuid_in ${JSON.stringify(c.value)}`,()=>expect(historicalUuid(c.value)).toBe(c.postgres.ok));
 for(const c of oracle.cases.filter(c=>c.kind==='unit_code'))it(`unit code SQL regex ${JSON.stringify(c.value)}`,()=>{const r=request('create_unit');r.data.code=c.value;expect(validate(r).ok).toBe(c.postgres.ok);});
 for(const c of oracle.cases.filter(c=>c.kind==='sha'))it(`photo hash SQL regex ${JSON.stringify(c.value)}`,()=>{const r=request('attach_photo');r.data.sha256=c.value;expect(validate(r).ok).toBe(c.postgres.ok);});
});
describe('numeric oracle: precision, scale, exponents, bigint',()=>{
 for(const c of oracle.cases.filter(c=>c.kind==='number')){
  it(`quantity exact SQL numeric ${c.value}`,()=>{const r=request('record_progress');r.data.quantity=scalar(c.value);expect(validate(r,{numberText}).ok).toBe(c.postgres.quantity_valid===true);});
  it(`nested metadata numeric SQL range ${c.value}`,()=>{const r=request('attach_photo');r.data.location={numeric:scalar(c.value)};const expected=c.postgres.ok&&c.postgres.text_length<59000;expect(validate(r,{numberText}).ok).toBe(expected);});
  it(`positive version SQL bigint ${c.value}`,()=>{const r=request('pause');r.data.expected_version=scalar(c.value);const expected=c.postgres.bigint_ok===true&&BigInt(c.postgres.bigint)>0n;expect(validate(r,{numberText}).ok).toBe(expected);});
 }
 for(const c of oracle.cases.filter(c=>c.kind==='bigint_text'))it(`core bigint cast ${JSON.stringify(c.value)}`,()=>{const r=request('publish');r.data.expected_version=c.value;const expected=c.postgres.ok&&BigInt(c.postgres.value)>0n;expect(validate(r).ok).toBe(expected);});
 it('native Number precision loss remains explicit',()=>{const r=request('pause');r.data.expected_version=Number('9223372036854775807');expect(validate(r).ok).toBe(false);});
});
describe('PostgreSQL exact jsonb text size at 60000 bytes',()=>{
 for(const c of oracle.cases.filter(c=>c.kind==='jsonb_size'))for(const variant of c.variants){
  it(`${c.token} at ${variant.postgres.bytes} PostgreSQL bytes`,()=>{
   const data=JSON.parse(c.value.replace(c.token,'0')); // audit fixture only, no production parser added
   data.location.n=scalar(c.token);data.location.padding='x'.repeat(c.padding+variant.delta);
   const expected=variant.postgres.ok&&variant.postgres.bytes<=60000;
   expect(validate(request('attach_photo',data),{numberText}).ok).toBe(expected);
  });
 }
});
describe('resource and non-mutation adversaries',()=>{
 it('non-enumerable getter must not execute or mutate the payload',()=>{
  const r=request('start');delete r.data.id;let reads=0;
  Object.defineProperty(r.data,'id',{get(){reads++;r.data.work_order_id=id;return id;},enumerable:false});
  const original=r.data.work_order_id;validate(r);expect(reads).toBe(0);expect(r.data.work_order_id).toBe(original);
 });
 it('a required non-enumerable field must not certify a different JSON payload',()=>{
  const r=request('start');delete r.data.id;Object.defineProperty(r.data,'id',{value:id,enumerable:false});
  expect(JSON.stringify(r.data)).not.toContain('"id"');expect(validate(r).ok).toBe(false);
 });
 it('sparse nested array with compensating extra property must not be accepted',()=>{
  const array=[true];array.length=2;array.extra=false;
  const r=request('attach_photo');r.data.location={array};expect(validate(r).ok).toBe(false);
 });
 it('traversal continues after an oversized, unknown field (measured observation)',()=>{
  let calls=0;const r=request('configure');r.data.unknown=Array(30000).fill(1);
  const result=validate(r,{numberText:v=>{calls++;return typeof v==='number'?String(v):null;}});
  expect(result.ok).toBe(false);expect(calls).toBeGreaterThan(30000);
 });
 it('small shared graph must not cause unbounded expansion (isolated process, 2s ceiling)',()=>{
  const script=`import {validateHistoricalReconciliation as v} from './server/operations/reconciliationValidation.js';let node=true;for(let i=0;i<23;i++)node={a:node,b:node};const r={org_id:'${uuid}',operation_id:'${id}',action:'attach_photo',data:{...${JSON.stringify(fixtures.attach_photo)},location:{node}}};console.log(v(r).ok);`;
  const result=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:process.cwd(),timeout:2000,maxBuffer:4096});
  expect(result.error?.code).not.toBe('ETIMEDOUT');expect(result.status).toBe(0);
 });
});
