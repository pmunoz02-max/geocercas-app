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

 await exec(await migration('20261212041203_coverage_crew_membership_history_stage3ka_preview.sql'));
 const captureCrew=await migration('20261212045612_coverage_crew_membership_capture_stage3kb_preview.sql');
 await exec(captureCrew.slice(captureCrew.indexOf('CREATE FUNCTION operation_crew_history_private.version_payload'),captureCrew.indexOf('CREATE FUNCTION operation_crew_history_private.snapshot')));
 await exec(`CREATE TABLE operation_crew_history_private.activation(singleton boolean,activated_at timestamptz,baseline_count bigint,stopped_at timestamptz);INSERT INTO operation_crew_history_private.activation VALUES(true,'2026-01-01Z',0,null);`);
 await exec(await migration('20261212052332_coverage_crew_observed_context_stage3kc_preview.sql'));
 const crew=randomUUID(),person=randomUUID(),member=randomUUID(),point=randomUUID();
 const insert=(id,c=crew,name='Saved crew',active='true',user=`'${actor}'`)=>`INSERT INTO operation_crew_membership_versions(org_id,membership_id,event_kind,crew_id,personal_id,personal_user_id,crew_name,crew_active,crew_source_version,joined_at,reason) VALUES('${org}','${id}','observed','${c}','${person}',${user},'${name}',${active},1,'2026-01-01Z','Synthetic history');`;
 await exec(insert(member));
 await exec(`INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,accuracy,recorded_at,created_at,is_mock) VALUES('${point}','${org}','${actor}',0.5,0.5,10,clock_timestamp(),clock_timestamp(),false);`);
 const query=`SELECT read_gps_observed_crew_context('${org}','${actor}','${point}',50) AS value`;
 const read=async()=>{await exec(service);return scalar(query);};
 const stamp=()=>exec(`UPDATE tracker_positions SET recorded_at=clock_timestamp(),created_at=clock_timestamp() WHERE id='${point}'`);
 const first=await read();validateGpsObservedAttribution(first.gps,{org,position:point});
 check('actual nested historical readers resolve',first.state==='resolved'&&first.crews.crew_ids[0]===crew&&first.gps.matches[0].assignment_id===assignment);
 check('same statement snapshot',first.snapshot_at===first.gps.snapshot_at&&first.snapshot_at===first.crews.snapshot_at);
 check('independent context scope explicit',first.scope==='independent_observed_contexts_not_work_order_attribution');
 check('coordinates absent',!JSON.stringify(first).includes('coordinates')&&!('lat' in first.gps.position));
 await exec('BEGIN;'+insert(member,crew,'Renamed'));
 check('old GPS retains saved crew name',(await read()).crews.memberships[0].crew_name==='Saved crew');await stamp();check('later GPS uses later crew name',(await read()).crews.memberships[0].crew_name==='Renamed');await exec('ROLLBACK');
 await exec('BEGIN;'+insert(randomUUID()));await stamp();check('same crew deduplicates but retains memberships',(await read()).crews.memberships.length===2&&(await read()).state==='resolved');await exec('ROLLBACK');
 await exec('BEGIN;'+insert(randomUUID(),randomUUID()));await stamp();check('multiple crews no arbitrary winner',(await read()).state==='ambiguous');await exec('ROLLBACK');
 await exec('BEGIN;'+insert(randomUUID(),crew,'Conflicting label'));await stamp();check('contradictory crew metadata unknown',(await read()).crews.conflicting_crews===1&&(await read()).state==='unknown');await exec('ROLLBACK');
 await exec('BEGIN;'+insert(randomUUID(),randomUUID(),'Unknown identity','true','null'));await stamp();check('unknown identity blocks resolution',(await read()).state==='unknown');await exec('ROLLBACK');
 for(const [name,change,state] of [['poor accuracy','accuracy=51','excluded'],['outside saved fence','lat=2','unmatched'],['before history',"recorded_at='2025-01-01Z'",'unknown']]){await exec(`BEGIN;UPDATE tracker_positions SET ${change} WHERE id='${point}';`);const c=await read();check(name,c.state===state);if(state==='excluded')check('excluded GPS does not infer crew',c.crews===null);await exec('ROLLBACK');}
 await exec('BEGIN;'+`INSERT INTO operation_crew_membership_versions(org_id,membership_id,event_kind,crew_id,personal_id,personal_user_id,crew_name,crew_active,joined_at,left_at,reason) VALUES('${org}','${member}','observed','${crew}','${person}','${actor}','Saved crew',true,'2026-01-01Z',statement_timestamp(),'Ended');`);await stamp();check('left boundary excluded',(await read()).crews.state==='unmatched');await exec('ROLLBACK');
 await exec('BEGIN;'+`INSERT INTO operation_crew_membership_versions(org_id,membership_id,event_kind,crew_id,personal_id,personal_user_id,joined_at,reason) SELECT '${org}',gen_random_uuid(),'observed','${crew}','${person}','${actor}','2026-01-01Z','Limit' FROM generate_series(1,2000);`);await stamp();await bad('2001 memberships refused without truncation',service+query,'54000');
 console.log(JSON.stringify({engine:'PostgreSQL WASM 17',limitations:'Actual nested SQL readers; rectangle spatial fixture replaces PostGIS. Synthetic history only; not native spatial proof.',checks},null,2));
}catch(e){console.error(JSON.stringify({message:e.message,code:e.code,where:e.where,checks},null,2));process.exitCode=1;}finally{await db.close();}
