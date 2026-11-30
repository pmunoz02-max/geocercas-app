import React,{useEffect,useMemo,useState} from 'react';
import {MapContainer,Polygon,Popup,TileLayer,useMap} from 'react-leaflet';
import {incidentConcentration,concentrationBand,concentrationBands,concentrationWords,concentrationCsvRows} from '../lib/incidentConcentration';
import {incidentCsv} from '../lib/incidentReport';
import 'leaflet/dist/leaflet.css';
function FitCells({cells}){const map=useMap();useEffect(()=>{const points=cells.flatMap(c=>c.geometry.coordinates[0].map(([x,y])=>[y,x]));if(points.length)map.fitBounds(points,{padding:[20,20],maxZoom:16,animate:false});},[map,cells]);return null;}
export default function IncidentConcentration({rows,complete,language,metadata}){
 const w=concentrationWords[language?.slice(0,2)]||concentrationWords.es,[size,setSize]=useState(100),[page,setPage]=useState(0);
 const result=useMemo(()=>{try{return incidentConcentration(rows,size,complete);}catch{return null;}},[rows,size,complete]);
 useEffect(()=>setPage(0),[rows,size]);
 const button='rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-50';
 function download(){if(!result?.cells.length)return;const url=URL.createObjectURL(new Blob([incidentCsv(concentrationCsvRows(result,metadata))],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='incidencias-concentracion-'+size+'m-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section aria-label={w.title} className="min-w-0 space-y-3 rounded-lg border border-blue-200 p-3">
  <h3 className="text-lg font-semibold">{w.title}</h3><p className="text-sm text-slate-600">{w.scope}</p><p className="text-sm text-slate-600">{w.projection}</p>
  <label className="block">{w.size}<select aria-label={w.size} className="mt-1 block rounded-lg border p-2" value={size} onChange={e=>setSize(Number(e.target.value))}>{[50,100,250].map(s=><option key={s} value={s}>{s} m</option>)}</select></label>
  {!result?<p role="alert" className="text-red-700">{w.error}</p>:<>
   <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">{[[w.source,result.input_count],[w.mapped,result.observation_count],[w.cells,result.cell_count],[w.invalid,result.invalid_count],[w.outside,result.outside_map_count]].map(([label,n])=><div key={label} className="rounded border bg-slate-50 p-2"><dt>{label}</dt><dd className="font-bold">{n}</dd></div>)}</dl>
   <p className="text-sm">{w.legend}</p><ul className="flex flex-wrap gap-4">{concentrationBands.map(b=><li key={b.label} className="flex items-center gap-2"><span aria-hidden="true" className="inline-block h-4 w-5 border border-blue-900" style={{background:b.color}}/>{b.label}</li>)}</ul>
   <button type="button" className={button} disabled={!result.cells.length} onClick={download}>{w.export}</button>
   {!result.cells.length?<p>{w.empty}</p>:<>
    <MapContainer className="relative z-0 h-80 w-full rounded-lg sm:h-96" center={[0,0]} zoom={2} scrollWheelZoom={false} preferCanvas><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'/><FitCells cells={result.cells}/>{result.cells.map(c=><Polygon key={c.id} positions={c.geometry.coordinates[0].map(([x,y])=>[y,x])} pathOptions={{color:'#1e3a8a',weight:1,fillColor:concentrationBand(c.count).color,fillOpacity:0.75}}><Popup><strong>{w.cell}: {c.id}</strong><br/>{w.count}: {c.count}<br/>{w.size}: {result.size} m</Popup></Polygon>)}</MapContainer>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-emerald-50 text-slate-900"><tr><th className="p-2">{w.cell}</th><th className="p-2">{w.count}</th></tr></thead><tbody>{result.cells.slice(page*50,page*50+50).map(c=><tr key={c.id}><td className="border-t p-2">{c.id}</td><td className="border-t p-2">{c.count}</td></tr>)}</tbody></table></div>
    {result.cells.length>50&&<div className="flex flex-wrap items-center gap-3"><button className={button} disabled={!page} onClick={()=>setPage(p=>p-1)}>{w.previous}</button><span>{page+1} / {Math.ceil(result.cells.length/50)}</span><button className={button} disabled={(page+1)*50>=result.cells.length} onClick={()=>setPage(p=>p+1)}>{w.next}</button></div>}
   </>}
  </>}
 </section>;
}
