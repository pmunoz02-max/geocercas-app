-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Closed recurrence definitions. No RPC, occurrences, cron, job or delivery activation.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_recurrences (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL, created_by uuid NOT NULL, last_actor_id uuid NOT NULL,
 template_job_id uuid NOT NULL, request_sha256 text NOT NULL CHECK(request_sha256 ~ '^[0-9a-f]{64}$'),
 cadence text NOT NULL CHECK(cadence IN ('daily','weekly')),
 iso_weekday smallint CHECK(iso_weekday BETWEEN 1 AND 7),
 time_zone text NOT NULL CHECK(length(time_zone) BETWEEN 1 AND 100),
 local_time time(0) NOT NULL CHECK(local_time < time '24:00'),
 starts_on date NOT NULL CHECK(isfinite(starts_on)), ends_on date NOT NULL CHECK(isfinite(ends_on)),
 window_minutes integer NOT NULL CHECK(window_minutes BETWEEN 1 AND 1440),
 dst_policy text NOT NULL CHECK(dst_policy='skip_gap_once_earlier'),
 missed_policy text NOT NULL CHECK(missed_policy='skip'),
 status text NOT NULL CHECK(status IN ('paused','active','retired')),
 version bigint NOT NULL CHECK(version>0),
 created_at timestamptz NOT NULL CHECK(isfinite(created_at)), updated_at timestamptz NOT NULL CHECK(isfinite(updated_at)),
 CHECK((cadence='daily' AND iso_weekday IS NULL) OR (cadence='weekly' AND iso_weekday IS NOT NULL)),
 CHECK(ends_on>=starts_on AND ends_on<=starts_on+366), CHECK(updated_at>=created_at),
 UNIQUE(org_id,id), UNIQUE(org_id,operation_id),
 FOREIGN KEY(org_id,created_by) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,last_actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,template_job_id) REFERENCES public.operation_automation_jobs(org_id,id) ON DELETE RESTRICT
);
CREATE TABLE public.operation_automation_recurrence_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org_id uuid NOT NULL, recurrence_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version>0), actor_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)), snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
 UNIQUE(org_id,recurrence_id,version),
 FOREIGN KEY(org_id,recurrence_id) REFERENCES public.operation_automation_recurrences(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_recurrences_active_idx ON public.operation_automation_recurrences(org_id,ends_on,id) WHERE status='active';
CREATE INDEX operation_automation_recurrences_creator_idx ON public.operation_automation_recurrences(org_id,created_by);
CREATE INDEX operation_automation_recurrences_actor_idx ON public.operation_automation_recurrences(org_id,last_actor_id);
CREATE INDEX operation_automation_recurrences_template_idx ON public.operation_automation_recurrences(org_id,template_job_id);
CREATE INDEX operation_automation_recurrence_events_actor_idx ON public.operation_automation_recurrence_events(org_id,actor_id);
ALTER TABLE public.operation_automation_recurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_recurrence_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_recurrences,public.operation_automation_recurrence_events FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.guard_recurrence() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE moment timestamptz; template public.operation_automation_jobs%ROWTYPE;
BEGIN
 PERFORM operation_automation_private.require_actor(NEW.org_id,NEW.last_actor_id);
 IF TG_OP='INSERT' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.org_id::text||':recurrence',71010));
  moment:=clock_timestamp();
  IF NEW.status IS DISTINCT FROM 'paused' OR NEW.version IS DISTINCT FROM 1 OR NEW.last_actor_id IS DISTINCT FROM NEW.created_by THEN RAISE EXCEPTION 'invalid_recurrence' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=NEW.time_zone AND (name='UTC' OR name LIKE '%/%') AND name NOT LIKE 'posix/%' AND name NOT LIKE 'right/%') THEN RAISE EXCEPTION 'invalid_time_zone' USING ERRCODE='22023'; END IF;
  IF NEW.starts_on IS NULL OR NOT isfinite(NEW.starts_on) OR NEW.starts_on<(moment AT TIME ZONE NEW.time_zone)::date OR NEW.starts_on>(moment AT TIME ZONE NEW.time_zone)::date+90 THEN RAISE EXCEPTION 'invalid_start_date' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM public.operation_automation_recurrences WHERE org_id=NEW.org_id AND status<>'retired')>=25 THEN RAISE EXCEPTION 'recurrence_limit' USING ERRCODE='54000'; END IF;
  SELECT * INTO template FROM public.operation_automation_jobs WHERE org_id=NEW.org_id AND id=NEW.template_job_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'template_not_found' USING ERRCODE='P0002'; END IF;
  IF NOT operation_automation_private.sources_current(NEW.org_id,NEW.template_job_id) THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001'; END IF;
  NEW.request_sha256:=template.request_sha256; NEW.created_at:=moment; NEW.updated_at:=moment;
 ELSE
  moment:=clock_timestamp();
  IF (to_jsonb(NEW)-ARRAY['status','version','last_actor_id','updated_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','version','last_actor_id','updated_at']) THEN RAISE EXCEPTION 'immutable_recurrence' USING ERRCODE='55000'; END IF;
  IF OLD.status='retired' OR NEW.version IS DISTINCT FROM OLD.version+1 OR NEW.status IS NULL OR NEW.status=OLD.status OR NEW.status NOT IN ('paused','active','retired') THEN RAISE EXCEPTION 'recurrence_version_conflict' USING ERRCODE='PT409'; END IF;
  IF NEW.status='active' THEN
   IF OLD.ends_on<(moment AT TIME ZONE OLD.time_zone)::date THEN RAISE EXCEPTION 'recurrence_expired' USING ERRCODE='PT409'; END IF;
   PERFORM operation_automation_private.require_actor(OLD.org_id,OLD.created_by);
   IF NOT operation_automation_private.sources_current(OLD.org_id,OLD.template_job_id) THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001'; END IF;
  END IF;
  NEW.updated_at:=moment;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.guard_recurrence_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.operation_automation_recurrences r WHERE r.org_id=NEW.org_id AND r.id=NEW.recurrence_id AND r.version=NEW.version AND r.last_actor_id=NEW.actor_id AND r.updated_at=NEW.recorded_at AND to_jsonb(r)=NEW.snapshot) THEN RAISE EXCEPTION 'invalid_recurrence_event' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.seed_recurrence_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
