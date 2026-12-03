-- REVIEW ONLY 7L-F-B. Preview mujwsfhkocsuuahlrssn. No cron or activation.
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
CREATE OR REPLACE FUNCTION operation_automation_private.require_actor(p_org uuid,p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF (coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role' AND NOT coalesce(operation_automation_trigger_private.trusted_context(p_org,p_actor),false)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE AND role IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
END $$;
CREATE OR REPLACE FUNCTION operation_automation_private.require_recurrence_reader(p_org uuid,p_actor uuid) RETURNS void
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF (coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role' AND NOT coalesce(operation_automation_trigger_private.trusted_context(p_org,p_actor),false))
 OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role IN ('owner','admin'))
 THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
END $$;
CREATE OR REPLACE FUNCTION operation_automation_trigger_private.guard_config() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE moment timestamptz:=clock_timestamp();
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.version<>1 THEN RAISE EXCEPTION 'trigger_initial_version' USING ERRCODE='22023'; END IF;
  NEW.created_at:=moment;
 ELSE
  IF NEW.created_at IS DISTINCT FROM OLD.created_at
   OR (TG_TABLE_NAME='control' AND to_jsonb(NEW)->'singleton' IS DISTINCT FROM to_jsonb(OLD)->'singleton')
   OR (TG_TABLE_NAME='organizations' AND to_jsonb(NEW)->'org_id' IS DISTINCT FROM to_jsonb(OLD)->'org_id') THEN
   RAISE EXCEPTION 'trigger_config_identity' USING ERRCODE='55000';
  END IF;
  IF NEW.version<>OLD.version+1 THEN RAISE EXCEPTION 'trigger_config_version' USING ERRCODE='PT409'; END IF;
  IF (to_jsonb(NEW)-ARRAY['version','updated_at','reason'])=(to_jsonb(OLD)-ARRAY['version','updated_at','reason']) THEN
   RAISE EXCEPTION 'trigger_config_no_change' USING ERRCODE='PT409';
  END IF;
 END IF;
 IF NEW.pilot_expires_at IS NOT NULL AND
  (TG_OP='INSERT' OR NEW.pilot_expires_at IS DISTINCT FROM OLD.pilot_expires_at) AND
  (NEW.pilot_expires_at<=moment OR NEW.pilot_expires_at>moment+interval '30 minutes') THEN
  RAISE EXCEPTION 'trigger_pilot_window' USING ERRCODE='22023';
 END IF;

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
 NEW.updated_at:=moment;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION operation_automation_trigger_private.guard_tick() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE c public.operation_automation_cycles%ROWTYPE;n integer;s operation_automation_trigger_private.control%ROWTYPE;o operation_automation_trigger_private.organizations%ROWTYPE;
BEGIN
 IF NEW.slot_at>clock_timestamp() OR NEW.started_at<NEW.slot_at OR NEW.finished_at>clock_timestamp()
 OR NEW.started_at>=NEW.slot_at+interval '1 minute' THEN RAISE EXCEPTION 'trigger_tick_time' USING ERRCODE='22023'; END IF;
 SELECT * INTO s FROM operation_automation_trigger_private.control WHERE singleton;
 IF NEW.pilot_id IS DISTINCT FROM s.pilot_id OR NEW.control_version IS DISTINCT FROM s.version THEN RAISE EXCEPTION 'trigger_tick_policy' USING ERRCODE='22023'; END IF;
 IF NEW.org_id IS NOT NULL THEN
  SELECT * INTO o FROM operation_automation_trigger_private.organizations WHERE org_id=NEW.org_id;
  IF NEW.organization_version IS DISTINCT FROM o.version THEN RAISE EXCEPTION 'trigger_tick_enrollment' USING ERRCODE='22023'; END IF;
 ELSE
  IF NEW.organization_version IS NOT NULL THEN RAISE EXCEPTION 'trigger_tick_enrollment' USING ERRCODE='22023'; END IF;
 END IF;
 IF NEW.status='completed' THEN
  SELECT * INTO c FROM public.operation_automation_cycles WHERE org_id=NEW.org_id AND id=NEW.cycle_id;
  SELECT count(*) INTO n FROM public.operation_automation_cycle_operations WHERE org_id=NEW.org_id AND cycle_id=NEW.cycle_id AND occurrence_id IS NOT NULL;
  IF c.id IS NULL OR c.status<>'completed' OR c.created_by<>NEW.actor_id OR c.created_at<NEW.started_at OR c.updated_at>NEW.finished_at
   OR NEW.materializations<>n OR NOT EXISTS(SELECT 1 FROM public.operation_automation_delegated_cycles d WHERE d.org_id=NEW.org_id AND d.cycle_id=NEW.cycle_id AND d.settings_version=NEW.settings_version AND d.delegated_actor_id=NEW.actor_id)
   OR NOT coalesce(operation_automation_trigger_private.trusted_context(NEW.org_id,NEW.actor_id),false) THEN
   RAISE EXCEPTION 'trigger_tick_cycle' USING ERRCODE='22023';
  END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION operation_automation_trigger_private.read_tick(p_slot timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF session_user<>'postgres' OR current_user<>'postgres' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_slot IS NULL OR NOT isfinite(p_slot) OR p_slot<>date_trunc('minute',p_slot) THEN RAISE EXCEPTION 'invalid_slot' USING ERRCODE='22023'; END IF;
 SELECT to_jsonb(t) INTO result FROM operation_automation_trigger_private.ticks t WHERE slot_at=p_slot;
 RETURN result;
END $$;

CREATE FUNCTION operation_automation_trigger_private.run_tick() RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE moment timestamptz:=clock_timestamp();slot timestamptz:=date_trunc('minute',moment);
 ctl operation_automation_trigger_private.control%ROWTYPE;
 enrollment operation_automation_trigger_private.organizations%ROWTYPE;
 policy public.operation_automation_settings%ROWTYPE;
 prior operation_automation_trigger_private.ticks%ROWTYPE;
 result operation_automation_trigger_private.ticks%ROWTYPE;
 cycle jsonb;receipt jsonb;child record;cmd jsonb;
 after_org uuid;org_uuid uuid;actor uuid;generation bigint;cycle_uuid uuid;op uuid;
 code text:='no_organizations';state text:='idle';effects integer:=0;cycles integer:=0;
 used_cycles bigint;used_effects bigint;next_time timestamptz;err text;
 old_org text:=coalesce(current_setting('geofield.trigger_org',true),'');
 old_actor text:=coalesce(current_setting('geofield.trigger_actor',true),'');
BEGIN
 IF session_user<>'postgres' OR current_user<>'postgres' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF current_setting('geofield.project_ref',true) IS DISTINCT FROM 'mujwsfhkocsuuahlrssn' THEN RAISE EXCEPTION 'wrong_project_context' USING ERRCODE='42501'; END IF;
 IF (SELECT setting::bigint FROM pg_settings WHERE name='statement_timeout') NOT BETWEEN 1 AND 15000
  OR (SELECT setting::bigint FROM pg_settings WHERE name='lock_timeout') NOT BETWEEN 1 AND 2000 THEN
  RAISE EXCEPTION 'bounded_entry_timeout_required' USING ERRCODE='22023';
 END IF;
 IF NOT pg_try_advisory_xact_lock(71060,1) THEN RETURN jsonb_build_object('status','busy'); END IF;
 SELECT * INTO prior FROM operation_automation_trigger_private.ticks WHERE slot_at=slot;
 IF FOUND THEN RETURN to_jsonb(prior); END IF;
 SELECT * INTO ctl FROM operation_automation_trigger_private.control WHERE singleton FOR SHARE;
 IF ctl.singleton IS NULL OR NOT ctl.enabled OR ctl.project_ref<>'mujwsfhkocsuuahlrssn' OR ctl.pilot_expires_at IS NULL OR ctl.pilot_expires_at<=moment THEN
  RETURN jsonb_build_object('status','disabled');
 END IF;
 SELECT after_org_id INTO after_org FROM operation_automation_trigger_private.position WHERE singleton;
 SELECT org_id INTO org_uuid FROM operation_automation_trigger_private.organizations WHERE admitted AND (after_org IS NULL OR org_id>after_org) ORDER BY org_id LIMIT 1;
 IF org_uuid IS NULL THEN SELECT org_id INTO org_uuid FROM operation_automation_trigger_private.organizations WHERE admitted ORDER BY org_id LIMIT 1; END IF;
 IF org_uuid IS NOT NULL THEN
  SELECT * INTO enrollment FROM operation_automation_trigger_private.organizations WHERE org_id=org_uuid FOR UPDATE;
  state:='skipped';code:='policy_disabled';
  SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=org_uuid;
  actor:=policy.delegated_actor_id;generation:=CASE WHEN actor IS NOT NULL THEN policy.version END;
  SELECT coalesce(sum(accepted_cycles),0),coalesce(sum(materializations),0) INTO used_cycles,used_effects FROM operation_automation_trigger_private.ticks WHERE pilot_id=ctl.pilot_id;
  IF enrollment.blocked THEN code:='organization_blocked';
  ELSIF enrollment.pilot_expires_at IS NULL OR enrollment.pilot_expires_at<=moment THEN code:='enrollment_expired';
  ELSIF used_cycles>=ctl.max_pilot_cycles OR used_effects>=ctl.max_pilot_materializations AND ctl.max_pilot_materializations>0 THEN code:='pilot_budget_exhausted';
  ELSE
   SELECT coalesce(sum(accepted_cycles),0),coalesce(sum(materializations),0) INTO used_cycles,used_effects FROM operation_automation_trigger_private.ticks WHERE pilot_id=ctl.pilot_id AND org_id=org_uuid;
   IF used_cycles>=enrollment.max_pilot_cycles THEN code:='organization_budget_exhausted';
   ELSIF NOT coalesce(policy.periodic_enabled,false) OR policy.emergency_stop OR actor IS NULL OR policy.delegation_expires_at<=moment THEN code:='policy_disabled';
   ELSIF EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE org_id=org_uuid AND status='running') THEN
    state:='needs_attention';code:='existing_running_cycle';
   ELSE
    BEGIN
     PERFORM set_config('geofield.trigger_org',org_uuid::text,true);
     PERFORM set_config('geofield.trigger_actor',actor::text,true);
     PERFORM operation_automation_private.require_actor(org_uuid,actor);
     -- Lock order inherited: actor/membership -> policy advisory/row -> operation -> cycle -> effect.
     op:=gen_random_uuid();
     receipt:=public.write_operation_automation_delegated_cycle(org_uuid,actor,op,policy.version,'{"action":"acquire"}'::jsonb);
     cycle:=receipt->'receipt'->'cycle';cycle_uuid:=(cycle->>'id')::uuid;
     SELECT count(*) INTO effects FROM public.operation_automation_cycle_items WHERE org_id=org_uuid AND cycle_id=cycle_uuid;
     IF effects+used_effects>enrollment.max_pilot_materializations OR
       effects+(SELECT coalesce(sum(materializations),0) FROM operation_automation_trigger_private.ticks WHERE pilot_id=ctl.pilot_id)>ctl.max_pilot_materializations THEN
      RAISE EXCEPTION 'pilot_effect_budget' USING ERRCODE='P0001';
     END IF;
     cmd:=jsonb_build_object('action','materialize','cycle_id',cycle_uuid,'expected_version',cycle->>'version','lease_token',cycle->>'lease_token');
     FOR child IN SELECT operation_id FROM public.operation_automation_cycle_items WHERE org_id=org_uuid AND cycle_id=cycle_uuid ORDER BY ordinal LOOP
      PERFORM public.write_operation_automation_delegated_cycle(org_uuid,actor,child.operation_id,policy.version,cmd);
     END LOOP;
     receipt:=public.write_operation_automation_delegated_cycle(org_uuid,actor,gen_random_uuid(),policy.version,
      jsonb_set(cmd,'{action}','"complete"'::jsonb));
     IF ctl.pilot_expires_at<=clock_timestamp() OR enrollment.pilot_expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'pilot_expired_during_effect' USING ERRCODE='P0001'; END IF;
     cycles:=1;state:='completed';code:='cycle_completed';
    EXCEPTION
     WHEN deadlock_detected OR lock_not_available THEN state:='retry_later';code:='transient_lock';
     WHEN OTHERS THEN
      err:=SQLERRM;state:='needs_attention';code:='execution_rejected';
      IF err IN ('automation_cycle_interval','automation_hourly_cycle_limit','automation_daily_effect_limit') THEN state:='skipped';code:='policy_budget_or_interval';
      ELSIF err='pilot_effect_budget' THEN state:='skipped';code:='pilot_effect_budget';
      ELSIF err='pilot_expired_during_effect' THEN state:='skipped';code:='pilot_expired';
      END IF;
    END;
   END IF;
  END IF;
  IF state<>'completed' THEN effects:=0;cycles:=0;cycle_uuid:=NULL; END IF;
  IF state IN ('needs_attention','retry_later') THEN
   UPDATE operation_automation_trigger_private.organizations SET version=version+1,
    blocked=(state='needs_attention' OR consecutive_failures>=2),
    consecutive_failures=least(consecutive_failures+1,3),reason='Periodic runner: '||code WHERE org_id=org_uuid RETURNING * INTO enrollment;
  ELSIF state='completed' AND enrollment.consecutive_failures>0 THEN
   UPDATE operation_automation_trigger_private.organizations SET version=version+1,consecutive_failures=0,reason='Periodic runner: recovered' WHERE org_id=org_uuid RETURNING * INTO enrollment;
  END IF;
 END IF;
 -- Re-establish only the verified direct SQL context for the completed-tick guard.
 IF state='completed' THEN
  PERFORM set_config('geofield.trigger_org',org_uuid::text,true);
  PERFORM set_config('geofield.trigger_actor',actor::text,true);
 END IF;
 INSERT INTO operation_automation_trigger_private.ticks(slot_at,org_id,actor_id,settings_version,cycle_id,status,result_code,
 accepted_cycles,materializations,started_at,finished_at,pilot_id,control_version,organization_version)
 VALUES(slot,org_uuid,actor,generation,cycle_uuid,state,code,cycles,effects,moment,clock_timestamp(),ctl.pilot_id,ctl.version,enrollment.version) RETURNING * INTO result;
 IF org_uuid IS NOT NULL THEN
  INSERT INTO operation_automation_trigger_private.position(singleton,revision,after_org_id,last_tick_id) VALUES(true,1,org_uuid,result.id)
   ON CONFLICT(singleton) DO UPDATE SET revision=operation_automation_trigger_private.position.revision+1,after_org_id=excluded.after_org_id,last_tick_id=excluded.last_tick_id;
 END IF;
 PERFORM set_config('geofield.trigger_org',old_org,true);PERFORM set_config('geofield.trigger_actor',old_actor,true);
 RETURN to_jsonb(result);
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_automation_trigger_private FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON SCHEMA operation_automation_trigger_private IS '7L-F-B bounded internal materialization runner. No scheduler/API activation. Requires direct postgres session and explicit infrastructure project setting.';
COMMIT;
