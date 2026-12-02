-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn. Exact approval required.
-- Closed coordination foundation. No public RPC, scheduler, materialization or dispatch.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_cycles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL, created_by uuid NOT NULL, last_actor_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind='materialize_only'),
 slot_at timestamptz NOT NULL CHECK(isfinite(slot_at)),
 status text NOT NULL CHECK(status IN ('running','completed','stopped')),
 version bigint NOT NULL CHECK(version>0),
 attempt smallint NOT NULL CHECK(attempt BETWEEN 1 AND 3),
 lease_token uuid NOT NULL, lease_until timestamptz NOT NULL CHECK(isfinite(lease_until)),
 deadline_at timestamptz NOT NULL CHECK(isfinite(deadline_at)),
 stop_reason text CHECK(stop_reason IN ('operator_stop','lease_expired')),
 created_at timestamptz NOT NULL CHECK(isfinite(created_at)),
 updated_at timestamptz NOT NULL CHECK(isfinite(updated_at)),
 UNIQUE(org_id,id), UNIQUE(org_id,operation_id), UNIQUE(org_id,slot_at),
 FOREIGN KEY(org_id,created_by) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,last_actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 CHECK(updated_at>=created_at AND lease_until>created_at AND lease_until<=deadline_at),
 CHECK((status='stopped' AND stop_reason IS NOT NULL) OR (status<>'stopped' AND stop_reason IS NULL))
);
-- An expired reservation must be reclaimed or explicitly stopped; it cannot be bypassed.
CREATE UNIQUE INDEX operation_automation_cycles_one_running ON public.operation_automation_cycles(org_id) WHERE status='running';
CREATE INDEX operation_automation_cycles_org_time ON public.operation_automation_cycles(org_id,created_at DESC,id);
CREATE INDEX operation_automation_cycles_creator ON public.operation_automation_cycles(org_id,created_by);
CREATE INDEX operation_automation_cycles_actor ON public.operation_automation_cycles(org_id,last_actor_id);
CREATE TABLE public.operation_automation_cycle_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org_id uuid NOT NULL, cycle_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version>0), actor_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
 UNIQUE(org_id,cycle_id,version),
 FOREIGN KEY(org_id,cycle_id) REFERENCES public.operation_automation_cycles(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_cycle_events_actor ON public.operation_automation_cycle_events(org_id,actor_id);
ALTER TABLE public.operation_automation_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_cycle_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_cycles,public.operation_automation_cycle_events FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.guard_cycle() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE moment timestamptz;
BEGIN
 PERFORM operation_automation_private.require_actor(NEW.org_id,NEW.last_actor_id);
 IF TG_OP='INSERT' THEN
  IF NEW.status IS DISTINCT FROM 'running' OR NEW.version IS DISTINCT FROM 1 OR NEW.attempt IS DISTINCT FROM 1
   OR NEW.created_by IS DISTINCT FROM NEW.last_actor_id OR NEW.stop_reason IS NOT NULL
   OR NEW.kind IS DISTINCT FROM 'materialize_only' THEN
   RAISE EXCEPTION 'invalid_cycle' USING ERRCODE='22023';
  END IF;
  moment:=clock_timestamp();
  NEW.slot_at:=date_trunc('minute',moment); NEW.created_at:=moment; NEW.updated_at:=moment;
  NEW.deadline_at:=moment+interval '10 minutes'; NEW.lease_until:=moment+interval '60 seconds';
  NEW.lease_token:=gen_random_uuid();
 ELSE
  moment:=clock_timestamp();
  IF (to_jsonb(NEW)-ARRAY['status','version','attempt','lease_token','lease_until','stop_reason','updated_at','last_actor_id'])
    IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','version','attempt','lease_token','lease_until','stop_reason','updated_at','last_actor_id']) THEN
   RAISE EXCEPTION 'immutable_cycle' USING ERRCODE='55000';
  END IF;
  IF OLD.status<>'running' OR NEW.version IS DISTINCT FROM OLD.version+1 THEN
   RAISE EXCEPTION 'cycle_version_conflict' USING ERRCODE='PT409';
  END IF;
  IF NEW.status='running' THEN
   -- Takeover requires an expired lease, a fresh fencing token and a remaining attempt.
   PERFORM operation_automation_private.require_actor(OLD.org_id,OLD.created_by);
   IF moment<OLD.lease_until OR moment>=OLD.deadline_at OR OLD.attempt>=3
    OR NEW.attempt IS DISTINCT FROM OLD.attempt+1 OR NEW.lease_token IS NULL
    OR NEW.lease_token=OLD.lease_token OR NEW.stop_reason IS NOT NULL THEN
    RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409';
   END IF;
   NEW.lease_token:=gen_random_uuid();
   NEW.lease_until:=least(moment+interval '60 seconds',OLD.deadline_at);
  ELSIF NEW.status IN ('completed','stopped') THEN
   IF NEW.attempt IS DISTINCT FROM OLD.attempt OR NEW.lease_token IS DISTINCT FROM OLD.lease_token
    OR NEW.lease_until IS DISTINCT FROM OLD.lease_until THEN
    RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409';
   END IF;
   IF NEW.status='completed' THEN
    PERFORM operation_automation_private.require_actor(OLD.org_id,OLD.created_by);
    IF moment>=OLD.lease_until OR moment>=OLD.deadline_at OR NEW.stop_reason IS NOT NULL THEN
     RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409';
    END IF;
   ELSIF (NEW.stop_reason IS DISTINCT FROM 'operator_stop' OR moment>=OLD.lease_until)
     AND (NEW.stop_reason IS DISTINCT FROM 'lease_expired' OR moment<OLD.lease_until) THEN
    RAISE EXCEPTION 'invalid_cycle_stop' USING ERRCODE='PT409';
   END IF;
  ELSE
   RAISE EXCEPTION 'invalid_cycle' USING ERRCODE='22023';
  END IF;
  NEW.updated_at:=moment;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.guard_cycle_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.operation_automation_cycles c WHERE c.org_id=NEW.org_id AND c.id=NEW.cycle_id
  AND c.version=NEW.version AND c.last_actor_id=NEW.actor_id AND c.updated_at=NEW.recorded_at AND to_jsonb(c)=NEW.snapshot) THEN
  RAISE EXCEPTION 'invalid_cycle_event' USING ERRCODE='55000';
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.seed_cycle_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
BEGIN
 INSERT INTO public.operation_automation_cycle_events(org_id,cycle_id,version,actor_id,recorded_at,snapshot)
 VALUES(NEW.org_id,NEW.id,NEW.version,NEW.last_actor_id,NEW.updated_at,to_jsonb(NEW));
 RETURN NULL;
