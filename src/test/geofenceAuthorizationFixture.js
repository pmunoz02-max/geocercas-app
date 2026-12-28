import { vi } from 'vitest';
export const ORG='5500b0ab-fa37-4232-89ae-31d70ccc56a9',OTHER='28b86cea-e91d-4926-8770-755fbc31a5d1',USER='e0075bde-e518-4898-aabe-c34ecc3deb29';
export const FENCE='10000000-0000-0000-0000-000000000001',UNASSIGNED='10000000-0000-0000-0000-000000000002',DEFAULT='10000000-0000-0000-0000-000000000003',LEGACY='20000000-0000-0000-0000-000000000001',LEGACY_OTHER='20000000-0000-0000-0000-000000000002';
export const URL='https://mujwsfhkocsuuahlrssn.supabase.co';
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&/^[0-9a-f-]{36}$/i.test(a)&&/^[0-9a-f-]{36}$/i.test(b)?a.toLowerCase()===b.toLowerCase():a===b;
export function fixture(role='owner') {
 const state={calls:[],clients:[],writes:[],failures:{},tables:{
 memberships:[{org_id:ORG,user_id:USER,role,is_default:true,revoked_at:null}],
 org_members:[{org_id:ORG,user_id:USER,role,is_active:true}],
 organizations:[{id:ORG,active:true,suspended:false},{id:OTHER,active:true,suspended:false}],
 user_current_org:[{user_id:USER,org_id:ORG}],
 geofences:[{id:FENCE,org_id:ORG,active:true,is_default:false,source_geocerca_id:LEGACY,name:'Alpha'},{id:UNASSIGNED,org_id:ORG,active:true,is_default:false,source_geocerca_id:LEGACY_OTHER,name:'Beta'},{id:DEFAULT,org_id:ORG,active:true,is_default:true,source_geocerca_id:null,name:'Default'}],
 geocercas:[{id:LEGACY,org_id:ORG,tenant_id:ORG,activo:true,active:true,is_deleted:false,name:'Alpha'},{id:LEGACY_OTHER,org_id:ORG,tenant_id:ORG,activo:true,active:true,is_deleted:false,name:'Beta'}],
 tracker_assignments:[{org_id:ORG,tracker_user_id:USER,geofence_id:FENCE,active:true,start_date:'2000-01-01',end_date:'2099-12-31'}]
 }};
 const db={auth:{getUser:vi.fn(async()=>({data:{user:{id:USER}},error:null}))},from(table){
  const filters=[];let one=false,limit=null,selection=null;
  const chain={select(fields){selection=fields;return chain;},eq(k,v){filters.push([k,v]);return chain;},is(k,v){filters.push([k,v]);return chain;},order(){return chain;},limit(n){limit=n;return chain;},maybeSingle(){one=true;return chain;},single(){one=true;return chain;},
   then(resolve,reject){
    state.calls.push({table,filters:[...filters],selection});
    if(state.failures[table])return Promise.resolve({data:null,error:state.failures[table]}).then(resolve,reject);
    if(table==='geofences'&&selection==='tenant_id')return Promise.resolve({data:null,error:{code:'42703'}}).then(resolve,reject);
    let rows=(state.tables[table]||[]).filter(row=>filters.every(([k,v])=>equal(row[k],v)));
    if(limit!==null)rows=rows.slice(0,limit);
    if(selection&&!selection.includes('*'))rows=rows.map(row=>Object.fromEntries(selection.split(',').map(k=>k.trim()).filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])));
    return Promise.resolve({data:one?(rows[0]||null):rows,error:null,count:rows.length}).then(resolve,reject);
   }
  };
  for(const action of ['insert','upsert','update','delete'])chain[action]=(...args)=>{state.writes.push({table,action,args});return chain;};
  return chain;
 },rpc:vi.fn(async(name,args)=>{
  state.calls.push({rpc:name,args});
  if(name==='read_geofence_organization_role'){
   if(state.failures.organizations)return {data:null,error:state.failures.organizations};
   const o=state.tables.organizations.find(x=>equal(x.id,args.p_org));
   const m=[...new Set(state.tables.memberships.filter(x=>equal(x.org_id,args.p_org)&&equal(x.user_id,USER)&&x.revoked_at===null).map(x=>x.role))];
   const c=[...new Set(state.tables.org_members.filter(x=>equal(x.org_id,args.p_org)&&equal(x.user_id,USER)&&x.is_active===true).map(x=>x.role))];
   return {data:o?.active===true&&o.suspended===false&&m.length===1&&c.length===1&&m[0]===c[0]&&['owner','admin','tracker'].includes(c[0])?c[0]:null,error:null};
  }
  if(name!=='list_geofences_with_area_preview'){state.writes.push({rpc:name});throw Error('unexpected RPC');}
  if(state.failures.rpc)return {error:state.failures.rpc};
  return {data:state.tables.geofences.filter(x=>equal(x.org_id,args.p_org_id)&&(!args.p_only_active||x.active===true)),error:null};
 })};
 function create(url,key,options){state.clients.push({url,key,options});if(key!=='test-anon')throw Error('privileged client forbidden');return db;}
 return {state,db,create};
}
export async function request(handler,{method='GET',org=ORG,action='list',body,headers={},query=''}={}) {
 const res={setHeader(){},end(value){this.body=JSON.parse(value);}};
 await handler({method,url:`/api/geofences?action=${action}${org?`&orgId=${org}`:''}${query}`,headers:{authorization:'Bearer valid',...headers},body},res);
 return res;
}
