import {analyzeGpsPresence} from './gps-coverage.js';
// Versioned heuristics for observed net displacement, not a calibrated activity model.
// Accuracy radii are declared inputs; adding them does not create a confidence interval.
export const movementRules=Object.freeze({version:'gps-displacement-v1',minIntervalSeconds:30,maxIntervalSeconds:300,undetectableMaxKmh:0.5,slowMinKmh:0.5,slowMaxKmh:7,fastMinKmh:12});
function meters(a,b){const r=Math.PI/180,h=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lng-a.lng)*r/2)**2;return 6371008.8*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));}
export function classifyGpsMovement(dataset,quality={}){
 const analysis=analyzeGpsPresence(dataset,quality),from=Date.parse(dataset.window_from),to=Date.parse(dataset.window_to);
 if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from||to-from>86400000)throw Error('coverage_incomplete');
 const accepted=new Map(analysis.points.map(p=>[p.id,p])),edges=new Set(),groups=new Map();
 for(const segment of analysis.segments)for(let i=1;i<segment.points.length;i++)edges.add(JSON.stringify([segment.points[i-1].id,segment.points[i].id]));
 for(const p of dataset.items){const time=Date.parse(p.recorded_at);if(!Number.isFinite(time)||time<from||time>=to)throw Error('invalid_coverage_dataset');const key=JSON.stringify([p.org_id,p.user_id,p.geofence_id,p.assignment_id]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...p,time});}
 const tracks=[],intervals=[],counts={undetectable:0,slow:0,fast:0,indeterminate:0,insufficient:0};let zeroTimePairs=0;
 const maxInterval=Math.min(movementRules.maxIntervalSeconds,analysis.quality_options.maxGapSeconds);
 function append(track,start,end,state,reason,extra={}){if(end<=start)return;counts[state]++;intervals.push({track_id:track,from:new Date(start).toISOString(),to:new Date(end).toISOString(),seconds:(end-start)/1000,state,reason,...extra});}
 for(const [key,rows] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
  const [,user_id,geofence_id,assignment_id]=JSON.parse(key),track='t'+tracks.length;tracks.push({id:track,user_id,geofence_id,assignment_id});
  rows.sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));const duplicates=new Set();for(let i=1;i<rows.length;i++)if(rows[i].time===rows[i-1].time){duplicates.add(rows[i].time);zeroTimePairs++;}
  append(track,from,rows[0].time,'insufficient','window_edge');
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1],b=rows[i],seconds=(b.time-a.time)/1000;if(seconds<=0)continue;
   if(!accepted.has(a.id)||!accepted.has(b.id)){append(track,a.time,b.time,'insufficient','quality_rejected');continue;}
   if(duplicates.has(a.time)||duplicates.has(b.time)){append(track,a.time,b.time,'insufficient','ambiguous_time');continue;}
   if(seconds>maxInterval){append(track,a.time,b.time,'insufficient','signal_gap');continue;}
   if(!edges.has(JSON.stringify([a.id,b.id]))){append(track,a.time,b.time,'insufficient','quality_break');continue;}
   if(seconds<movementRules.minIntervalSeconds){append(track,a.time,b.time,'indeterminate','short_interval');continue;}
   const distance=meters(a,b),radius=a.accuracy+b.accuracy,lower=Math.max(0,distance-radius)/seconds*3.6,upper=(distance+radius)/seconds*3.6;
   let state='indeterminate',reason='uncertain_band';
   if(upper<=movementRules.undetectableMaxKmh){state='undetectable';reason='within_rule_band';}
   else if(lower>=movementRules.slowMinKmh&&upper<=movementRules.slowMaxKmh){state='slow';reason='within_rule_band';}
   else if(lower>=movementRules.fastMinKmh&&upper<=analysis.quality_options.maxSpeedKmh){state='fast';reason='within_rule_band';}
   if(state==='indeterminate'&&lower>movementRules.slowMaxKmh&&upper<movementRules.fastMinKmh)reason='between_bands';
   append(track,a.time,b.time,state,reason,{distance_m:distance,speed_range_kmh:[lower,upper]});
  }
  append(track,rows.at(-1).time,to,'insufficient','window_edge');
 }
 return {kind:'estimated_point_displacement',rule_version:movementRules.version,context_hash:dataset.context_hash,snapshot_at:dataset.snapshot_at,window_from:dataset.window_from,window_to:dataset.window_to,quality_options:analysis.quality_options,parameters:{...movementRules,maxIntervalSeconds:maxInterval,fastMaxKmh:analysis.quality_options.maxSpeedKmh},counts,tracks,intervals,zero_time_pairs:zeroTimePairs,unknown_mock_state:analysis.unknown_mock_state,field_validated:false};
}
