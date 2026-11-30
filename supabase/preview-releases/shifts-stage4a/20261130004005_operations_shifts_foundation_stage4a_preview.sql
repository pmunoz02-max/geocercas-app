-- PROPOSAL ONLY. Preview mujwsfhkocsuuahlrssn. Requires exact user authorization.
-- Closed foundation: no RPC, client access, data migration or automatic attendance.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE SCHEMA operation_shifts_private;
REVOKE ALL ON SCHEMA operation_shifts_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.operation_shift_plans (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 personal_id uuid NOT NULL,
 work_order_id uuid,
 title text NOT NULL,
 time_zone text NOT NULL,
 planned_start timestamptz NOT NULL,
 planned_end timestamptz NOT NULL,
 planned_break_minutes integer NOT NULL DEFAULT 0,
 late_grace_minutes integer NOT NULL DEFAULT 0,
 status text NOT NULL DEFAULT 'draft',
 version bigint NOT NULL DEFAULT 1,
 created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
 updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
 UNIQUE(org_id,id),
 FOREIGN KEY(org_id,personal_id) REFERENCES public.personal(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 FOREIGN KEY(org_id,work_order_id) REFERENCES public.work_orders(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 CHECK(length(btrim(title)) BETWEEN 1 AND 160),
 CHECK(length(time_zone) BETWEEN 1 AND 80 AND time_zone=btrim(time_zone)),
 CHECK(isfinite(planned_start) AND isfinite(planned_end) AND planned_end-planned_start BETWEEN interval '1 minute' AND interval '36 hours'),
 CHECK(planned_break_minutes BETWEEN 0 AND 720 AND planned_break_minutes*interval '1 minute' < planned_end-planned_start),
 CHECK(late_grace_minutes BETWEEN 0 AND 180),
 CHECK(status IN ('draft','published','cancelled')),
 CHECK(version>0),
 CHECK(isfinite(created_at) AND isfinite(updated_at))
);
ALTER TABLE public.operation_shift_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_shift_plans FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX operation_shift_plans_person_start_idx ON public.operation_shift_plans(org_id,personal_id,planned_start,id);
CREATE INDEX operation_shift_plans_order_idx ON public.operation_shift_plans(org_id,work_order_id) WHERE work_order_id IS NOT NULL;
CREATE FUNCTION operation_shifts_private.check_zone() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT (NEW.time_zone='UTC' OR position('/' in NEW.time_zone)>0)
 OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=NEW.time_zone) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid_shift_time_zone';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION operation_shifts_private.check_zone() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER operation_shift_plans_zone_check BEFORE INSERT OR UPDATE ON public.operation_shift_plans
 FOR EACH ROW EXECUTE FUNCTION operation_shifts_private.check_zone();
COMMENT ON TABLE public.operation_shift_plans IS 'Stage4A closed planned schedules; not attendance, worked hours or payroll. No client grants/policies. Publication, audit and overlap controls required in Stage4B before enabling writers.';
COMMIT;
