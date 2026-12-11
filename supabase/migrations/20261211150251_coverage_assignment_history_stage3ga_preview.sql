-- REVIEW ONLY: closed foundation, exclusively Preview mujwsfhkocsuuahlrssn.
-- No live source hooks, baseline, reader RPC, grants or GPS attribution changes.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE SCHEMA operation_assignment_history_private;
REVOKE ALL ON SCHEMA operation_assignment_history_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.operation_assignment_versions (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 assignment_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version BETWEEN 1 AND 999999999999999),
 previous_version_id uuid,
 event_kind text NOT NULL CHECK(event_kind IN ('observed','deleted')),
 personal_id uuid,
 personal_user_id uuid,
 user_id uuid,
 org_people_id uuid,
 activity_id uuid,
 activity_name text CHECK(activity_name IS NULL OR length(activity_name)<=1000),
 activity_active boolean,
 geofence_id uuid,
 geocerca_id uuid,
 start_date date CHECK(start_date IS NULL OR isfinite(start_date)),
 end_date date CHECK(end_date IS NULL OR isfinite(end_date)),
 source_period daterange,
 start_time timestamptz CHECK(start_time IS NULL OR isfinite(start_time)),
 end_time timestamptz CHECK(end_time IS NULL OR isfinite(end_time)),
 source_estado text CHECK(source_estado IS NULL OR length(source_estado)<=1000),
 source_status text CHECK(source_status IS NULL OR length(source_status)<=1000),
 is_deleted boolean,
 deleted_at timestamptz CHECK(deleted_at IS NULL OR isfinite(deleted_at)),
 actor_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000 AND reason=btrim(reason)),
 observed_at timestamptz NOT NULL CHECK(isfinite(observed_at)),
 content_sha256 text NOT NULL CHECK(content_sha256 ~ '^[0-9a-f]{64}$'),
 UNIQUE(org_id,id),
 UNIQUE(org_id,assignment_id,id),
 UNIQUE(org_id,assignment_id,version),
 FOREIGN KEY(org_id,assignment_id,previous_version_id)
  REFERENCES public.operation_assignment_versions(org_id,assignment_id,id) ON DELETE RESTRICT,
 CHECK((version=1 AND previous_version_id IS NULL AND event_kind='observed') OR (version>1 AND previous_version_id IS NOT NULL))
);
ALTER TABLE public.operation_assignment_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_assignment_versions FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX operation_assignment_versions_observed_idx ON public.operation_assignment_versions(org_id,assignment_id,observed_at,id);

CREATE FUNCTION operation_assignment_history_private.prepare_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET TimeZone='UTC' SET DateStyle='ISO, YMD' AS $$
DECLARE prior public.operation_assignment_versions%ROWTYPE;
BEGIN
 IF TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME<>'operation_assignment_versions' OR TG_OP<>'INSERT' THEN
  RAISE EXCEPTION 'invalid_assignment_history_trigger' USING ERRCODE='55000';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=NEW.org_id AND active IS DISTINCT FROM false AND NOT suspended) THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 IF NEW.actor_id IS NOT NULL THEN
  PERFORM 1 FROM public.org_members WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND is_active AND role IN ('owner','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
  PERFORM 1 FROM public.memberships WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND revoked_at IS NULL AND role::text IN ('owner','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('assignment-version:'||NEW.org_id::text||':'||NEW.assignment_id::text,0));
 SELECT * INTO prior FROM public.operation_assignment_versions WHERE org_id=NEW.org_id AND assignment_id=NEW.assignment_id ORDER BY version DESC LIMIT 1;
 NEW.version:=coalesce(prior.version,0)+1;
 NEW.previous_version_id:=prior.id;
 NEW.observed_at:=pg_catalog.clock_timestamp();
 NEW.reason:=btrim(NEW.reason);
 IF prior.id IS NOT NULL AND NEW.observed_at<=prior.observed_at THEN
  RAISE EXCEPTION 'assignment_history_clock_conflict' USING ERRCODE='PT409';
 END IF;
 NEW.content_sha256:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(jsonb_build_object(
  'event_kind',NEW.event_kind,'personal_id',NEW.personal_id,'personal_user_id',NEW.personal_user_id,'user_id',NEW.user_id,'org_people_id',NEW.org_people_id,
  'activity_id',NEW.activity_id,'activity_name',NEW.activity_name,'activity_active',NEW.activity_active,
  'geofence_id',NEW.geofence_id,'geocerca_id',NEW.geocerca_id,'start_date',NEW.start_date,'end_date',NEW.end_date,
  'source_period',NEW.source_period,'start_time',NEW.start_time,'end_time',NEW.end_time,
  'source_estado',NEW.source_estado,'source_status',NEW.source_status,'is_deleted',NEW.is_deleted,'deleted_at',NEW.deleted_at
 )::text,'UTF8')),'hex');
 IF prior.id IS NOT NULL AND prior.content_sha256=NEW.content_sha256 THEN
  RAISE EXCEPTION 'unchanged_assignment_version' USING ERRCODE='PT409';
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_assignment_history_private.immutable_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'assignment_version_immutable' USING ERRCODE='55000';END $$;
REVOKE ALL ON FUNCTION operation_assignment_history_private.prepare_version(),operation_assignment_history_private.immutable_version() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER operation_assignment_version_prepare BEFORE INSERT ON public.operation_assignment_versions FOR EACH ROW EXECUTE FUNCTION operation_assignment_history_private.prepare_version();
CREATE TRIGGER operation_assignment_version_no_change BEFORE UPDATE OR DELETE ON public.operation_assignment_versions FOR EACH ROW EXECUTE FUNCTION operation_assignment_history_private.immutable_version();
CREATE TRIGGER operation_assignment_version_no_truncate BEFORE TRUNCATE ON public.operation_assignment_versions FOR EACH STATEMENT EXECUTE FUNCTION operation_assignment_history_private.immutable_version();
COMMENT ON TABLE public.operation_assignment_versions IS 'Closed server-observed assignment snapshots. No live hooks or baseline in 3G-A. First observation does not reconstruct the past, commit order or performed work. References retained as values without live source FKs; nullable values remain unknown. No crew attribution.';
COMMIT;
