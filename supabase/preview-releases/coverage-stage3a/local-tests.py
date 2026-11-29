from pathlib import Path
import subprocess,json,uuid
w=Path(__file__).resolve().parents[3];r=w.parents[1];C='geofield-coverage3a-local';checks=[]
O='10000000-0000-4000-8000-000000000001';O2='10000000-0000-4000-8000-000000000002';A='20000000-0000-4000-8000-000000000001';B='20000000-0000-4000-8000-000000000002';U='20000000-0000-4000-8000-000000000003';G='30000000-0000-4000-8000-000000000001';G2='30000000-0000-4000-8000-000000000002';P='40000000-0000-4000-8000-000000000001';AS='60000000-0000-4000-8000-000000000001'
def sql(q,code=None):
 p=subprocess.run(['docker','exec','-i',C,'psql','-X','-qAt','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,encoding='utf-8',capture_output=True,timeout=45)
 if code:assert p.returncode and code in p.stderr,(code,p.stderr);return None
 assert p.returncode==0,p.stderr
 return p.stdout.strip()
def check(name,v=True):assert v,name;checks.append(name)
fixture=f'''create schema if not exists extensions; create extension if not exists postgis with schema extensions;
do $$begin if not exists(select from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if; if not exists(select from pg_roles where rolname='anon') then create role anon nologin; end if; if not exists(select from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;end$$;
alter role service_role bypassrls;
create table public.memberships(org_id uuid,user_id uuid,role text,revoked_at timestamptz);
create table public.org_members(org_id uuid,user_id uuid,role text,is_active boolean);
create table public.personal(id uuid,org_id uuid,user_id uuid);
create table public.geofences(id uuid,org_id uuid,name text,geom extensions.geometry(MultiPolygon,4326),created_at timestamptz default now(),source_geocerca_id uuid);
create table public.asignaciones(id uuid,org_id uuid,personal_id uuid,user_id uuid,geofence_id uuid,geocerca_id uuid,is_deleted boolean default false,status text,estado text,start_time timestamptz,end_time timestamptz,start_date date,end_date date);
create table public.tracker_positions(id uuid primary key,org_id uuid,user_id uuid,personal_id uuid,asignacion_id uuid,lat float8,lng float8,accuracy float8,speed float8,heading float8,battery integer,is_mock boolean,source text,recorded_at timestamptz,created_at timestamptz default now());
create index on public.tracker_positions(org_id,recorded_at desc);
grant usage on schema public,extensions to service_role; grant select on public.memberships,public.org_members,public.personal,public.geofences,public.asignaciones,public.tracker_positions to service_role;
insert into public.memberships values('{O}','{A}','owner',null),('{O2}','{B}','owner',null),('{O}','{U}','tracker',null);
insert into public.org_members values('{O}','{A}','owner',true),('{O2}','{B}','owner',true),('{O}','{U}','tracker',true);
insert into public.personal values('{P}','{O}','{U}');
insert into public.geofences(id,org_id,name,geom) values('{G}','{O}','Test geometry',extensions.ST_Multi(extensions.ST_GeomFromText('POLYGON((0 0,2 0,2 2,0 2,0 0))',4326))),('{G2}','{O2}','Other',extensions.ST_Multi(extensions.ST_GeomFromText('POLYGON((0 0,2 0,2 2,0 2,0 0))',4326)));
insert into public.asignaciones(id,org_id,personal_id,user_id,geofence_id,status) values('{AS}','{O}','{P}','{U}','{G}','active');
insert into public.tracker_positions(id,org_id,user_id,personal_id,lat,lng,accuracy,is_mock,recorded_at,created_at) select ('50000000-0000-4000-8000-'||lpad(to_hex(i),12,'0'))::uuid,'{O}','{U}','{P}',1,1+(i%10)*0.001,10,false,date_trunc('second',now()-interval '3 hours')+(i/5)*interval '1 second',now()-interval '10 minutes' from generate_series(1,1205) i;
alter table public.tracker_positions enable row level security;
alter table public.memberships enable row level security;
alter table public.org_members enable row level security;
alter table public.personal enable row level security;
alter table public.geofences enable row level security;
alter table public.asignaciones enable row level security;
'''
sql(fixture)
sql('set search_path=public,extensions;'+(w/'supabase/migrations/20260515_get_tracker_route_positions_preview.sql').read_text(encoding='utf-8-sig'))
proposal=(w/'supabase/preview-releases/coverage-stage3a/GEOFIELD_COVERAGE_STAGE3A_REVIEW.sql').read_text(encoding='utf-8');sql(proposal);check('proposal compiles on isolated PostgreSQL 17 and real PostGIS')
F,T=json.loads(sql("select json_build_array((now()-interval '4 hours')::text,(now()-interval '1 hour')::text)"))
def call(actor=A,org=O,limit=500,snapshot=None,context=None,after=None,user=None,geo=None,from_=F,to=T,role='service_role',code=None):
 lit=lambda v:'null' if v is None else "'"+str(v).replace("'","''")+"'"
 args=[org,actor,from_,to,user,geo,limit,snapshot,context,(after or {}).get('recorded_at'),(after or {}).get('id')]
 out=sql('set role '+role+';select public.read_gps_coverage_page('+','.join(map(lit,args))+');',code)
 return None if code else json.loads(out)
first=call();check('first page has fixed receipt cutoff and explicit continuation',len(first['items'])==500 and first['has_more'] and first['next_cursor'] and first['historical_scope']=='current_assignments_and_geometry')
all_items=[];page=first
while True:
 all_items.extend(page['items'])
 if not page['has_more']:break
 page=call(snapshot=first['snapshot_at'],context=first['context_hash'],after=page['next_cursor'])
check('all 1205 positions across pages without duplicates or gateway row cap',len(all_items)==1205 and len({p['id'] for p in all_items})==1205)
check('equal timestamps use the UUID tie breaker',[p['id'] for p in all_items]==[p['id'] for p in sorted(all_items,key=lambda p:(p['recorded_at'],p['id']))])
for role in ['anon','authenticated']:call(role=role,code='42501');check(role+' cannot execute the new read function')
call(actor=U,code='42501');check('tracker cannot request administrative coverage')
call(actor=B,code='42501');check('manager of another organization denied')
call(user=B,code='P0002');call(geo=G2,code='P0002');check('cross-organization user and geofence filters hidden')
for n in [0,1001]:call(limit=n,code='22023')
call(from_='-infinity',code='22023');call(to='infinity',code='22023');call(from_='2000-01-01',code='22023');check('finite bounded window and page size enforced')
call(after=first['next_cursor'],code='22023');check('cursor requires original snapshot and context')
call(snapshot=first['snapshot_at'],context=first['context_hash'],after={'recorded_at':F,'id':str(uuid.uuid4())},code='22023');check('invented cursor rejected')
call(snapshot='2000-01-01',code='22023');check('expired receipt cutoff rejected')
call(snapshot=first['snapshot_at'],context='0'*32,code='PT409');check('changed read context fails closed')
# New offline arrival is not inserted midway into the original cutoff.
late=str(uuid.uuid4());sql(f"insert into public.tracker_positions(id,org_id,user_id,lat,lng,accuracy,is_mock,recorded_at) values('{late}','{O}','{U}',1,1,10,false,'{F}'::timestamptz+interval '1 minute');")
replay=call(snapshot=first['snapshot_at'],context=first['context_hash']);check('late receipt excluded from in-progress scan',replay['context_hash']==first['context_hash'] and len(replay['items'])==500)
check('late receipt becomes visible in a fresh scan',any(p['id']==late for p in call(limit=1000)['items']))
sql(f"update public.tracker_positions set accuracy=25 where id='{all_items[0]['id']}';")
call(snapshot=first['snapshot_at'],context=first['context_hash'],code='PT409');check('source edits invalidate a partial scan')
sql(f"update public.tracker_positions set accuracy=10 where id='{all_items[0]['id']}';")
sql(f"update public.geofences set name='Changed context' where id='{G}';")
call(snapshot=first['snapshot_at'],context=first['context_hash'],code='PT409');check('geofence context edits invalidate a partial scan')
sql(f"update public.geofences set name='Test geometry' where id='{G}';")
sql(f"update public.asignaciones set is_deleted=true where id='{AS}';")
call(snapshot=first['snapshot_at'],context=first['context_hash'],code='PT409');check('assignment removal invalidates a partial scan')
sql(f"update public.asignaciones set is_deleted=false where id='{AS}';")
sql(f"update public.memberships set revoked_at=now() where user_id='{A}';")
call(code='42501');check('membership revocation is checked on every page')
sql(f"update public.memberships set revoked_at=null where user_id='{A}';")
# Existing route RPC remains the spatial authority; boundary accepted, outside omitted.
boundary,outside,unknown=[str(uuid.uuid4()) for _ in range(3)]
for id,lat,lng,created in [(boundary,0,1,"now()-interval '10 minutes'"),(outside,3,3,"now()-interval '10 minutes'"),(unknown,1,1,'null')]:sql(f"insert into public.tracker_positions(id,org_id,user_id,lat,lng,accuracy,is_mock,recorded_at,created_at) values('{id}','{O}','{U}',{lat},{lng},null,null,'{F}'::timestamptz+interval '1 second',{created});")
quality=call(limit=1000);ids={p['id'] for p in quality['items']};check('real PostGIS ST_Covers preserves boundary and excludes outside point',boundary in ids and outside not in ids)
check('missing server receipt excluded and counted explicitly',quality['excluded_without_receipt']==1 and unknown not in ids)
check('unknown accuracy/mock state are retained as unknown, never manufactured',next(p for p in quality['items'] if p['id']==boundary)['accuracy'] is None and next(p for p in quality['items'] if p['id']==boundary)['is_mock'] is None)
# Same point through overlapping assignments is still returned only once.
sql(f"insert into public.asignaciones select '60000000-0000-4000-8000-000000000002',org_id,personal_id,user_id,geofence_id,geocerca_id,is_deleted,status,estado,start_time,end_time,start_date,end_date from public.asignaciones where id='{AS}';")
page=call(limit=1000);check('overlapping assignments do not duplicate point IDs',len(page['items'])==len({p['id'] for p in page['items']}))
plan=json.loads(sql('set role service_role;explain (analyze,buffers,format json) select public.read_gps_coverage_page('+','.join("'"+v+"'" for v in [O,A,F,T])+');'))
source_count=int(sql('select count(*) from public.tracker_positions;'));sql((w/'supabase/preview-releases/coverage-stage3a/GEOFIELD_COVERAGE_STAGE3A_ROLLBACK.sql').read_text(encoding='utf-8'))
check('rollback preserves every canonical position',int(sql('select count(*) from public.tracker_positions;'))==source_count)
check('rollback removes only the new function',sql("select count(*) from pg_proc where proname='read_gps_coverage_page'")=='0' and sql("select count(*) from pg_proc where proname='get_tracker_route_positions_preview'")=='1')
sql(proposal)
sql(f"insert into public.tracker_positions(id,org_id,user_id,lat,lng,accuracy,is_mock,recorded_at,created_at) select gen_random_uuid(),'{O}','{U}',1,1,10,false,'{F}'::timestamptz+interval '2 minutes',now()-interval '10 minutes' from generate_series(1,10001);")
call(code='22023');check('source budget aborts instead of returning a silently truncated dataset')
result={'environment':'isolated PostgreSQL 17 with real PostGIS; minimal schema fixtures; no live writes','passed':len(checks),'checks':checks,'plan_execution_ms_small_fixture':plan[0]['Execution Time'],'snapshot_semantics':'receipt cutoff plus source/context digest, not a persistent historical snapshot','remote_applied':False}
(r/'outputs/GEOFIELD_COVERAGE_STAGE3A_SQL_TEST_RESULT.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result,indent=2))

