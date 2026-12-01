import {spawn,execFileSync} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createArtifactWorker,artifactBucket} from '../../../server/automation/worker.js';
const container='geofield-stage7d-local';
assert.equal(execFileSync('docker',['inspect','--format','{{.HostConfig.NetworkMode}}',container],{encoding:'utf8'}).trim(),'none');
const org='10000000-0000-4000-8000-000000000001',actor='20000000-0000-4000-8000-000000000001',order='30000000-0000-4000-8000-000000000001';
function query(sql){return new Promise((done,reject)=>{const p=spawn('docker',['exec','-i',container,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose']);let out='',error='';p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>error+=x);p.on('error',reject);p.on('close',code=>code?reject(Object.assign(Error(error),{code:/ERROR:\s+([A-Z0-9]{5}):/.exec(error)?.[1],sqlError:error})):done(out.trim()));p.stdin.end(sql);});}
const literal=v=>v===null?'null':typeof v==='object'?"'"+JSON.stringify(v).replaceAll("'","''")+"'::jsonb":"'"+String(v).replaceAll("'","''")+"'";
const request=format=>({schema_version:1,format,group_by:'order',language:'es',time_zone:'America/Guayaquil',from:null,to:null,orders:[{id:order,version:'9007199254740993'}]});
async function rpc(name,args){try{const value=await query("begin;set local role service_role;set local request.jwt.claims='{\"role\":\"service_role\"}';select public."+name+'('+Object.entries(args).map(([k,v])=>k+'=>'+literal(v)).join(',')+');commit;');return {data:JSON.parse(value)};}catch(e){return {error:{code:e.code,message:/ERROR:\s+[A-Z0-9]{5}:\s+([^\n]+)/.exec(e.message)?.[1]||'local_sql_error'}};}}
const checks=[];
for(const mode of ['csv','xlsx','corrupt','changed-source','lost-response']){
 const created=await rpc('request_operation_automation',{p_org:org,p_actor:actor,p_operation:randomUUID(),p_request:request(mode==='xlsx'?'xlsx':'csv')});assert.ifError(created.error);const job=created.data.job.id;
 const objects=new Map();let uploadCount=0,downloadCount=0,lose=mode==='lost-response';
 const storage={upload:async(path,bytes,options)=>{uploadCount++;assert.equal(options.upsert,false);if(objects.has(path))return {error:{statusCode:'409'}};objects.set(path,Buffer.from(bytes));await query('insert into storage.objects(bucket_id,name,metadata) values('+literal(artifactBucket)+','+literal(path)+','+literal({size:bytes.length,mimetype:options.contentType})+');');if(mode==='changed-source')await query("update work_progress_entries set approved_quantity=approved_quantity+0.000001 where id='"+order+"';");return {data:{path}};},download:async path=>{downloadCount++;const bytes=objects.get(path);return bytes?{data:new Blob([mode==='corrupt'?Buffer.from('bad'):bytes])}:{error:{statusCode:'404'}};}};
 const db={rpc:async(name,args)=>{const r=await rpc(name,args);if(name==='finish_operation_automation_artifact'&&!r.error&&lose){lose=false;return {error:{code:'57014',message:'lost_response'}};}return r;},storage:{from:bucket=>{assert.equal(bucket,artifactBucket);return storage;}}};
 const step=fn=>fn();const options={org,actor,job,operation:randomUUID()};const client=createArtifactWorker(db,options,step);
 if(['csv','xlsx'].includes(mode)){
  const a=await client.run();const downloaded=await client.download();assert.equal(a.sha256,createHash('sha256').update(downloaded.bytes).digest('hex'));assert.equal(a.byte_size,downloaded.bytes.length);assert.equal(uploadCount,1);assert.equal(downloadCount,2);if(mode==='xlsx')assert.equal(downloaded.bytes.subarray(0,2).toString(),'PK');else assert.ok(downloaded.bytes.toString().includes('9007199254740993'));
  checks.push({name:mode+' full real RPC and verified byte roundtrip',passed:true,sha256:a.sha256,byte_size:a.byte_size});
 }else if(mode==='lost-response'){
  await assert.rejects(client.run(),e=>e.code==='57014');const a=await client.run();assert.equal(uploadCount,1);assert.equal(a.sha256,createHash('sha256').update(objects.get(a.object_path)).digest('hex'));checks.push({name:'lost real SQL completion reconciles without upload or new attempt',passed:true});
 }else{
  await assert.rejects(client.run(),e=>mode==='corrupt'?e.message==='artifact_hash_conflict':e.code==='40001');const exists=await rpc('read_operation_automation_artifact',{p_org:org,p_actor:actor,p_job:job});assert.equal(exists.error.code,'P0002');const state=await rpc('read_operation_automation_execution',{p_org:org,p_actor:actor,p_job:job});assert.equal(state.data.execution.state,mode==='corrupt'?'reserved':'conflict');if(mode==='changed-source')await query("update work_progress_entries set approved_quantity=approved_quantity-0.000001 where id='"+order+"';");checks.push({name:mode+' cannot publish with real completion RPC',passed:true});
 }
}
const result={synthetic_local_only:true,network:'none',real_postgres_rpc:true,storage_bytes:'in_memory_simulation',passed:checks.length,failed:0,checks};
writeFileSync(resolve(process.argv[2],'GEOFIELD_AUTOMATION_STAGE7D_WORKER_INTEGRATION.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
