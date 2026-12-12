import React,{useEffect,useMemo} from 'react';
import {MapContainer,TileLayer,CircleMarker,Polyline,GeoJSON,Tooltip,useMap} from 'react-leaflet';
import {localReportTime} from '../lib/reportTime';
import 'leaflet/dist/leaflet.css';
function Fit({points}){const map=useMap();useEffect(()=>{map.invalidateSize();if(points.length)map.fitBounds(points,{padding:[24,24],maxZoom:17,animate:false});},[map,points]);return null;}
export function coverageGeometry(geometry,anchor=0){
 if(!geometry||!['Polygon','MultiPolygon'].includes(geometry.type))return null;
 const coordinates=value=>typeof value[0]==='number'?[value[0]-anchor>180?value[0]-360:value[0]-anchor< -180?value[0]+360:value[0],...value.slice(1)]:value.map(coordinates);
 return {...geometry,coordinates:coordinates(geometry.coordinates)};
}
export default function CoverageMap({result,people,w,language,links=false,grid=null,gridMode='points',gw={},onInspect=null}){
 const points=result.points,byId=useMemo(()=>new Map(points.map(p=>[p.id,p])),[points]),anchor=points[0]?.lng??0;
 const geofences=useMemo(()=>result.geofences.map(g=>({...g,geometry:coverageGeometry(g.geojson,anchor)})).filter(g=>g.geometry),[result.geofences,anchor]);
 const location=p=>[p.lat,p.lng-anchor>180?p.lng-360:p.lng-anchor< -180?p.lng+360:p.lng];
 const bounds=useMemo(()=>{const used=new Set(points.map(p=>p.geofence_id)),out=points.map(p=>[p.lat,p.lng-anchor>180?p.lng-360:p.lng-anchor< -180?p.lng+360:p.lng]);const add=coords=>{if(typeof coords[0]==='number')out.push([coords[1],coords[0]]);else coords.forEach(add);};geofences.filter(g=>!points.length||used.has(g.id)).forEach(g=>add(g.geometry.coordinates));return out;},[points,geofences,anchor]);
 return <div className="h-[420px] min-h-[300px] overflow-hidden rounded-xl border" aria-label={w.title}>
  <MapContainer center={[0,0]} zoom={2} style={{height:'100%',width:'100%'}} preferCanvas scrollWheelZoom>
   <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
   <Fit points={bounds}/>
   {geofences.map(g=><GeoJSON key={g.id} data={g.geometry} style={{color:'#2563eb',weight:2,fillOpacity:0.02}}><Tooltip>{g.name} · {w.legendFence}</Tooltip></GeoJSON>)}
   {gridMode!=='points'&&grid?.cells.map(cell=><GeoJSON key={grid.size+':'+cell.id+':'+gridMode} data={coverageGeometry(cell.geometry,anchor)} style={{color:'#7c3aed',weight:gridMode==='grid'?1:0,fillColor:'#7c3aed',fillOpacity:gridMode==='grid'?0.15+0.45*cell.count/Math.max(1,grid.max_count):0.3}}><Tooltip>{gw.legend}<br/>{gw.perCell}: {cell.count}</Tooltip></GeoJSON>)}
   {links&&result.segments.map((ids,index)=><Polyline key={index} positions={ids.map(id=>byId.get(id)).filter(Boolean).map(location)} pathOptions={{color:'#64748b',weight:2,dashArray:'5 7',opacity:0.7}}><Tooltip>{w.linksHelp}</Tooltip></Polyline>)}
   {points.map(p=><CircleMarker key={p.id} center={location(p)} radius={4} eventHandlers={onInspect?{click:()=>onInspect(p.id)}:undefined} pathOptions={{color:'#047857',weight:1,fillColor:'#10b981',fillOpacity:0.8}}><Tooltip>{people.get(p.user_id)||w.unknownName}<br/>{localReportTime(p.recorded_at,language)}<br/>{w.pointAccuracy}: {p.accuracy} m{onInspect&&<><br/>{w.inspectHint}</>}</Tooltip></CircleMarker>)}
  </MapContainer>
 </div>;
}
