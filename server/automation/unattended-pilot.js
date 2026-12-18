import {runUnattendedWake} from './unattended.js';
import {workerId} from './worker.js';
export const pilotOrg='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
const deny=()=>Object.assign(Error('pilot_not_ready'),{code:'42501'});
async function read(db,org,actor){const r=await db.rpc('read_operation_unattended',{p_org:org,p_actor:actor});if(r.error)throw r.error;if(r.data?.org_id!==org)throw deny();return r.data;}

// Uses existing server credentials. No key export, public machine token or cron.
export async function runUnattendedPilot(db,{org,actor,operation,signal}, {run=runUnattendedWake,cleanupDb=()=>db,now=Date.now}={}){
 if(org!==pilotOrg)throw deny();
 const p=await read(db,org,actor);
 if(p.enabled===false)return {kind:'unattended_pilot',org_id:org,user_id:actor,operation_id:operation,closed:true,result:{state:'disabled',results:[]}};
 if(p.enabled!==true||p.actor_id!==actor||p.daily_jobs!==1||p.daily_bytes!==2097152||!Array.isArray(p.templates)||p.templates.length!==1||typeof p.version!=='string'||! /^[1-9]\d{0,18}$/.test(p.version)||!Number.isFinite(Date.parse(p.expires_at))||Date.parse(p.expires_at)>now()+180000)throw deny();
 let result={state:'uncertain',results:[]},closed=false;
 try{result=await run(db,{org,wake:operation,maxJobs:1,deadlineMs:35000,signal});}
 catch{/* A committed job is recovered by its durable wake, never a new UUID. */}
 finally{
  // Cleanup deliberately has its own signal: browser disconnect must not skip it.
  const close=cleanupDb();
  try{
   const r=await close.rpc('configure_operation_unattended',{p_org:org,p_actor:actor,p_operation:workerId(operation,'pilot-stop'),p_expected_version:p.version,p_config:{enabled:false,expires_at:p.expires_at,templates:p.templates,daily_jobs:1,daily_bytes:2097152}});
   if(!r.error&&r.data?.org_id===org&&r.data.enabled===false)closed=true;
   else closed=(await read(close,org,actor)).enabled===false;
  }catch{
   try{closed=(await read(close,org,actor)).enabled===false;}catch{/* Explicitly report uncertain closure; the short authorization still expires. */}
  }
 }
 return {kind:'unattended_pilot',org_id:org,user_id:actor,operation_id:operation,closed,result};
}
