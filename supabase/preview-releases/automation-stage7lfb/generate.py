from pathlib import Path
import re
p=Path(__file__).resolve().parent
a=p.parent/'automation-stage7lfa'
def fn(file,name):
 text=file.read_text(encoding='utf-8')
 m=re.search(r'CREATE FUNCTION '+re.escape(name)+r'\([\s\S]*?END \$\$;',text)
 if not m:raise Exception(name)
 return m.group()
actor=fn(p.parent/'automation-stage7b/proposed.sql','operation_automation_private.require_actor')
reader=fn(p.parent/'automation-stage7jb/proposed.sql','operation_automation_private.require_recurrence_reader')
guard=fn(a/'proposed.sql','operation_automation_trigger_private.guard_config')
tick=fn(a/'proposed.sql','operation_automation_trigger_private.guard_tick')
old="coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role'"
new="("+old+" AND NOT coalesce(operation_automation_trigger_private.trusted_context(p_org,p_actor),false))"
actor2=actor.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1).replace(old,new)
reader2=reader.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1).replace(old,new)
guard2=guard.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1).replace(' NEW.updated_at:=moment;',"""
 IF TG_TABLE_NAME='control' THEN
  IF TG_OP='INSERT' THEN
   IF NEW.enabled THEN RAISE EXCEPTION 'initialize_disabled' USING ERRCODE='22023'; END IF;
   NEW.pilot_id:=gen_random_uuid();
  ELSE
   IF NEW.pilot_id IS DISTINCT FROM OLD.pilot_id THEN RAISE EXCEPTION 'immutable_pilot_id' USING ERRCODE='55000'; END IF;
   IF ROW(NEW.pilot_expires_at,NEW.max_pilot_cycles,NEW.max_pilot_materializations) IS DISTINCT FROM ROW(OLD.pilot_expires_at,OLD.max_pilot_cycles,OLD.max_pilot_materializations) THEN
    IF OLD.enabled OR NEW.enabled THEN RAISE EXCEPTION 'disable_before_configure' USING ERRCODE='PT409'; END IF;
    IF NEW.pilot_expires_at IS DISTINCT FROM OLD.pilot_expires_at THEN NEW.pilot_id:=gen_random_uuid(); END IF;
   END IF;
  END IF;
  IF NEW.enabled AND (NEW.pilot_expires_at IS NULL OR NEW.pilot_expires_at<=moment) THEN RAISE EXCEPTION 'invalid_pilot_window' USING ERRCODE='22023'; END IF;
 ELSE
  IF TG_OP='INSERT' AND NEW.admitted THEN RAISE EXCEPTION 'initialize_not_admitted' USING ERRCODE='22023'; END IF;
  IF TG_OP='UPDATE' AND ROW(NEW.pilot_expires_at,NEW.max_pilot_cycles,NEW.max_pilot_materializations) IS DISTINCT FROM ROW(OLD.pilot_expires_at,OLD.max_pilot_cycles,OLD.max_pilot_materializations)
    AND (OLD.admitted OR NEW.admitted) THEN RAISE EXCEPTION 'disable_before_configure' USING ERRCODE='PT409'; END IF;
  IF NEW.admitted AND NOT NEW.blocked AND (NEW.pilot_expires_at IS NULL OR NEW.pilot_expires_at<=moment) THEN RAISE EXCEPTION 'invalid_pilot_window' USING ERRCODE='22023'; END IF;
 END IF;
 NEW.updated_at:=moment;""")
