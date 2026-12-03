import {createClient} from '@supabase/supabase-js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../../lib/automation-primitives.js';
import {automationError} from './index.js';
import {policyBody,policyQuery,policyResult} from '../../lib/automation-policy.js';
async function identifyPolicyActor(db,token,org){
 const actor=await identifyOperationsActor(db,token,org,false);if(!actor?.manager)return actor;
 const [a,b]=await Promise.all([db.from('org_members').select('role,is_active').eq('org_id',org).eq('user_id',actor.userId).maybeSingle(),db.from('memberships').select('role,revoked_at').eq('org_id',org).eq('user_id',actor.userId).maybeSingle()]);
 if(a.error||b.error||!a.data?.is_active||!b.data||b.data.revoked_at!==null||!['owner','admin'].includes(a.data.role)||!['owner','admin'].includes(b.data.role))return null;
 return {...actor,owner:a.data.role==='owner'&&b.data.role==='owner'};
}
const timeout=()=>Object.assign(Error('policy_timeout'),{code:'57014'});
function bounded(start,signal){return new Promise((resolve,reject)=>{const stop=()=>reject(timeout());if(signal.aborted){stop();return;}signal.addEventListener('abort',stop,{once:true});Promise.resolve().then(()=>{if(signal.aborted)throw timeout();return start();}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',stop));});}
export function createAutomationPolicyHandler({makeDb,identify=identifyPolicyActor,preview=operationsPreview,deadlineMs=25000}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Pragma','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;
 if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'manager_required'});
 const write=req.method==='POST';let q;
 try{if((req.url?.length||0)>2048)throw Error();if(write){
  if(Object.keys(req.query||{}).some(k=>k!=='route')||req.query?.route!==undefined&&req.query.route!=='automation-policy')throw Error();
  if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});
  const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw)>8192)return res.status(413).json({error:'request_too_large'});q=policyBody(JSON.parse(raw));
 }else q=policyQuery(req.query);}catch{return res.status(400).json({error:'invalid_request'});}
 const c=new AbortController(),stop=()=>c.abort(),timer=setTimeout(stop,deadlineMs);req.once?.('aborted',stop);res.once?.('close',stop);if(req.aborted||res.destroyed||res.writableEnded)stop();let attempted=false;
 try{
  const db=makeDb(c.signal),actor=await bounded(()=>identify(db,token,q.org_id),c.signal);
  if(!actor?.manager||!uuid(actor.userId)||req.headers?.['x-automation-user']!==undefined&&req.headers['x-automation-user']!==actor.userId)throw Object.assign(Error('forbidden'),{code:'42501'});
  if(write&&q.mode==='settings'&&q.command.action!=='emergency_stop'&&!actor.owner)throw Object.assign(Error('forbidden'),{code:'42501'});
  const settings=q.mode.startsWith('settings'),name=write?settings?'write_operation_automation_settings':'write_operation_automation_delegated_cycle':settings?'read_operation_automation_settings':'read_operation_automation_delegated_cycle';
  const args={p_org:q.org_id,p_actor:actor.userId,...(write?{p_operation:q.operation_id,p_command:q.command,...(!settings?{p_settings_version:q.settings_version}:{})}:settings?{p_operation:q.mode==='settings_operation'?q.id:null}:{p_cycle:q.mode==='cycle'?q.id:null,p_operation:q.mode==='cycle_operation'?q.id:null})};
  const r=await bounded(()=>{attempted=true;const call=db.rpc(name,args);return typeof call.abortSignal==='function'?call.abortSignal(c.signal):call;},c.signal);
  if(c.signal.aborted)throw timeout();if(r.error)throw r.error;if(Buffer.byteLength(JSON.stringify(r.data??null))>262144)throw Error('invalid_source');
  const result=policyResult(r.data,q,actor.userId);return res.status(200).json({schema_version:1,kind:'automation_policy_http',org_id:q.org_id,user_id:actor.userId,can_configure:actor.owner===true,result});
 }catch(e){if(req.aborted||res.destroyed||res.writableEnded)return;const missing=['42883','42P01','PGRST202','PGRST205'].includes(e?.code),known=missing||['42501','P0002','PT409','23505','23514','54000'].includes(e?.code)||String(e?.code||'').startsWith('22')||e?.code==='40001'&&e?.message==='source_version_conflict';
  const mapped=write&&attempted&&!known?{status:503,error:'uncertain_result',retry_same_operation:true}:automationError(e,false);if(missing)mapped.error='policy_not_ready';if(e?.code==='54000'){mapped.status=422;mapped.error='policy_limit';}const {status,...body}=mapped;return res.status(status).json(body);
 }finally{clearTimeout(timer);c.abort();req.removeListener?.('aborted',stop);res.removeListener?.('close',stop);}
};}
export default createAutomationPolicyHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:options?.signal?AbortSignal.any([signal,options.signal]):signal})}})});
