import {uuid} from '../../lib/automation-primitives.js';
import {cycleBody,cycleReceipt,cycleSame} from '../../lib/automation-cycles.js';
export const cycleStateKey=(org,user)=>'geofield-cycle-v1:'+JSON.stringify([org,user]);
export const emptyCycleState=(org,user)=>({schema_version:1,org_id:org,user_id:user,cycle_id:null,pending:null});
export function cycleState(v,org,user){try{
 if(!v||Object.keys(v).sort().join(',')!=='cycle_id,org_id,pending,schema_version,user_id'||v.schema_version!==1||v.org_id!==org||v.user_id!==user||!uuid(org)||!uuid(user)||v.cycle_id!==null&&!uuid(v.cycle_id))throw Error();
 if(v.pending!==null){const p=v.pending;if(Object.keys(p).sort().join(',')!=='attempts,command,operation,receipt'||!Number.isInteger(p.attempts)||p.attempts<0||p.attempts>3)throw Error();const c=cycleBody({org_id:org,operation_id:p.operation,command:p.command});if(!cycleSame(c.command,p.command)||c.operation!==p.operation||p.command.action!=='acquire'&&p.command.cycle_id!==v.cycle_id)throw Error();if(p.receipt!==null){cycleReceipt(p.receipt,org,user,{operation:p.operation,command:p.command});if(v.cycle_id!==p.receipt.cycle.id)throw Error();}}
 return v;
 }catch{throw Error('storage');}}
export function readCycleState(org,user){try{const raw=localStorage.getItem(cycleStateKey(org,user));if(raw!==null&&raw.length>100000)throw Error();return raw===null?emptyCycleState(org,user):cycleState(JSON.parse(raw),org,user);}catch{throw Error('storage');}}
// Caller holds this Web Lock across persistence, request and receipt checkpoint.
export async function withCycleLock(org,user,fn){if(!navigator.locks?.request)throw Error('storage');return navigator.locks.request(cycleStateKey(org,user),{ifAvailable:true},lock=>{if(!lock)throw Error('storage_conflict');return fn();});}
export function saveCycleState(next,expected){const {org_id:org,user_id:user}=next;cycleState(next,org,user);if(!cycleSame(readCycleState(org,user),expected))throw Error('storage_conflict');try{const raw=JSON.stringify(next);localStorage.setItem(cycleStateKey(org,user),raw);if(localStorage.getItem(cycleStateKey(org,user))!==raw)throw Error();}catch{throw Error('storage');}return next;}
export function archiveCycleState(v){const key=cycleStateKey(v.org_id,v.user_id)+':archive:'+(v.pending?.operation||v.cycle_id);try{const raw=JSON.stringify(cycleState(v,v.org_id,v.user_id));localStorage.setItem(key,raw);if(localStorage.getItem(key)!==raw)throw Error();}catch{throw Error('storage');}}
