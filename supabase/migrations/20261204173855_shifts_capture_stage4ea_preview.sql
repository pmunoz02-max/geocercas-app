-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. No writer or automatic attendance.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE TABLE public.operation_shift_captures (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 shift_plan_id uuid NOT NULL,
 personal_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 payload_sha256 text NOT NULL CHECK(payload_sha256 ~ '^[0-9a-f]{64}$'),
 capture_kind text NOT NULL CHECK(capture_kind IN ('check_in','check_out')),
 declared_at timestamptz NOT NULL CHECK(isfinite(declared_at)),
 received_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp() CHECK(isfinite(received_at)),
 plan_version bigint NOT NULL CHECK(plan_version>0),
 plan_time_zone text NOT NULL,
 planned_start timestamptz NOT NULL,
 planned_end timestamptz NOT NULL,
 location_status text NOT NULL CHECK(location_status IN ('reported','unavailable')),
 latitude numeric,
 longitude numeric,
 accuracy_m numeric,
 UNIQUE(org_id,id),
 UNIQUE(org_id,actor_id,operation_id),
 FOREIGN KEY(org_id,shift_plan_id) REFERENCES public.operation_shift_plans(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 FOREIGN KEY(org_id,personal_id) REFERENCES public.personal(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 CHECK((location_status='unavailable' AND latitude IS NULL AND longitude IS NULL AND accuracy_m IS NULL)
 OR (location_status='reported' AND latitude IS NOT NULL AND longitude IS NOT NULL AND accuracy_m IS NOT NULL
 AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180 AND accuracy_m BETWEEN 0 AND 100000))
);
ALTER TABLE public.operation_shift_captures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_shift_captures FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX operation_shift_captures_plan_idx ON public.operation_shift_captures(org_id,shift_plan_id,declared_at,id);
CREATE INDEX operation_shift_captures_received_idx ON public.operation_shift_captures(org_id,received_at,id);
CREATE FUNCTION operation_shifts_private.capture_snapshot() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE p public.operation_shift_plans%ROWTYPE;
BEGIN
 SELECT * INTO p FROM public.operation_shift_plans WHERE org_id=NEW.org_id AND id=NEW.shift_plan_id FOR SHARE;
 IF NOT FOUND OR p.status<>'published' OR p.personal_id<>NEW.personal_id THEN
  RAISE EXCEPTION 'invalid_capture_plan' USING ERRCODE='22023';
 END IF;
 NEW.plan_version:=p.version;
 NEW.plan_time_zone:=p.time_zone;
 NEW.planned_start:=p.planned_start;
 NEW.planned_end:=p.planned_end;
 NEW.received_at:=pg_catalog.clock_timestamp();
 RETURN NEW;
END $$;
CREATE FUNCTION operation_shifts_private.capture_immutable() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 RAISE EXCEPTION 'shift_capture_immutable' USING ERRCODE='55000';
END $$;
REVOKE ALL ON FUNCTION operation_shifts_private.capture_snapshot() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION operation_shifts_private.capture_immutable() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER operation_shift_capture_snapshot BEFORE INSERT ON public.operation_shift_captures
 FOR EACH ROW EXECUTE FUNCTION operation_shifts_private.capture_snapshot();
CREATE TRIGGER operation_shift_capture_no_change BEFORE UPDATE OR DELETE ON public.operation_shift_captures
 FOR EACH ROW EXECUTE FUNCTION operation_shifts_private.capture_immutable();
CREATE TRIGGER operation_shift_capture_no_truncate BEFORE TRUNCATE ON public.operation_shift_captures
 FOR EACH STATEMENT EXECUTE FUNCTION operation_shifts_private.capture_immutable();
COMMIT;
