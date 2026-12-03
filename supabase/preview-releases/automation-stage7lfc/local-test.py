from pathlib import Path
import sys,json,uuid,subprocess
folder=Path(__file__).resolve().parent;out=Path(sys.argv[1]);base=folder.parent/'automation-stage7lfb/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('\nchecks=[]')[0],str(base),'exec'),ns)
good,sql,org,owner,admin,tracker,other,job,prefix,repo=[ns[k] for k in ['good','sql','org','owner','admin','tracker','other','job','prefix','repo']]
good('drop schema if exists cron cascade')
s='operation_automation_trigger_private.'
migration=(folder/'proposed.sql').read_text(encoding='utf-8');rollback=(folder/'rollback.sql').read_text(encoding='utf-8')
fingerprint="select md5(string_agg(pg_get_functiondef(oid),'' order by oid)) from pg_proc where pronamespace in ('public'::regnamespace,'operation_automation_private'::regnamespace,'operation_automation_trigger_private'::regnamespace)"
prior=good(fingerprint);good(migration);good(rollback);assert good(fingerprint)==prior;good(migration)
good((folder/'remote-readonly-checks.sql').read_text(encoding='utf-8'))
checks=[];fixtures={'org':org,'user':owner}
def expect(n,b):
 checks.append({'name':n,'passed':bool(b)})
 if not b:raise AssertionError(n)
def check(n,q,code=None):
 p=sql(q);ok=(p.returncode!=0 and code in p.stderr) if code else (p.returncode==0 and p.stdout.strip()=='t')
 if not ok:print(n,p.stdout,p.stderr,flush=True)
 expect(n,ok)
def lit(v):return "'"+str(v).replace("'","''")+"'"
def read(mode='status',actor=owner,o=org,tick=None,before=None,cutoff=None,limit=20):
 return prefix+f"select public.read_operation_automation_trigger('{o}','{actor}','{mode}',{lit(tick) if tick else 'null'},{lit(before) if before else 'null'},{lit(cutoff) if cutoff else 'null'},{limit})"
def response(**kw):return json.loads(good(read(**kw)))
expect('compile rollback exact existing definitions and reapply',True)
expect('remote read-only metadata verification script passed locally',True)
fixtures['status_disabled']=response()
expect('empty unconfigured state is disabled',fixtures['status_disabled']['state']['runner_installed'] and not fixtures['status_disabled']['state']['global_configured'] and not fixtures['status_disabled']['state']['scheduler_installed'] and not fixtures['status_disabled']['state']['authorization_ready'])
expect('empty scoped history',response(mode='history')['items']==[])
check('GET never initializes control','select not exists(select 1 from '+s+'control) and not exists(select 1 from '+s+'events)')
check('missing JWT rejected',read().replace(prefix,''),'42501')
check('tracker rejected',read(actor=tracker),'42501')
check('cross org membership rejected',read(o=other),'42501')
check('revocation applies to read',f"begin;update memberships set revoked_at=now() where user_id='{owner}';"+read(),'42501')
check('org suspension applies to read',f"begin;update organizations set suspended=true where id='{org}';"+read(),'42501')
for mode in ['bad','execute','run','configure']:
 check('unsupported mode '+mode,read(mode=mode),'22023')
for limit in [0,51]:
 check('bounded history '+str(limit),read(mode='history',limit=limit),'22023')
check('detail requires identifier',read(mode='detail'),'22023')
check('unknown detail does not reveal existence',read(mode='detail',tick=str(uuid.uuid4())),'P0002')
check('cursor pair required',read(mode='history',before='2026-01-01T00:00:00Z'),'22023')
check('future cutoff rejected',read(mode='history',before='2026-01-01T00:00:00Z',cutoff='2099-01-01T00:00:00Z'),'22023')
check('infinite cursor rejected',read(mode='history',before='infinity',cutoff='infinity'),'22023')
for role in ['anon','authenticated']:
 check(role+' public RPC execute denied','set role '+role+';'+read(),'42501')
for role in ['anon','authenticated','service_role']:
 check(role+' cannot read private scheduler','set role '+role+';select '+s+'scheduler_state()','42501')
