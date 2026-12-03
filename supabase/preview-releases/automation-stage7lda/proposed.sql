-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Closed policy foundation. No public RPC, worker, cron or change to supervised 7L-C.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_settings (
 org_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE RESTRICT,
 version bigint NOT NULL CHECK(version>0),
 periodic_enabled boolean NOT NULL DEFAULT false,
 emergency_stop boolean NOT NULL DEFAULT false,
 delegated_actor_id uuid,
 delegation_expires_at timestamptz CHECK(delegation_expires_at IS NULL OR isfinite(delegation_expires_at)),
 min_cycle_interval_seconds integer NOT NULL DEFAULT 300 CHECK(min_cycle_interval_seconds BETWEEN 300 AND 3600),
 max_cycles_per_hour smallint NOT NULL DEFAULT 6 CHECK(max_cycles_per_hour BETWEEN 1 AND 12),
 max_candidates_per_cycle smallint NOT NULL DEFAULT 5 CHECK(max_candidates_per_cycle BETWEEN 1 AND 5),
 max_materializations_per_utc_day smallint NOT NULL DEFAULT 100 CHECK(max_materializations_per_utc_day BETWEEN 1 AND 100),
 created_by uuid NOT NULL, last_actor_id uuid NOT NULL,
 change_reason text NOT NULL CHECK(length(btrim(change_reason)) BETWEEN 1 AND 240 AND change_reason=btrim(change_reason)),
 created_at timestamptz NOT NULL CHECK(isfinite(created_at)),
 updated_at timestamptz NOT NULL CHECK(isfinite(updated_at) AND updated_at>=created_at),
 FOREIGN KEY(org_id,delegated_actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,created_by) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,last_actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 CHECK((delegated_actor_id IS NULL)=(delegation_expires_at IS NULL)),
 CHECK(NOT periodic_enabled OR (NOT emergency_stop AND delegated_actor_id IS NOT NULL)),
 CHECK(NOT emergency_stop OR NOT periodic_enabled)
);
CREATE INDEX operation_automation_settings_delegate ON public.operation_automation_settings(org_id,delegated_actor_id) WHERE delegated_actor_id IS NOT NULL;
CREATE INDEX operation_automation_settings_creator ON public.operation_automation_settings(org_id,created_by);
CREATE INDEX operation_automation_settings_actor ON public.operation_automation_settings(org_id,last_actor_id);
CREATE TABLE public.operation_automation_settings_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version>0), actor_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object' AND octet_length(snapshot::text)<=8192),
 UNIQUE(org_id,version),
 FOREIGN KEY(org_id) REFERENCES public.operation_automation_settings(org_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_settings_events_actor ON public.operation_automation_settings_events(org_id,actor_id);
ALTER TABLE public.operation_automation_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_settings_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_settings,public.operation_automation_settings_events FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.require_automation_settings_owner(p_org uuid,p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE AND role='owner')
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role='owner') THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
END $$;
CREATE FUNCTION operation_automation_private.guard_automation_settings() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE moment timestamptz:=clock_timestamp(); is_owner boolean;
BEGIN
 PERFORM operation_automation_private.require_actor(NEW.org_id,NEW.last_actor_id);
 SELECT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=NEW.org_id AND user_id=NEW.last_actor_id AND role='owner')
 AND EXISTS(SELECT 1 FROM public.memberships WHERE org_id=NEW.org_id AND user_id=NEW.last_actor_id AND role='owner') INTO is_owner;
 IF TG_OP='INSERT' THEN
  IF NOT is_owner THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  -- Initialization never grants delegation or enables execution, even for an owner.
  IF NEW.version IS DISTINCT FROM 1 OR NEW.periodic_enabled IS DISTINCT FROM false OR NEW.emergency_stop IS DISTINCT FROM false
   OR NEW.delegated_actor_id IS NOT NULL OR NEW.delegation_expires_at IS NOT NULL OR NEW.created_by IS DISTINCT FROM NEW.last_actor_id THEN
   RAISE EXCEPTION 'invalid_automation_settings_initial_state' USING ERRCODE='22023';
  END IF;
  NEW.created_at:=moment; NEW.updated_at:=moment;
 ELSE
  IF NEW.org_id IS DISTINCT FROM OLD.org_id OR NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
   RAISE EXCEPTION 'immutable_automation_settings_identity' USING ERRCODE='55000';
  END IF;
  IF NEW.version IS DISTINCT FROM OLD.version+1 THEN RAISE EXCEPTION 'automation_settings_version_conflict' USING ERRCODE='PT409'; END IF;
  IF (to_jsonb(NEW)-ARRAY['version','last_actor_id','change_reason','updated_at'])=(to_jsonb(OLD)-ARRAY['version','last_actor_id','change_reason','updated_at']) THEN
   RAISE EXCEPTION 'automation_settings_no_change' USING ERRCODE='PT409';
  END IF;
  IF NOT is_owner THEN
   -- Current administrators may latch emergency stop only, never clear it or configure delegation/limits.
   IF OLD.emergency_stop OR NEW.emergency_stop IS DISTINCT FROM true OR NEW.periodic_enabled IS DISTINCT FROM false
    OR (to_jsonb(NEW)-ARRAY['version','last_actor_id','change_reason','updated_at','emergency_stop','periodic_enabled'])
      IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['version','last_actor_id','change_reason','updated_at','emergency_stop','periodic_enabled']) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
   END IF;
  END IF;
  IF OLD.emergency_stop AND NEW.periodic_enabled THEN RAISE EXCEPTION 'automation_settings_separate_reactivation_required' USING ERRCODE='PT409'; END IF;
  -- Changing execution parameters requires an already disabled policy and remains disabled.
  IF ROW(NEW.delegated_actor_id,NEW.delegation_expires_at,NEW.min_cycle_interval_seconds,NEW.max_cycles_per_hour,NEW.max_candidates_per_cycle,NEW.max_materializations_per_utc_day)
   IS DISTINCT FROM ROW(OLD.delegated_actor_id,OLD.delegation_expires_at,OLD.min_cycle_interval_seconds,OLD.max_cycles_per_hour,OLD.max_candidates_per_cycle,OLD.max_materializations_per_utc_day)
   AND (OLD.periodic_enabled OR NEW.periodic_enabled OR OLD.emergency_stop OR NEW.emergency_stop) THEN
   RAISE EXCEPTION 'automation_settings_disable_before_configure' USING ERRCODE='PT409';
  END IF;
  -- Recheck delegation only when assigning/renewing/enabling. Revocation/expiry never prevents a stop or disable.
  IF NEW.delegated_actor_id IS NOT NULL AND (NEW.periodic_enabled OR
   ROW(NEW.delegated_actor_id,NEW.delegation_expires_at) IS DISTINCT FROM ROW(OLD.delegated_actor_id,OLD.delegation_expires_at)) THEN
   PERFORM operation_automation_private.require_actor(NEW.org_id,NEW.delegated_actor_id);
   IF NEW.delegation_expires_at IS NULL OR NEW.delegation_expires_at<=moment OR NEW.delegation_expires_at>moment+interval '30 days' THEN
    RAISE EXCEPTION 'invalid_automation_delegation_expiry' USING ERRCODE='22023';
   END IF;
  END IF;
  NEW.updated_at:=moment;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.guard_automation_settings_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.operation_automation_settings s WHERE s.org_id=NEW.org_id AND s.version=NEW.version
  AND s.last_actor_id=NEW.actor_id AND s.updated_at=NEW.recorded_at AND to_jsonb(s)=NEW.snapshot) THEN
  RAISE EXCEPTION 'invalid_automation_settings_event' USING ERRCODE='55000';
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.seed_automation_settings_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 INSERT INTO public.operation_automation_settings_events(org_id,version,actor_id,recorded_at,snapshot)
 VALUES(NEW.org_id,NEW.version,NEW.last_actor_id,NEW.updated_at,to_jsonb(NEW));
 RETURN NULL;
