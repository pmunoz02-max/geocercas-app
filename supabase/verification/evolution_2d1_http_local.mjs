// Evolution 2D.1 regression of the existing real-loopback 2B API contracts.
// Synthetic local HTTP + installed PostgreSQL RPCs. No remote fetch or real Auth.
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const [container,db,org,actor,tracker,other]=process.argv.slice(2);
if(!/^geofield-evo2b5a-test-[a-f0-9]{8}$/.test(container||'') || !/^evolution_[a-f0-9]{8}$/.test(db||''))throw Error('isolated target required');
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
function query(q){try{return {data:JSON.parse(execFileSync('docker',['exec','-i',container,'psql','-h','/tmp','-X','-qAt','-U','postgres','-d',db,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],{input:q,encoding:'utf8',timeout:20000,stdio:['pipe','pipe','pipe']}).trim()||'null'),error:null};}catch(e){const m=/ERROR:\s+([A-Z0-9]{5}):\s+([^\r\n]+)/.exec(String(e.stderr));return {data:null,error:{code:m?.[1]||'XX000',message:m?.[2]||'local_sql_error'}};}}
const token=user=>Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:user,role:'authenticated',exp:4102444800})).toString('base64url')+'.local-synthetic-signature';
const calls=[];let forbidden=0;
const originalFetch=globalThis.fetch;
const response=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}});
globalThis.fetch=async(input,init={})=>{
 const u=new URL(typeof input==='string'?input:input.url);if(u.hostname==='127.0.0.1')return originalFetch(input,init);
 if(u.origin!=='https://mujwsfhkocsuuahlrssn.supabase.co')throw Error('remote target forbidden');
 const headers=new Headers(init.headers);const service=headers.get('apikey')==='local-service';
 let user=actor;try{user=JSON.parse(Buffer.from((headers.get('authorization')||'').split(' ')[1].split('.')[1],'base64url')).sub;}catch{}
 if(u.pathname==='/auth/v1/user')return response({id:user,aud:'authenticated',role:'authenticated'});
 const claims=service?{role:'service_role'}:{role:'authenticated',sub:user};
 const pre='SET ROLE '+(service?'service_role':'authenticated')+';SET request.jwt.claims='+lit(JSON.stringify(claims))+';';
 let sql;
 if(u.pathname.startsWith('/rest/v1/rpc/')){
  const name=u.pathname.slice('/rest/v1/rpc/'.length),a=JSON.parse(init.body||'{}');calls.push(name);
  if(name==='read_geofence_organization_role')sql='SELECT to_jsonb(public.read_geofence_organization_role('+lit(a.p_org)+'));';
  else if(name==='read_geofence_write_contract')sql='SELECT public.read_geofence_write_contract();';
  else if(name==='write_geofence_authorized')sql='SELECT public.write_geofence_authorized('+[lit(a.p_org),lit(a.p_actor),lit(a.p_model),lit(a.p_action),a.p_id?lit(a.p_id):'NULL',lit(JSON.stringify(a.p_data))+'::jsonb'].join(',')+');';
  else if(name==='list_geofences_with_area_preview')sql='SELECT coalesce(jsonb_agg(to_jsonb(g)),\'[]\'::jsonb) FROM public.geofences g WHERE org_id='+lit(a.p_org_id)+(a.p_only_active?' AND active IS TRUE':'')+';';
  else {forbidden++;throw Error('unexpected RPC');}
 }else{
  if(init.method && init.method!=='GET'){forbidden++;throw Error('table mutation forbidden');}
  const table=u.pathname.slice('/rest/v1/'.length);
  if(!['memberships','org_members','organizations','user_current_org','geofences','geocercas','tracker_assignments'].includes(table)){forbidden++;throw Error('unknown table');}
  const columns=u.searchParams.get('select')||'*';if(!/^[a-z_,* ]+$/.test(columns))throw Error('invalid projection');
  const conditions=[];
  for(const [k,v] of u.searchParams){if(['select','limit','order'].includes(k))continue;if(!/^[a-z_]+$/.test(k))throw Error('invalid filter');
   if(v==='is.null')conditions.push(k+' IS NULL');else if(v.startsWith('eq.'))conditions.push(k+'='+lit(v.slice(3)));else throw Error('invalid filter');
  }
  sql='SELECT coalesce(jsonb_agg(to_jsonb(x)),\'[]\'::jsonb) FROM (SELECT '+columns+' FROM public.'+table+(conditions.length?' WHERE '+conditions.join(' AND '):'')+' LIMIT 2000) x;';
 }
 const result=query(pre+sql);
 if(result.error)return response({...result.error,details:null,hint:null},result.error.code==='42501'?403:400);
 return response(result.data);
};
process.env.SUPABASE_URL='https://mujwsfhkocsuuahlrssn.supabase.co';process.env.SUPABASE_ANON_KEY='local-anon';process.env.SUPABASE_SERVICE_ROLE_KEY='local-service';process.env.VERCEL_ENV='preview';process.env.GEOFIELD_GEOFENCE_WRITES_ENABLED='true';
const canonical=(await import('../../api/geofences.js')).default,legacy=(await import('../../api/geocercas.js')).default;
const server=http.createServer((req,res)=>{(req.url.startsWith('/api/geocercas')?legacy:canonical)(req,res).catch(()=>{res.statusCode=500;res.end('{"ok":false}');});});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const checks=[];const ok=(name,value)=>{assert.ok(value,name);checks.push(name);};
const shape={type:'Polygon',coordinates:[[[0,0],[3,0],[3,3],[0,0]]]};
async function post(model,body,user=actor){const r=await originalFetch(origin+'/api/'+model+'?org_id='+org,{method:'POST',headers:{authorization:'Bearer '+token(user),'content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};}
const exec=q=>{const v=query(q);if(v.error)throw Error(JSON.stringify(v.error));return v.data;};
try{
 process.env.GEOFIELD_GEOFENCE_WRITES_ENABLED='false';let r=await post('geofences',{action:'upsert',name:'Gate closed',geojson:shape});ok('HTTP gate OFF has no writer RPC',r.status===503&&!calls.includes('write_geofence_authorized'));process.env.GEOFIELD_GEOFENCE_WRITES_ENABLED='true';
 r=await post('geofences',{action:'upsert',name:'2D HTTP canonical',geojson:shape,polygon_geojson:shape,radius_m:0});ok('canonical HTTP receipt accepted',r.status===200&&r.body.receipt?.kind==='geofence_write_result');const id=r.body.item.id;
 ok('canonical persists in PostgreSQL',exec('SELECT count(*) FROM geofences WHERE id='+lit(id)+' AND org_id='+lit(org)+';')===1);
 r=await post('geofences',{action:'upsert',id,description:'HTTP update'});ok('UUID update remains an update',r.status===200&&r.body.item.id===id&&r.body.mode==='updated');
 exec('INSERT INTO asignaciones(id,org_id,geofence_id) VALUES(gen_random_uuid(),'+lit(org)+','+lit(id)+');');
 r=await post('geofences',{action:'delete',id});ok('referenced HTTP delete deactivates',r.status===200&&r.body.mode==='deactivated');
 ok('assignment reference survives',exec('SELECT count(*) FROM asignaciones WHERE geofence_id='+lit(id)+';')===1);
 ok('geometry history remains after deactivation',exec('SELECT count(*) FROM operation_geofence_versions WHERE geofence_id='+lit(id)+';')>=2);
 r=await post('geocercas',{action:'upsert',item:{nombre:'2D HTTP legacy',geometry:shape,activo:false}});ok('legacy nested client receives item',r.status===200&&!!r.body.item);const legacyId=r.body.item.id;
 ok('legacy tenant mapping preserved',r.body.item.tenant_id!==org);
 ok('legacy mirror state coherent',exec('SELECT count(*) FROM geofences WHERE source_geocerca_id='+lit(legacyId)+' AND active=false;')===1);
 r=await post('geocercas',{action:'upsert',id:legacyId,activo:true});ok('legacy status-only update reactivates mirror',r.status===200&&r.body.item.active===true&&exec('SELECT to_jsonb(active) FROM geofences WHERE source_geocerca_id='+lit(legacyId)+';')===true);
 r=await post('geocercas',{action:'upsert',id:legacyId,geometry:{type:'Polygon',coordinates:[[[0,0],[4,0],[4,4],[0,0]]]}});ok('legacy geometry-only update changes history',r.status===200&&exec('SELECT count(*) FROM operation_geofence_versions h JOIN geofences g ON g.id=h.geofence_id WHERE g.source_geocerca_id='+lit(legacyId)+';')>=3);
 const before=calls.filter(x=>x==='write_geofence_authorized').length;
 r=await post('geofences',{action:'upsert',name:'Tracker denied',geojson:shape},tracker);ok('tracker denied before writer RPC',r.status===403&&calls.filter(x=>x==='write_geofence_authorized').length===before);
 r=await post('geofences',{action:'upsert',org_id:other,name:'Wrong org',geojson:shape});ok('conflicting org selector denied',r.status===400);
 exec('UPDATE local_quota SET capacity=(SELECT count(*) FROM geofences WHERE org_id='+lit(org)+' AND active) WHERE org_id='+lit(org)+';');
 r=await post('geofences',{action:'upsert',name:'Quota denied',geojson:shape});ok('quota reaches HTTP as safe rejection',r.status===409&&r.body.error==='plan_limit_exceeded');
 exec('UPDATE local_quota SET capacity=1000 WHERE org_id='+lit(org)+';');
 r=await post('geofences',{action:'upsert',name:'Invalid geometry',geojson:{type:'Polygon',coordinates:[[[0,0],[2,2],[2,0],[0,2],[0,0]]]}});ok('geometry SQL validation reaches HTTP',r.status===400&&r.body.error==='invalid_request');
 const list=await originalFetch(origin+'/api/geofences?org_id='+org,{headers:{authorization:'Bearer '+token(actor)}});const catalog=await list.json();ok('catalog still reads under RLS',list.status===200&&catalog.items.some(x=>x.source_geocerca_id===legacyId));
 exec('REVOKE EXECUTE ON FUNCTION public.read_geofence_write_contract() FROM service_role;');r=await post('geocercas',{action:'upsert',id:legacyId,descripcion:'Must not write'});ok('stopped readiness fails closed over HTTP',r.status===503&&exec('SELECT to_jsonb(descripcion) FROM geocercas WHERE id='+lit(legacyId)+';')===null);
 exec('GRANT EXECUTE ON FUNCTION public.read_geofence_write_contract() TO service_role;');r=await post('geocercas',{action:'upsert',id:legacyId,descripcion:'Recovered via same contract'});ok('HTTP recovers without alternative DML',r.status===200&&r.body.item.id===legacyId);
 ok('no table DML or Storage routes',forbidden===0);
 console.log(JSON.stringify({passed:checks.length,checks,rpc_calls:calls.length,forbidden_routes:forbidden,remote_connections:0,transport:'Real loopback HTTP, supabase-js wire adapter, installed PostgreSQL RPCs; synthetic Auth, no PostgREST process'}));
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));globalThis.fetch=originalFetch;}
