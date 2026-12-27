import React,{useEffect,useRef,useState} from 'react';
import {createOperationsUpdateMonitor,operationsUpdateWords} from '../lib/operationsUpdate';
export default function OperationsUpdateNotice({language='es'}){
 const [state,setState]=useState('current'),monitor=useRef(null);
 useEffect(()=>{const value=createOperationsUpdateMonitor({sw:navigator.serviceWorker,host:location.hostname,events:window,online:()=>navigator.onLine!==false,onState:setState});monitor.current=value;return()=>{value.stop();monitor.current=null;};},[]);
 const w=operationsUpdateWords[language?.slice(0,2)]||operationsUpdateWords.es;
 if(state==='current')return null;
 return <aside role="status" aria-live="polite" className="m-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-slate-900"><p>{w[state]}</p>{state!=='installing'&&<button type="button" className="rounded-lg border border-amber-500 p-2" onClick={()=>void monitor.current?.check()}>{w.check}</button>}</aside>;
}
