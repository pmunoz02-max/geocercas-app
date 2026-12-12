import {crewModes,crewHistoryQuery,validateCrewMembershipHistory,validateUserObservedCrews,validateGpsCrewContext} from '../../lib/crew-observed-context.js';
import {gpsAttributionPageQuery,validateGpsAttributionPage} from '../../lib/gps-attribution-page.js';
import {decodeGpsAttributionCursor,encodeGpsAttributionCursor} from './attribution-cursor.js';
import {validateGpsObservedAttribution} from '../../lib/gps-observed-attribution.js';
import {validateAssignmentObservedContext} from '../../lib/assignment-observed-context.js';
import {validateGeofenceReferenceHistory} from '../../lib/geofence-reference-history.js';
import {createClient} from '@supabase/supabase-js';
import {createHash} from 'node:crypto';
import {identifyOperationsActor,operationsPreview} from '../operations/index.js';
import {uuid} from '../api-lib/visits.js';
import {collectGpsCoveragePages,analyzeGpsPresence} from '../../lib/gps-coverage.js';
import {classifyGpsMovement} from '../../lib/gps-movement.js';
import {validateAssignmentHistory} from '../../lib/assignment-history.js';
import {validateGeofenceHistory} from '../../lib/geofence-history.js';
import {coverageActivities,selectCoverageActivity} from '../../lib/coverage-activity.js';
const iso=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const keys=new Set(['route','org_id','mode','from','to','user','geofence','activity','accuracy','gap','speed','at','assignment','position','position_hash','limit','cursor']);
export async function identifyCoverageActor(db,token,org){
 const actor=await identifyOperationsActor(db,token,org,false);if(!actor?.manager)return null;
 const {data,error}=await db.from('memberships').select('role').eq('org_id',org).eq('user_id',actor.userId).is('revoked_at',null).maybeSingle();
 return !error&&['owner','admin'].includes(data?.role)?actor:null;
}
function errorResponse(error,aborted){
 if(aborted||error?.message==='coverage_cancelled')return [504,'coverage_timeout'];
 const message=error?.message;
 if(['invalid_attribution_query','invalid_attribution_cursor'].includes(message))return [400,'invalid_request'];
 if(['coverage_context_changed'].includes(message)||error?.code==='PT409')return [409,'coverage_context_changed'];
 if(['coverage_window_too_large','coverage_response_too_large','coverage_setup_too_large'].includes(message))return [413,'coverage_window_too_large'];
 if(['coverage_incomplete','invalid_coverage_page','invalid_coverage_cursor','invalid_coverage_dataset'].includes(message))return [503,'coverage_incomplete'];
 if(message==='history_not_ready')return [503,'coverage_not_ready'];
 if(['42P01','42883','PGRST202','PGRST205'].includes(error?.code))return [503,'coverage_not_ready'];
 if(error?.code==='42501'||message==='forbidden')return [403,'forbidden'];
 if(error?.code==='P0002')return [404,'not_found'];
 if(String(error?.code||'').startsWith('22')||message==='invalid_request'||message==='invalid_quality_options')return [422,'invalid_request'];
 return [503,'coverage_unavailable'];
}
export function createCoverageHandler({makeDb,identify=identifyCoverageActor,preview=operationsPreview,timeoutMs=25000,cursorSecret=()=>process.env.SUPABASE_SERVICE_ROLE_KEY}){
 const active=new Set();
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');
  if(!preview())return res.status(404).json({error:'not_available'});
  if(req.method!=='GET')return res.status(405).json({error:'method_not_allowed'});
  if(req.headers?.['x-tracker-runtime']!==undefined)return res.status(403).json({error:'web_manager_required'});
  const q=req.query||{},org=q.org_id,mode=q.mode||'analyze';
  let crewQuery=null,attributionQuery=null,quality=null;
  if(crewModes.includes(mode)){try{crewQuery=crewHistoryQuery(q);}catch{return res.status(400).json({error:'invalid_request'});}}
  if(!crewQuery){
  if(!uuid(org)||!['setup','analyze','history_setup','history','assignment_history_setup','assignment_history','assignment_context','reference_history','position_attribution','attribution_page'].includes(mode)||Object.keys(q).some(k=>!keys.has(k))||Object.values(q).some(v=>typeof v!=='string'))return res.status(400).json({error:'invalid_request'});
  if(mode==='attribution_page'){try{attributionQuery=gpsAttributionPageQuery(q);}catch{return res.status(400).json({error:'invalid_request'});}}
  if(mode!=='attribution_page'&&(q.limit!==undefined||q.cursor!==undefined))return res.status(400).json({error:'invalid_request'});
  if(q.position!==undefined&&(mode!=='position_attribution'||!uuid(q.position)))return res.status(400).json({error:'invalid_request'});
  if(q.position_hash!==undefined&&(mode!=='position_attribution'||!/^[a-f0-9]{64}$/.test(q.position_hash)))return res.status(400).json({error:'invalid_request'});
  if(mode==='position_attribution'&&(!uuid(q.position)||(q.accuracy!==undefined&&(!/^[1-9][0-9]{0,3}$/.test(q.accuracy)||Number(q.accuracy)>1000))||Object.keys(q).some(k=>!['route','org_id','mode','position','position_hash','accuracy'].includes(k))))return res.status(400).json({error:'invalid_request'});
  if(['setup','history_setup','assignment_history_setup'].includes(mode)&&Object.keys(q).some(k=>!['route','org_id','mode'].includes(k)))return res.status(400).json({error:'invalid_request'});
  if(!['history','assignment_history','assignment_context','reference_history'].includes(mode)&&q.at!==undefined)return res.status(400).json({error:'invalid_request'});
  if(q.assignment!==undefined&&(!['assignment_history','assignment_context'].includes(mode)||!uuid(q.assignment)))return res.status(400).json({error:'invalid_request'});
  if(['assignment_history','assignment_context'].includes(mode)&&(!uuid(q.assignment)||!iso(q.at)||Date.parse(q.at)>Date.now()||Object.keys(q).some(k=>!['route','org_id','mode','assignment','at'].includes(k))))return res.status(400).json({error:'invalid_request'});
  if(q.activity!==undefined&&(mode!=='analyze'||!uuid(q.activity)))return res.status(400).json({error:'invalid_request'});
  if(['history','reference_history'].includes(mode)&&(!uuid(q.geofence)||!iso(q.at)||Date.parse(q.at)>Date.now()||Object.keys(q).some(k=>!['route','org_id','mode','geofence','at'].includes(k))))return res.status(400).json({error:'invalid_request'});
  quality={maxAccuracyM:Number(q.accuracy??50),maxGapSeconds:Number(q.gap??300),maxSpeedKmh:Number(q.speed??180)};
  if(mode==='analyze'&&(!iso(q.from)||!iso(q.to)||Date.parse(q.to)<=Date.parse(q.from)||Date.parse(q.to)-Date.parse(q.from)>86400000||['user','geofence'].some(k=>q[k]!==undefined&&!uuid(q[k]))||!Object.values(quality).every(n=>Number.isInteger(n)&&n>=1)||quality.maxAccuracyM>1000||quality.maxGapSeconds>3600||quality.maxSpeedKmh>500))return res.status(400).json({error:'invalid_request'});
  }
  const token=/^Bearer (.+)$/i.exec(req.headers?.authorization||'')?.[1];if(!token)return res.status(401).json({error:'authentication_required'});
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs),close=()=>controller.abort();let heldKey=null;
  req.on?.('aborted',close);res.on?.('close',close);
  const bounded=work=>{
   if(mode!=='attribution_page'&&!crewQuery)return work();
   return new Promise((resolve,reject)=>{
    if(controller.signal.aborted)return reject(Error('coverage_cancelled'));
    const abort=()=>reject(Error('coverage_cancelled'));controller.signal.addEventListener('abort',abort,{once:true});
    Promise.resolve().then(()=>{if(controller.signal.aborted)throw Error('coverage_cancelled');return work();}).then(resolve,reject).finally(()=>controller.signal.removeEventListener('abort',abort));
   });
  };
  try{
   const db=makeDb(controller.signal),actor=await bounded(()=>identify(db,token,org));
   if(controller.signal.aborted)throw Error('coverage_cancelled');
   if(!actor?.manager||(req.headers?.['x-coverage-user']&&req.headers['x-coverage-user']!==actor.userId))return res.status(403).json({error:'forbidden'});
   const current=()=>!controller.signal.aborted;
   const run=async(query,metadata=false)=>{if(!current())throw Error('coverage_cancelled');const r=await bounded(()=>typeof query.abortSignal==='function'?query.abortSignal(controller.signal):query);if(!current())throw Error('coverage_cancelled');if(r.error)throw r.error;return metadata?r:r.data;};
   const list=async(table,columns,order='id',onlyActive=false)=>{
    const items=[];let total=null;
    for(let page=0;page<20;page++){
     let query=db.from(table).select(columns,{count:'exact'}).eq('org_id',org).order(order).range(items.length,items.length+499);if(onlyActive)query=query.eq('is_active',true);
     const r=await run(query,true),rows=r.data;
     if(!Array.isArray(rows)||!Number.isInteger(r.count)||r.count<0)throw Error('coverage_incomplete');
     if(total!==null&&total!==r.count)throw Error('coverage_context_changed');total=r.count;
     if(total>2000)throw Error('coverage_setup_too_large');items.push(...rows);
     if(items.length===total)return items;if(!rows.length||items.length>total)throw Error('coverage_incomplete');
    }
    throw Error('coverage_incomplete');
   };
   const fences=async(geometry=false)=>{
    if(!geometry)return list('geofences','id,name,updated_at');
    const items=[];let total=null;
    for(let page=0;page<20;page++){
     let query=db.from('geofences').select('id,name,geom,updated_at',{count:'exact'}).eq('org_id',org).order('id').range(items.length,items.length+499);if(q.geofence)query=query.eq('id',q.geofence);
     const r=await run(query.geojson(),true),value=r.data;
     if(value?.type!=='FeatureCollection'||!Array.isArray(value.features)||!Number.isInteger(r.count)||r.count<0)throw Error('coverage_incomplete');
     if(total!==null&&total!==r.count)throw Error('coverage_context_changed');total=r.count;
     if(total>2000)throw Error('coverage_setup_too_large');
     for(const f of value.features){const props=f.properties||{},id=props.id||f.id;if(!uuid(id))throw Error('coverage_incomplete');items.push({id,name:props.name||null,geojson:f.geometry||null,updated_at:props.updated_at||null});}
     if(Buffer.byteLength(JSON.stringify(items))>2500000)throw Error('coverage_setup_too_large');
     if(items.length===total)return items;if(!value.features.length||items.length>total)throw Error('coverage_incomplete');
    }
    throw Error('coverage_incomplete');
   };
   const reply=value=>{if(Buffer.byteLength(JSON.stringify(value),'utf8')>3500000)throw Error('coverage_response_too_large');return res.status(200).json(value);};
   if(mode==='setup'){
    const geofences=await fences(),members=await list('org_members','user_id,is_active','user_id',true),personal=await list('personal','id,user_id,nombre,apellido'),memberships=await list('memberships','user_id,revoked_at','user_id'),activities=coverageActivities(await list('activities','id,name,active'));
    const allowed=new Set(memberships.filter(m=>!m.revoked_at).map(m=>m.user_id)),names=new Map(personal.filter(p=>p.user_id).map(p=>[p.user_id,[p.nombre,p.apellido].filter(Boolean).join(' ').trim()]));
    const latest=await run(db.from('tracker_positions').select('recorded_at').eq('org_id',org).lte('recorded_at',new Date().toISOString()).order('recorded_at',{ascending:false}).limit(1));
    if(!(await identify(db,token,org))?.manager)throw Error('forbidden');
    return reply({geofences,activities,people:members.filter(m=>allowed.has(m.user_id)).map(m=>({id:m.user_id,label:names.get(m.user_id)||null})),latest_recorded_at:latest?.[0]?.recorded_at||null,server_time:new Date().toISOString()});
   }
   const lock=(crewQuery?.org??attributionQuery?.org??org)+':'+actor.userId;if(active.has(lock)||active.size>=4)return res.status(429).json({error:'retry_later'});active.add(lock);heldKey=lock;
   if(crewQuery){
    const c=crewQuery,position=c.mode==='position_crew_context',user=c.mode==='crew_context';
    const params={p_org:c.org,p_actor:actor.userId,...(position?{p_position:c.position,p_max_accuracy:c.maxAccuracy}:user?{p_user:c.user,p_at:c.at}:{p_membership:c.membership??null,p_at:c.at??null})};
    const value=await run(db.rpc(position?'read_gps_observed_crew_context':user?'read_user_observed_crews':'read_crew_membership_history',params));
    if(Buffer.byteLength(JSON.stringify(value),'utf8')>2500000)throw Error('coverage_response_too_large');
    if(position)validateGpsCrewContext(value,c);else if(user)validateUserObservedCrews(value,c);else validateCrewMembershipHistory(value,c);
    const confirmed=await bounded(()=>identify(db,token,org));if(!current())throw Error('coverage_cancelled');if(!confirmed?.manager||confirmed.userId!==actor.userId)throw Error('forbidden');
    if(position&&c.positionHash!==null&&c.positionHash!==value.gps.position_sha256)throw Error('coverage_context_changed');
    return reply(value);
   }
   if(mode==='attribution_page'){
    const request=attributionQuery,secret=cursorSecret();
    if(typeof secret!=='string'||secret.length<32)throw Error('coverage_unavailable');
    const cursor=request.cursor?decodeGpsAttributionCursor(request.cursor,request,actor.userId,secret):null;
    const value=await run(db.rpc('read_gps_attribution_page',{p_org:request.org,p_actor:actor.userId,p_user:request.user,p_from:request.from,p_to:request.to,p_max_accuracy:request.maxAccuracy,p_limit:request.limit,p_cutoff:cursor?.cutoff??null,p_before_at:cursor?.before_at??null,p_before_id:cursor?.before_id??null}));
    validateGpsAttributionPage(value,request,cursor);
    const confirmed=await bounded(()=>identify(db,token,org));
    if(!current())throw Error('coverage_cancelled');if(!confirmed?.manager||confirmed.userId!==actor.userId)throw Error('forbidden');
    return reply({...value,next_cursor:encodeGpsAttributionCursor(value,request,actor.userId,secret,cursor)});
   }
   if(mode==='position_attribution'){
    const position=q.position.toLowerCase(),scope=org.toLowerCase(),maxAccuracy=Number(q.accuracy??50);
    const value=await run(db.rpc('read_gps_observed_attribution',{p_org:scope,p_actor:actor.userId,p_position:position,p_max_accuracy:maxAccuracy}));
    validateGpsObservedAttribution(value,{org:scope,position,maxAccuracy});
    const confirmed=await identify(db,token,org);if(!current())throw Error('coverage_cancelled');if(!confirmed?.manager||confirmed.userId!==actor.userId)throw Error('forbidden');
    if(q.position_hash!==undefined&&q.position_hash!==value.position_sha256)throw Error('coverage_context_changed');
    return reply(value);
   }
   if(mode==='assignment_context'||mode==='reference_history'){
    const context=mode==='assignment_context';
    const value=await run(db.rpc(context?'read_assignment_observed_context':'read_geofence_reference_history',{p_org:org,p_actor:actor.userId,...(context?{p_assignment:q.assignment}:{p_geofence:q.geofence}),p_at:q.at}));
    if(context)validateAssignmentObservedContext(value,{org,assignment:q.assignment,at:q.at});
    else validateGeofenceReferenceHistory(value,{org,geofence:q.geofence,at:q.at});
    const confirmed=await identify(db,token,org);if(!confirmed?.manager||confirmed.userId!==actor.userId)throw Error('forbidden');
    return reply(value);
   }
   if(['assignment_history_setup','assignment_history'].includes(mode)){
    const value=await run(db.rpc('read_assignment_history',{p_org:org,p_actor:actor.userId,p_assignment:mode==='assignment_history'?q.assignment:null,p_at:mode==='assignment_history'?q.at:null}));
    validateAssignmentHistory(value,{org,assignment:mode==='assignment_history'?q.assignment:null,at:q.at});
    if(!(await identify(db,token,org))?.manager)throw Error('forbidden');
    return reply(value);
   }
   if(['history_setup','history'].includes(mode)){
    const value=await run(db.rpc('read_geofence_history',{p_org:org,p_actor:actor.userId,p_geofence:mode==='history'?q.geofence:null,p_at:mode==='history'?q.at:null}));
    validateGeofenceHistory(value,{org,geofence:mode==='history'?q.geofence:null,at:q.at});
    if(!(await identify(db,token,org))?.manager)throw Error('forbidden');
    return reply(value);
   }
   const activityContext=async()=>({activities:coverageActivities(await list('activities','id,name,active')),assignments:await list('asignaciones','id,activity_id')});
   const activityBefore=q.activity?await activityContext():null;
   const selectedActivity=activityBefore?.activities.find(a=>a.id===q.activity?.toLowerCase());
   if(q.activity&&!selectedActivity)return res.status(404).json({error:'not_found'});
   const before=await fences(true),readPage=args=>run(db.rpc('read_gps_coverage_page',args));
   const request={org,actor:actor.userId,from:q.from,to:q.to,user:q.user||null,geofence:q.geofence||null,limit:500};
   const dataset=await collectGpsCoveragePages(readPage,request,current),after=await fences(true);
   if(JSON.stringify(before)!==JSON.stringify(after))throw Error('coverage_context_changed');
   const checkpoint=await readPage({p_org:org,p_actor:actor.userId,p_from:q.from,p_to:q.to,p_user:q.user||null,p_geofence:q.geofence||null,p_limit:1,p_snapshot:dataset.snapshot_at,p_context:dataset.context_hash,p_after_at:null,p_after_id:null});
   if(checkpoint?.context_hash!==dataset.context_hash||checkpoint.snapshot_at!==dataset.snapshot_at)throw Error('coverage_context_changed');
   const activityAfter=q.activity?await activityContext():null;
   if(q.activity&&JSON.stringify(activityBefore)!==JSON.stringify(activityAfter))throw Error('coverage_context_changed');
   if(!(await identify(db,token,org))?.manager)throw Error('forbidden');
   const selection=q.activity?selectCoverageActivity(dataset,activityBefore.assignments,selectedActivity):null;
   const analysisDataset=selection?{...selection.dataset,context_hash:createHash('md5').update(dataset.context_hash+'|'+selectedActivity.id+'|'+JSON.stringify(activityBefore)).digest('hex')}:dataset;
   const {points,segments,...summary}=analyzeGpsPresence(analysisDataset,quality);
   if(selection)summary.excluded_without_receipt=null; // Global omitted rows cannot be attributed to this activity.
   return reply({complete:true,org_id:org,page_count:dataset.page_count,summary,...(selection?{activity_filter:selection.context}:{}),movement:classifyGpsMovement(analysisDataset,quality),geofences:before.filter(f=>!q.geofence||f.id===q.geofence),points:points.map(p=>({id:p.id,lat:p.lat,lng:p.lng,user_id:p.user_id,geofence_id:p.geofence_id,assignment_id:p.assignment_id,recorded_at:p.recorded_at,accuracy:p.accuracy})),segments:segments.map(s=>s.points.map(p=>p.id))});
  }catch(error){const [status,code]=errorResponse(error,controller.signal.aborted);return res.status(status).json({error:code});}
  finally{clearTimeout(timer);if(heldKey)active.delete(heldKey);req.removeListener?.('aborted',close);res.removeListener?.('close',close);}
 };
}
export default createCoverageHandler({makeDb:signal=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,signal})}})});
