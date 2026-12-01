import React,{useEffect,useRef,useState} from 'react';
import {authFetch} from '../lib/authFetch';
import {localTimeZone} from '../lib/reportTime';
const testOrg='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
export const pilot7dVisible=(host,search,org)=>host==='preview.tugeocercas.com'&&new URLSearchParams(search).get('pilot7d')==='1'&&org===testOrg;
export async function verifyPilotDownload(response,manifest){
 if(!response.ok)throw Error('download_failed');
 const length=response.headers.get('content-length'),size=Number(length),expectedType=manifest.format==='csv'?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
 if(length!==null&&!response.headers.get('content-encoding')&&(!Number.isInteger(size)||size<1||size>2097152||size!==manifest.byte_size)||response.headers.get('x-content-sha256')!==manifest.sha256||response.headers.get('content-type')?.split(';')[0]!==expectedType)throw Error('download_manifest_mismatch');
 const bytes=await response.arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 if(bytes.byteLength!==manifest.byte_size||digest!==manifest.sha256)throw Error('download_hash_mismatch');return {bytes,sha256:digest};
}
export function pilotManifest(v,org,user,job,format,operation){
 const a=v?.artifact;if(v?.schema_version!==1||v.kind!=='automation_run'||v.org_id!==org||v.user_id!==user||v.job_id!==job||v.operation_id!==operation||v.state!=='succeeded'||!uuid(a?.id)||a.format!==format||!Number.isInteger(a.byte_size)||a.byte_size<1||a.byte_size>2097152||!hash(a.sha256)||!hash(a.source_sha256)||!Number.isFinite(Date.parse(a.verified_at)))throw Error('invalid_pilot_response');return a;
}
const button='rounded-xl bg-emerald-700 px-4 py-2 text-white disabled:opacity-50';
export default function AutomationArtifactPilot({result,orgId,userId,query,language,request=authFetch}){
 const context=JSON.stringify([orgId,userId,result.source_versions,query,language,localTimeZone()]),key='geofield-preview-pilot7d:'+context;
 function restore(){try{return JSON.parse(sessionStorage.getItem(key))||{};}catch{return {};}}
 const records=useRef(restore()),alive=useRef(true),pending=useRef(false),abort=useRef(null);
 const [rows,setRows]=useState(records.current),[busy,setBusy]=useState(false),[error,setError]=useState(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;abort.current?.abort();};},[]);
 function update(format,values){records.current={...records.current,[format]:{...records.current[format],...values}};try{sessionStorage.setItem(key,JSON.stringify(records.current));}catch{/* In-memory IDs still protect this open page. */}if(alive.current)setRows(records.current);return records.current[format];}
 async function action(format,download=false){
  if(pending.current)return;pending.current=true;setBusy(true);setError(null);const controller=new AbortController();abort.current=controller;const timeout=setTimeout(()=>controller.abort(),70000);
  const json=async(path,body)=>{const response=await request(path,{cache:'no-store',signal:controller.signal,headers:{'x-automation-user':userId,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});const value=await response.json();if(!response.ok)throw Error(value.error||'request_failed');return value;};
  try{
   let row=records.current[format];if(!row){row=update(format,{request_operation:crypto.randomUUID(),run_operation:crypto.randomUUID()});}
   if(download){
    if(!uuid(row.job_id)||!row.manifest)throw Error('artifact_required');
    const response=await request('/api/automation-worker?'+new URLSearchParams({org_id:orgId,job_id:row.job_id}),{cache:'no-store',signal:controller.signal,headers:{'x-automation-user':userId}});
    const verified=await verifyPilotDownload(response,row.manifest);if(!alive.current)return;
    const url=URL.createObjectURL(new Blob([verified.bytes],{type:row.manifest.format==='csv'?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=url;a.download='piloto7d-'+row.job_id+'.'+format;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    update(format,{download_sha256:verified.sha256,download_verified:true});
   }else{
    if(!row.job_id){
     const v=await json('/api/automation',{org_id:orgId,operation_id:row.request_operation,request:{schema_version:1,format,group_by:query.group_by,language:['es','en','fr'].includes(language)?language:'es',time_zone:localTimeZone(),from:query.from||null,to:query.to||null,orders:result.source_versions.map(x=>({id:x.order_id,version:x.version}))}});
     if(v?.kind!=='automation_request'||v.org_id!==orgId||v.user_id!==userId||v.job?.org_id!==orgId||v.job?.operation_id!==row.request_operation||!uuid(v.job?.id))throw Error('invalid_pilot_response');
     row=update(format,{job_id:v.job.id});
    }
    const value=await json('/api/automation-worker',{org_id:orgId,job_id:row.job_id,operation_id:row.run_operation,action:'run'}),manifest=pilotManifest(value,orgId,userId,row.job_id,format,row.run_operation);
    if(row.manifest&&(row.manifest.id!==manifest.id||row.manifest.sha256!==manifest.sha256||row.manifest.byte_size!==manifest.byte_size))throw Error('replay_manifest_mismatch');
    row=update(format,{manifest,replay_verified:!!row.manifest});
    const state=await json('/api/automation?'+new URLSearchParams({org_id:orgId,mode:'execution',id:row.job_id}));
    if(state.org_id!==orgId||state.user_id!==userId||state.job_id!==row.job_id||state.execution?.state!=='succeeded'||state.execution.attempts!==1||state.history_truncated!==false||!Array.isArray(state.latest_events)||state.latest_events.filter(x=>x.action==='complete').length!==1)throw Error('pilot_state_mismatch');
    update(format,{attempts:state.execution.attempts,confirmations:1});
   }
  }catch(e){if(alive.current)setError(e.name==='AbortError'?'timeout: conserva los identificadores y repite la misma operación':e.message);}finally{clearTimeout(timeout);pending.current=false;if(alive.current)setBusy(false);}
 }
 return <section className="space-y-3 rounded-xl border border-amber-300 bg-white p-4" aria-label="Piloto 7D Preview"><h3 className="font-semibold">Piloto 7D · archivos privados · Test Limite Org</h3><p className="text-sm">Genera desde las órdenes consultadas, sube al almacenamiento privado y verifica la descarga. Repetir conserva los mismos identificadores.</p>{['csv','xlsx'].map(format=>{const row=rows[format],name=format.toUpperCase();return <article key={format} className="space-y-2 rounded-xl border p-3"><h4>{name}</h4><div className="flex flex-wrap gap-2"><button className={button} disabled={busy} onClick={()=>action(format)}>{row?.manifest?'Repetir '+name+' sin duplicar':'Generar '+name+' privado'}</button><button className={button} disabled={busy||!row?.manifest} onClick={()=>action(format,true)}>{'Descargar '+name+' y verificar'}</button></div>{row?.job_id&&<p className="break-all">Job {name}: {row.job_id}</p>}{row?.manifest&&<><p>Confirmado {name}: {row.manifest.byte_size} bytes · Artefacto: {row.manifest.id}</p><p className="break-all">SHA-256 {name}: {row.manifest.sha256}</p><p>Intentos {name}: {row.attempts??'verificando'} · Confirmaciones: {row.confirmations??'verificando'}</p></>}{row?.download_verified&&<p className="break-all text-emerald-800">Descarga {name} verificada: {row.download_sha256}</p>}{row?.replay_verified&&<p className="text-emerald-800">Repetición {name} verificada: mismo artefacto.</p>}</article>;})}{busy&&<p role="status">Procesando piloto privado…</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}</section>;
}
