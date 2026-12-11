-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn. No GPS reader/map changes.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.geofences IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.geofences)>10000 THEN RAISE EXCEPTION 'geofence_reference_baseline_limit';END IF;
END $$;
CREATE SCHEMA operation_geofence_reference_private;
REVOKE ALL ON SCHEMA operation_geofence_reference_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.operation_geofence_reference_versions(
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 geofence_id uuid NOT NULL,
 source_geocerca_id uuid,
 source_created_at timestamptz CHECK(source_created_at IS NULL OR isfinite(source_created_at)),
 event_kind text NOT NULL CHECK(event_kind IN ('observed','deleted')),
 version bigint NOT NULL CHECK(version BETWEEN 1 AND 999999999999999),
 previous_version_id uuid,
 actor_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000 AND reason=btrim(reason)),
 observed_at timestamptz NOT NULL CHECK(isfinite(observed_at)),
 content_sha256 text NOT NULL CHECK(content_sha256 ~ '^[a-f0-9]{64}$'),
 UNIQUE(org_id,id),UNIQUE(org_id,geofence_id,id),UNIQUE(org_id,geofence_id,version),
 FOREIGN KEY(org_id,geofence_id,previous_version_id) REFERENCES public.operation_geofence_reference_versions(org_id,geofence_id,id) ON DELETE RESTRICT,
 CHECK((version=1 AND previous_version_id IS NULL AND event_kind='observed') OR (version>1 AND previous_version_id IS NOT NULL))
);
CREATE INDEX operation_geofence_reference_observed_idx ON public.operation_geofence_reference_versions(org_id,geofence_id,observed_at,id);
CREATE INDEX operation_geofence_reference_source_idx ON public.operation_geofence_reference_versions(org_id,source_geocerca_id,observed_at,id);
ALTER TABLE public.operation_geofence_reference_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_geofence_reference_versions FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE operation_geofence_reference_private.activation(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 activated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
 baseline_count bigint NOT NULL CHECK(baseline_count>=0),
 stopped_at timestamptz CHECK(stopped_at IS NULL OR stopped_at>=activated_at)
);
ALTER TABLE operation_geofence_reference_private.activation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON operation_geofence_reference_private.activation FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_geofence_reference_private.prepare_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET TimeZone='UTC' SET DateStyle='ISO, YMD' AS $$
DECLARE prior public.operation_geofence_reference_versions%ROWTYPE;
BEGIN
 IF TG_RELID<>'public.operation_geofence_reference_versions'::regclass OR TG_OP<>'INSERT' THEN RAISE EXCEPTION 'invalid_reference_history_trigger' USING ERRCODE='42501';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=NEW.org_id AND active IS DISTINCT FROM false AND NOT suspended) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF NEW.actor_id IS NOT NULL THEN
  PERFORM 1 FROM public.org_members WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND is_active AND role IN ('owner','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
  PERFORM 1 FROM public.memberships WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND revoked_at IS NULL AND role::text IN ('owner','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 END IF;
 -- Retain the old UUID on deletion even if its source row is already gone.
 IF NEW.event_kind='observed' AND NEW.source_geocerca_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.geocercas WHERE id=NEW.source_geocerca_id AND org_id=NEW.org_id) THEN RAISE EXCEPTION 'geofence_source_reference_invalid' USING ERRCODE='22023';END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('geofence-reference:'||NEW.org_id::text||':'||NEW.geofence_id::text,0));
 SELECT * INTO prior FROM public.operation_geofence_reference_versions WHERE org_id=NEW.org_id AND geofence_id=NEW.geofence_id ORDER BY version DESC LIMIT 1;
 NEW.version:=coalesce(prior.version,0)+1;NEW.previous_version_id:=prior.id;NEW.observed_at:=pg_catalog.clock_timestamp();NEW.reason:=btrim(NEW.reason);
 IF prior.id IS NOT NULL AND NEW.observed_at<=prior.observed_at THEN RAISE EXCEPTION 'reference_history_clock_conflict' USING ERRCODE='PT409';END IF;
 NEW.content_sha256:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(jsonb_build_object('event_kind',NEW.event_kind,'source_geocerca_id',NEW.source_geocerca_id,'source_created_at',NEW.source_created_at)::text,'UTF8')),'hex');
 IF prior.id IS NOT NULL AND NEW.content_sha256=prior.content_sha256 THEN RAISE EXCEPTION 'unchanged_reference_version' USING ERRCODE='PT409';END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_geofence_reference_private.immutable_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'geofence_reference_immutable' USING ERRCODE='55000';END $$;
CREATE TRIGGER operation_geofence_reference_prepare BEFORE INSERT ON public.operation_geofence_reference_versions FOR EACH ROW EXECUTE FUNCTION operation_geofence_reference_private.prepare_version();
CREATE TRIGGER operation_geofence_reference_no_change BEFORE UPDATE OR DELETE ON public.operation_geofence_reference_versions FOR EACH ROW EXECUTE FUNCTION operation_geofence_reference_private.immutable_version();
CREATE TRIGGER operation_geofence_reference_no_truncate BEFORE TRUNCATE ON public.operation_geofence_reference_versions FOR EACH STATEMENT EXECUTE FUNCTION operation_geofence_reference_private.immutable_version();