END $$;
CREATE TRIGGER operation_automation_settings_guard BEFORE INSERT OR UPDATE ON public.operation_automation_settings FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_automation_settings();
CREATE TRIGGER operation_automation_settings_audit AFTER INSERT OR UPDATE ON public.operation_automation_settings FOR EACH ROW EXECUTE FUNCTION operation_automation_private.seed_automation_settings_event();
CREATE TRIGGER operation_automation_settings_no_delete BEFORE DELETE ON public.operation_automation_settings FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_settings_no_truncate BEFORE TRUNCATE ON public.operation_automation_settings FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_settings_event_guard BEFORE INSERT ON public.operation_automation_settings_events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_automation_settings_event();
CREATE TRIGGER operation_automation_settings_event_frozen BEFORE UPDATE OR DELETE ON public.operation_automation_settings_events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_settings_event_no_truncate BEFORE TRUNCATE ON public.operation_automation_settings_events FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
REVOKE ALL ON FUNCTION operation_automation_private.require_automation_settings_owner(uuid,uuid),operation_automation_private.guard_automation_settings(),
 operation_automation_private.guard_automation_settings_event(),operation_automation_private.seed_automation_settings_event() FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON TABLE public.operation_automation_settings IS '7L-D-A closed policy foundation, no runtime integration. Absent row means periodic disabled. Owner configures while disabled, current admin may latch emergency stop. Clear and enable are separate writes. Version fences future admissions. No cron, delegated RPC or worker enabled.';
COMMENT ON COLUMN public.operation_automation_settings.max_cycles_per_hour IS 'Future runtime: count accepted acquisitions in rolling server 60 minutes under org policy lock; include empty/failed-after-acquisition cycles, not retries/reclaims.';
COMMENT ON COLUMN public.operation_automation_settings.max_materializations_per_utc_day IS 'Future runtime: count confirmed coordinated effects by server recorded_at UTC day under org policy lock. Replay does not consume twice. No report generation budget.';
COMMENT ON COLUMN public.operation_automation_settings.emergency_stop IS 'Latched policy intent. 7L-D-B must atomically enforce with effect; this foundation alone does not stop supervised cycles or cancel existing schedules.';
COMMIT;
