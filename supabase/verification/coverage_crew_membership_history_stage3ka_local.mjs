import fs from 'node:fs/promises';
import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';import {randomUUID} from 'node:crypto';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const {PGlite}=await import(pathToFileURL(path.resolve(process.argv[2],'node_modules/@electric-sql/pglite/dist/index.js')).href);
const db=new PGlite(),checks=[];const exec=s=>db.exec(s),scalar=async s=>(await db.query(s)).rows[0].value;
const check=(name,v)=>{checks.push({name,passed:!!v});if(!v)throw Error(name);};
async function bad(name,sql,code){let err;try{await exec(sql);}catch(e){err=e;}await exec('ROLLBACK;RESET ROLE;');check(name,err?.code===code);}
const [org,other,actor,tracker,crew,person,user,membership]=Array.from({length:8},randomUUID);
const migration=await fs.readFile(path.join(repo,'supabase/migrations/20261212041203_coverage_crew_membership_history_stage3ka_preview.sql'),'utf8');
const rollback=await fs.readFile(path.join(repo,'supabase/verification/coverage_crew_membership_history_stage3ka_rollback.sql'),'utf8');
function insert(extra={}){const v={org_id:`'${org}'`,membership_id:`'${membership}'`,event_kind:"'observed'",crew_id:`'${crew}'`,personal_id:`'${person}'`,personal_user_id:`'${user}'`,crew_name:"'Synthetic crew'",crew_active:'true',crew_source_version:'1',joined_at:"'2026-11-01T12:00:00Z'",left_at:'null',source_created_by:`'${actor}'`,actor_id:`'${actor}'`,reason:"' Synthetic observation '",...extra};return 'INSERT INTO public.operation_crew_membership_versions('+Object.keys(v).join(',')+') VALUES('+Object.values(v).join(',')+');';}
const latest=async(id=membership,organization=org)=>scalar(`SELECT to_jsonb(v) AS value FROM public.operation_crew_membership_versions v WHERE org_id='${organization}' AND membership_id='${id}' ORDER BY version DESC LIMIT 1`);
const sources=()=>scalar("SELECT md5((SELECT jsonb_agg(t ORDER BY id)::text FROM work_crews t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM work_crew_memberships t)||(SELECT jsonb_agg(t ORDER BY participant_id)::text FROM work_participant_crews t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM personal t)||(SELECT jsonb_agg(t ORDER BY id)::text FROM tracker_positions t)) AS value");
try{
 await exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE TABLE organizations(id uuid PRIMARY KEY,active boolean DEFAULT true,suspended boolean DEFAULT false);
 CREATE TABLE org_members(org_id uuid,user_id uuid,is_active boolean,role text);CREATE TABLE memberships(org_id uuid,user_id uuid,revoked_at timestamptz,role text);
 CREATE TABLE work_crews(id uuid PRIMARY KEY,org_id uuid,name text,active boolean,version bigint);CREATE TABLE personal(id uuid PRIMARY KEY,org_id uuid,user_id uuid);
 CREATE TABLE work_crew_memberships(id uuid PRIMARY KEY,org_id uuid,crew_id uuid,personal_id uuid,joined_at timestamptz,left_at timestamptz);
 CREATE TABLE work_participant_crews(participant_id uuid,org_id uuid,membership_id uuid,crew_name_snapshot text);CREATE TABLE tracker_positions(id uuid PRIMARY KEY,org_id uuid);
 INSERT INTO organizations(id) VALUES('${org}'),('${other}');INSERT INTO auth.users VALUES('${actor}'),('${tracker}');
 INSERT INTO org_members VALUES('${org}','${actor}',true,'owner'),('${org}','${tracker}',true,'tracker');
 INSERT INTO memberships VALUES('${org}','${actor}',null,'owner'),('${org}','${tracker}',null,'tracker');
 INSERT INTO work_crews VALUES('${crew}','${org}','Synthetic crew',true,1);INSERT INTO personal VALUES('${person}','${org}','${user}');
 INSERT INTO work_crew_memberships VALUES('${membership}','${org}','${crew}','${person}','2026-11-01T12:00:00Z',null);
 INSERT INTO work_participant_crews VALUES(gen_random_uuid(),'${org}','${membership}','Frozen order name');INSERT INTO tracker_positions VALUES(gen_random_uuid(),'${org}');`);
 const before=await sources();await exec(migration);
 check('new foundation empty',await scalar('SELECT count(*)=0 AS value FROM operation_crew_membership_versions'));
 check('no source hooks or automatic baseline',await scalar("SELECT count(*)=0 AS value FROM pg_trigger WHERE NOT tgisinternal AND tgrelid IN ('work_crews'::regclass,'personal'::regclass,'work_crew_memberships'::regclass,'tracker_positions'::regclass)"));
 await exec(rollback);await exec(migration);check('empty rollback and reapply succeed',true);
 await bad('first observation cannot be deleted',insert({event_kind:"'deleted'"}),'23514');
 await exec(insert({version:'987',previous_version_id:'gen_random_uuid()',observed_at:"'1900-01-01Z'",content_sha256:"repeat('f',64)"}));
 const first=await latest();check('server assigns first version',first.version===1&&first.previous_version_id===null);check('server stamps observation time',Date.parse(first.observed_at)>Date.parse('2026-11-01Z'));check('server computes hash',first.content_sha256!=='f'.repeat(64)&&/^[a-f0-9]{64}$/.test(first.content_sha256));check('trims reason',first.reason==='Synthetic observation');
 check('declared membership start is retained without backdating observation',Date.parse(first.joined_at)<Date.parse(first.observed_at));
 await bad('identical source rejected',insert(),'PT409');await bad('reason-only change rejected',insert({reason:"'Another reason'"}),'PT409');await bad('actor metadata does not fabricate a source version',insert({actor_id:'null'}),'PT409');
 await bad('canonical hash stable across timezone/date style',"SET timezone='Pacific/Auckland';SET datestyle='SQL, DMY';"+insert(),'PT409');await exec("SET timezone='UTC';SET datestyle='ISO,YMD'");
 const changes=[['crew rename',{crew_name:"'Renamed'"}],['crew deactivation',{crew_active:'false'}],['crew source version',{crew_source_version:'2'}],['personal user mapping',{personal_user_id:'gen_random_uuid()'}],['closed membership',{left_at:"'2026-11-02T12:00:00Z'"}],['unknown user',{personal_user_id:'null'}],['unknown crew metadata',{crew_name:'null',crew_active:'null',crew_source_version:'null'}]];
 let version=1;for(const [name,change]of changes){await exec(insert(change));check(name+' versioned',(await latest()).version===++version);}
 await exec(insert({event_kind:"'deleted'"}));check('physical deletion tombstone retained',(await latest()).event_kind==='deleted');await exec(insert());check('recreated membership continues chain',(await latest()).version===version+2);
 check('original snapshot immutable after name/identity/end changes',await scalar(`SELECT content_sha256='${first.content_sha256}' AND personal_user_id='${user}' AND crew_name='Synthetic crew' AND left_at IS NULL AS value FROM operation_crew_membership_versions WHERE id='${first.id}'`));
 for(const sql of ["UPDATE operation_crew_membership_versions SET crew_name='Changed';",'DELETE FROM operation_crew_membership_versions;','TRUNCATE operation_crew_membership_versions;'])await bad('immutable '+sql.split(' ')[0],sql,'55000');
 await bad('rollback refuses nonempty history',rollback,'P0001');
 for(const [name,extra,code]of [
 ['empty reason',{reason:"' '"},'23514'],['long reason',{reason:"repeat('x',1001)"},'23514'],['long crew name',{crew_name:"repeat('x',1001)"},'23514'],['unknown event',{event_kind:"'other'"},'23514'],['infinite start',{joined_at:"'infinity'"},'23514'],['infinite end',{left_at:"'infinity'"},'23514'],['end before start',{left_at:"'2020-01-01Z'"},'23514'],['invalid source version',{crew_source_version:'0'},'23514'],['null membership',{membership_id:'null'},'23502'],['null crew',{crew_id:'null'},'23502'],['null person',{personal_id:'null'},'23502'],['null start',{joined_at:'null'},'23502']
 ])await bad(name,insert({membership_id:'gen_random_uuid()',...extra}),code);
 await bad('tracker actor refused',insert({actor_id:`'${tracker}'`}),'42501');await bad('foreign org actor refused',insert({org_id:`'${other}'`}),'42501');await bad('unknown org refused',insert({org_id:'gen_random_uuid()'}),'42501');
 for(const [name,change,restore]of [['revoked second membership','UPDATE memberships SET revoked_at=now()','UPDATE memberships SET revoked_at=null'],['inactive primary membership','UPDATE org_members SET is_active=false','UPDATE org_members SET is_active=true'],['inactive organization','UPDATE organizations SET active=false','UPDATE organizations SET active=true'],['suspended organization','UPDATE organizations SET suspended=true','UPDATE organizations SET suspended=false']]){await exec(change);await bad(name,insert(),'42501');await exec(restore);}
 const unknown=randomUUID();await exec(insert({membership_id:`'${unknown}'`,personal_user_id:'null',crew_name:'null',crew_active:'null',crew_source_version:'null',actor_id:'null',source_created_by:'null'}));const u=await latest(unknown);check('unknown values remain null',u.personal_user_id===null&&u.crew_name===null&&u.crew_active===null&&u.source_created_by===null&&u.actor_id===null);
 await exec(insert({org_id:`'${other}'`,actor_id:'null'}));check('membership identity isolated per organization',(await latest(membership,other)).version===1);
 await exec(insert({membership_id:'gen_random_uuid()',crew_id:'gen_random_uuid()'}));check('multiple crews for same user not silently collapsed',await scalar(`SELECT count(DISTINCT crew_id)=2 AS value FROM operation_crew_membership_versions WHERE org_id='${org}' AND personal_user_id='${user}'`));
 for(const role of ['anon','authenticated','service_role'])for(const sql of ['SELECT * FROM operation_crew_membership_versions;',insert(),"UPDATE operation_crew_membership_versions SET reason='x';",'DELETE FROM operation_crew_membership_versions;','TRUNCATE operation_crew_membership_versions;','SELECT operation_crew_history_private.prepare_version();','SELECT operation_crew_history_private.immutable_version();'])await bad(role+' denied '+sql.split(' ')[0],`SET ROLE ${role};`+sql,'42501');
 check('RLS enabled and no policies',await scalar("SELECT relrowsecurity AND NOT EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=c.oid) AS value FROM pg_class c WHERE oid='operation_crew_membership_versions'::regclass"));
 check('private functions invoker and empty search path',await scalar("SELECT bool_and(NOT prosecdef AND 'search_path=\"\"'=ANY(proconfig)) AS value FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='operation_crew_history_private'"));
 check('source identity values have no live deletion cascade',await scalar("SELECT count(*)=2 AS value FROM pg_constraint WHERE conrelid='operation_crew_membership_versions'::regclass AND contype='f' AND confrelid IN ('organizations'::regclass,'auth.users'::regclass)"));
 const count=await scalar('SELECT count(*) AS value FROM operation_crew_membership_versions');await exec('BEGIN;'+insert({membership_id:'gen_random_uuid()'})+'ROLLBACK;');check('rolled back insert disappears',await scalar('SELECT count(*) AS value FROM operation_crew_membership_versions')===count);
 check('chain predecessors match identity/version/time',await scalar('SELECT bool_and(p.org_id=v.org_id AND p.membership_id=v.membership_id AND p.version+1=v.version AND p.observed_at<v.observed_at) AS value FROM operation_crew_membership_versions v JOIN operation_crew_membership_versions p ON p.id=v.previous_version_id'));
 check('all crew/membership/person/order-binding/GPS sources unchanged',await sources()===before);
 check('frozen order crew name not overwritten',await scalar("SELECT crew_name_snapshot='Frozen order name' AS value FROM work_participant_crews"));
 console.log(JSON.stringify({engine:await scalar('SELECT version() AS value'),limitations:'Single-connection PostgreSQL WASM. No native concurrent-writer/lock-wait proof; no live hooks/baseline/RPC/remote mutation. Synthetic fixtures only.',checks},null,2));
}catch(e){console.error(JSON.stringify({message:e.message,code:e.code,where:e.where,checks},null,2));process.exitCode=1;}finally{await db.close();}
