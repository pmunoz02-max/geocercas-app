import {createClient} from '@supabase/supabase-js';
import {uuid} from '../api-lib/visits.js';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {triageCommand,triageRead} from '../../lib/incident-triage.js';
import {validateManagementReportPage} from '../../lib/incident-management-report.js';

const safe = new Set(['forbidden','module_disabled','invalid_request','operation_conflict','incident_unavailable',
 'incident_version_conflict','triage_version_conflict','incident_closed','triage_unchanged','responsible_unavailable','invalid_cursor']);
export function triageError(error) {
 if (['42883','42P01','42703','PGRST202','PGRST205'].includes(error?.code)) return {status:503,code:'triage_not_ready'};
 if (['AbortError','TimeoutError'].includes(error?.name) || ['55P03','57014','40P01','40001'].includes(error?.code)) return {status:503,code:'retry_later'};
 const status = error?.code === '42501' ? 403 : ['PT409','23505'].includes(error?.code) ? 409 :
  String(error?.code || '').startsWith('22') || ['23502','23503','23514'].includes(error?.code) ? 422 : 500;
 return {status,code:safe.has(error?.message) ? error.message : 'request_failed'};
}

export function createIncidentTriageHandler({makeDb,identify=identifyOperationsActor,preview=operationsPreview}) {
 return async (req,res) => {
  res.setHeader('Cache-Control','no-store, private');
  if (!preview()) return res.status(404).json({error:'not_available'});
  if (!['GET','POST'].includes(req.method)) {res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
  let body,command,read;
  try {
   if (req.method === 'POST') {
    if (typeof req.headers?.['content-type'] !== 'string' || !/^application\/json(?:;|$)/i.test(req.headers['content-type'])) return res.status(415).json({error:'json_required'});
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? null);
    if (Buffer.byteLength(raw,'utf8') > 16384) return res.status(413).json({error:'request_too_large'});
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !['org_id','operation_id','action','data'].includes(key)) ||
     body.action !== 'set' || !uuid(body.operation_id)) throw Error('invalid_request');
    command = triageCommand(body.data);
   } else read = triageRead(req.query);
  } catch (error) {return res.status(400).json({error:error.message === 'reason_required' ? 'reason_required' : 'invalid_request'});}
  const org = req.method === 'GET' ? req.query.org_id : body.org_id;
  if (!uuid(org)) return res.status(400).json({error:'invalid_org'});
  const auth = req.headers?.authorization;
  const token = typeof auth === 'string' ? /^Bearer (\S+)$/i.exec(auth)?.[1] : null;
  if (!token) return res.status(401).json({error:'authentication_required'});
  const runtime = req.headers?.['x-tracker-runtime'] === '1';
  if (runtime && (req.method === 'POST' || ['responsibles','report'].includes(read.mode))) return res.status(403).json({error:'forbidden'});
  try {
   const db = makeDb(), actor = await identify(db,token,org,runtime);
   if (!actor || !uuid(actor.userId) || (req.headers?.['x-incident-triage-user'] && req.headers['x-incident-triage-user'] !== actor.userId) ||
    ((req.method === 'POST' || ['responsibles','report'].includes(read.mode)) && !actor.manager)) return res.status(403).json({error:'forbidden'});
   const name = req.method === 'POST' ? 'save_incident_triage' : read.mode === 'report' ? 'read_incident_management_report' : read.mode === 'responsibles' ? 'list_incident_responsibles' : 'read_incident_triage';
   const params = {p_org:org,p_actor:actor.userId,...(req.method === 'POST' ? {p_operation:body.operation_id,p_data:command} : read.params)};
   const call = db.rpc(name,params);
   const result = await (typeof call.abortSignal === 'function' ? call.abortSignal(AbortSignal.timeout(25000)) : call);
   if (result.error) throw result.error;
   if (!result.data || typeof result.data !== 'object' || Array.isArray(result.data)) return res.status(503).json({error:'triage_not_ready'});
   if (Buffer.byteLength(JSON.stringify(result.data),'utf8') > 1000000) return res.status(413).json({error:'response_too_large'});
   if(read?.mode==='report'){
    try{validateManagementReportPage(result.data,org,actor.userId,read.params.p_before?{before:read.params.p_before,before_id:read.params.p_before_id}:null);}catch{return res.status(503).json({error:'invalid_report_response'});}
    const authors=[...new Set(result.data.items.map(item=>item.author_id))];
    if(authors.length){
     const people=await db.from('personal').select('user_id,nombre,apellido').eq('org_id',org).in('user_id',authors).order('id');
     if(people.error)throw people.error;
     const names=new Map();for(const person of people.data||[])if(!names.has(person.user_id))names.set(person.user_id,[person.nombre,person.apellido].filter(Boolean).join(' ').trim());
     result.data.items=result.data.items.map(item=>({...item,author_name:names.get(item.author_id)||null}));
    }
    if(Buffer.byteLength(JSON.stringify(result.data),'utf8')>1000000)return res.status(413).json({error:'response_too_large'});
    return res.status(200).json(result.data);
   }
   return res.status(200).json({...result.data,schema_version:1,kind:'incident_triage',org_id:org,user_id:actor.userId});
  } catch (error) {const {status,code}=triageError(error);return res.status(status).json({error:code});}
 };
}

export default createIncidentTriageHandler({makeDb:()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{
 auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(25000)})}
})});
