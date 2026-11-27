// Explicit isolated integration test. Never targets Production, sends emails or uses real customers.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createClient} from '@supabase/supabase-js';
import {parse} from 'dotenv';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const statePath=path.join(root,'operations-http-state.json');
const resultPath=path.join(root,'../outputs/GEOFIELD_OPERATIONS_STAGE1B_HTTP_RESULT.json');
const url='https://mujwsfhkocsuuahlrssn.supabase.co';
const api='https://preview.tugeocercas.com/api/operations';
const mode=process.argv[2];
if(!['run','resume','cleanup-auth'].includes(mode))throw Error('Use run, resume or cleanup-auth');
const env=parse(fs.readFileSync('C:/dev/geocercas-app-starter/geocercas-app/.env.preview.check'));
if(env.SUPABASE_URL?.replace(/\/$/,'')!==url)throw Error('Preview environment mismatch');
const key=env.SUPABASE_SERVICE_ROLE_KEY;
if(!key)throw Error('Missing Preview server credential');
if(key.startsWith('eyJ')){const claims=JSON.parse(Buffer.from(key.split('.')[1],'base64url'));if(claims.ref!=='mujwsfhkocsuuahlrssn'||claims.role!=='service_role')throw Error('Credential project mismatch');}
const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
function save(state){fs.writeFileSync(statePath,JSON.stringify(state,null,2));}
function assert(ok,label){if(!ok)throw Error(label);}
async function check(result,label){if(result.error)throw Error(label+':'+(result.error.code||result.error.status||'failed'));return result.data;}
async function http(token,org,{action,data,operation_id=crypto.randomUUID(),id,mode:readMode}={}){
 let address=api;const headers={Authorization:'Bearer '+token};let request;
 if(action){headers['Content-Type']='application/json';request={method:'POST',headers,body:JSON.stringify({org_id:org,operation_id,action,data})};}
 else{const qs=new URLSearchParams({org_id:org});if(readMode)qs.set('mode',readMode);if(id)qs.set('id',id);address+='?'+qs;request={headers};}
 const response=await fetch(address,{...request,redirect:'error',signal:AbortSignal.timeout(45000)});
 const body=await response.json();return {status:response.status,body};
}
async function main(){
 if(mode==='resume'){
  const state=JSON.parse(fs.readFileSync(statePath,'utf8'));
  assert(state.project==='mujwsfhkocsuuahlrssn'&&state.fixture===true&&state.test_status==='failed'&&state.order_operation,'Invalid resume manifest');
  const checks=[...state.checks],clients=[],sessions={};
  try{
   for(const user of state.users){
    const actual=await check(await admin.auth.admin.getUserById(user.id),'verify_fixture_auth');
    assert(actual.user.email===user.email&&user.email===`codex-operations-${state.run}-${user.role}@example.invalid`,'Unrelated user in manifest');
    const password=crypto.randomBytes(32).toString('base64url');
    await check(await admin.auth.admin.updateUserById(user.id,{password}),'rotate_fixture_password');
    const client=createClient(url,env.SUPABASE_ANON_KEY||key,{auth:{persistSession:false,autoRefreshToken:false}});clients.push(client);
    sessions[user.role]=(await check(await client.auth.signInWithPassword({email:user.email,password}),'fixture_signin')).session;
   }
   const token=sessions.owner.access_token;
   const expect=async(label,promise,status=200)=>{const r=await promise;assert(r.status===status,label+':http_'+r.status+':'+(r.body.error||'unexpected'));checks.push({check:label,status:r.status});return r.body;};
   const data={id:state.order_id,activity_id:state.activity_id,unit_id:state.unit_id,title:'CODEX TEST HTTP '+state.run,target_quantity:80};
   await expect('reject_changed_replay_after_timeout',http(token,state.org_id,{action:'save_order',operation_id:state.order_operation,data:{...data,title:'Changed request'}}),409);
   await expect('assign_existing_person',http(token,state.org_id,{action:'set_participant',data:{id:state.order_id,expected_version:1,participant_id:state.participant_id,personal_id:state.personal_id,active:true}}));
   await expect('reject_stale_publication',http(token,state.org_id,{action:'publish',data:{id:state.order_id,expected_version:1}}),409);
   const published=await expect('publish_order',http(token,state.org_id,{action:'publish',data:{id:state.order_id,expected_version:2}}));assert(published.data.status==='ready'&&published.data.version===3,'Publication incorrect');
   const detail=await expect('read_published_detail',http(token,state.org_id,{mode:'order',id:state.order_id}));assert(detail.order.id===state.order_id&&detail.participants.length===1,'Incorrect detail');
   const events=await expect('read_complete_audit',http(token,state.org_id,{mode:'events',id:state.order_id}));assert(events.items.length===3&&events.next_cursor===null,'Incorrect audit');
   const list=await expect('read_list_without_duplicates',http(token,state.org_id));assert(list.items.length===1,'Duplicate order');
   await expect('outsider_detail_denied',http(sessions.outsider.access_token,state.org_id,{mode:'order',id:state.order_id}),403);
   await expect('disable_isolated_fixture',http(token,state.org_id,{action:'configure',data:{enabled:false,timezone:'America/Guayaquil'}}));
   const history=await expect('history_after_disable',http(token,state.org_id));assert(history.settings.enabled===false&&history.items.length===1,'History lost');
   state.test_status='passed_after_resume';state.checks=checks;save(state);
   fs.writeFileSync(resultPath,JSON.stringify({project:state.project,run:state.run,status:state.test_status,initial_timeout:state.failure,checks,cleanup:'pending'},null,2));
   console.log(JSON.stringify({status:state.test_status,checks:checks.length,org_id:state.org_id}));
  }catch(e){state.failure=e.message;state.checks=checks;save(state);console.error(JSON.stringify({status:'failed',error:e.message}));process.exitCode=1;}
  finally{for(const client of clients)await client.auth.signOut({scope:'global'}).catch(()=>{});}
  return;
 }
 if(mode==='cleanup-auth'){
  const state=JSON.parse(fs.readFileSync(statePath,'utf8'));
  assert(state.project==='mujwsfhkocsuuahlrssn'&&state.fixture===true,'Invalid fixture manifest');
  for(const user of state.users){
   const {data,error}=await admin.auth.admin.getUserById(user.id);
   if(error&&error.status===404)continue;
   assert(!error&&data.user.email===user.email&&user.email.startsWith('codex-operations-')&&user.email.endsWith('@example.invalid'),'Refuse unrelated user deletion');
   await check(await admin.auth.admin.deleteUser(user.id),'delete_fixture_auth');
  }
  state.auth_removed=true;save(state);console.log(JSON.stringify({auth_removed:state.users.length}));return;
 }
 assert(!fs.existsSync(statePath),'Existing fixture manifest requires review/cleanup first');
 const state={project:'mujwsfhkocsuuahlrssn',fixture:true,run:crypto.randomUUID(),users:[],created_at:new Date().toISOString()};save(state);
 const checks=[];const clients=[];let owner,outsider;
 try{
  for(const role of ['owner','outsider']){
   const email=`codex-operations-${state.run}-${role}@example.invalid`,password=crypto.randomBytes(32).toString('base64url');
   const created=await check(await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{fixture:'operations-http',run:state.run}}),'create_fixture_auth');
   state.users.push({id:created.user.id,email,role});save(state);
   const client=createClient(url,env.SUPABASE_ANON_KEY||key,{auth:{persistSession:false,autoRefreshToken:false}});clients.push(client);
   const signed=await check(await client.auth.signInWithPassword({email,password}),'fixture_signin');
   assert(signed.user.id===created.user.id,'Authentication identity mismatch');
   created.session=signed.session;created.client=client;state[role+'_id']=created.user.id;
   if(role==='owner')owner=created;else outsider=created;
  }
  state.org_name='CODEX OPERATIONS HTTP '+state.run;
  state.org_slug='codex-operations-'+state.run;
  save(state);
  state.org_id=await check(await owner.client.rpc('create_organization',{p_name:state.org_name,p_slug:state.org_slug}),'create_fixture_org');save(state);
  // Canonical create_organization creates org_members. The existing shared identity
  // adapter also requires a compatibility memberships row; add only this fixture row.
  const compatibility=await check(await admin.from('memberships').select('user_id').eq('org_id',state.org_id).eq('user_id',state.owner_id),'fixture_membership_lookup');
  if(!compatibility.length)await check(await admin.from('memberships').insert({org_id:state.org_id,user_id:state.owner_id,role:'owner',is_default:false}),'fixture_compat_membership');
  state.activity_id=crypto.randomUUID();state.personal_id=crypto.randomUUID();state.unit_id=crypto.randomUUID();state.order_id=crypto.randomUUID();state.participant_id=crypto.randomUUID();save(state);
  await check(await admin.from('activities').insert({id:state.activity_id,org_id:state.org_id,tenant_id:state.org_id,name:'CODEX TEST activity '+state.run,active:true,hourly_rate:null,currency_code:'USD',created_by:state.owner_id}),'fixture_activity');
  await check(await admin.from('personal').insert({id:state.personal_id,org_id:state.org_id,nombre:'CODEX TEST worker',email:state.users[0].email,user_id:state.owner_id,owner_id:state.owner_id,vigente:true,is_deleted:false}),'fixture_person');
  const token=owner.session.access_token;
  const expect=async(label,request,status=200)=>{const response=await request;assert(response.status===status,label+':http_'+response.status+':'+(response.body.error||'unexpected'));checks.push({check:label,status:response.status});return response.body;};
  const initial=await expect('authenticated_read_disabled',http(token,state.org_id));assert(initial.settings.enabled===false&&initial.items.length===0,'Unexpected initial module state');
  await expect('outsider_denied',http(outsider.session.access_token,state.org_id),403);
  await expect('disabled_create_denied',http(token,state.org_id,{action:'create_unit',data:{id:state.unit_id}}),403);
  await expect('enable_isolated_fixture',http(token,state.org_id,{action:'configure',data:{enabled:true,timezone:'America/Guayaquil'}}));
  await expect('create_unit',http(token,state.org_id,{action:'create_unit',data:{id:state.unit_id,code:'equipment',label:'CODEX TEST equipment',symbol:'eq',dimension:'count',decimal_places:0}}));
  const data={id:state.order_id,activity_id:state.activity_id,unit_id:state.unit_id,title:'CODEX TEST HTTP '+state.run,target_quantity:80};
  const op=crypto.randomUUID();state.order_operation=op;save(state);
  const created=await expect('create_order',http(token,state.org_id,{action:'save_order',operation_id:op,data}));
  const replay=await expect('replay_identical_operation',http(token,state.org_id,{action:'save_order',operation_id:op,data}));
  assert(JSON.stringify(created)===JSON.stringify(replay),'Replay result changed');
  await expect('reject_changed_replay',http(token,state.org_id,{action:'save_order',operation_id:op,data:{...data,title:'Changed request'}}),409);
  await expect('assign_existing_person',http(token,state.org_id,{action:'set_participant',data:{id:state.order_id,expected_version:1,participant_id:state.participant_id,personal_id:state.personal_id,active:true}}));
  await expect('reject_stale_publication',http(token,state.org_id,{action:'publish',data:{id:state.order_id,expected_version:1}}),409);
  const published=await expect('publish_order',http(token,state.org_id,{action:'publish',data:{id:state.order_id,expected_version:2}}));assert(published.data.status==='ready'&&published.data.version===3,'Publication incorrect');
  const detail=await expect('read_published_detail',http(token,state.org_id,{mode:'order',id:state.order_id}));assert(detail.order.id===state.order_id&&detail.participants.length===1,'Incorrect published detail');
  const events=await expect('read_complete_audit',http(token,state.org_id,{mode:'events',id:state.order_id}));assert(events.items.length===3&&events.next_cursor===null,'Incorrect order audit');
  const list=await expect('read_list_without_duplicates',http(token,state.org_id));assert(list.items.length===1,'Duplicate order');
  await expect('outsider_detail_denied',http(outsider.session.access_token,state.org_id,{mode:'order',id:state.order_id}),403);
  await expect('disable_isolated_fixture',http(token,state.org_id,{action:'configure',data:{enabled:false,timezone:'America/Guayaquil'}}));
  const history=await expect('history_after_disable',http(token,state.org_id));assert(history.settings.enabled===false&&history.items.length===1,'History lost after disable');
  state.test_status='passed';state.checks=checks;save(state);
  fs.writeFileSync(resultPath,JSON.stringify({project:state.project,run:state.run,status:'passed',checks,cleanup:'pending'},null,2));
  console.log(JSON.stringify({status:'passed',checks:checks.length,org_id:state.org_id,manifest:statePath}));
 }catch(error){
  state.test_status='failed';state.failure=error.message;state.checks=checks;save(state);
  fs.writeFileSync(resultPath,JSON.stringify({project:state.project,run:state.run,status:'failed',error:error.message,checks,cleanup:'pending'},null,2));
  console.error(JSON.stringify({status:'failed',error:error.message,manifest:statePath}));process.exitCode=1;
 }finally{for(const client of clients)await client.auth.signOut({scope:'global'}).catch(()=>{});}
}
await main();
