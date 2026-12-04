import {createServer} from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {readFile,open} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {observerPilotPlan,consumeObserverCredential} from '../../lib/automation-observer-credentials.js';
import {runObserver} from '../../lib/automation-observer.js';
import {createObserverJournal,recoverObserverJournal} from '../../lib/automation-observer-journal.js';
import {basename} from 'node:path';

export async function startLocalObserver({org,user,publishableKey,output,request,run=runObserver,now=Date.now,loginMs=600000}){
 const plan=observerPilotPlan({org,user});
 let publicKey=false;
 if(typeof publishableKey==='string'&&publishableKey.startsWith('sb_publishable_'))publicKey=true;
 else try{const p=JSON.parse(Buffer.from(publishableKey.split('.')[1],'base64url').toString());publicKey=p.role==='anon'&&p.ref==='mujwsfhkocsuuahlrssn';}catch{}
 if(!publicKey||process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0')throw Error('public_preview_config_required');
 const report=await open(output,'wx',0o600),nonce=randomBytes(24).toString('hex'),prefix='/'+nonce+'/';
 const journalPath=output+'.journal.jsonl';let journal;
 try{journal=await createObserverJournal(journalPath,{org,user,now});}catch(e){await report.close();throw e;}
 const assets=fileURLToPath(new URL('../../scripts/observer-login/',import.meta.url));
 let state={state:'awaiting_login',samples:0},credential=null,timer,deadline,origin,finishing=false;
 const controller=new AbortController();let resolveDone;
 const done=new Promise(r=>resolveDone=r);
 async function finish(result){
  if(finishing)return;finishing=true;
  credential?.dispose();controller.abort();clearTimeout(timer);clearTimeout(deadline);
  let record;
  try{await journal.finish(result.complete===true&&journal.count===plan.samples,result.complete===true?'completed':result.error==='login_expired'?'expired':'aborted');await journal.close();const receipt=await recoverObserverJournal(journalPath);record={...result,project:'mujwsfhkocsuuahlrssn',org_id:org,user_id:user,rehearsal:false,journal:{file:basename(journalPath),sha256:receipt.journal_sha256,complete:receipt.complete}};const payload=JSON.stringify(record,null,2)+'\n';await report.writeFile(payload);await report.sync();state={state:'closed',samples:record.samples_recorded||0};resolveDone({state:'closed',samples:state.samples,sha256:createHash('sha256').update(payload).digest('hex'),journal_sha256:receipt.journal_sha256});}
  catch{resolveDone({state:'report_failed'});}
  finally{await journal.close();await report.close();server.close();server.closeIdleConnections();}
 }
 const server=createServer(async(req,res)=>{
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
   'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' https://mujwsfhkocsuuahlrssn.supabase.co; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"};
  const send=(code,value,type='application/json')=>{res.writeHead(code,{...headers,'Content-Type':type});res.end(type==='application/json'?JSON.stringify(value):value);};
  try{
   if(req.headers.host!==new URL(origin).host||!req.url?.startsWith(prefix))return send(404,{error:'not_found'});
   const path=req.url.slice(prefix.length);
   if(req.method==='GET'&&['','app.js','style.css'].includes(path))return send(200,await readFile(assets+(path||'index.html'),'utf8'),path==='app.js'?'text/javascript':path==='style.css'?'text/css':'text/html');
   if(req.method==='GET'&&path==='config')return send(200,{publishableKey});
   if(req.method==='GET'&&path==='status')return send(200,state);
   if(req.method!=='POST'||path!=='session')return send(405,{error:'method_not_allowed'});
   if(req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403,{error:'invalid_origin'});
   if(state.state!=='awaiting_login')return send(409,{error:'already_used'});
   let raw='',bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>12288)return send(413,{error:'too_large'});raw+=chunk.toString('utf8');}
   const body=JSON.parse(raw);raw='';
   if(!body||Object.keys(body).length!==1||typeof body.access_token!=='string')return send(400,{error:'invalid_request'});
   if(state.state!=='awaiting_login')return send(409,{error:'already_used'});
   state={state:'authorizing',samples:0};
   try{credential=consumeObserverCredential({GEOFIELD_OBSERVER_BEARER:body.access_token},plan,{now,...(request?{request}:{})});}
   catch{state={state:'rejected',samples:0};return send(403,{error:'session_rejected'});}
   finally{body.access_token='';}
   clearTimeout(timer);deadline=setTimeout(()=>controller.abort(),plan.maximumMs);
   state={state:'running',samples:0};send(202,{accepted:true});
   run({samples:plan.samples,intervalMs:plan.intervalMs,now,read:()=>credential.read(controller.signal),onSample:async r=>{await journal.sample(r);state={state:'running',samples:r.index+1,last_read_ok:r.read_ok};}})
    .then(finish,()=>finish({protocol:'geofield-observer-run-1',complete:false,error:'observer_run_failed',actions_executed:0,continuous_monitoring:false}));
  }catch{if(!res.headersSent)send(400,{error:'invalid_request'});}
 });
 server.requestTimeout=10000;server.headersTimeout=10000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 origin='http://127.0.0.1:'+server.address().port;
 timer=setTimeout(()=>finish({protocol:'geofield-observer-run-1',complete:false,error:'login_expired',actions_executed:0,continuous_monitoring:false}),loginMs);
 return {url:origin+prefix,origin,done,status:()=>({...state}),close:()=>finish({complete:false,error:'operator_stopped',actions_executed:0,continuous_monitoring:false})};
}
