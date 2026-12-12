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
 const ids=Array.from({length:5},()=>randomUUID()).sort().reverse();
 const at=await scalar('SELECT clock_timestamp() AS value');
 const stamp=new Date(at).toISOString();
 for(let i=0;i<ids.length;i++)await db.query(`INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,accuracy,recorded_at,created_at,is_mock) VALUES($1,$2,$3,$4,0.5,$5,$6,clock_timestamp(),$7)`,[ids[i],org,actor,i===1?2:0.5,i===2?70:10,stamp,i===3]);
 const end=new Date(await scalar('SELECT clock_timestamp() AS value')).toISOString(),start=new Date(new Date(stamp).getTime()-3600000).toISOString();
 const call=(over={})=>{const x={org,actor,user:actor,from:start,to:end,accuracy:50,limit:2,cutoff:null,at:null,id:null,...over};return {sql:'SELECT public.read_gps_attribution_page($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) AS value',args:[x.org,x.actor,x.user,x.from,x.to,x.accuracy,x.limit,x.cutoff,x.at,x.id]};};
 const page=async(over={})=>{const q=call(over);return(await db.query(q.sql,q.args)).rows[0].value;};
 async function denied(name,over,code='22023'){let err;try{await page(over);}catch(e){err=e;}check(name,err?.code===code);}
 const hash=()=>scalar("SELECT md5((SELECT jsonb_agg(v ORDER BY id)::text FROM operation_assignment_versions v)||(SELECT jsonb_agg(p ORDER BY id)::text FROM tracker_positions p)) AS value");
 await exec(service);const before=await hash(),first=await page();
 check('first page bounded and has continuation',first.items.length===2&&first.has_more&&first.next.before_id===ids[1]);
 check('ties use descending UUID',first.items.map(x=>x.position.id).join()===ids.slice(0,2).join());
 check('explicit statement-only consistency',first.consistency==='statement_snapshot_only');
 check('declared time not certified',first.time_basis==='declared_recorded_at_unverified');
 const all=[...first.items];let previous=first;
 while(previous.has_more){previous=await page({cutoff:first.received_before,at:previous.next.before_at,id:previous.next.before_id});all.push(...previous.items);}
 check('pagination no duplicate or missing row',all.map(x=>x.position.id).join()===ids.join());
 check('terminal page has no cursor',previous.next===null&&previous.items.length===1);
 for(const x of all)validateGpsObservedAttribution(x,{org,position:x.position.id});
 check('all nested diagnostics pass shared validator',all.length===5);
 check('quality exclusions retained in page',all.some(x=>x.state==='excluded'&&x.reason==='accuracy_excluded'));
 check('simulation exclusions retained',all.some(x=>x.state==='excluded'&&x.reason==='simulated'));
 check('historical reader composes synthetic spatial match',all.some(x=>x.state==='resolved'));
 check('synthetic unmatched retained',all.some(x=>x.state==='unmatched'));
 check('page counters add to page size',Object.values(first.page_counts).reduce((a,b)=>a+b,0)===first.items.length);
 check('no coordinates returned',!JSON.stringify(all).includes('coordinates')&&!JSON.stringify(all).includes('"lat"'));
 check('sources unchanged by all pages',await hash()===before);
 const empty=await page({user:randomUUID()});check('unknown worker empty not forbidden',empty.items.length===0&&!empty.has_more);
 check('maximum limit accepted',(await page({limit:10})).items.length===5);
 check('minimum limit accepted',(await page({limit:1})).items.length===1);
 for(const [name,over] of [['zero limit',{limit:0}],['large limit',{limit:11}],['null limit',{limit:null}],['bad accuracy',{accuracy:0}],['null accuracy',{accuracy:null}],['missing user',{user:null}],['reversed interval',{from:end,to:start}],['too long interval',{from:new Date(new Date(end)-86400001).toISOString()}],['future cutoff',{cutoff:'2099-01-01Z'}],['infinite cutoff',{cutoff:'infinity'}],['infinite range',{from:'-infinity'}],['half cursor',{at:stamp}],['cursor without cutoff',{at:stamp,id:ids[0]}],['cursor before range',{cutoff:first.received_before,at:'2020-01-01Z',id:ids[0]}]])await denied(name,over);
 await denied('foreign org hidden even if empty',{org:other,user:randomUUID()},'42501');
 await denied('null actor denied',{actor:null},'42501');
 await exec(`UPDATE memberships SET revoked_at=now()`);await denied('revoked second membership denied',{},'42501');await exec('UPDATE memberships SET revoked_at=null');
 await exec('UPDATE org_members SET is_active=false');await denied('inactive primary membership denied',{},'42501');await exec('UPDATE org_members SET is_active=true');
 await exec('UPDATE organizations SET suspended=true');await denied('suspended org denied',{},'42501');await exec('UPDATE organizations SET suspended=false');
 for(const role of ['anon','authenticated']){await exec('SET ROLE '+role);await denied(role+' no direct execute',{},'42501');await exec('RESET ROLE');}
 await exec(`SET request.jwt.claims='{"role":"authenticated"}'`);await denied('wrong JWT service claim denied',{},'42501');await exec(service);
 await exec('SET ROLE service_role');check('service role succeeds',(await page()).items.length===2);await exec('RESET ROLE');
 // A later receipt with an older declared time is excluded from the original traversal.
 const late=randomUUID();await db.query(`INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,accuracy,recorded_at,created_at,is_mock) VALUES($1,$2,$3,0.5,0.5,10,$4,clock_timestamp(),false)`,[late,org,actor,start]);
 check('receipt cutoff excludes late arrivals',!(await page({limit:10,cutoff:first.received_before})).items.some(x=>x.position.id===late));
 check('new traversal includes late arrivals',(await page({limit:10})).items.some(x=>x.position.id===late));

 const endPoint=randomUUID();await db.query(`INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,accuracy,recorded_at,created_at,is_mock) VALUES($1,$2,$3,0.5,0.5,10,$4,clock_timestamp(),false)`,[endPoint,org,actor,end]);
 check('half-open interval excludes exact end',!(await page({limit:10})).items.some(x=>x.position.id===endPoint));
 check('half-open interval includes exact start',(await page({limit:10})).items.some(x=>x.position.id===late));
 check('page counts include excluded rows',(await page({limit:10})).page_counts.excluded===2);
 check('all rows in page share statement snapshot',first.items.every(x=>x.snapshot_at===first.snapshot_at));
 const otherPoint=randomUUID();await db.query(`INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,accuracy,recorded_at,created_at,is_mock) VALUES($1,$2,$3,0.5,0.5,10,$4,clock_timestamp(),false)`,[otherPoint,other,actor,stamp]);
 check('foreign organization point absent',!(await page({limit:10})).items.some(x=>x.position.id===otherPoint));
 await db.query(`UPDATE tracker_positions SET recorded_at=$1 WHERE id=$2`,[start,ids[0]]);
 check('unobserved assignment history remains unknown',(await page({limit:10})).items.find(x=>x.position.id===ids[0]).state==='unknown');
 await db.query(`UPDATE tracker_positions SET recorded_at=$1 WHERE id=$2`,[stamp,ids[0]]);
 const secondAssignment=randomUUID();await exec(`INSERT INTO operation_assignment_versions(org_id,assignment_id,event_kind,user_id,geofence_id,reason) VALUES('${org}','${secondAssignment}','observed','${actor}','${fence}','Second synthetic match')`);
 const amb=randomUUID();await exec(`INSERT INTO tracker_positions(id,org_id,user_id,lat,lng,accuracy,recorded_at,created_at,is_mock) VALUES('${amb}','${org}','${actor}',0.5,0.5,10,clock_timestamp(),clock_timestamp(),false)`);
 const laterEnd=new Date(await scalar('SELECT clock_timestamp() AS value')).toISOString();
 const ambiguity=(await page({to:laterEnd,limit:10})).items.find(x=>x.position.id===amb);
 check('multiple matches remain ambiguous',ambiguity.state==='ambiguous'&&ambiguity.matches.length===2);
 validateGpsObservedAttribution(ambiguity,{org,position:amb});
 await denied('to beyond receipt cutoff rejected',{cutoff:start});
 await denied('null interval rejected',{from:null});
 await denied('cursor after interval rejected',{cutoff:first.received_before,at:end,id:ids[0]});
 const after=await hash();await exec(await fs.readFile(path.join(repo,'supabase/verification/coverage_interval_attribution_stage3ja_rollback.sql'),'utf8'));
 check('rollback retains point reader',await scalar("SELECT to_regprocedure('public.read_gps_observed_attribution(uuid,uuid,uuid,integer)') IS NOT NULL AND to_regprocedure('public.read_gps_attribution_page(uuid,uuid,uuid,timestamptz,timestamptz,integer,integer,timestamptz,timestamptz,uuid)') IS NULL AS value"));
 await exec(await migration('20261212032911_coverage_interval_attribution_stage3ja_preview.sql'));check('reapply preserves source hashes',await hash()===after);
 check('reapply returns rows',(await page()).items.length===2);
 console.log(JSON.stringify({engine:await scalar('SELECT version() AS value'),limitations:'PostgreSQL WASM single connection; real historical readers with rectangle spatial fixture, not native PostGIS/performance or concurrent-page snapshot proof.',checks},null,2));
}catch(e){console.error(JSON.stringify({message:e.message,code:e.code,where:e.where,checks},null,2));process.exitCode=1;}finally{await db.close();}
