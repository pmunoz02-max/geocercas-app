// Shared boundary checks: never render current geometry as an unknown historical value.
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const time=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const version=n=>Number.isSafeInteger(n)&&n>=1&&n<=999999999999999;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const only=(o,keys)=>object(o)&&Object.keys(o).every(k=>keys.includes(k));
const fail=()=>{throw Error('coverage_incomplete');};
export function validateHistoryGeometry(g){
 if(!only(g,['type','coordinates'])||!['Polygon','MultiPolygon'].includes(g.type)||!Array.isArray(g.coordinates))return false;
 let vertices=0;
 const polygon=p=>Array.isArray(p)&&p.length>0&&p.every(r=>Array.isArray(r)&&r.length>=4&&r.every(c=>Array.isArray(c)&&c.length===2&&++vertices<=250000&&c.every(Number.isFinite)&&Math.abs(c[0])<=180&&Math.abs(c[1])<=90)&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]);
 return g.type==='Polygon'?polygon(g.coordinates):g.coordinates.length>0&&g.coordinates.every(polygon);
}
export function validateGeofenceHistory(x,{org,geofence=null,at=null}={}){
 if(!only(x,['schema_version','kind','org_id','snapshot_at','activation',...(geofence?['geofence_id','requested_at','state','unknown_reason','first_observed_at','version']:['catalog'])])||x.schema_version!==1||x.kind!=='geofence_observation_history'||!uuid(org)||x.org_id!==org||!time(x.snapshot_at)||!only(x.activation,['activated_at','stopped_at'])||!time(x.activation.activated_at)||!(x.activation.stopped_at===null||time(x.activation.stopped_at)))fail();
 if(!geofence){
  if(!Array.isArray(x.catalog)||x.catalog.length>2000)fail();const ids=new Set();
  for(const f of x.catalog){if(!only(f,['id','name','last_event','latest_version','first_observed_at','last_observed_at'])||!uuid(f.id)||ids.has(f.id)||typeof f.name!=='string'||!f.name.trim()||[...f.name].length>1000||!['observed','deleted'].includes(f.last_event)||!version(f.latest_version)||!time(f.first_observed_at)||!time(f.last_observed_at))fail();ids.add(f.id);}
 }else{
  if(x.geofence_id!==geofence||!time(x.requested_at)||Date.parse(x.requested_at)!==Date.parse(at)||!time(x.first_observed_at)||!['known','unknown','deleted'].includes(x.state))fail();
  if(x.state==='unknown'){if(x.version!==null||!['before_first_observation','capture_stopped'].includes(x.unknown_reason))fail();}
  else{
   const v=x.version;
   if(x.unknown_reason!==null||!only(v,['id','number','name','active','event_kind','observed_at','next_observed_at','geometry_sha256','geojson'])||!uuid(v.id)||!version(v.number)||typeof v.name!=='string'||!v.name.trim()||[...v.name].length>1000||!(v.active===null||typeof v.active==='boolean')||!time(v.observed_at)||Date.parse(v.observed_at)>Date.parse(at)||!(v.next_observed_at===null||time(v.next_observed_at))||!(/^[0-9a-f]{64}$/).test(v.geometry_sha256))fail();
   if(x.state==='known'?(v.event_kind!=='observed'||!validateHistoryGeometry(v.geojson)):(v.event_kind!=='deleted'||v.geojson!==null))fail();
  }
 }
 return x;
}
