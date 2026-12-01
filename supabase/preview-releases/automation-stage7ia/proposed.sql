-- REVIEW ONLY: exclusively Supabase Preview mujwsfhkocsuuahlrssn.
-- Requires exact approval. Foundation only: no public RPC, cron or worker activation.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_schedules (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 scheduled_by uuid NOT NULL,
 last_actor_id uuid NOT NULL,
 template_job_id uuid NOT NULL,
 request_sha256 text NOT NULL CHECK(request_sha256 ~ '^[0-9a-f]{64}$'),
 due_at timestamptz NOT NULL CHECK(isfinite(due_at)),
 expires_at timestamptz NOT NULL CHECK(isfinite(expires_at)),
 status text NOT NULL CHECK(status IN ('pending','cancelled','dispatched','expired')),
 version bigint NOT NULL CHECK(version>0),
 dispatched_job_id uuid,
 created_at timestamptz NOT NULL CHECK(isfinite(created_at)),
 updated_at timestamptz NOT NULL CHECK(isfinite(updated_at)),
 CHECK(expires_at>=due_at+interval '1 minute' AND expires_at<=due_at+interval '1 day'),
 CHECK(updated_at>=created_at),
 CHECK((status='dispatched')=(dispatched_job_id IS NOT NULL)),
 UNIQUE(org_id,id), UNIQUE(org_id,operation_id), UNIQUE(org_id,dispatched_job_id),
 FOREIGN KEY(org_id,scheduled_by) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,last_actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,template_job_id) REFERENCES public.operation_automation_jobs(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,dispatched_job_id) REFERENCES public.operation_automation_jobs(org_id,id) ON DELETE RESTRICT
);
CREATE TABLE public.operation_automation_schedule_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org_id uuid NOT NULL, schedule_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version>0),
 status text NOT NULL CHECK(status IN ('pending','cancelled','dispatched','expired')),
 actor_id uuid NOT NULL, recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 request_sha256 text NOT NULL CHECK(request_sha256 ~ '^[0-9a-f]{64}$'),
 due_at timestamptz NOT NULL CHECK(isfinite(due_at)), expires_at timestamptz NOT NULL CHECK(isfinite(expires_at)),
 dispatched_job_id uuid,
 UNIQUE(org_id,schedule_id,version),
 FOREIGN KEY(org_id,schedule_id) REFERENCES public.operation_automation_schedules(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,dispatched_job_id) REFERENCES public.operation_automation_jobs(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX operation_automation_schedules_due_idx ON public.operation_automation_schedules(org_id,due_at,id) WHERE status='pending';
CREATE INDEX operation_automation_schedules_creator_idx ON public.operation_automation_schedules(org_id,scheduled_by);
CREATE INDEX operation_automation_schedules_actor_idx ON public.operation_automation_schedules(org_id,last_actor_id);
CREATE INDEX operation_automation_schedules_template_idx ON public.operation_automation_schedules(org_id,template_job_id);
CREATE INDEX operation_automation_schedule_events_actor_idx ON public.operation_automation_schedule_events(org_id,actor_id);
CREATE INDEX operation_automation_schedule_events_job_idx ON public.operation_automation_schedule_events(org_id,dispatched_job_id) WHERE dispatched_job_id IS NOT NULL;
ALTER TABLE public.operation_automation_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_schedule_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_schedules,public.operation_automation_schedule_events FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.guard_schedule() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE moment timestamptz; template public.operation_automation_jobs%ROWTYPE; dispatched public.operation_automation_jobs%ROWTYPE;
BEGIN
 PERFORM operation_automation_private.require_actor(NEW.org_id,NEW.last_actor_id);
 IF TG_OP='INSERT' THEN
  -- Only insertions can increase the pending quota; transitions never restore pending.
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.org_id::text||':schedule',71009));
  moment:=clock_timestamp();
  IF NEW.status IS DISTINCT FROM 'pending' OR NEW.version IS DISTINCT FROM 1 OR NEW.last_actor_id IS DISTINCT FROM NEW.scheduled_by OR NEW.dispatched_job_id IS NOT NULL THEN RAISE EXCEPTION 'invalid_schedule' USING ERRCODE='22023'; END IF;
  IF NEW.due_at IS NULL OR NOT isfinite(NEW.due_at) OR NEW.due_at<moment+interval '1 minute' OR NEW.due_at>moment+interval '90 days' THEN RAISE EXCEPTION 'invalid_due_at' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM public.operation_automation_schedules WHERE org_id=NEW.org_id AND status='pending')>=100 THEN RAISE EXCEPTION 'schedule_limit' USING ERRCODE='54000'; END IF;
  SELECT * INTO template FROM public.operation_automation_jobs WHERE org_id=NEW.org_id AND id=NEW.template_job_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'template_not_found' USING ERRCODE='P0002'; END IF;
  IF NOT operation_automation_private.sources_current(NEW.org_id,NEW.template_job_id) THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001'; END IF;
  NEW.request_sha256:=template.request_sha256; NEW.created_at:=moment; NEW.updated_at:=moment;
 ELSE
  moment:=clock_timestamp();
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.org_id IS DISTINCT FROM OLD.org_id OR NEW.operation_id IS DISTINCT FROM OLD.operation_id OR NEW.scheduled_by IS DISTINCT FROM OLD.scheduled_by OR NEW.template_job_id IS DISTINCT FROM OLD.template_job_id OR NEW.request_sha256 IS DISTINCT FROM OLD.request_sha256 OR NEW.due_at IS DISTINCT FROM OLD.due_at OR NEW.expires_at IS DISTINCT FROM OLD.expires_at OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'immutable_schedule' USING ERRCODE='55000'; END IF;
  IF OLD.status<>'pending' THEN RAISE EXCEPTION 'terminal_schedule' USING ERRCODE='PT409'; END IF;
  IF NEW.version IS DISTINCT FROM OLD.version+1 OR NEW.status NOT IN ('cancelled','dispatched','expired') THEN RAISE EXCEPTION 'schedule_version_conflict' USING ERRCODE='PT409'; END IF;
  IF NEW.status='dispatched' THEN
   IF moment<OLD.due_at OR moment>=OLD.expires_at THEN RAISE EXCEPTION 'schedule_not_due' USING ERRCODE='PT409'; END IF;
   PERFORM operation_automation_private.require_actor(OLD.org_id,OLD.scheduled_by);
   IF NOT operation_automation_private.sources_current(OLD.org_id,OLD.template_job_id) THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001'; END IF;
   SELECT * INTO template FROM public.operation_automation_jobs WHERE org_id=OLD.org_id AND id=OLD.template_job_id;
   SELECT * INTO dispatched FROM public.operation_automation_jobs WHERE org_id=OLD.org_id AND id=NEW.dispatched_job_id;
   IF NOT FOUND OR dispatched.operation_id<>OLD.id OR dispatched.requested_by<>OLD.scheduled_by OR dispatched.request_sha256<>OLD.request_sha256 OR dispatched.request<>template.request THEN RAISE EXCEPTION 'invalid_dispatched_job' USING ERRCODE='22023'; END IF;
  ELSIF NEW.status='expired' AND moment<OLD.expires_at THEN RAISE EXCEPTION 'schedule_not_expired' USING ERRCODE='PT409';
  END IF;
  NEW.updated_at:=moment;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.guard_schedule_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.operation_automation_schedules s WHERE s.org_id=NEW.org_id AND s.id=NEW.schedule_id AND s.version=NEW.version AND s.status=NEW.status AND s.last_actor_id=NEW.actor_id AND s.updated_at=NEW.recorded_at AND s.request_sha256=NEW.request_sha256 AND s.due_at=NEW.due_at AND s.expires_at=NEW.expires_at AND s.dispatched_job_id IS NOT DISTINCT FROM NEW.dispatched_job_id) THEN RAISE EXCEPTION 'invalid_schedule_event' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.seed_schedule_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 INSERT INTO public.operation_automation_schedule_events(org_id,schedule_id,version,status,actor_id,recorded_at,request_sha256,due_at,expires_at,dispatched_job_id)
 VALUES(NEW.org_id,NEW.id,NEW.version,NEW.status,NEW.last_actor_id,NEW.updated_at,NEW.request_sha256,NEW.due_at,NEW.expires_at,NEW.dispatched_job_id);
 RETURN NULL;
END $$;
CREATE TRIGGER operation_automation_schedule_guard BEFORE INSERT OR UPDATE ON public.operation_automation_schedules FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_schedule();
CREATE TRIGGER operation_automation_schedule_audit AFTER INSERT OR UPDATE ON public.operation_automation_schedules FOR EACH ROW EXECUTE FUNCTION operation_automation_private.seed_schedule_event();
CREATE TRIGGER operation_automation_schedule_no_delete BEFORE DELETE ON public.operation_automation_schedules FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER operation_automation_schedule_event_guard BEFORE INSERT ON public.operation_automation_schedule_events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_schedule_event();
CREATE TRIGGER operation_automation_schedule_event_frozen BEFORE UPDATE OR DELETE ON public.operation_automation_schedule_events FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
REVOKE ALL ON FUNCTION operation_automation_private.guard_schedule(),operation_automation_private.guard_schedule_event(),operation_automation_private.seed_schedule_event() FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON TABLE public.operation_automation_schedules IS 'Preview7I-A: closed one-shot schedule foundation; immutable versioned request template; no active scheduler or public API.';
COMMIT;