CREATE FUNCTION operation_geofence_reference_private.actor() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE r text:=auth.jwt()->>'role';u uuid;
BEGIN
 IF r='authenticated' THEN u:=auth.uid();IF u IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;RETURN u;
 ELSIF r='service_role' THEN RETURN NULL;
 ELSIF r IS NULL AND session_user IN ('postgres','supabase_admin') AND coalesce(pg_catalog.current_setting('role',true),'none') IN ('none','postgres','supabase_admin') THEN RETURN NULL;
 ELSE RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
END $$;
CREATE FUNCTION operation_geofence_reference_private.capture_reference() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='2s' AS $$
DECLARE prior public.operation_geofence_reference_versions%ROWTYPE;g public.geofences%ROWTYPE;kind text;
BEGIN
 IF TG_RELID<>'public.geofences'::regclass OR TG_TABLE_SCHEMA<>'public' THEN RAISE EXCEPTION 'invalid_reference_history_trigger' USING ERRCODE='42501';END IF;
 IF TG_OP='TRUNCATE' THEN RAISE EXCEPTION 'reference_history_requires_row_deletions' USING ERRCODE='55000';END IF;
 IF TG_WHEN<>'AFTER' OR TG_LEVEL<>'ROW' THEN RAISE EXCEPTION 'invalid_reference_history_trigger' USING ERRCODE='42501';END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.org_id IS DISTINCT FROM OLD.org_id THEN RAISE EXCEPTION 'geofence_reference_identity_immutable' USING ERRCODE='22023';END IF;
  IF NEW.source_geocerca_id IS NOT DISTINCT FROM OLD.source_geocerca_id AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at THEN RETURN NULL;END IF;
 END IF;
 IF pg_catalog.current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'reference_history_requires_read_committed' USING ERRCODE='PT409';END IF;
 IF NOT EXISTS(SELECT 1 FROM operation_geofence_reference_private.activation WHERE singleton AND stopped_at IS NULL) THEN RAISE EXCEPTION 'reference_history_inactive' USING ERRCODE='55000';END IF;
 IF TG_OP IN ('UPDATE','DELETE') THEN
  SELECT * INTO prior FROM public.operation_geofence_reference_versions WHERE org_id=OLD.org_id AND geofence_id=OLD.id ORDER BY version DESC LIMIT 1;
  IF prior.id IS NULL OR prior.event_kind<>'observed' OR prior.source_geocerca_id IS DISTINCT FROM OLD.source_geocerca_id OR prior.source_created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'reference_history_source_conflict' USING ERRCODE='PT409';END IF;
 ELSE
  SELECT * INTO prior FROM public.operation_geofence_reference_versions WHERE org_id=NEW.org_id AND geofence_id=NEW.id ORDER BY version DESC LIMIT 1;
  IF prior.id IS NOT NULL AND prior.event_kind<>'deleted' THEN RAISE EXCEPTION 'reference_history_source_conflict' USING ERRCODE='PT409';END IF;
 END IF;
 IF TG_OP='DELETE' THEN g:=OLD;kind:='deleted';ELSE g:=NEW;kind:='observed';END IF;
 INSERT INTO public.operation_geofence_reference_versions(org_id,geofence_id,source_geocerca_id,source_created_at,event_kind,actor_id,reason)
 VALUES(g.org_id,g.id,g.source_geocerca_id,g.created_at,kind,operation_geofence_reference_private.actor(),'3H-A source '||TG_OP);
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION operation_geofence_reference_private.prepare_version(),operation_geofence_reference_private.immutable_version(),operation_geofence_reference_private.actor(),operation_geofence_reference_private.capture_reference() FROM PUBLIC,anon,authenticated,service_role;

INSERT INTO operation_geofence_reference_private.activation(singleton,baseline_count) SELECT true,count(*) FROM public.geofences;
INSERT INTO public.operation_geofence_reference_versions(org_id,geofence_id,source_geocerca_id,source_created_at,event_kind,reason)
SELECT org_id,id,source_geocerca_id,created_at,'observed','3H-A baseline observed; earlier source reference unknown' FROM public.geofences ORDER BY org_id,id;
CREATE TRIGGER zz_operation_geofence_reference_capture AFTER INSERT OR UPDATE OR DELETE ON public.geofences FOR EACH ROW EXECUTE FUNCTION operation_geofence_reference_private.capture_reference();
CREATE TRIGGER operation_geofence_reference_source_no_truncate BEFORE TRUNCATE ON public.geofences FOR EACH STATEMENT EXECUTE FUNCTION operation_geofence_reference_private.capture_reference();
COMMENT ON TABLE public.operation_geofence_reference_versions IS 'Server-observed geofence source reference values and source creation time used for route ranking, not geometry or effective observation time. NULL on an observed row means no source reference declared then. Before first observation or after stop is unknown; never backfill from current mappings. No FK to live source rows; retain deletion records.';
COMMENT ON TABLE operation_geofence_reference_private.activation IS '3H-A observation boundary; stopping requires preserving history and marking the gap. No automatic restart or historical reconstruction.';
COMMIT;
