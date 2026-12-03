import {uuid} from '../../lib/automation-primitives.js';
import {settingsCommand,settingsReceipt,policyVersion} from '../../lib/automation-policy.js';
import {cycleState,emptyCycleState} from './automationCycleState';
import {cycleSame} from '../../lib/automation-cycles.js';
const key=(org,user,kind)=>'geofield-policy-v1:'+JSON.stringify([org,user,kind]);
export function policyStore(org,user,kind='settings'){
 const stateKey=key(org,user,kind),empty=()=>kind==='settings'?{schema_version:1,org_id:org,user_id:user,pending:null}:{...emptyCycleState(org,user),policy_version:null};
 function validate(s){try{
  if(kind==='settings'){
   if(!s||Object.keys(s).sort().join(',')!=='org_id,pending,schema_version,user_id'||s.schema_version!==1||s.org_id!==org||s.user_id!==user||!uuid(org)||!uuid(user))throw Error();
   const p=s.pending;if(p!==null){if(Object.keys(p).sort().join(',')!=='attempts,command,operation,receipt'||!uuid(p.operation)||!Number.isInteger(p.attempts)||p.attempts<0||p.attempts>3||!cycleSame(settingsCommand(p.command),p.command))throw Error();if(p.receipt!==null)settingsReceipt(p.receipt,org,user,{operation:p.operation,command:p.command});}
  }else{
   if(!s||!Object.hasOwn(s,'policy_version')||s.policy_version!==null&&!policyVersion(s.policy_version)||(s.cycle_id||s.pending)&&!s.policy_version)throw Error();
   const copy={...s};delete copy.policy_version;cycleState(copy,org,user);
  }return s;
 }catch{throw Error('storage');}}
 function read(){try{const raw=localStorage.getItem(stateKey);if(raw!==null&&raw.length>100000)throw Error();return raw===null?empty():validate(JSON.parse(raw));}catch{throw Error('storage');}}
 function save(s,expected){validate(s);if(!cycleSame(read(),expected))throw Error('storage_conflict');try{const raw=JSON.stringify(s);localStorage.setItem(stateKey,raw);if(localStorage.getItem(stateKey)!==raw)throw Error();}catch{throw Error('storage');}return s;}
 function archive(s){try{const raw=JSON.stringify(validate(s)),archiveKey=stateKey+':archive:'+(s.pending?.operation||s.cycle_id);localStorage.setItem(archiveKey,raw);if(localStorage.getItem(archiveKey)!==raw)throw Error();}catch{throw Error('storage');}}
 async function lock(fn){if(!navigator.locks?.request)throw Error('storage');return navigator.locks.request(stateKey,{ifAvailable:true},l=>{if(!l)throw Error('storage_conflict');return fn();});}
 return {key:stateKey,empty,read,save,archive,lock};
}
