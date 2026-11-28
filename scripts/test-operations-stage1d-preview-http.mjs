// Explicit isolated integration test. Never targets Production, sends emails or uses real customers.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createClient} from '@supabase/supabase-js';
import {parse} from 'dotenv';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const statePath=path.join(root,'operations-stage1d-http-state.json');
const resultPath=path.join(root,'../outputs/GEOFIELD_OPERATIONS_STAGE1D_HTTP_RESULT.json');
const url='https://mujwsfhkocsuuahlrssn.supabase.co';
const api='https://preview.tugeocercas.com/api/operations';
const mode=process.argv[2];
if(!['run','cleanup-auth'].includes(mode))throw Error('Use run or cleanup-auth');
const env=parse(fs.readFileSync('C:/dev/geocercas-app-starter/geocercas-app/.env.preview.check'));
if(env.SUPABASE_URL?.replace(/\/$/,'')!==url)throw Error('Preview environment mismatch');
const key=env.SUPABASE_SERVICE_ROLE_KEY;
if(!key)throw Error('Missing Preview server credential');
if(key.startsWith('eyJ')){const claims=JSON.parse(Buffer.from(key.split('.')[1],'base64url'));if(claims.ref!=='mujwsfhkocsuuahlrssn'||claims.role!=='service_role')throw Error('Credential project mismatch');}
const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
function save(state){fs.writeFileSync(statePath,JSON.stringify(state,null,2));}
function assert(ok,label){if(!ok)throw Error(label);}
async function check(result,label){if(result.error)throw Error(label+':'+(result.error.code||result.error.status||'failed'));return result.data;}
async function http(token,org,{action,data,operation_id=crypto.randomUUID(),id,mode:readMode,kind,runtime=false}={}){
 let address=api;const headers={Authorization:'Bearer '+token};if(runtime)headers['x-tracker-runtime']='1';let request;
 if(action){headers['Content-Type']='application/json';request={method:'POST',headers,body:JSON.stringify({org_id:org,operation_id,action,data})};}
 else{const qs=new URLSearchParams({org_id:org});if(readMode)qs.set('mode',readMode);if(kind)qs.set('kind',kind);if(id)qs.set('id',id);address+='?'+qs;request={headers};}
 const response=await fetch(address,{...request,redirect:'error',signal:AbortSignal.timeout(45000)});
 const body=await response.json();return {status:response.status,body};
}
async function main(){
 if(mode==='cleanup-auth'){
  const state=JSON.parse(fs.readFileSync(statePath,'utf8'));
  assert(state.project==='mujwsfhkocsuuahlrssn'&&state.fixture===true,'Invalid fixture manifest');
  for(const user of state.users){
   const {data,error}=await admin.auth.admin.getUserById(user.id);
   if(error&&error.status===404)continue;
   assert(!error&&data.user.email===user.email&&user.email===`codex-operations-${state.run}-${user.role}@example.invalid`,'Refuse unrelated user deletion');
   await check(await admin.auth.admin.deleteUser(user.id),'delete_fixture_auth');
  }
  state.auth_removed=true;save(state);console.log(JSON.stringify({auth_removed:state.users.length}));return;
 }
 assert(mode==='run'&&!fs.existsSync(statePath),'Run requires no existing 1C fixture manifest');
 const state={project:'mujwsfhkocsuuahlrssn',stage:'1D',fixture:true,run:crypto.randomUUID(),users:[],created_at:new Date().toISOString()};save(state);
 const clients=[],actors={},checks=[];
 try{
  for(const role of ['owner','tracker','outsider']){
   const email=`codex-operations-${state.run}-${role}@example.invalid`,password=crypto.randomBytes(32).toString('base64url');
   const created=await check(await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{fixture:'operations-stage1d-http',run:state.run}}),'create_fixture_auth');
   state.users.push({id:created.user.id,email,role});state[role+'_id']=created.user.id;save(state);
   const client=createClient(url,env.SUPABASE_ANON_KEY||key,{auth:{persistSession:false,autoRefreshToken:false}});clients.push(client);
   const signed=await check(await client.auth.signInWithPassword({email,password}),'fixture_signin');
   actors[role]={id:created.user.id,client,token:signed.session.access_token};
  }
  state.org_name='CODEX OPERATIONS HTTP '+state.run;state.org_slug='codex-operations-'+state.run;save(state);
  state.org_id=await check(await actors.owner.client.rpc('create_organization',{p_name:state.org_name,p_slug:state.org_slug}),'create_fixture_org');save(state);
  for(const role of ['owner','tracker']){
   const rows=await check(await admin.from('memberships').select('user_id').eq('org_id',state.org_id).eq('user_id',actors[role].id),'fixture_membership_lookup');
   if(!rows.length)await check(await admin.from('memberships').insert({org_id:state.org_id,user_id:actors[role].id,role,is_default:false}),'fixture_compat_membership');
   if(role==='tracker')await check(await admin.from('org_members').upsert({org_id:state.org_id,user_id:actors.tracker.id,role:'tracker',is_active:true},{onConflict:'org_id,user_id'}),'fixture_tracker_membership');
  }
  for(const name of ['activity_id','personal_id','unit_id','order_id','participant_id','session_id','entry_id','entry2_id','runtime_id'])state[name]=crypto.randomUUID();save(state);
  await check(await admin.from('activities').insert({id:state.activity_id,org_id:state.org_id,tenant_id:state.org_id,name:'CODEX TEST activity '+state.run,active:true,hourly_rate:null,currency_code:'USD',created_by:state.owner_id}),'fixture_activity');
  await check(await admin.from('personal').insert({id:state.personal_id,org_id:state.org_id,nombre:'CODEX TEST tracker',email:state.users.find(u=>u.role==='tracker').email,user_id:state.tracker_id,owner_id:state.owner_id,vigente:true,is_deleted:false}),'fixture_person');
  const runtime=crypto.randomBytes(32).toString('base64url');
  await check(await admin.from('tracker_runtime_sessions').insert({id:state.runtime_id,org_id:state.org_id,tracker_user_id:state.tracker_id,access_token_hash:crypto.createHash('sha256').update(runtime).digest('hex'),expires_at:new Date(Date.now()+600000).toISOString(),active:true}),'fixture_runtime');
  const owner=actors.owner.token,tracker=actors.tracker.token,outsider=actors.outsider.token;
  const expect=async(label,promise,status=200)=>{const r=await promise;assert(r.status===status,label+':http_'+r.status+':'+(r.body.error||'unexpected'));checks.push({check:label,status:r.status});return r.body;};
  const post=(token,action,data,extra={})=>http(token,state.org_id,{action,data,...extra});
  await expect('disabled_initial_read',http(owner,state.org_id));
  await expect('outsider_denied',http(outsider,state.org_id,{mode:'execution',id:state.order_id}),403);
  await expect('enable_fixture',post(owner,'configure',{enabled:true,timezone:'America/Guayaquil'}));
  await expect('create_unit',post(owner,'create_unit',{id:state.unit_id,code:'items',label:'CODEX TEST items',symbol:'u',dimension:'count',decimal_places:2}));
  await expect('create_order',post(owner,'save_order',{id:state.order_id,activity_id:state.activity_id,unit_id:state.unit_id,title:'CODEX TEST 1D '+state.run,target_quantity:10}));
  await expect('assign_tracker',post(owner,'set_participant',{id:state.order_id,expected_version:1,participant_id:state.participant_id,personal_id:state.personal_id,active:true}));
  await expect('publish_order',post(owner,'publish',{id:state.order_id,expected_version:2}));
  for(const kind of ['activities','people','units']){const setup=await expect('manager_setup_'+kind,http(owner,state.org_id,{mode:'setup',kind}));assert(setup.items.length===1,'Unexpected setup items');}
  await expect('tracker_setup_denied',http(runtime,state.org_id,{mode:'setup',kind:'people',runtime:true}),403);
  const startData={id:state.session_id,work_order_id:state.order_id,participant_id:state.participant_id,captured_at:new Date().toISOString()},startOp=crypto.randomUUID();
  const started=await expect('start_web_tracker',post(tracker,'start',startData,{operation_id:startOp}));assert(started.session.version===1&&started.order.status==='in_progress','Invalid start');
  const replay=await expect('start_replay',post(tracker,'start',startData,{operation_id:startOp}));assert(JSON.stringify(started)===JSON.stringify(replay),'Start replay differs');
  await expect('start_changed_replay',post(tracker,'start',{...startData,id:crypto.randomUUID()},{operation_id:startOp}),409);
  await expect('pause_runtime',post(runtime,'pause',{id:state.session_id,work_order_id:state.order_id,expected_version:1,captured_at:new Date().toISOString()},{runtime:true}));
  const progress={id:state.entry_id,work_order_id:state.order_id,session_id:state.session_id,expected_version:2,quantity:12.25,note:'Synthetic declared output'};
  await expect('paused_progress_denied',post(runtime,'record_progress',progress,{runtime:true}),422);
  await expect('resume_runtime',post(runtime,'resume',{id:state.session_id,work_order_id:state.order_id,expected_version:2,captured_at:new Date().toISOString()},{runtime:true}));
  progress.expected_version=3;progress.captured_at=new Date().toISOString();
  await expect('precision_denied',post(runtime,'record_progress',{...progress,quantity:1.001},{runtime:true}),422);
  const entryOp=crypto.randomUUID();const entry=await expect('declare_runtime',post(runtime,'record_progress',progress,{runtime:true,operation_id:entryOp}));assert(entry.session.version===4&&entry.progress.approved_quantity===null,'Declaration incorrectly approved');
  const entryReplay=await expect('declaration_replay',post(runtime,'record_progress',progress,{runtime:true,operation_id:entryOp}));assert(JSON.stringify(entry)===JSON.stringify(entryReplay),'Entry replay differs');
  await expect('declaration_changed_replay',post(runtime,'record_progress',{...progress,quantity:1},{runtime:true,operation_id:entryOp}),409);
  await expect('declaration_stale_version',post(runtime,'record_progress',{...progress,id:crypto.randomUUID()},{runtime:true}),409);
  state.photo_id=crypto.randomUUID();save(state);
  const photoData={id:state.photo_id,progress_id:state.entry_id,photo:{type:'image/png',base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWQAAAABJRU5ErkJggg==',attached_at:new Date().toISOString(),location:null}};
  await expect('supervisor_cannot_attach_for_worker',post(owner,'attach_photo',photoData),403);
  const photoOp=crypto.randomUUID();const attached=await expect('runtime_photo_upload',post(runtime,'attach_photo',photoData,{runtime:true,operation_id:photoOp}));state.photo_path=attached.photo.storage_path;save(state);
  const attachedAgain=await expect('photo_exact_replay',post(runtime,'attach_photo',photoData,{runtime:true,operation_id:photoOp}));assert(JSON.stringify(attached)===JSON.stringify(attachedAgain),'Photo replay differs');
  await expect('photo_changed_replay',post(runtime,'attach_photo',{...photoData,photo:{...photoData.photo,attached_at:'2026-11-27T00:00:00Z'}},{runtime:true,operation_id:photoOp}),409);
  const privatePhotos=await expect('manager_private_photo_read',http(owner,state.org_id,{mode:'photos',id:state.entry_id}));assert(privatePhotos.items.length===1,'Photo metadata duplicated');
  const image=await fetch(privatePhotos.items[0].url,{redirect:'error',signal:AbortSignal.timeout(15000)});assert(image.status===200&&(await image.arrayBuffer()).byteLength>0,'Signed photo unavailable');checks.push({check:'signed_photo_download',status:200});
  const publicPhoto=await fetch(url+'/storage/v1/object/public/operations-evidence/'+state.photo_path,{redirect:'error',signal:AbortSignal.timeout(15000)});assert([400,403,404].includes(publicPhoto.status),'Evidence unexpectedly public');checks.push({check:'unsigned_public_access_denied',status:publicPhoto.status});
  const review={id:state.entry_id,work_order_id:state.order_id,expected_version:1,status:'approved',approved_quantity:10};
  await expect('tracker_review_denied',post(runtime,'review_progress',review,{runtime:true}),403);
  await expect('partial_requires_reason',post(owner,'review_progress',review),422);
  review.review_note='Synthetic partial validation';const reviewOp=crypto.randomUUID();
  const approved=await expect('supervisor_partial_approval',post(owner,'review_progress',review,{operation_id:reviewOp}));assert(approved.progress.declared_quantity===12.25&&approved.progress.approved_quantity===10,'Declared quantity overwritten');
  const approvedAgain=await expect('review_replay',post(owner,'review_progress',review,{operation_id:reviewOp}));assert(JSON.stringify(approved)===JSON.stringify(approvedAgain),'Review replay differs');
  await expect('review_stale_version',post(owner,'review_progress',{...review,approved_quantity:9}),409);
  await expect('second_increment',post(runtime,'record_progress',{...progress,id:state.entry2_id,expected_version:4,quantity:2,captured_at:new Date().toISOString()},{runtime:true}));
  await expect('supervisor_rejection',post(owner,'review_progress',{id:state.entry2_id,work_order_id:state.order_id,expected_version:1,status:'rejected',approved_quantity:0,review_note:'Synthetic rejected duplicate'}));
  const finishData={id:state.session_id,work_order_id:state.order_id,expected_version:5,captured_at:new Date().toISOString()},finishOp=crypto.randomUUID();
  const finished=await expect('finish_runtime',post(runtime,'finish',finishData,{runtime:true,operation_id:finishOp}));assert(finished.order.status==='completed'&&finished.session.version===6,'Finish did not complete order');
  const finishAgain=await expect('finish_replay',post(runtime,'finish',finishData,{runtime:true,operation_id:finishOp}));assert(JSON.stringify(finished)===JSON.stringify(finishAgain),'Finish replay differs');
  await expect('completed_resume_denied',post(runtime,'resume',{...finishData,expected_version:6},{runtime:true}),422);
  const own=await expect('tracker_progress_totals',http(runtime,state.org_id,{mode:'progress',id:state.order_id,runtime:true}));assert(own.items.length===2&&own.totals.scope==='own'&&own.totals.declared===14.25&&own.totals.approved===10&&own.totals.rejected===2,'Incorrect own totals');
  const all=await expect('manager_execution_summary',http(owner,state.org_id,{mode:'execution',id:state.order_id}));assert(all.items.length===1&&all.items[0].state==='completed'&&all.totals.scope==='order','Incorrect execution summary');
  const chronology=await expect('device_chronology_read',http(runtime,state.org_id,{mode:'execution_device',id:state.order_id,runtime:true}));assert(chronology.items[0].device_clock_verified===false,'Device clock incorrectly certified');
  const captured=await expect('device_progress_read',http(runtime,state.org_id,{mode:'progress_device',id:state.order_id,runtime:true}));assert(captured.items.every(e=>e.device_captured_at&&e.device_clock_verified===false),'Missing device chronology');
  const events=await expect('complete_execution_audit',http(owner,state.org_id,{mode:'events',id:state.order_id}));assert(events.items.length===12&&events.items.filter(x=>x.action.startsWith('execution:')).length===9,'Audit duplication or loss');
  await check(await admin.from('tracker_runtime_sessions').update({active:false,revoked_at:new Date().toISOString()}).eq('id',state.runtime_id),'revoke_fixture_runtime');
  await expect('revoked_runtime_replay_denied',post(runtime,'finish',finishData,{runtime:true,operation_id:finishOp}),403);
  await expect('disable_fixture',post(owner,'configure',{enabled:false,timezone:'America/Guayaquil'}));
  const history=await expect('history_disabled',http(owner,state.org_id,{mode:'progress',id:state.order_id}));assert(history.totals.declared===14.25&&history.totals.approved===10,'History lost');
  await check(await admin.storage.from('operations-evidence').remove([state.photo_path]),'remove_fixture_photo_object');state.storage_removed=true;save(state);
  state.test_status='passed';state.checks=checks;save(state);
  fs.writeFileSync(resultPath,JSON.stringify({project:state.project,run:state.run,status:'passed',checks,cleanup:'pending'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length,org_id:state.org_id}));
 }catch(e){state.test_status='failed';state.failure=e.message;state.checks=checks;save(state);fs.writeFileSync(resultPath,JSON.stringify({project:state.project,run:state.run,status:'failed',error:e.message,checks,cleanup:'pending'},null,2));console.error(JSON.stringify({status:'failed',error:e.message}));process.exitCode=1;}
 finally{
  for(const client of clients)await client.auth.signOut({scope:'global'}).catch(()=>{});
  if(state.runtime_id)await admin.from('tracker_runtime_sessions').update({active:false,revoked_at:new Date().toISOString()}).eq('id',state.runtime_id);
 }
}
await main();
