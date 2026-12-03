-- Empty-only reversal restores exact A helpers and HTTP identity gates.
BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';
LOCK TABLE operation_automation_trigger_private.control,operation_automation_trigger_private.organizations,operation_automation_trigger_private.events,operation_automation_trigger_private.ticks,operation_automation_trigger_private.position IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM operation_automation_trigger_private.control) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.organizations) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.events) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.ticks) OR EXISTS(SELECT 1 FROM operation_automation_trigger_private.position) THEN RAISE EXCEPTION 'trigger_history_exists' USING ERRCODE='55000'; END IF;
END $$;
DROP FUNCTION operation_automation_trigger_private.run_tick();
DROP FUNCTION operation_automation_trigger_private.read_tick(timestamptz);
CREATE OR REPLACE FUNCTION operation_automation_private.require_actor(p_org uuid,p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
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
 IF coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role'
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
 NEW.updated_at:=moment;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION operation_automation_trigger_private.guard_tick() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 -- A is foundation only. Terminal records cannot claim execution before B.
 IF NEW.status='completed' THEN
  RAISE EXCEPTION 'trigger_executor_not_installed' USING ERRCODE='55000';
 END IF;
 IF NEW.slot_at>clock_timestamp() OR NEW.started_at<NEW.slot_at OR NEW.finished_at>clock_timestamp()
  OR NEW.started_at>NEW.slot_at+interval '1 minute' THEN
  RAISE EXCEPTION 'trigger_tick_time' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $$;
DROP FUNCTION operation_automation_trigger_private.trusted_context(uuid,uuid);
ALTER TABLE operation_automation_trigger_private.ticks DROP CONSTRAINT tick_pilot_control_pair,DROP COLUMN organization_version,DROP COLUMN control_version,DROP COLUMN pilot_id;
ALTER TABLE operation_automation_trigger_private.control DROP COLUMN pilot_id,DROP COLUMN max_pilot_cycles,DROP COLUMN max_pilot_materializations;
DROP INDEX operation_automation_trigger_private.trigger_events_org;
ALTER TABLE operation_automation_trigger_private.control ADD CONSTRAINT control_enabled_check CHECK(NOT enabled);
ALTER TABLE operation_automation_trigger_private.organizations ADD CONSTRAINT organizations_admitted_check CHECK(NOT admitted);
COMMENT ON SCHEMA operation_automation_trigger_private IS '7L-F-A disabled Preview foundation. No executor, scheduler, API grants, seeded configuration or authorization.';
COMMIT;
