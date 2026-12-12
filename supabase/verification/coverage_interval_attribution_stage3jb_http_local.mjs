import {createCoverageHandler} from '../../server/gps-coverage/index.js';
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

 await exec(await migration('20261212032911_coverage_interval_attribution_stage3ja_preview.sql'));

 const worker=actor,rows=Array.from({length:5},()=>randomUUID());
 for(const point of rows)await db.query(`INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,accuracy,recorded_at,created_at,is_mock) VALUES($1,$2,$3,0.5,0.5,10,clock_timestamp(),clock_timestamp(),false)`,[point,org,worker]);
 await exec(service);
 const from=new Date(Date.now()-3600000).toISOString(),to=new Date(Date.now()).toISOString();
 let calls=0;
 const adapter={rpc:async(name,args)=>{calls++;check('RPC name is closed',name==='read_gps_attribution_page');try{const keys=['p_org','p_actor','p_user','p_from','p_to','p_max_accuracy','p_limit','p_cutoff','p_before_at','p_before_id'];const result=await db.query('SELECT public.read_gps_attribution_page($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) AS value',keys.map(k=>args[k]));return {data:result.rows[0].value};}catch(error){return {error};}},from:()=>{throw Error('direct table access');}};
 const secret='test-only-local-signing-key-'.repeat(3);
 const handler=createCoverageHandler({makeDb:()=>adapter,identify:async()=>({manager:true,userId:actor}),preview:()=>true,cursorSecret:()=>secret});
 const invoke=async(change={})=>{let status,body,cache;await handler({method:'GET',headers:{authorization:'Bearer local-injected-identity'},query:{org_id:org,mode:'attribution_page',user:worker,from,to,limit:'2',...change}},{setHeader:(k,v)=>{if(k==='Cache-Control')cache=v;},status(n){status=n;return this;},json(v){body=v;return this;}});return {status,body,cache};};
 let r=await invoke();check('HTTP first page from actual SQL',r.status===200&&r.body.items.length===2&&r.body.has_more&&typeof r.body.next_cursor==='string');
 const cutoff=r.body.received_before,seen=r.body.items.map(x=>x.position.id);let cursor=r.body.next_cursor;
 while(cursor){r=await invoke({cursor});check('HTTP continuation from actual SQL',r.status===200&&r.body.received_before===cutoff);seen.push(...r.body.items.map(x=>x.position.id));cursor=r.body.next_cursor;}
 check('all actual SQL rows exactly once',seen.length===5&&new Set(seen).size===5);
 check('terminal cursor null',r.body.next_cursor===null);
 r=await invoke({accuracy:'1'});check('HTTP quality exclusion from actual SQL',r.status===200&&r.body.page_counts.excluded===2);
 r=await invoke({user:randomUUID()});check('HTTP empty SQL page',r.status===200&&r.body.items.length===0&&r.body.next_cursor===null);
 r=await invoke();const signed=r.body.next_cursor,beforeCalls=calls;
 r=await invoke({cursor:signed,accuracy:'1'});check('HTTP changed scope rejected before SQL',r.status===400&&calls===beforeCalls);
 r=await invoke({org_id:other});check('actual SQL refuses foreign organization',r.status===403);
 await exec('UPDATE org_members SET is_active=false');r=await invoke();check('actual SQL revalidates revoked actor',r.status===403);await exec('UPDATE org_members SET is_active=true');
 r=await invoke();check('HTTP recovers after refusal with no lock leak',r.status===200&&r.cache==='no-store, private');
 console.log(JSON.stringify({engine:await scalar('SELECT version() AS value'),limitations:'Local injected HTTP identity; real SQL historical readers in PostgreSQL WASM with rectangle spatial fixture. Not an authenticated browser or native PostGIS pilot.',checks},null,2));
}catch(e){console.error(JSON.stringify({message:e.message,code:e.code,where:e.where,checks},null,2));process.exitCode=1;}finally{await db.close();}
