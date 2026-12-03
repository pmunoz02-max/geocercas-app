from pathlib import Path
import sys,subprocess,json,os
folder=Path(__file__).resolve().parent
base=folder.parent/'automation-stage7lfb/local-test.py'
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('\nchecks=[]')[0],str(base),'exec'),ns)
good=ns['good']
good('drop schema if exists cron cascade')
good((folder.parent/'automation-stage7lfc/proposed.sql').read_text(encoding='utf-8'))
helper=(folder/'scheduler-state.sql').read_text(encoding='utf-8')
print('STATE_HASH='+good('begin;'+helper+"select md5(replace(pg_get_functiondef('operation_automation_trigger_private.scheduler_state()'::regprocedure),chr(13)||chr(10),chr(10)));rollback;"))
target=os.environ.get('GEOFIELD_LOCAL_CRON_CONTAINER','geofield-stage7lfd-cron-managed-local')
assert target in ('geofield-stage7lfd-cron-managed-local','geofield-stage7lf-pilot-local')
assert subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',target],text=True).strip()=='none'
def target_sql(q,user='postgres'):
 r=subprocess.run(['docker','exec','-i',target,'psql','-X','-qAt','-U',user,'-d','postgres','-v','ON_ERROR_STOP=1'],input=q,text=True,capture_output=True)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
target_sql("do $$begin if not exists(select 1 from pg_roles where rolname='postgres') then create role postgres superuser login;end if;end$$;",user='supabase_admin')
target_sql("drop schema if exists operation_automation_trigger_private cascade;drop schema if exists operation_automation_private cascade;drop schema public cascade;do $$declare r text;begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute format('create role %I',r);end if;end loop;end$$;")
dump=subprocess.check_output(['docker','exec',ns['container'],'pg_dump','-U','postgres','--schema=public','--schema=operation_automation_private','--schema=operation_automation_trigger_private'],text=True)
target_sql(dump)
target_sql('create extension if not exists pg_cron;grant pg_read_all_settings to postgres;grant usage on schema cron to postgres;grant select on cron.job,cron.job_run_details to postgres;grant execute on function cron.schedule_in_database(text,text,text,text,text,boolean),cron.alter_job(bigint,text,text,text,text,boolean),cron.unschedule(bigint) to postgres;',user='supabase_admin')
print('BOOTSTRAP_COMPLETE '+target_sql("select extversion from pg_extension where extname='pg_cron'"))
