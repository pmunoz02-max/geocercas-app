import React,{useMemo,useState} from 'react';
import {movementWords} from '../lib/movementWords';
import {localReportTime} from '../lib/reportTime';
export default function MovementPanel({movement,people,geofences,language}){
 const w=movementWords[language]||movementWords.es,[shown,setShown]=useState(100),format=n=>new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(n);
 const tracks=useMemo(()=>new Map((Array.isArray(movement?.tracks)?movement.tracks:[]).map(t=>[t.id,t])),[movement]),fences=useMemo(()=>new Map((geofences||[]).map(g=>[g.id,g.name])),[geofences]);
 if(!movement)return null;
 const valid=movement.kind==='estimated_point_displacement'&&movement.rule_version==='gps-displacement-v2'&&movement.field_validated===false&&Array.isArray(movement.tracks)&&new Set(movement.tracks.map(t=>t.id)).size===movement.tracks.length&&movement.counts&&['undetectable','slow','fast','indeterminate','insufficient'].every(k=>Number.isInteger(movement.counts[k])&&movement.counts[k]>=0)&&Array.isArray(movement.intervals)&&Object.values(movement.counts).reduce((a,b)=>a+b,0)===movement.intervals.length&&movement.intervals.every(i=>tracks.has(i.track_id)&&Object.hasOwn(movement.counts,i.state)&&Number.isFinite(Date.parse(i.from))&&Date.parse(i.to)>Date.parse(i.from)&&Number.isFinite(i.seconds)&&i.seconds>0);
 if(!valid)return <p role="alert" className="text-red-700">{w.unavailable}</p>;
 const rows=[...movement.intervals].sort((a,b)=>Date.parse(b.from)-Date.parse(a.from)||a.track_id.localeCompare(b.track_id));
 return <section className="space-y-3 rounded-xl border border-cyan-200 p-3">
  <h2 className="text-lg font-bold">{w.title}</h2><p className="text-sm text-slate-600">{w.intro}</p>
  <h3 className="text-sm font-semibold">{w.counts}</h3><div className="grid grid-cols-2 gap-2 lg:grid-cols-5">{Object.entries(movement.counts).map(([key,n])=><div key={key} className="rounded-lg bg-slate-50 p-2"><p className="text-sm">{w[key]}</p><strong>{format(n)}</strong></div>)}</div>
  <p className="text-sm text-slate-600">{w.help}</p><p className="rounded-lg bg-amber-50 p-2 text-sm">{w.limits}</p>
  {movement.zero_time_pairs>0&&<p className="text-sm">{w.zeros}: {format(movement.zero_time_pairs)}</p>}
  <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">{w.rules}</summary><p className="mt-2 text-sm">{movement.parameters.maxIntervalSeconds<30?w.shortWindow:w.ruleText.replace('{gap}',format(movement.parameters.maxIntervalSeconds)).replace('{speed}',format(movement.parameters.fastMaxKmh))}</p>{movement.parameters.fastMaxKmh<12&&<p className="mt-2 text-sm">{w.fastDisabled}</p>}<p className="mt-2 text-sm">{w.rangeHelp}</p></details>
  <details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold">{w.timeline} ({rows.length})</summary>{!rows.length&&<p>{w.empty}</p>}
  <div className="space-y-2">{rows.slice(0,shown).map((row,index)=>{const track=tracks.get(row.track_id);return <article key={row.track_id+':'+row.from+':'+index} className="min-w-0 space-y-1 rounded-lg border p-3 text-sm"><strong>{w[row.state]}</strong><p>{w.person}: {people.get(track.user_id)||track.user_id} · {w.fence}: {fences.get(track.geofence_id)||track.geofence_id}</p><p className="break-all text-xs text-slate-500">{w.assignment}: {track.assignment_id}</p><p>{localReportTime(row.from,language)} — {localReportTime(row.to,language)}</p><p>{w.seconds}: {format(row.seconds)} · {w.reason}: {w[row.reason]||w.unavailable}</p>{row.speed_range_kmh&&<p>{w.speed}: {format(row.speed_range_kmh[0])}–{format(row.speed_range_kmh[1])}</p>}</article>;})}</div>
  {rows.length>shown&&<button type="button" className="rounded-lg border px-3 py-2" onClick={()=>setShown(n=>n+100)}>{w.more}</button>}</details>
 </section>;
}
