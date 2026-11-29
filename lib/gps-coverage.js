// Stage 3A backend foundation. No UI/API is enabled until the read contract is installed.
const validTime=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
const validNumber=value=>typeof value==='number'&&Number.isFinite(value);
export async function collectGpsCoveragePages(readPage,request,isCurrent=()=>true){
 const {org,actor,from,to,user=null,geofence=null,limit=500}=request;
 if(!org||!actor||!validTime(from)||!validTime(to)||Date.parse(to)<=Date.parse(from)||Date.parse(to)-Date.parse(from)>86400000||!Number.isInteger(limit)||limit<1||limit>1000)throw Error('invalid_request');
 const all=[],ids=new Set(),cursors=new Set();let first=null,cursor=null;
 for(let pageNumber=0;pageNumber<100;pageNumber++){
  if(!isCurrent())throw Error('coverage_cancelled');
  const page=await readPage({p_org:org,p_actor:actor,p_from:from,p_to:to,p_user:user,p_geofence:geofence,p_limit:limit,p_snapshot:first?.snapshot_at??null,p_context:first?.context_hash??null,p_after_at:cursor?.recorded_at??null,p_after_id:cursor?.id??null});
  if(!isCurrent())throw Error('coverage_cancelled');
  if(page?.schema_version!==1||page.source!=='assigned_route_positions'||page.historical_scope!=='current_assignments_and_geometry'||!validTime(page.snapshot_at)||!/^[a-f0-9]{32}$/.test(page.context_hash)||!Array.isArray(page.items)||page.items.length>limit||typeof page.has_more!=='boolean'||!Number.isInteger(page.excluded_without_receipt)||page.excluded_without_receipt<0||Date.parse(page.window_from)!==Date.parse(from)||Date.parse(page.window_to)!==Date.parse(to))throw Error('invalid_coverage_page');
  if(first&&(page.context_hash!==first.context_hash||page.snapshot_at!==first.snapshot_at||page.excluded_without_receipt!==first.excluded_without_receipt))throw Error('coverage_context_changed');
  first??=page;
  for(const item of page.items){
   if(!item?.id||ids.has(item.id)||item.org_id!==org||!item.user_id||!item.geofence_id||!item.assignment_id||(user&&item.user_id!==user)||(geofence&&item.geofence_id!==geofence)||!validTime(item.recorded_at)||!validTime(item.created_at)||Date.parse(item.recorded_at)<Date.parse(from)||Date.parse(item.recorded_at)>=Date.parse(to)||Date.parse(item.created_at)>Date.parse(first.snapshot_at))throw Error('invalid_coverage_page');
   ids.add(item.id);all.push(item);if(all.length>10000)throw Error('coverage_window_too_large');
  }
  if(!page.has_more){if(page.next_cursor!==null)throw Error('invalid_coverage_page');return {...first,org_id:org,items:all,next_cursor:null,has_more:false,complete:true,page_count:pageNumber+1};}
  const next=page.next_cursor,last=page.items.at(-1),key=JSON.stringify(next);
  if(!last||next?.id!==last.id||next?.recorded_at!==last.recorded_at||cursors.has(key))throw Error('invalid_coverage_cursor');
  cursors.add(key);cursor=next; // Preserve original timestamptz text, including microseconds.
 }
 throw Error('coverage_incomplete');
}
function distance(a,b){const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlng=(b.lng-a.lng)*rad,h=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlng/2)**2;return 6371008.8*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));}
export function analyzeGpsPresence(dataset,{maxAccuracyM=50,maxGapSeconds=300,maxSpeedKmh=180}={}){
 if(dataset?.complete!==true||dataset.has_more!==false||!Array.isArray(dataset.items)||dataset.items.length>10000)throw Error('coverage_incomplete');
 if(![maxAccuracyM,maxGapSeconds,maxSpeedKmh].every(x=>validNumber(x)&&x>0)||maxAccuracyM>1000||maxGapSeconds>3600||maxSpeedKmh>500)throw Error('invalid_quality_options');
 const org=dataset.org_id??dataset.items[0]?.org_id;
 const groups=new Map(),ids=new Set(),excluded={},breaks={signal_gap:0,speed_jump:0,ambiguous_time:0};let accepted=0,unknownMock=0;
 for(const row of dataset.items){
  if(!row.id||ids.has(row.id)||!row.org_id||row.org_id!==org||!row.user_id||!row.geofence_id||!row.assignment_id)throw Error('invalid_coverage_dataset');ids.add(row.id);
  const key=JSON.stringify([row.org_id,row.user_id,row.geofence_id,row.assignment_id]);
  let reason=null;
  if(!validTime(row.recorded_at))reason='invalid_time';
  else if(!validNumber(row.lat)||!validNumber(row.lng)||Math.abs(row.lat)>90||Math.abs(row.lng)>180)reason='invalid_coordinates';
  else if(row.is_mock===true||/^(simulation|simulated|demo)(?:[_: -]|$)/i.test(row.source||''))reason='simulated';
  else if(row.is_mock!=null&&typeof row.is_mock!=='boolean')reason='invalid_mock_state';
  else if(row.accuracy==null)reason='unknown_accuracy';
  else if(!validNumber(row.accuracy)||row.accuracy<0)reason='invalid_accuracy';
  else if(row.accuracy>maxAccuracyM)reason='poor_accuracy';
  if(reason)excluded[reason]=(excluded[reason]||0)+1;
  else{accepted++;if(row.is_mock==null)unknownMock++;}
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...row,time:Date.parse(row.recorded_at),reason});
 }
 const segments=[],points=[];let distanceM=0;
 for(const [track,rows] of groups){
  rows.sort((a,b)=>(a.time-b.time)||String(a.id).localeCompare(String(b.id)));let previous=null,segment=[];
  const flush=()=>{if(segment.length>1)segments.push({track,points:segment});segment=[];};
  for(const row of rows){
   if(row.reason){flush();previous=null;continue;}
   points.push(row);
   if(previous){
    const seconds=(row.time-previous.time)/1000,meters=distance(previous,row);let reason=null;
    if(seconds<=0&&meters>0)reason='ambiguous_time';
    else if(seconds>maxGapSeconds)reason='signal_gap';
    else if(seconds>0&&meters/seconds*3.6>maxSpeedKmh)reason='speed_jump';
    if(reason){breaks[reason]++;flush();}else distanceM+=meters;
   }
   segment.push(row);previous=row;
  }
  flush();
 }
 return {kind:'observed_gps_presence',source:dataset.source,historical_scope:dataset.historical_scope,context_hash:dataset.context_hash,snapshot_at:dataset.snapshot_at,window_from:dataset.window_from,window_to:dataset.window_to,quality_options:{maxAccuracyM,maxGapSeconds,maxSpeedKmh},received:dataset.items.length,accepted,rejected:dataset.items.length-accepted,excluded,breaks,unknown_mock_state:unknownMock,excluded_without_receipt:dataset.excluded_without_receipt??0,estimated_point_distance_m:distanceM,segments,points};
}
