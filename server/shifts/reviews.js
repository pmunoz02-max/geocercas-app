import {createClient} from '@supabase/supabase-js';
import {operationsPreview} from '../operations/index.js';
import {identifyCoverageActor} from '../gps-coverage/index.js';
import {uuid} from '../../lib/automation-primitives.js';
import {validateShiftReview,shiftReviewResponse} from '../../lib/shift-reviews.js';
const errors=new Set(['forbidden','module_disabled','invalid_request','not_found','operation_conflict','review_conflict','source_conflict','invalid_review_plan','invalid_review_source','review_required','review_receipts_required']);
export function reviewError(e){if(['42883','42P01','42703','PGRST202','PGRST205'].includes(e?.code))return[503,'shift_reviews_not_ready'];if(['AbortError','TimeoutError'].includes(e?.name)||['55P03','57014','40P01','40001'].includes(e?.code))return[503,'retry_later'];return[e?.code==='42501'?403:e?.code==='PT409'||e?.code==='23505'?409:e?.code==='P0002'?404:String(e?.code||'').startsWith('22')||['23502','23503','23514'].includes(e?.code)?422:500,errors.has(e?.message)?e.message:'request_failed'];}
export function createShiftReviewsHandler({makeDb,identify=identifyCoverageActor,preview=operationsPreview}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');
 if(!preview())return res.status(404).json({error:'not_available'});
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'web_manager_required'});
 const token=typeof req.headers?.authorization==='string'?/^Bearer (\S+)$/i.exec(req.headers.authorization)?.[1]:null;if(!token||token.length>8192)return res.status(401).json({error:'authentication_required'});
 let org,operation,shift,data,cursor;
 try{const q=req.query||{};if(q.route!==undefined&&q.route!=='shift-reviews')throw Error();
 if(req.method==='POST'){if(Object.keys(q).some(k=>k!=='route'))throw Error();if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'json_required'});const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);if(Buffer.byteLength(raw,'utf8')>8192)return res.status(413).json({error:'request_too_large'});const v=validateShiftReview(JSON.parse(raw));org=v.org_id;operation=v.operation_id;data=v.data;shift=data.shift_plan_id;
 }else{if(req.body!==undefined&&req.body!==null&&req.body!==''||Object.keys(q).some(k=>!['route','org_id','shift_plan_id','operation_id','cursor'].includes(k))||Object.values(q).some(x=>typeof x!=='string')||!uuid(q.org_id)||(q.shift_plan_id===undefined)===(q.operation_id===undefined)||q.shift_plan_id!==undefined&&!uuid(q.shift_plan_id)||q.operation_id!==undefined&&!uuid(q.operation_id)||q.cursor!==undefined&&(q.operation_id!==undefined||!/^[1-9][0-9]{0,14}$/.test(q.cursor)))throw Error();org=q.org_id.toLowerCase();shift=q.shift_plan_id?.toLowerCase();operation=q.operation_id?.toLowerCase();cursor=q.cursor?Number(q.cursor):undefined;}
 }catch{return res.status(400).json({error:'invalid_request'});}
 const signal=AbortSignal.timeout(25000);try{const db=makeDb(signal),actor=await identify(db,token,org);if(!actor?.manager||!uuid(actor.userId)||req.headers?.['x-shifts-user']!==undefined&&req.headers['x-shifts-user']!==actor.userId)return res.status(403).json({error:'forbidden'});
 const args={p_org:org,p_actor:actor.userId,...(req.method==='POST'?{p_operation:operation,p_data:data}:{p_shift:shift??null,p_operation:operation??null,p_cursor:cursor??null})};const r=await db.rpc(req.method==='POST'?'save_shift_review':'read_shift_reviews',args).abortSignal(signal);if(r.error)throw r.error;
 try{shiftReviewResponse(r.data,org,actor.userId,{shift,operation,data,cursor});}catch{return res.status(503).json({error:'invalid_response'});}return res.status(200).json(r.data);
 }catch(e){const[status,error]=reviewError(e);return res.status(status).json({error});}
};}
export default createShiftReviewsHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal})}})});
