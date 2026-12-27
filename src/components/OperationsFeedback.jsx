import {operationsWords} from '../lib/operationsWords';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {validateOperationsReceipt} from '../lib/operationsReceipts';
import {operationsErrorMessage} from '../lib/operationsErrors';
const tones={success:'border-emerald-300 bg-emerald-50 text-emerald-950',pending:'border-amber-300 bg-amber-50 text-amber-950',error:'border-red-300 bg-red-50 text-red-950',neutral:'border-slate-300 bg-slate-50 text-slate-950'};
export function OperationsNotice({id,text,tone='error',processing=false,w,onDismiss}){
 const [closed,setClosed]=useState(false);
 useEffect(()=>{setClosed(false);if(tone!=='success')return;const timer=setTimeout(()=>{setClosed(true);onDismiss?.();},5000);return()=>clearTimeout(timer);},[id,tone]);
 if(!text||closed)return null;
 return <div role={tone==='error'?'alert':'status'} aria-busy={processing||undefined} data-feedback-tone={tone} className={'flex items-start gap-3 rounded-xl border p-3 '+tones[tone]}>{processing&&<span aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"/>}<p className="grow">{text}</p><button type="button" className="underline" aria-label={w.feedbackDismiss} onClick={()=>{setClosed(true);onDismiss?.();}}>{w.feedbackDismiss}</button></div>;
}
export function feedbackErrorText(w,error){return w.feedbackErrors?.[error?.code]||operationsErrorMessage(w,error);}
export function feedbackAction(w,entry){return w.feedbackActions?.[entry.action]||w.title;}
export function useOperationsFeedback(rawApi,scope,userId){
 const [entries,setEntries]=useState([]),[processing,setProcessing]=useState(0);
 const alive=useRef(true),epoch=useRef(0),contexts=useRef(new Map()),seen=useRef(new Set()),attempts=useRef(new Map());
 const token=useMemo(()=>++epoch.current,[scope,rawApi]);
 const live=()=>alive.current&&epoch.current===token;
 useEffect(()=>{alive.current=true;setEntries([]);setProcessing(0);contexts.current=new Map();seen.current=new Set();attempts.current=new Map();return()=>{alive.current=false;};},[token]);
 const publish=(id,value,preserveError=false)=>{if(!live())return;setEntries(old=>{const at=old.findIndex(e=>e.scope===scope&&e.id===id);const next=preserveError&&old[at]?.tone==='error'?{...old[at],stage:'retrying'}:{id,scope,...value};return at<0?[...old,next]:old.map((e,i)=>i===at?next:e);});};
 const local=(body,orderId)=>{if(body?.org_id!==scope?.split(':')[0]||!body?.operation_id||!live())return;contexts.current.set(body.operation_id,{orderId});publish(body.operation_id,{action:body.action,tone:'pending',stage:'local'});};
 const trackRows=rows=>{
  if(!live())return;
  const known=new Map();
  const remember=(id,row)=>{if(typeof id!=='string')return;known.set(id,row);contexts.current.set(id,{orderId:row.orderId});};
  for(const row of rows||[]){
   if(row?.scope!==scope||row.type!=='operation')continue;
   remember(row.body?.operation_id,row);
   // Attached photos have their own operation UUID inside the parent's durable row.
   for(const photo of Array.isArray(row.photos)?row.photos:[]){
    if(row.archivedPhotos?.some(item=>item.id===photo.id))continue;
    const error=row.photoErrors?.[photo.id];
    remember(photo.operation_id,{orderId:row.orderId,state:error?error.status===409?'conflict':'denied':'photos',error:error?.code,error_status:error?.status});
   }
  }
  setEntries(old=>old.filter(e=>e.scope===scope&&(e.tone==='success'||known.has(e.id))).map(e=>{
   const row=known.get(e.id);
   return e.tone==='error'&&['conflict','denied'].includes(row?.state)?{...e,error:{code:row.error,status:row.error_status??(row.state==='conflict'?409:403)}}:e;
  }));
 };
 const api=useMemo(()=>{
  const observed=async(body=null,query={})=>{
   if(!live())return rawApi(body,query);
   setProcessing(n=>n+1);
   const validScope=body?.org_id===scope?.split(':')[0]&&typeof body?.operation_id==='string';
   const id=validScope?body.operation_id:null;
   let attempt;
   if(id){attempt=(attempts.current.get(id)||0)+1;attempts.current.set(id,attempt);if(!seen.current.has(id))publish(id,{action:body.action,tone:'pending',stage:'sending'},true);}
   const stillCurrent=()=>live()&&attempts.current.get(id)===attempt;
   try{
    const response=await rawApi(body,query);
    if(id){
     // UI-only observation. Never delay, replace or reject the dispatch result.
     const verify=async()=>{try{
      await validateOperationsReceipt(body,response,{userId,...contexts.current.get(id)});
      if(stillCurrent()){if(!seen.current.has(id)){seen.current.add(id);publish(id,{action:body.action,tone:'success',stage:'confirmed'});}else setEntries(old=>old.filter(e=>e.id!==id));}
     }catch(error){if(stillCurrent())publish(id,{action:body.action,tone:'error',error:{code:error?.code,status:error?.status}});}};
     void verify();
    }
    return response;
   }catch(error){if(id&&stillCurrent())publish(id,{action:body.action,tone:'error',error:{code:error?.code,status:error?.status}});throw error;}
   finally{if(live())setProcessing(n=>Math.max(0,n-1));}
  };
  // Exact read-only reconciliation capability, untouched by this observer.
  observed.reconcileHistorical=rawApi.reconcileHistorical;
  return observed;
 },[rawApi,token]);
 const dismiss=id=>{if(live())setEntries(old=>old.map(e=>e.id===id?{...e,closed:true}:e));};
 return {api,local,trackRows,entries:entries.filter(e=>e.scope===scope),processing:processing>0,hasConfirmation:seen.current.size>0,dismiss};
}
// Legacy panel state stores translated text. Resolve only known, exact catalog
// messages at render time: never rewrite records or infer a receipt from text.
export function localizedFeedbackMessage(message,w){
 const catalogs=Object.values(operationsWords);
 for(const key of ['local','synced','syncPending','syncComplete','error','conflict','denied','notSaved']){
  if(typeof message==='string'&&catalogs.some(words=>words[key]===message))return {text:w[key]||message,id:key};
 }
 for(const key of Object.keys(w.transportErrors||{}))if(catalogs.some(words=>words.transportErrors?.[key]===message))return {text:w.transportErrors[key],id:'transport:'+key};
 return {text:message,id:message};
}
export default function OperationsFeedback({feedback,message,syncState,syncConflict,busy,w}){
 const localized=localizedFeedbackMessage(message,w);message=localized.text;
 const entries=feedback.entries;
 const operationError=entries.some(e=>e.tone==='error'),operationPending=entries.some(e=>e.tone==='pending');
 const genericError=message&&![w.local,w.synced,w.syncPending,w.syncComplete].includes(message);
 const showMessage=message&&!(operationError&&([w.error,w.conflict,w.denied,...Object.values(w.transportErrors||{})].includes(message)))&&!(entries.length&&[w.local,w.synced].includes(message));
 const summary=syncState==='partial'?w.syncPartial:syncState==='conflict'?w.syncConflict:syncState==='pending'?w.syncPending:syncState==='not_saved'?w.notSaved:syncState==='complete'?w.feedbackRefreshed:null;
 const summaryTone=syncConflict||syncState==='not_saved'?'error':syncState==='pending'||syncState==='partial'?'pending':'neutral';
 const duplicateConflict=syncState==='conflict'&&[w.conflict,w.denied,w.syncConflict].includes(message);
 const showSummary=summary&&summary!==message&&!duplicateConflict&&!(syncState==='pending'&&operationPending)&&!(syncState==='conflict'&&operationError)&&!(syncState==='complete'&&feedback.hasConfirmation);
 return <div className="space-y-2" aria-label={w.feedbackTitle}>
 {entries.filter(entry=>!entry.closed).map(entry=>{const action=feedbackAction(w,entry),text=action+': '+(entry.tone==='success'?w.feedbackConfirmed:entry.stage==='sending'?w.feedbackProcessing:entry.tone==='pending'?w.feedbackLocal:feedbackErrorText(w,entry.error));return <OperationsNotice key={entry.id} id={entry.id+':'+entry.tone+':'+entry.stage+':'+(entry.error?.code||'')+':'+(entry.error?.status||'')} text={text} tone={entry.tone} processing={entry.stage==='sending'||entry.stage==='retrying'} w={w} onDismiss={()=>feedback.dismiss(entry.id)}/>;})}
 {showMessage&&<OperationsNotice id={'message:'+localized.id} text={message} tone={genericError?'error':message===w.local?'pending':'neutral'} w={w}/>}
 {showSummary&&<OperationsNotice id={'summary:'+syncState+':'+syncConflict} text={summary} tone={summaryTone} w={w}/>}
 {syncState==='partial'&&syncConflict&&summary!==w.syncConflict&&message!==w.syncConflict&&!operationError&&<OperationsNotice id="conflict-summary" text={w.syncConflict} tone="error" w={w}/>}
 {(busy||feedback.processing)&&!entries.some(e=>!e.closed&&(e.stage==='sending'||e.stage==='retrying'))&&<p role="status" aria-busy="true">{w.feedbackProcessing}</p>}
 </div>;
}
