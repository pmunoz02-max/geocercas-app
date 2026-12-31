// Validate the SQL authority's optional short-lived geometry envelope before returning it.
// This contains only the caller's assigned fence, never an observed position or persistence receipt.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
export function validateTerritorialLease(v,scope){
 if(!v||typeof v!=='object'||Array.isArray(v)||Buffer.byteLength(JSON.stringify(v))>56000)return false;
 const keys=['schema_version','kind','org_id','user_id','runtime_session_id','geofence_id','assignment_id','geometry_revision','assignment_revision','issued_at_ms','expires_at_ms','max_age_ms','geometry'];
 if(Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))return false;
 if(v.schema_version!==1||v.kind!=='gps_territorial_lease'||v.org_id!==scope.org_id||v.user_id!==scope.user_id)return false;
 if(['runtime_session_id','geofence_id','assignment_id'].some(k=>!uuid(v[k])))return false;
 if(['geometry_revision','assignment_revision'].some(k=>typeof v[k]!=='string'||!/^([0-9a-f]{64})$/.test(v[k])))return false;
 if(['issued_at_ms','expires_at_ms','max_age_ms'].some(k=>!Number.isSafeInteger(v[k])))return false;
 if(v.issued_at_ms<=0||v.max_age_ms<1||v.max_age_ms>300000||v.expires_at_ms-v.issued_at_ms<v.max_age_ms||v.expires_at_ms-v.issued_at_ms>v.max_age_ms+1)return false;
 const g=v.geometry;if(!g||typeof g!=='object'||Array.isArray(g))return false;
 if(g.type==='Circle')return Object.keys(g).length===4&&finite(g.lat,-90,90)&&finite(g.lng,-180,180)&&finite(g.radius_m,0.001,999999.999);
 if(!['Polygon','MultiPolygon'].includes(g.type)||Object.keys(g).length!==2||!Array.isArray(g.coordinates))return false;
 const ps=g.type==='Polygon'?[g.coordinates]:g.coordinates;if(ps.length<1||ps.length>16)return false;let points=0;
 for(const p of ps){if(!Array.isArray(p)||!p.length||p.length>64)return false;
  for(const r of p){if(!Array.isArray(r)||r.length<4||(points+=r.length)>4096)return false;
   for(let i=0;i<r.length;i++){const c=r[i];if(!Array.isArray(c)||c.length!==2||!finite(c[0],-180,180)||!finite(c[1],-90,90)||(i&&Math.abs(c[0]-r[i-1][0])>180))return false;}
   if(r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1])return false;
  }
 }return true;
}
