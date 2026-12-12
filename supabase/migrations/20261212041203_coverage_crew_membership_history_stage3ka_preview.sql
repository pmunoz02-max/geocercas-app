-- REVIEW ONLY. Closed foundation, exclusively Preview mujwsfhkocsuuahlrssn.
-- No baseline, source hooks, reader/writer RPC, grants, activation or GPS reclassification.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE SCHEMA operation_crew_history_private;
REVOKE ALL ON SCHEMA operation_crew_history_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.operation_crew_membership_versions (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 membership_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version BETWEEN 1 AND 999999999999999),
 previous_version_id uuid,
 event_kind text NOT NULL CHECK(event_kind IN ('observed','deleted')),
 crew_id uuid NOT NULL,
 personal_id uuid NOT NULL,
 personal_user_id uuid,
 crew_name text CHECK(crew_name IS NULL OR length(crew_name)<=1000),
 crew_active boolean,
 crew_source_version bigint CHECK(crew_source_version IS NULL OR crew_source_version>0),
 joined_at timestamptz NOT NULL CHECK(isfinite(joined_at)),
 left_at timestamptz CHECK(left_at IS NULL OR isfinite(left_at)),
 source_created_by uuid,
 actor_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000 AND reason=btrim(reason)),
 observed_at timestamptz NOT NULL CHECK(isfinite(observed_at)),
 content_sha256 text NOT NULL CHECK(content_sha256 ~ '^[0-9a-f]{64}$'),
 CHECK(left_at IS NULL OR left_at>=joined_at),
 UNIQUE(org_id,id),UNIQUE(org_id,membership_id,id),UNIQUE(org_id,membership_id,version),
 FOREIGN KEY(org_id,membership_id,previous_version_id)
 REFERENCES public.operation_crew_membership_versions(org_id,membership_id,id) ON DELETE RESTRICT,
 CHECK((version=1 AND previous_version_id IS NULL AND event_kind='observed') OR (version>1 AND previous_version_id IS NOT NULL))
);
ALTER TABLE public.operation_crew_membership_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_crew_membership_versions FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX operation_crew_membership_versions_observed_idx ON public.operation_crew_membership_versions(org_id,membership_id,observed_at,id);
CREATE INDEX operation_crew_membership_versions_user_idx ON public.operation_crew_membership_versions(org_id,personal_user_id,observed_at,id);
CREATE INDEX operation_crew_membership_versions_crew_idx ON public.operation_crew_membership_versions(org_id,crew_id,observed_at,id);
CREATE FUNCTION operation_crew_history_private.prepare_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO, YMD' AS $$
DECLARE prior public.operation_crew_membership_versions%ROWTYPE;
BEGIN
 IF TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME<>'operation_crew_membership_versions' OR TG_OP<>'INSERT' THEN
  RAISE EXCEPTION 'invalid_crew_history_trigger' USING ERRCODE='55000';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=NEW.org_id AND active IS DISTINCT FROM false AND NOT suspended) THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF NEW.actor_id IS NOT NULL THEN
  PERFORM 1 FROM public.org_members WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND is_active AND role IN ('owner','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
  PERFORM 1 FROM public.memberships WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND revoked_at IS NULL AND role::text IN ('owner','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('crew-membership-version:'||NEW.org_id::text||':'||NEW.membership_id::text,0));
 SELECT * INTO prior FROM public.operation_crew_membership_versions WHERE org_id=NEW.org_id AND membership_id=NEW.membership_id ORDER BY version DESC LIMIT 1;
 NEW.version:=coalesce(prior.version,0)+1;NEW.previous_version_id:=prior.id;
 NEW.observed_at:=pg_catalog.clock_timestamp();NEW.reason:=btrim(NEW.reason);
 IF prior.id IS NOT NULL AND NEW.observed_at<=prior.observed_at THEN
  RAISE EXCEPTION 'crew_history_clock_conflict' USING ERRCODE='PT409';END IF;
 NEW.content_sha256:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(jsonb_build_object(
  'event_kind',NEW.event_kind,'crew_id',NEW.crew_id,'personal_id',NEW.personal_id,'personal_user_id',NEW.personal_user_id,
  'crew_name',NEW.crew_name,'crew_active',NEW.crew_active,'crew_source_version',NEW.crew_source_version,
  'joined_at',NEW.joined_at,'left_at',NEW.left_at,'source_created_by',NEW.source_created_by
 )::text,'UTF8')),'hex');
 IF prior.id IS NOT NULL AND NEW.content_sha256=prior.content_sha256 THEN
  RAISE EXCEPTION 'unchanged_crew_membership_version' USING ERRCODE='PT409';END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_crew_history_private.immutable_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'crew_membership_version_immutable' USING ERRCODE='55000';END $$;
REVOKE ALL ON FUNCTION operation_crew_history_private.prepare_version(),operation_crew_history_private.immutable_version() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER operation_crew_membership_version_prepare BEFORE INSERT ON public.operation_crew_membership_versions FOR EACH ROW EXECUTE FUNCTION operation_crew_history_private.prepare_version();
CREATE TRIGGER operation_crew_membership_version_no_change BEFORE UPDATE OR DELETE ON public.operation_crew_membership_versions FOR EACH ROW EXECUTE FUNCTION operation_crew_history_private.immutable_version();
CREATE TRIGGER operation_crew_membership_version_no_truncate BEFORE TRUNCATE ON public.operation_crew_membership_versions FOR EACH STATEMENT EXECUTE FUNCTION operation_crew_history_private.immutable_version();
COMMENT ON TABLE public.operation_crew_membership_versions IS 'Closed server-observed membership snapshots. First observation does not reconstruct earlier membership or user mapping. Crew/person references retained without live source FKs; null mapping/name/state remain unknown. No source hooks, baseline, reader, activation, work certification or GPS attribution in 3K-A. Multiple memberships are retained, not reduced to a winner.';
COMMIT;
