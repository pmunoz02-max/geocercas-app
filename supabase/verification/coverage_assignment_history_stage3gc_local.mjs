// PostgreSQL WASM fallback for a read-only RPC. PGlite is installed outside the app.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {validateAssignmentHistory} from '../../lib/assignment-history.js';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const {PGlite}=await import(pathToFileURL(path.resolve(process.argv[2],'node_modules/@electric-sql/pglite/dist/index.js')).href);
const packageVersion=JSON.parse(await fs.readFile(path.resolve(process.argv[2],'node_modules/@electric-sql/pglite/package.json'),'utf8')).version;
const db=new PGlite();const checks=[],samples=[];
const check=(name,passed)=>{checks.push({name,passed:!!passed});if(!passed)throw Error(name);};
const exec=sql=>db.exec(sql);
const scalar=async sql=>(await db.query(sql)).rows[0].value;
async function bad(name,sql,code){let error;try{await exec(sql);}catch(e){error=e;}await exec("ROLLBACK;RESET ROLE;SET request.jwt.claims='{}';");check(name,error?.code===code);}
const org=randomUUID(),other=randomUUID(),actor=randomUUID(),tracker=randomUUID(),assignment=randomUUID(),missing=randomUUID();
const service="SET request.jwt.claims='{\"role\":\"service_role\"}';";
const rpc=(id=null,at=null,user=actor,organization=org)=>`SELECT public.read_assignment_history('${organization}','${user}',${id?`'${id}'`:'null'},${at||'null'}) AS value`;
const read=async(...args)=>{await exec(service);return scalar(rpc(...args));};
const migration=await fs.readFile(path.join(repo,'supabase/migrations/20261211204409_coverage_assignment_history_stage3gc_preview.sql'),'utf8');
const rollback=await fs.readFile(path.join(repo,'supabase/verification/coverage_assignment_history_stage3gc_rollback.sql'),'utf8');
const insert=(name='Original',kind='observed',id=assignment,organization=org)=>`INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,activity_name,activity_active,is_deleted,reason) VALUES('${organization}','${id}','${kind}','${name}',false,false,'Synthetic history');`;
try{
 await exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid primary key);
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);
 CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);
 GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
 INSERT INTO organizations(id) VALUES('${org}'),('${other}');INSERT INTO auth.users VALUES('${actor}'),('${tracker}');
 INSERT INTO org_members VALUES('${org}','${actor}',true,'owner'),('${org}','${tracker}',true,'tracker');
 INSERT INTO memberships VALUES('${org}','${actor}',null,'owner');`);
 await exec(await fs.readFile(path.join(repo,'supabase/migrations/20261211150251_coverage_assignment_history_stage3ga_preview.sql'),'utf8'));
 const capture=await fs.readFile(path.join(repo,'supabase/migrations/20261211151218_coverage_assignment_history_stage3gb_preview.sql'),'utf8');
 // Exact helper used by the reader; live source hooks are tested separately in 3G-B.
 await exec(capture.slice(capture.indexOf('CREATE FUNCTION operation_assignment_history_private.version_payload'),capture.indexOf('CREATE FUNCTION operation_assignment_history_private.snapshot')));
 await exec('CREATE TABLE operation_assignment_history_private.activation(singleton boolean primary key,activated_at timestamptz,baseline_count bigint,stopped_at timestamptz);INSERT INTO operation_assignment_history_private.activation VALUES(true,clock_timestamp(),0,null);');
 await exec(migration);await exec(rollback);await exec(migration);check('reader rollback/reapply preserves foundation',await scalar('select count(*)=0 as value from operation_assignment_versions'));
 check('empty catalog',(await read()).catalog.length===0);
 await exec(insert());const v1=await read(assignment,'statement_timestamp()');samples.push({value:v1,options:{org,assignment,at:v1.requested_at}});
 check('stored values preserve false and null',v1.state==='known'&&v1.version.data.activity_active===false&&v1.version.data.user_id===null&&v1.version.data.activity_name==='Original');
 check('version has no mutable live names or actor identity',Object.keys(v1.version).sort().join(',')==='content_sha256,data,event_kind,id,next_observed_at,number,observed_at');
 const unknown=await read(assignment,"statement_timestamp()-interval '1 year'");check('before first observation remains unknown',unknown.state==='unknown'&&unknown.version===null);samples.push({value:unknown,options:{org,assignment,at:unknown.requested_at}});
 await exec(insert('Renamed'));const old=await read(assignment,`'${v1.version.observed_at}'::timestamptz`);check('older observation returns original label',old.version.number===1&&old.version.data.activity_name==='Original'&&old.version.next_observed_at!==null);samples.push({value:old,options:{org,assignment,at:old.requested_at}});
 await exec(insert('Renamed','deleted'));const removed=await read(assignment,'statement_timestamp()');check('tombstone retains data without active assignment claim',removed.state==='deleted'&&removed.version.data.activity_name==='Renamed');samples.push({value:removed,options:{org,assignment,at:removed.requested_at}});
 const catalog=await read();check('catalog retains deleted UUID and latest label',catalog.catalog[0].id===assignment&&catalog.catalog[0].last_event==='deleted'&&catalog.catalog[0].latest_version===3);samples.push({value:catalog,options:{org}});
 await exec(insert('Recreated'));check('recreated assignment continues version chain',(await read(assignment,'statement_timestamp()')).version.number===4);
 await exec('UPDATE operation_assignment_history_private.activation SET stopped_at=clock_timestamp();');const stopped=await read(assignment,'statement_timestamp()');check('stopped interval has no substituted data',stopped.state==='unknown'&&stopped.unknown_reason==='capture_stopped'&&stopped.version===null);
 check('observation before stop remains readable',(await read(assignment,`'${v1.version.observed_at}'::timestamptz`)).state==='known');
 for(const [name,change,reset] of [['revoked membership','UPDATE memberships SET revoked_at=now();','UPDATE memberships SET revoked_at=null;'],['inactive manager','UPDATE org_members SET is_active=false;','UPDATE org_members SET is_active=true;'],['suspended organization','UPDATE organizations SET suspended=true;','UPDATE organizations SET suspended=false;']]){await exec(change);await bad(name,service+rpc(),'42501');await exec(reset);}
 await bad('tracker cannot read',service+rpc(null,null,tracker),'42501');await bad('foreign organization denied',service+rpc(null,null,actor,other),'42501');await bad('foreign assignment does not leak',service+rpc(missing,'statement_timestamp()'),'P0002');
 for(const [name,query] of [['infinite timestamp',rpc(assignment,"'infinity'::timestamptz")],['future timestamp',rpc(assignment,"statement_timestamp()+interval '1 day'")],['missing timestamp',rpc(assignment)],['missing assignment',rpc(null,'statement_timestamp()')]])await bad(name,service+query,'22023');
 await bad('service claim required',"SET request.jwt.claims='{}';"+rpc(),'42501');await bad('nonservice claim denied',"SET request.jwt.claims='{\"role\":\"authenticated\"}';"+rpc(),'42501');
 for(const role of ['anon','authenticated'])await bad(role+' execute denied',`SET ROLE ${role};`+service+rpc(),'42501');
 await exec('SET ROLE service_role;'+service);check('service execute allowed',(await scalar(rpc())).catalog.length===1);await exec('RESET ROLE;');
 for(const role of ['anon','authenticated','service_role'])await bad(role+' direct table denied',`SET ROLE ${role};SELECT * FROM operation_assignment_versions;`,'42501');
 await exec(insert('Other','observed',missing,other));check('catalog isolates organization',(await read()).catalog.length===1);
 for(const sample of samples)validateAssignmentHistory(sample.value,sample.options);check('actual PostgreSQL JSON passes HTTP/browser validator',true);
 check('reader is stable definer with fixed search path',await scalar("select provolatile='s' and prosecdef and proconfig @> array['search_path=\"\"'] as value from pg_proc where oid='public.read_assignment_history(uuid,uuid,uuid,timestamptz)'::regprocedure"));
 check('reads preserve all versions',await scalar('select count(*)=5 as value from operation_assignment_versions'));
 await bad('catalog budget rejects complete oversized set',`BEGIN;INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,reason) SELECT '${org}',gen_random_uuid(),'observed','Budget' FROM generate_series(1,2000);`+service+rpc(),'54000');
 check('budget failure rolls back synthetic additions',await scalar('select count(*)=5 as value from operation_assignment_versions'));
 const engine=await scalar('select version() as value');const evidence={engine,transport:`PGlite ${packageVersion}, local memory, no customer data; not Docker/physical-device evidence`,passed:checks.length,checks};
 await fs.writeFile(path.resolve(repo,'../../outputs/GEOFIELD_COVERAGE_STAGE3GC_LOCAL.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify({passed:checks.length,engine}));
}finally{await db.close();}
