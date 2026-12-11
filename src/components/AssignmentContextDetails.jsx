import React from 'react';
import CoverageMap from './CoverageMap';
import {localReportTime} from '../lib/reportTime';
import {assignmentContextWords} from '../lib/assignmentContextWords';
export default function AssignmentContextDetails({context:x,language}){
 const w=assignmentContextWords[language]||assignmentContextWords.es,r=x.references;
 const map=x.state==='complete'?{points:[],segments:[],geofences:x.candidates.map(c=>({id:c.geofence_id,name:c.geometry.version.name+' · '+c.geofence_id,geojson:c.geometry.version.geojson}))}:null;
 return <section className="space-y-3 rounded-xl border border-blue-300 bg-blue-50/30 p-3" aria-label={w.title}>
  <h3 className="text-lg font-semibold">{w.title}</h3><p className="text-sm text-slate-600">{w.scope}</p>
  <p role="status" className={x.state==='complete'?'text-blue-900':'rounded-lg bg-amber-50 p-3'}>{w[x.state]}</p>
  <p className="text-sm">{w.requested}: {localReportTime(x.requested_at,language)} · {w.snapshot}: {localReportTime(x.snapshot_at,language)}</p>
  <div className="rounded-lg border bg-white p-3 text-sm"><p>{w.refs}: {w[r.state]}</p>{r.reason&&<p className="mt-2 text-amber-900">{w[r.reason]}</p>}{r.required&&<p>{w.scanned}: {r.scanned} · {w.missing}: {r.unknown}</p>}</div>
  {x.candidates.map(c=><article className="min-w-0 break-words space-y-2 rounded-lg border bg-white p-3" key={c.geofence_id}>
   <h4 className="break-words font-semibold">{c.geometry?.version?.name||w.geometry} · {c.geofence_id}</h4>
   <p className="text-sm">{[c.via_direct?w.direct:null,c.via_source?w.source:null].filter(Boolean).join(' · ')}</p>
   {r.required&&<div className="text-sm"><p>{w.origin}: {c.reference?.state==='known'?(c.reference.version.data.source_geocerca_id||w.none):c.reference?w[c.reference.state]:w.unavailable}</p>{c.reference?.version&&<><p>{w.version} {c.reference.version.number} · {w.observed}: {localReportTime(c.reference.version.observed_at,language)}</p><p>{w.created}: {c.reference.version.data.source_created_at?localReportTime(c.reference.version.data.source_created_at,language):w.unavailable}</p></>}</div>}
   <p className="text-sm">{w.geometry}: {c.geometry?w[c.geometry.state]:w.unavailable}</p>
   {c.geometry?.version&&<p className="text-sm">{w.version} {c.geometry.version.number} · {w.observed}: {localReportTime(c.geometry.version.observed_at,language)}</p>}
   {c.geometry?.state==='known'&&c.geometry.version.active!==true&&<p className="text-sm text-amber-900">{w.inactive}</p>}
  </article>)}
  {map&&<CoverageMap key={x.assignment_id+'|'+x.requested_at+'|'+x.snapshot_at} result={map} people={new Map()} w={{title:w.map,legendFence:w.legend}} language={language}/>}
 </section>;
}
