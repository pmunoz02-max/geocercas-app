import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useAuth} from '../context/auth.js';
import {getMemoryAccessToken} from '../lib/supabaseClient';
import {trackerHealthClient} from '../lib/trackerHealthClient';
import {trackerHealthResponse} from '../../lib/tracker-health.js';
import {uuid} from '../../lib/automation-primitives.js';
import {localReportTime} from '../lib/reportTime';
import {trackerHealthWords} from '../lib/trackerHealthWords';

export default function TrackerHealthPanel({orgId,actorId,subjectId,language='es',runtime=null,startRequested=false,transport}) {
 const auth=useAuth(),context=useRef();
 context.current=runtime ? {orgId:runtime.orgId,userId:runtime.trackerUserId,role:'tracker',token:runtime.runtimeToken,runtime:true} :
  {orgId:auth.currentOrgId||auth.activeOrgId,userId:auth.user?.id,role:auth.currentRole,token:getMemoryAccessToken(),runtime:false};
 const c=context.current,w=trackerHealthWords[language]||trackerHealthWords.es;
 const key=[orgId,actorId,subjectId,c.role,c.runtime].join(':');
 const [state,setState]=useState(null),lock=useRef(false),controller=useRef(null),sequence=useRef(0);
 const api=useMemo(()=>trackerHealthClient({getContext:()=>context.current}),[]);
 useEffect(()=>()=>{sequence.current++;controller.current?.abort();lock.current=false;},[key,c.token]);
 const matches=state?.key===key&&state?.token===c.token;
 const busy=matches&&state.busy,data=matches?state.data:null,error=matches?state.error:null;
 const authorized=uuid(orgId)&&uuid(actorId)&&uuid(subjectId)&&c.orgId===orgId&&c.userId===actorId&&
  (['owner','admin'].includes(c.role)||c.role==='tracker'&&actorId===subjectId);
 async function load(){
  if(lock.current||!authorized)return;lock.current=true;const id=++sequence.current,currentKey=key,currentToken=c.token;
  const stop=new AbortController();controller.current=stop;setState({key,token:c.token,busy:true});
  try{
   const raw=await (transport||api)(subjectId,stop.signal);
   const value=trackerHealthResponse(raw,orgId,actorId,subjectId);
   if(id===sequence.current&&!stop.signal.aborted&&context.current.token===currentToken)
    setState({key:currentKey,token:currentToken,data:value,busy:false});
  }catch(e){if(id===sequence.current&&!stop.signal.aborted)setState({key:currentKey,token:currentToken,busy:false,error:e.status===426?'update':[401,403].includes(e.status)?'denied':'error'});}
  finally{if(id===sequence.current)lock.current=false;}
 }
 const status=signal=>signal?.state==='observed'?w.observed:signal?.state==='no_evidence'?w.no_evidence:signal?.state==='unavailable'?w.unavailable:w.unknown;
 return <section aria-label={w.title} className="space-y-3 rounded-xl border border-emerald-200 bg-white p-4 text-sm text-slate-900">
  <h2 className="text-lg font-semibold">{w.title}</h2><p>{w.notice}</p>
  {!uuid(subjectId)&&<p>{w.choose}</p>}
  <button type="button" onClick={load} disabled={!authorized||busy} className="rounded-xl border border-emerald-700 px-4 py-2 disabled:opacity-50">{busy?w.busy:w.load}</button>
  {error&&<p role="alert">{w[error]}</p>}
  {data&&<p>{w.queried}: {localReportTime(data.queried_at,language)}</p>}
  <dl className="grid gap-3 sm:grid-cols-2">
   <div><dt className="font-semibold">{w.service}</dt><dd>{startRequested?w.start_requested:w.unknown}</dd></div>
   <div><dt className="font-semibold">{w.communication}</dt><dd>{status(data?.communication)}</dd>{data?.communication.seen_at&&<dd>{w.seen}: {localReportTime(data.communication.seen_at,language)}</dd>}</div>
   <div><dt className="font-semibold">{w.persistence}</dt><dd>{status(data?.persistence)}</dd>{data?.persistence.captured_at&&<dd>{w.captured}: {localReportTime(data.persistence.captured_at,language)}</dd>}{data?.persistence.received_at&&<dd>{w.received}: {localReportTime(data.persistence.received_at,language)}</dd>}</div>
   <div><dt className="font-semibold">{w.synchronization}</dt><dd>{w.unknown}</dd></div>
  </dl><p>{w.nativeUnknown}</p><p>{w.pipeline}</p>
 </section>;
}