header="""-- REVIEW ONLY 7L-F-B. Preview mujwsfhkocsuuahlrssn. No cron or activation.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';
LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations,operation_automation_trigger_private.events,operation_automation_trigger_private.ticks,operation_automation_trigger_private.position IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF md5(replace(pg_get_functiondef('operation_automation_private.require_actor(uuid,uuid)'::regprocedure),chr(13)||chr(10),chr(10)))<>'3eff7f653d64d3bf8460c8053b6d584c'
 OR md5(replace(pg_get_functiondef('operation_automation_private.require_recurrence_reader(uuid,uuid)'::regprocedure),chr(13)||chr(10),chr(10)))<>'1b91b7a0e285ac18a59350fd10d0fe83'
 OR md5(replace(pg_get_functiondef('operation_automation_trigger_private.guard_config()'::regprocedure),chr(13)||chr(10),chr(10)))<>'ceb8b5cd844f4d7ec5cd337863588a6f'
 OR md5(replace(pg_get_functiondef('operation_automation_trigger_private.guard_tick()'::regprocedure),chr(13)||chr(10),chr(10)))<>'be63be93a3574fac99529d5cd51eb9a0' THEN
 RAISE EXCEPTION 'trigger_prior_definition_mismatch' USING ERRCODE='55000'; END IF;
 IF EXISTS(SELECT 1 FROM operation_automation_trigger_private.control) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.events) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.position) THEN RAISE EXCEPTION 'trigger_foundation_not_empty' USING ERRCODE='55000'; END IF;
END $$;
ALTER TABLE operation_automation_trigger_private.control DROP CONSTRAINT control_enabled_check;
ALTER TABLE operation_automation_trigger_private.organizations DROP CONSTRAINT organizations_admitted_check;
ALTER TABLE operation_automation_trigger_private.control ADD COLUMN pilot_id uuid NOT NULL DEFAULT gen_random_uuid(),
 ADD COLUMN max_pilot_cycles smallint NOT NULL DEFAULT 2 CHECK(max_pilot_cycles BETWEEN 1 AND 2),
 ADD COLUMN max_pilot_materializations smallint NOT NULL DEFAULT 1 CHECK(max_pilot_materializations BETWEEN 0 AND 1);
ALTER TABLE operation_automation_trigger_private.ticks ADD COLUMN pilot_id uuid,
 ADD COLUMN control_version bigint CHECK(control_version>0),
 ADD COLUMN organization_version bigint CHECK(organization_version>0),
 ADD CONSTRAINT tick_pilot_control_pair CHECK((pilot_id IS NULL)=(control_version IS NULL));
CREATE INDEX trigger_ticks_pilot ON operation_automation_trigger_private.ticks(pilot_id);
CREATE INDEX trigger_events_org ON operation_automation_trigger_private.events(org_id) WHERE org_id IS NOT NULL;
CREATE FUNCTION operation_automation_trigger_private.trusted_context(p_org uuid,p_actor uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT session_user='postgres' AND current_user='postgres'
 AND nullif(current_setting('geofield.trigger_org',true),'')=p_org::text
 AND nullif(current_setting('geofield.trigger_actor',true),'')=p_actor::text
 AND current_setting('geofield.project_ref',true)='mujwsfhkocsuuahlrssn'
$$;
"""
footer="""
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_automation_trigger_private FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON SCHEMA operation_automation_trigger_private IS '7L-F-B bounded internal materialization runner. No scheduler/API activation. Requires direct postgres session and explicit infrastructure project setting.';
COMMIT;
"""
body=(p/'runner.sql').read_text(encoding='utf-8')
(p/'proposed.sql').write_text(header+actor2+'\n'+reader2+'\n'+guard2+'\n'+body+footer,encoding='utf-8')
rollback="""-- Empty-only reversal restores exact A helpers and HTTP identity gates.
BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';
LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations,operation_automation_trigger_private.events,operation_automation_trigger_private.ticks,operation_automation_trigger_private.position IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM operation_automation_trigger_private.control) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.events) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.position) THEN RAISE EXCEPTION 'trigger_history_exists' USING ERRCODE='55000'; END IF;
END $$;
DROP FUNCTION operation_automation_trigger_private.run_tick();
DROP FUNCTION operation_automation_trigger_private.read_tick(timestamptz);
"""
rollback+='\n'.join(x.replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION',1) for x in [actor,reader,guard,tick])
rollback+="""
DROP FUNCTION operation_automation_trigger_private.trusted_context(uuid,uuid);
ALTER TABLE operation_automation_trigger_private.ticks DROP CONSTRAINT tick_pilot_control_pair,DROP COLUMN organization_version,DROP COLUMN control_version,DROP COLUMN pilot_id;
ALTER TABLE operation_automation_trigger_private.control DROP COLUMN pilot_id,DROP COLUMN max_pilot_cycles,DROP COLUMN max_pilot_materializations;
DROP INDEX operation_automation_trigger_private.trigger_events_org;
ALTER TABLE operation_automation_trigger_private.control ADD CONSTRAINT control_enabled_check CHECK(NOT enabled);
ALTER TABLE operation_automation_trigger_private.organizations ADD CONSTRAINT organizations_admitted_check CHECK(NOT admitted);
COMMENT ON SCHEMA operation_automation_trigger_private IS '7L-F-A disabled Preview foundation. No executor, scheduler, API grants, seeded configuration or authorization.';
COMMIT;
"""
(p/'rollback-empty.sql').write_text(rollback,encoding='utf-8')
