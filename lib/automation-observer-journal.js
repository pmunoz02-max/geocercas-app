import {open,readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {uuid} from './automation-primitives.js';
const hash=v=>createHash('sha256').update(v).digest('hex'),zero='0'.repeat(64);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const time=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const errors=['observer_forbidden','observer_timeout','stale_or_clock_skew','observer_payload_limit','observer_aborted','observer_read_failed'];
const signals=['scheduler_metadata','functional_attention','receipt_discrepancy','infrastructure_failure_in_window','infrastructure_unfinished','activity_overdue','expired_window_active_job','infrastructure_history_truncated'];
function sample(v,index){
 if(!exact(v,['index','checked_at','read_ok',v?.read_ok?'diagnostic':'error'])||v.index!==index||!time(v.checked_at)||typeof v.read_ok!=='boolean')throw Error('invalid_journal_sample');
 if(!v.read_ok){if(!errors.includes(v.error))throw Error('invalid_journal_sample');return;}
 const d=v.diagnostic,keys=['state','signals','queried_at','window_start','scheduler_active','authorization_ready','ticks_inspected','receipt_discrepancies','infrastructure_runs','history_truncated','continuous_monitoring'];
 if(!exact(d,keys)||!['inactive','ready','limited','review'].includes(d.state)||!Array.isArray(d.signals)||new Set(d.signals).size!==d.signals.length||d.signals.some(s=>!signals.includes(s))||!time(d.queried_at)||!time(d.window_start)||['scheduler_active','authorization_ready','history_truncated'].some(k=>typeof d[k]!=='boolean')||d.continuous_monitoring!==false||!Number.isInteger(d.ticks_inspected)||d.ticks_inspected<0||d.ticks_inspected>50||!Number.isInteger(d.receipt_discrepancies)||d.receipt_discrepancies<0||d.receipt_discrepancies>d.ticks_inspected||!Number.isInteger(d.infrastructure_runs)||d.infrastructure_runs<0||d.infrastructure_runs>50)throw Error('invalid_journal_sample');
}
function advance(state,event,payload){
 if(state.finished)throw Error('journal_already_finished');
 if(event==='started'){
  if(state.context||!exact(payload,['run_id','org_id','user_id','project','started_at','samples_expected','interval_ms'])||!uuid(payload.run_id)||!uuid(payload.org_id)||!uuid(payload.user_id)||payload.project!=='mujwsfhkocsuuahlrssn'||!time(payload.started_at)||!Number.isInteger(payload.samples_expected)||payload.samples_expected<1||payload.samples_expected>3||payload.interval_ms!==60000)throw Error('invalid_journal_start');
  return {...state,context:payload};
 }
 if(!state.context)throw Error('journal_not_started');
 if(event==='sample'){
  if(state.samples.length>=state.context.samples_expected)throw Error('journal_sample_limit');
  sample(payload,state.samples.length);return {...state,samples:[...state.samples,payload]};
 }
 if(event==='finished'){
  if(!exact(payload,['complete','samples_recorded','finished_at','reason'])||typeof payload.complete!=='boolean'||payload.samples_recorded!==state.samples.length||!time(payload.finished_at)||!['completed','aborted','expired','failed'].includes(payload.reason)||payload.complete&&(state.samples.length!==state.context.samples_expected||payload.reason!=='completed'))throw Error('invalid_journal_finish');
  return {...state,finished:payload};
 }
 throw Error('invalid_journal_event');
}
const initial=()=>({context:null,samples:[],finished:null});
export async function createObserverJournal(path,{org,user,samples=3,now=Date.now}){
 const handle=await open(path,'wx',0o600);let state=initial(),seq=0,prev=zero,failed=false,closed=false,tail=Promise.resolve();
 function append(event,payload){
  const task=tail.then(async()=>{
   if(failed||closed)throw Error('journal_unavailable');
   const next=advance(state,event,payload),entry={sequence:seq,previous_hash:prev,event,payload};
   const record={...entry,hash:hash(JSON.stringify(entry))},line=JSON.stringify(record)+'\n';
   if(Buffer.byteLength(line)>16384)throw Error('journal_line_limit');
   try{await handle.writeFile(line);await handle.sync();}catch{failed=true;throw Error('journal_write_failed');}
   state=next;prev=record.hash;seq++;return prev;
  });tail=task.catch(()=>{});return task;
 }
 try{await append('started',{run_id:randomUUID(),org_id:org,user_id:user,project:'mujwsfhkocsuuahlrssn',started_at:new Date(now()).toISOString(),samples_expected:samples,interval_ms:60000});}
 catch(e){await handle.close();throw e;}
 return {append,sample:r=>append('sample',r),get count(){return state.samples.length;},
  finish:(complete,reason)=>append('finished',{complete,samples_recorded:state.samples.length,finished_at:new Date(now()).toISOString(),reason}),
  async close(){await tail;if(!closed){closed=true;await handle.close();}}};
}

export async function recoverObserverJournal(path,{expectedSha256}={}){
 const handle=await open(path,'r');let bytes;
 try{const stat=await handle.stat();if(stat.size>262144)throw Error('journal_size_limit');bytes=await handle.readFile();}finally{await handle.close();}
 if(bytes.length>262144)throw Error('journal_size_limit');
 const sha256=hash(bytes);if(expectedSha256!==undefined&&sha256!==expectedSha256)throw Error('journal_anchor_mismatch');
 const end=bytes.lastIndexOf(10),prefix=end>=0?new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,end)):'',tailBytes=bytes.length-(end+1);
 let state=initial(),prev=zero,seq=0;
 for(const line of prefix?prefix.split('\n'):[]){
  if(Buffer.byteLength(line)>16384)throw Error('journal_line_limit');
  const r=JSON.parse(line);
  if(!exact(r,['sequence','previous_hash','event','payload','hash'])||r.sequence!==seq||r.previous_hash!==prev)throw Error('journal_chain_mismatch');
  const entry={sequence:r.sequence,previous_hash:r.previous_hash,event:r.event,payload:r.payload};
  if(r.hash!==hash(JSON.stringify(entry)))throw Error('journal_hash_mismatch');
  state=advance(state,r.event,r.payload);prev=r.hash;seq++;
 }
 if(!state.context)throw Error('journal_no_complete_start');
 return {protocol:'geofield-observer-recovery-1',context:state.context,records:state.samples,
  complete:!!state.finished?.complete&&tailBytes===0,finished:state.finished,
  truncated_tail_bytes:tailBytes,chain_consistent:true,external_anchor_checked:expectedSha256!==undefined,
  journal_sha256:sha256,last_event_hash:prev,actions_executed:0,network_requests:0};
}