END $$;
CREATE TRIGGER operation_automation_cycle_guard BEFORE INSERT OR UPDATE ON public.operation_automation_cycles FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_cycle();
CREATE TRIGGER operation_automation_cycle_audit AFTER INSERT OR UPDATE ON public.operation_automation_cycles FOR EACH ROW EXECUTE FUNCTION operation_automation_private.seed_cycle_event();
CREATE TRIGGER operation_automation_cycle_no_delete BEFORE DELETE ON public.operation_automation_cycles FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_cycle_no_truncate BEFORE TRUNCATE ON public.operation_automation_cycles FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_cycle_event_guard BEFORE INSERT ON public.operation_automation_cycle_events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_cycle_event();
CREATE TRIGGER operation_automation_cycle_event_frozen BEFORE UPDATE OR DELETE ON public.operation_automation_cycle_events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_cycle_event_no_truncate BEFORE TRUNCATE ON public.operation_automation_cycle_events FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
REVOKE ALL ON FUNCTION operation_automation_private.guard_cycle(),operation_automation_private.guard_cycle_event(),operation_automation_private.seed_cycle_event() FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON TABLE public.operation_automation_cycles IS '7L-A closed coordination only: one unresolved cycle per org, minute slot dedup, server 60s leases, max3 claims/10min, fencing version/token and immutable audit. Completed means coordination closed, not report generation. No RPC, periodic execution or data effects enabled.';
COMMIT;