good("insert into "+s+"control(reason,pilot_expires_at) values('Local read test',clock_timestamp()+interval '25 minutes');update "+s+"control set version=2,enabled=true,reason='Local test enable'")
good(f"insert into {s}organizations(org_id,reason,pilot_expires_at) values('{org}','Local admission',clock_timestamp()+interval '25 minutes');update {s}organizations set version=2,admitted=true,reason='Local test admit'")
def sw(c):return json.loads(good(prefix+f"select public.write_operation_automation_settings('{org}','{owner}','{uuid.uuid4()}',{lit(json.dumps(c))}::jsonb)"))
init=sw(dict(action='initialize',reason='Local read test'))
expiry=good("select to_char((clock_timestamp()+interval '25 minutes') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')")
sw(dict(action='configure',expected_version='1',reason='Local read test',delegated_actor_id=owner,delegation_expires_at=expiry,min_cycle_interval_seconds=300,max_cycles_per_hour=12,max_candidates_per_cycle=5,max_materializations_per_utc_day=100))
sw(dict(action='enable',expected_version='2',reason='Local read test'))
entry="set statement_timeout='15s';set lock_timeout='2s';set geofield.project_ref='mujwsfhkocsuuahlrssn';"
tick=json.loads(good(entry+'select '+s+'run_tick()'))
fixtures['status_preliminary']=response()
fixtures['detail']=response(mode='detail',tick=tick['id'])
expect('read returns same confirmed tick without executing',fixtures['detail']['tick']['id']==tick['id'] and fixtures['detail']['tick']['status']=='completed')
expect('no scheduler means authorization false',fixtures['status_preliminary']['state']['delegation_valid'] and not fixtures['status_preliminary']['state']['authorization_ready'])
good(f"insert into org_members values('{other}','{owner}','owner',true);insert into memberships values('{other}','{owner}','owner',null)")
check('another authorized org still cannot recover foreign tick',read(mode='detail',o=other,tick=tick['id']),'P0002')
check('service role scoped RPC allowed',"set role service_role;"+prefix+f"select (public.read_operation_automation_trigger('{org}','{owner}')->>'org_id')='{org}'")
for mins in [1,2]:
 good(f"insert into {s}ticks(slot_at,org_id,status,result_code,started_at,finished_at,pilot_id,control_version,organization_version) select date_trunc('minute',clock_timestamp())-interval '{mins} minutes','{org}','skipped','policy_disabled',date_trunc('minute',clock_timestamp())-interval '{mins} minutes'+interval '1 second',date_trunc('minute',clock_timestamp())-interval '{mins} minutes'+interval '2 seconds',pilot_id,version,2 from {s}control")
fixtures['history']=response(mode='history',limit=1)
fixtures['history_second']=response(mode='history',limit=1,before=fixtures['history']['next_before'],cutoff=fixtures['history']['history_cutoff'])
expect('history newest first and bounded',len(fixtures['history']['items'])==1 and fixtures['history']['items'][0]['id']==tick['id'] and fixtures['history']['has_more'])
expect('stable cutoff and no duplicated page',fixtures['history_second']['history_cutoff']==fixtures['history']['history_cutoff'] and fixtures['history_second']['items'][0]['id']!=tick['id'])
# Stub catalog is local only; this is not pg_cron installation or a scheduler pilot.
good("create schema cron;create table cron.job(jobname text,active boolean,database text,username text,schedule text,command text);insert into cron.job values('geofield-preview-materialize-v1',true,current_database(),'postgres','* * * * *','wrong command')")
fixtures['status_bad_scheduler']=response()
expect('malformed scheduler never authorized',fixtures['status_bad_scheduler']['state']['scheduler_installed'] and fixtures['status_bad_scheduler']['state']['scheduler_active'] and not fixtures['status_bad_scheduler']['state']['scheduler_verified'] and not fixtures['status_bad_scheduler']['state']['authorization_ready'])
command="SET statement_timeout='15s'; SET lock_timeout='2s'; SET geofield.project_ref='mujwsfhkocsuuahlrssn'; SELECT operation_automation_trigger_private.run_tick();"
good("update cron.job set command="+lit(command))
good("begin;alter table operation_automation_delegated_cycles disable trigger user;update operation_automation_delegated_cycles set admitted_at=admitted_at-interval '1 hour';alter table operation_automation_delegated_cycles enable trigger user;commit")
fixtures['status_ready']=response()
expect('verified active scheduler and valid controls ready',fixtures['status_ready']['state']['scheduler_verified'] and fixtures['status_ready']['state']['authorization_ready'])
fixtures['new_settings_receipt']=sw(dict(action='disable',expected_version='3',reason='Local stop'))
expect('new receipt captures actual installed scheduler',fixtures['new_settings_receipt']['trigger_installed'] is True)
old=json.loads(good(prefix+f"select public.read_operation_automation_settings('{org}','{owner}','{init['operation_id']}')"))
expect('historical receipt not rewritten',old==init and old['trigger_installed'] is False)
current=json.loads(good(prefix+f"select public.read_operation_automation_settings('{org}','{owner}',null)"))
fixtures['current_settings_detail']=current
expect('current legacy read truthful about scheduler',current['trigger_installed'] is True and not current['effective_periodic_enabled'])
expect('reads did not create effects',good('select count(*) from operation_automation_cycles')=='1' and good('select count(*) from operation_automation_occurrences')=='0')
check('rollback refuses an installed scheduler',rollback,'55000')
good('delete from cron.job')
rows_before=good('select count(*) from '+s+'ticks')
good(rollback)
expect('read-only rollback preserves trigger history',good('select count(*) from '+s+'ticks')==rows_before)
fixtures_dir=repo/'src/test/fixtures/automation-trigger';fixtures_dir.mkdir(parents=True,exist_ok=True)
(fixtures_dir/'postgres.json').write_text(json.dumps(fixtures,indent=2),encoding='utf-8')
report={'stage':'7L-F-C','passed':len(checks),'failed':0,'checks':checks,'postgres':good('show server_version'),'network':'none','scheduler_catalog_stub_only':True,'synthetic_local_aging':True,'remote_applied':False}
(out/'GEOFIELD_AUTOMATION_STAGE7LFC_SQL_TESTS.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'failed':0}))