BEGIN
 INSERT INTO public.operation_automation_recurrence_events(org_id,recurrence_id,version,actor_id,recorded_at,snapshot)
 VALUES(NEW.org_id,NEW.id,NEW.version,NEW.last_actor_id,NEW.updated_at,to_jsonb(NEW));
 RETURN NULL;
END $$;
CREATE TRIGGER operation_automation_recurrence_guard BEFORE INSERT OR UPDATE ON public.operation_automation_recurrences FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_recurrence();
CREATE TRIGGER operation_automation_recurrence_audit AFTER INSERT OR UPDATE ON public.operation_automation_recurrences FOR EACH ROW EXECUTE FUNCTION operation_automation_private.seed_recurrence_event();
CREATE TRIGGER operation_automation_recurrence_no_delete BEFORE DELETE ON public.operation_automation_recurrences FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_recurrence_no_truncate BEFORE TRUNCATE ON public.operation_automation_recurrences FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_recurrence_event_guard BEFORE INSERT ON public.operation_automation_recurrence_events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_recurrence_event();
CREATE TRIGGER operation_automation_recurrence_event_frozen BEFORE UPDATE OR DELETE ON public.operation_automation_recurrence_events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_recurrence_event_no_truncate BEFORE TRUNCATE ON public.operation_automation_recurrence_events FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
REVOKE ALL ON FUNCTION operation_automation_private.guard_recurrence(),operation_automation_private.guard_recurrence_event(),operation_automation_private.seed_recurrence_event() FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON TABLE public.operation_automation_recurrences IS 'Preview7J-A closed definitions only. Daily/weekly local wall time, gap skipped and repeated time once at earlier instant; missed slots skipped. Policy stored only; no resolver/occurrence/cron/dispatch enabled. Template and dates immutable; new rules start paused.';
COMMIT;
