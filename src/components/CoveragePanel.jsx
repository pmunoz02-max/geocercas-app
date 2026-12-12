import CrewHistoryPanel from './CrewHistoryPanel';
import GpsObservationInspection from './GpsObservationInspection';
import GpsAttributionPeriodPanel from './GpsAttributionPeriodPanel';
import {gpsInspectionWords} from '../lib/gpsInspectionWords';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {coverageWords} from '../lib/coverageWords';
import {coverageClient,coveragePeriod,coverageQuery,coverageErrorKey} from '../lib/coverageClient';
import {localTimeZone,localReportTime} from '../lib/reportTime';
import CoverageMap from './CoverageMap';
import {coverageSummaryCsv,coverageExportWords,downloadCoverageSummary} from '../lib/coverageExport';
import CoverageHistoryPanel from './CoverageHistoryPanel';
import AssignmentHistoryPanel from './AssignmentHistoryPanel';
import MovementPanel from './MovementPanel';
import {observationGrid} from '../lib/coverageGrid';
import {coverageGridWords} from '../lib/coverageGridWords';
import {validateCoverageActivityResult} from '../../lib/coverage-activity';
const input='w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-slate-900';
const button='rounded-xl bg-emerald-700 px-4 py-3 text-white disabled:opacity-50';
export default function CoveragePanel({orgId,userId,transport}){
 const {i18n}=useTranslation(),language=i18n.language?.slice(0,2)||'es',w=coverageWords[language]||coverageWords.es;
 const api=useMemo(()=>transport||coverageClient(orgId,userId),[transport,orgId,userId]);
 const [setup,setSetup]=useState(null),[filters,setFilters]=useState({...coveragePeriod(),user:'',geofence:'',activity:'',accuracy:50,gap:300,speed:180}),[result,setResult]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState(null),[links,setLinks]=useState(false),[reload,setReload]=useState(0);
 const [inspectionPick,setInspectionPick]=useState(null);
 const iw=gpsInspectionWords[language]||gpsInspectionWords.es;
 const [exportError,setExportError]=useState(false),[resultQuery,setResultQuery]=useState(null);
 const ew=coverageExportWords[language]||coverageExportWords.es;
 const [gridMode,setGridMode]=useState('points'),[gridSize,setGridSize]=useState(100);
 const gw=coverageGridWords[language]||coverageGridWords.es;
 const grid=useMemo(()=>{if(!result)return null;try{return observationGrid(result,gridSize);}catch{return null;}},[result,gridSize]);
 const alive=useRef(true),generation=useRef(0),controller=useRef(null);
 useEffect(()=>{alive.current=true;const gen=++generation.current,abort=new AbortController();controller.current?.abort();controller.current=abort;setInspectionPick(null);setSetup(null);setResult(null);setResultQuery(null);setExportError(false);setError(null);setBusy(true);
  api({mode:'setup'},abort.signal).then(value=>{if(!alive.current||gen!==generation.current)return;if(!Array.isArray(value.geofences)||!Array.isArray(value.people)||(value.activities!==undefined&&!Array.isArray(value.activities)))throw Error('coverage_incomplete');setSetup(value);setFilters({...coveragePeriod(value.latest_recorded_at),user:'',geofence:'',activity:'',accuracy:50,gap:300,speed:180});}).catch(e=>{if(alive.current&&gen===generation.current&&e.name!=='AbortError')setError(coverageErrorKey(e));}).finally(()=>{if(alive.current&&gen===generation.current)setBusy(false);});
  return()=>{alive.current=false;generation.current++;controller.current?.abort();};
 },[api,orgId,userId,reload]);
 const people=useMemo(()=>new Map((setup?.people||[]).map((p,i)=>[p.id,p.label||w.unknownName+' '+(i+1)])),[setup,w.unknownName]);
 function change(values){generation.current++;controller.current?.abort();setFilters(old=>({...old,...values}));setInspectionPick(null);setResult(null);setResultQuery(null);setExportError(false);setError(null);setBusy(false);}
 async function query(e){e.preventDefault();if(busy||!setup)return;setInspectionPick(null);setResult(null);setResultQuery(null);setExportError(false);setError(null);let params;try{params=coverageQuery(filters);}catch{setError('invalid');return;}
  const gen=++generation.current,abort=new AbortController();controller.current?.abort();controller.current=abort;setBusy(true);setLinks(false);
  try{const value=await api(params,abort.signal);if(!alive.current||gen!==generation.current)return;if(value.complete!==true||value.org_id!==orgId||value.summary?.kind!=='observed_gps_presence'||!Array.isArray(value.points)||!Array.isArray(value.segments))throw Error('coverage_incomplete');if(value.movement&&(value.movement.context_hash!==value.summary.context_hash||Date.parse(value.movement.window_from)!==Date.parse(value.summary.window_from)||Date.parse(value.movement.window_to)!==Date.parse(value.summary.window_to)||JSON.stringify(value.movement.quality_options)!==JSON.stringify(value.summary.quality_options)))throw Error('coverage_incomplete');validateCoverageActivityResult(value,params.activity||null);setResult(value);setResultQuery({...params});}
  catch(e){if(alive.current&&gen===generation.current&&e.name!=='AbortError')setError(coverageErrorKey(e));}
  finally{if(alive.current&&gen===generation.current)setBusy(false);}
 }
 function exportSummary(){try{setExportError(false);downloadCoverageSummary(coverageSummaryCsv(result,{orgId,query:resultQuery,language,grid}));}catch{setExportError(true);}}
 const s=result?.summary,format=n=>new Intl.NumberFormat(language,{maximumFractionDigits:1}).format(n);
 return <section className="mx-auto my-6 max-w-6xl space-y-5 rounded-2xl border border-emerald-100 bg-white p-4 sm:p-6">
  <div><h1 className="text-2xl font-bold text-slate-900">{w.title}</h1><p className="mt-1 text-slate-600">{w.intro}</p></div>
  <p className="text-sm text-slate-600">{w.zone}: {localTimeZone()}</p>
  <form onSubmit={query} className="space-y-4" noValidate>
   <div className="flex flex-wrap gap-2"><button type="button" className="rounded-lg border px-3 py-2" disabled={!setup} onClick={()=>change(coveragePeriod(setup.latest_recorded_at))}>{w.latest}</button><button type="button" className="rounded-lg border px-3 py-2" disabled={!setup} onClick={()=>change(coveragePeriod())}>{w.now}</button></div>
   <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {['from','to'].map(k=><label key={k} className="min-w-0 text-sm font-medium">{w[k]}<input className={input} type="datetime-local" disabled={!setup} value={filters[k]} onInput={e=>change({[k]:e.target.value})} onChange={e=>change({[k]:e.target.value})}/></label>)}
    <label className="text-sm font-medium">{w.person}<select className={input} disabled={!setup} value={filters.user} onChange={e=>change({user:e.target.value})}><option value="">{w.all}</option>{[...people].map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <label className="text-sm font-medium">{w.fence}<select className={input} disabled={!setup} value={filters.geofence} onChange={e=>change({geofence:e.target.value})}><option value="">{w.all}</option>{setup?.geofences.map(g=><option key={g.id} value={g.id}>{g.name||w.fence}</option>)}</select></label>
    <label className="text-sm font-medium">{w.activity}<select className={input} disabled={!setup} value={filters.activity||''} onChange={e=>change({activity:e.target.value})}><option value="">{w.all}</option>{(setup?.activities||[]).map(a=><option key={a.id} value={a.id}>{a.label||w.unknownActivity}{a.active===false?' · '+w.inactiveActivity:''}</option>)}</select></label>
   </div>
   <p className="text-sm text-slate-600">{w.activityHelp}</p>
   <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{[['accuracy',1,1000],['gap',1,3600],['speed',1,500]].map(([key,min,max])=><label key={key} className="text-sm font-medium">{w[key]}<input className={input} type="number" min={min} max={max} step="1" disabled={!setup} value={filters[key]} onChange={e=>change({[key]:e.target.value})}/></label>)}</div>
   <p className="text-sm text-slate-600">{w.qualityHelp}</p>
   <button className={button} disabled={busy||!setup}>{busy?w.loading:w.apply}</button>
  </form>
  <CrewHistoryPanel api={api} orgId={orgId} userId={userId} people={setup?.people||[]} language={language}/>
  <CoverageHistoryPanel api={api} orgId={orgId} language={language}/>
  <AssignmentHistoryPanel api={api} orgId={orgId} userId={userId} language={language}/>
  {setup&&<GpsAttributionPeriodPanel api={api} orgId={orgId} userId={userId} people={setup.people} latestAt={setup.latest_recorded_at} language={language}/>}
  {error&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{w[error]||w.error} {!setup&&<button type="button" className="underline" onClick={()=>setReload(n=>n+1)}>{w.retry}</button>}</p>}
  {result&&<div className="space-y-4">
   <div className="space-y-2"><button type="button" className={button} disabled={!grid||!resultQuery} onClick={exportSummary}>{ew.button}</button><p className="text-sm text-slate-600">{ew.help}</p>{exportError&&<p role="alert" className="text-red-700">{ew.error}</p>}</div>
   <p className="text-sm text-slate-600">{w.selectedPeriod}: {localReportTime(s.window_from,language)} — {localReportTime(s.window_to,language)}<br/>{w.receipt}: {localReportTime(s.snapshot_at,language)}</p>
   <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{[['points',s.received],['accepted',s.accepted],['rejected',s.rejected],['gaps',s.breaks.signal_gap],['jumps',s.breaks.speed_jump],['distance',s.estimated_point_distance_m]].map(([key,n])=><div key={key} className="rounded-xl border bg-slate-50 p-3"><p className="text-sm text-slate-600">{w[key]}</p><strong className="text-xl">{format(n)}</strong></div>)}</div>
   <p className="text-sm text-slate-600">{w.scope}</p>
   {result.activity_filter&&<div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm"><p><strong>{w.activitySelected}: {result.activity_filter.label||w.unknownActivity}</strong></p><p>{w.activitySourcePoints}: {result.activity_filter.base_received} · {w.activityOther}: {result.activity_filter.other_activity} · {w.activityUnknown}: {result.activity_filter.unknown_activity}</p>{result.activity_filter.excluded_without_receipt_unscoped>0&&<p>{w.activityUnknownReceipt}: {result.activity_filter.excluded_without_receipt_unscoped}</p>}</div>}
   {!!s.unknown_mock_state&&<p className="rounded-xl bg-amber-50 p-3 text-sm">{w.unknownMock}: {s.unknown_mock_state}</p>}
   {!!s.excluded_without_receipt&&<p className="rounded-xl bg-amber-50 p-3 text-sm">{w.unknownReceipt}: {s.excluded_without_receipt}</p>}
   {s.accepted===0&&<p role="status" className="rounded-xl border p-3">{w.empty}</p>}
   <MovementPanel movement={result.movement} people={people} geofences={result.geofences} language={language}/>
   <div className="space-y-3 rounded-xl border border-violet-200 p-3">
    <h2 className="font-semibold">{gw.title}</h2>
    <div className="grid gap-3 sm:grid-cols-2">
     <label className="text-sm">{gw.mode}<select className={input} value={gridMode} onChange={e=>setGridMode(e.target.value)}>{['points','grid','footprint'].map(k=><option key={k} value={k}>{gw[k]}</option>)}</select></label>
     <label className="text-sm">{gw.size}<select className={input} value={gridSize} onChange={e=>setGridSize(Number(e.target.value))}>{[50,100,250].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
    </div>
    {grid?<p className="text-sm">{gw.cells}: <strong>{format(grid.cell_count)}</strong> · {gw.observations}: <strong>{format(grid.observation_count)}</strong></p>:<p role="alert" className="text-red-700">{gw.error}</p>}
    <p className="text-sm text-slate-600">{gw.help}</p><p className="text-sm text-slate-600">{gw.projection}</p><p className="rounded-lg bg-amber-50 p-2 text-sm">{gw.warning}</p>
   </div>
   <CoverageMap grid={grid} gridMode={gridMode} gw={gw} key={s.context_hash+JSON.stringify(s.quality_options)} result={result} people={people} w={{...w,inspectHint:iw.mapHint}} language={language} links={links} onInspect={id=>setInspectionPick({id})}/>
   <GpsObservationInspection key={orgId+'|'+userId+'|'+s.context_hash+JSON.stringify(resultQuery)} api={api} orgId={orgId} userId={userId} points={result.points} maxAccuracy={s.quality_options.maxAccuracyM} pick={inspectionPick} language={language}/>
   <div className="flex flex-wrap gap-4 text-sm"><span className="text-emerald-800">● {w.legendPoints}</span><span className="text-blue-700">□ {w.legendFence}</span>{gridMode!=='points'&&<span className="text-violet-700">■ {gw.legend}</span>}</div>
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={links} onChange={e=>setLinks(e.target.checked)}/><span>{w.links}<br/><span className="text-slate-600">{w.linksHelp}</span></span></label>
   {(Object.keys(s.excluded).length>0||s.breaks.ambiguous_time>0)&&<details className="rounded-xl border p-3"><summary className="cursor-pointer font-medium">{w.details}</summary>{Object.entries(s.excluded).map(([reason,n])=><p key={reason} className="mt-2 text-sm">{w.reasons[reason]||w.error}: {n}</p>)}{!!s.breaks.ambiguous_time&&<p className="mt-2 text-sm">{w.ambiguous}: {s.breaks.ambiguous_time}</p>}</details>}
  </div>}
 </section>;
}
