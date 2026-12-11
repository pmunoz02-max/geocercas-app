import {validateGpsObservedAttribution} from '../../lib/gps-observed-attribution.js';
// PostgreSQL 17 WASM: real historical readers/capture, fixture spatial operators; not full native PostGIS.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const {PGlite}=await import(pathToFileURL(path.resolve(process.argv[2],'node_modules/@electric-sql/pglite/dist/index.js')).href);
const db=new PGlite(),checks=[];const exec=s=>db.exec(s),scalar=async s=>(await db.query(s)).rows[0].value;
const check=(name,v)=>{checks.push({name,passed:!!v});if(!v)throw Error(name);};
const migration=n=>fs.readFile(path.join(repo,'supabase/migrations',n),'utf8');
const org=randomUUID(),other=randomUUID(),actor=randomUUID(),assignment=randomUUID(),fence=randomUUID(),source=randomUUID(),source2=randomUUID();
const service=`SET request.jwt.claims='{"role":"service_role"}';`;
async function bad(name,sql,code){let err;try{await exec(sql);}catch(e){err=e;}await exec('ROLLBACK;RESET ROLE;'+service);check(name,err?.code===code);}
try{
 await exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid primary key);
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);
 CREATE TABLE geocercas(id uuid PRIMARY KEY,org_id uuid);CREATE TABLE geofences(id uuid PRIMARY KEY,org_id uuid,source_geocerca_id uuid,name text,geom text,created_at timestamptz);
 CREATE SCHEMA extensions;CREATE FUNCTION extensions.st_asgeojson(text,integer) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT $1 $$;
 CREATE TABLE operation_geofence_versions(id uuid DEFAULT gen_random_uuid(),org_id uuid,geofence_id uuid,version bigint,event_kind text,name text,active boolean,geom text,observed_at timestamptz,geometry_sha256 text);
 CREATE SCHEMA operation_coverage_history_private;CREATE TABLE operation_coverage_history_private.activation(singleton boolean,activated_at timestamptz,stopped_at timestamptz);
 INSERT INTO operation_coverage_history_private.activation VALUES(true,'2026-01-01Z',null);
 INSERT INTO organizations(id) VALUES('${org}'),('${other}');INSERT INTO auth.users VALUES('${actor}');INSERT INTO org_members VALUES('${org}','${actor}',true,'owner');INSERT INTO memberships VALUES('${org}','${actor}',null,'owner');
 INSERT INTO geocercas VALUES('${source}','${org}'),('${source2}','${org}');
 INSERT INTO geofences VALUES('${fence}','${org}','${source}','Synthetic','unused','2025-01-01Z');
 INSERT INTO operation_geofence_versions(org_id,geofence_id,version,event_kind,name,active,geom,observed_at,geometry_sha256) VALUES('${org}','${fence}',1,'observed','Saved',false,'{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,1],[0,0]]]}','2026-01-01Z',repeat('a',64));`);
 await exec(await migration('20261211150251_coverage_assignment_history_stage3ga_preview.sql'));
 const capture=await migration('20261211151218_coverage_assignment_history_stage3gb_preview.sql');await exec(capture.slice(capture.indexOf('CREATE FUNCTION operation_assignment_history_private.version_payload'),capture.indexOf('CREATE FUNCTION operation_assignment_history_private.snapshot')));
 await exec(`CREATE TABLE operation_assignment_history_private.activation(singleton boolean,activated_at timestamptz,baseline_count bigint,stopped_at timestamptz);INSERT INTO operation_assignment_history_private.activation VALUES(true,'2026-01-01Z',0,null);`);
 await exec(await migration('20261211204409_coverage_assignment_history_stage3gc_preview.sql'));
 await exec(await migration('20261211042019_coverage_history_stage3dc_preview.sql'));
 await exec(await migration('20261211211203_coverage_geofence_references_stage3ha_preview.sql'));
 const sql=await migration('20261211212806_coverage_observed_context_stage3hb_preview.sql');await exec(sql);
 await exec(`INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,geofence_id,geocerca_id,reason) VALUES('${org}','${assignment}','observed','${fence}',null,'Synthetic');`);

 await exec(`CREATE TABLE tracker_positions(id uuid DEFAULT gen_random_uuid() PRIMARY KEY,org_id uuid,user_id uuid,personal_id uuid,asignacion_id uuid,lat double precision,lng double precision,accuracy double precision,recorded_at timestamptz,created_at timestamptz,is_mock boolean,source text);
 CREATE FUNCTION extensions.st_makepoint(double precision,double precision) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$ SELECT jsonb_build_array($1,$2) $$;
 CREATE FUNCTION extensions.st_setsrid(jsonb,integer) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$ SELECT $1 $$;
 -- Spatial fixture: rectangle inclusion only. Native polygon/hole/boundary primitives are checked separately in Preview.
 CREATE FUNCTION extensions.st_covers(text,jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$ SELECT ($2->>0)::float8 BETWEEN 0 AND 1 AND ($2->>1)::float8 BETWEEN 0 AND 1 $$;
 INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,user_id,personal_user_id,geofence_id,reason) VALUES('${org}','${assignment}','observed','${actor}',null,'${fence}','Synthetic identity');`);
 const newSql=await migration('20261211220048_coverage_point_attribution_stage3ia_preview.sql');await exec(newSql);
 const point=randomUUID();await exec(`INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,accuracy,recorded_at,created_at,is_mock) VALUES('${point}','${org}','${actor}',0.5,0.5,10,clock_timestamp(),clock_timestamp(),false);`);
 const attrib=(id=point,organization=org,user=actor,accuracy=50)=>`SELECT public.read_gps_observed_attribution('${organization}','${user}','${id}',${accuracy}) AS value`;
 const diagnose=async()=>{await exec(service);const x=await scalar(attrib());validateGpsObservedAttribution(x,{org,position:point});return x;};
 const hash=()=>scalar("SELECT md5((SELECT jsonb_agg(v ORDER BY id)::text FROM operation_assignment_versions v)||(SELECT jsonb_agg(r ORDER BY id)::text FROM operation_geofence_reference_versions r)||(SELECT jsonb_agg(p ORDER BY id)::text FROM tracker_positions p)) AS value");
 const before=await hash();const resolved=await diagnose();check('single saved match resolves',resolved.state==='resolved'&&resolved.matches.length===1&&resolved.matches[0].assignment_id===assignment);check('reading leaves all sources unchanged',await hash()===before);check('coordinates never returned',!JSON.stringify(resolved).includes('coordinates')&&!('lat' in resolved.position)&&!('lng' in resolved.position));check('device time explicitly unverified',resolved.time_basis==='declared_recorded_at_unverified');
 await exec(`UPDATE geofences SET name='Current changed' WHERE id='${fence}';`);check('current source name never substitutes activity',(await diagnose()).matches[0].activity_name===null);
 await exec(`UPDATE tracker_positions SET asignacion_id=gen_random_uuid() WHERE id='${point}';`);check('declared assignment does not force historical selection',(await diagnose()).matches[0].assignment_id===assignment);
 for(const [name,change,expected] of [
 ['outside geometry',"lat=2,lng=2",'unmatched'],['unknown user',"user_id=null",'excluded'],['different user',`user_id='${randomUUID()}'`,'unmatched'],['unknown accuracy','accuracy=null','excluded'],['poor accuracy','accuracy=51','excluded'],['mock GPS','is_mock=true','excluded'],['simulation source',"source='SIMULATION:test'",'excluded'],['invalid latitude',"lat='NaN'::float8",'excluded'],['invalid longitude',"lng='Infinity'::float8",'excluded'],['missing receipt','created_at=null','excluded'],['future receipt',"created_at=statement_timestamp()+interval '1 day'",'excluded'],['future declaration',"recorded_at=statement_timestamp()+interval '1 day'",'excluded'],['infinite declaration',"recorded_at='infinity'",'excluded'],['before assignment history',"recorded_at='2025-01-01Z'",'unknown']]){
  await exec(`BEGIN;UPDATE tracker_positions SET ${change} WHERE id='${point}';`);check(name,(await diagnose()).state===expected);await exec('ROLLBACK;');
 }
 await exec(`BEGIN;UPDATE tracker_positions SET is_mock=null WHERE id='${point}';`);check('unknown mock state remains explicit',(await diagnose()).position.mock_state_unknown===true);await exec('ROLLBACK;');
 const second=randomUUID();await exec(`BEGIN;INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,user_id,geofence_id,reason) VALUES('${org}','${second}','observed','${actor}','${fence}','Later unknown');`);check('unknown additional assignment blocks false resolution',(await diagnose()).state==='unknown');
 await exec(`UPDATE tracker_positions SET recorded_at=clock_timestamp(),created_at=clock_timestamp() WHERE id='${point}';`);const ambiguous=await diagnose();check('multiple historical matches never choose arbitrary winner',ambiguous.state==='ambiguous'&&ambiguous.matches.length===2);await exec('ROLLBACK;');
 await exec(`BEGIN;UPDATE operation_assignment_history_private.activation SET stopped_at=clock_timestamp();UPDATE tracker_positions SET recorded_at=clock_timestamp(),created_at=clock_timestamp() WHERE id='${point}';`);check('stopped assignment history yields unknown',(await diagnose()).state==='unknown');await exec('ROLLBACK;');
 await exec(`BEGIN;UPDATE operation_coverage_history_private.activation SET stopped_at=clock_timestamp();UPDATE tracker_positions SET recorded_at=clock_timestamp(),created_at=clock_timestamp() WHERE id='${point}';`);check('stopped geometry history yields unknown',(await diagnose()).state==='unknown');await exec('ROLLBACK;');
 for(const [name,extra] of [['inactive assignment',"source_status='inactive'"],['logical deletion','is_deleted=true'],['period ended',"end_time='2020-01-01Z'"],['date not yet started',"start_date='2099-01-01'"]]){
  await exec(`BEGIN;INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,user_id,geofence_id,reason,${extra.split('=')[0]}) VALUES('${org}','${assignment}','observed','${actor}','${fence}','State test',${extra.slice(extra.indexOf('=')+1)});UPDATE tracker_positions SET recorded_at=clock_timestamp(),created_at=clock_timestamp() WHERE id='${point}';`);check(name,(await diagnose()).state==='unmatched');await exec('ROLLBACK;');
 }
 await exec(`BEGIN;INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,user_id,personal_user_id,geofence_id,reason) VALUES('${org}','${assignment}','observed',null,'${actor}','${fence}','Linked user');UPDATE tracker_positions SET recorded_at=clock_timestamp(),created_at=clock_timestamp() WHERE id='${point}';`);check('observed personal-user link resolves',(await diagnose()).state==='resolved');await exec('ROLLBACK;');
 await exec(`BEGIN;INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,user_id,geofence_id,geocerca_id,reason) VALUES('${org}','${assignment}','observed','${actor}',null,'${source}','Legacy');UPDATE tracker_positions SET recorded_at=clock_timestamp(),created_at=clock_timestamp() WHERE id='${point}';`);check('historical source link resolves',(await diagnose()).matches[0].via_source===true);await exec('ROLLBACK;');

 await exec(`BEGIN;INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,user_id,geofence_id,activity_name,reason) VALUES('${org}','${assignment}','observed','${actor}','${fence}','Later activity','Synthetic change');`);check('old GPS uses prior assignment observation',(await diagnose()).matches[0].activity_name===null);await exec('ROLLBACK;');
 await exec(`BEGIN;INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,user_id,geocerca_id,reason) VALUES('${org}','${assignment}','observed','${actor}','${source}','Legacy relink');UPDATE tracker_positions SET recorded_at=clock_timestamp(),created_at=clock_timestamp() WHERE id='${point}';UPDATE geofences SET source_geocerca_id='${source2}' WHERE id='${fence}';`);check('old GPS retains origin before later relink',(await diagnose()).state==='resolved');await exec('ROLLBACK;');
 await exec(`BEGIN;INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,user_id,geofence_id,reason) SELECT '${org}',gen_random_uuid(),'observed','${actor}','${fence}','Limit' FROM generate_series(1,128);UPDATE tracker_positions SET recorded_at=clock_timestamp(),created_at=clock_timestamp() WHERE id='${point}';`);await bad('overall candidate cap refuses truncation',service+attrib(),'54000');
 for(const role of ['anon','authenticated'])await bad(role+' execution denied',`SET ROLE ${role};`+service+attrib(),'42501');
 await exec('SET ROLE service_role;'+service);check('service can execute reader',(await scalar(attrib())).state==='resolved');await exec('RESET ROLE;');
 await bad('authenticated claim rejected',`SET request.jwt.claims='{"role":"authenticated"}';`+attrib(),'42501');await bad('foreign organization rejected',service+attrib(point,other),'42501');await bad('missing position hidden',service+attrib(randomUUID()),'P0002');await bad('invalid precision rejected',service+attrib(point,org,actor,0),'22023');
 for(const [name,change,restore] of [['revoked membership','UPDATE memberships SET revoked_at=now()','UPDATE memberships SET revoked_at=null'],['inactive manager','UPDATE org_members SET is_active=false','UPDATE org_members SET is_active=true'],['suspended org','UPDATE organizations SET suspended=true','UPDATE organizations SET suspended=false']]){await exec(change);await bad(name,service+attrib(),'42501');await exec(restore);}
 const beforeRollback=await hash();await exec(await fs.readFile(path.join(repo,'supabase/verification/coverage_point_attribution_stage3ia_rollback.sql'),'utf8'));check('rollback removes only new reader',await scalar("SELECT to_regprocedure('public.read_gps_observed_attribution(uuid,uuid,uuid,integer)') IS NULL AND to_regprocedure('public.read_assignment_observed_context(uuid,uuid,uuid,timestamptz)') IS NOT NULL AS value"));await exec(newSql);check('rollback reapply preserve sources',await hash()===beforeRollback);check('reapplied reader resolves',(await diagnose()).state==='resolved');
 console.log(JSON.stringify({engine:await scalar('SELECT version() AS value'),limitations:'Single-connection PostgreSQL WASM; rectangle spatial fixture replaces PostGIS. Native spatial primitives checked separately; not a native full-reader or concurrency proof.',checks},null,2));
}catch(e){console.error(JSON.stringify({message:e.message,code:e.code,where:e.where,checks},null,2));process.exitCode=1;}finally{await db.close();}
