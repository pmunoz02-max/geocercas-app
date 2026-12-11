-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. Closed foundation, no live geofence/GPS triggers.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE SCHEMA operation_coverage_history_private;
REVOKE ALL ON SCHEMA operation_coverage_history_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.operation_geofence_versions (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 geofence_id uuid NOT NULL,
 version bigint NOT NULL CHECK(version BETWEEN 1 AND 999999999999999),
 previous_version_id uuid,
 event_kind text NOT NULL CHECK(event_kind IN ('observed','deleted')),
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 1000),
 active boolean,
 geom extensions.geometry NOT NULL,
 actor_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000 AND reason=btrim(reason)),
 observed_at timestamptz NOT NULL CHECK(isfinite(observed_at)),
 geometry_sha256 text NOT NULL CHECK(geometry_sha256 ~ '^[0-9a-f]{64}$'),
 content_sha256 text NOT NULL CHECK(content_sha256 ~ '^[0-9a-f]{64}$'),
 UNIQUE(org_id,id),UNIQUE(org_id,geofence_id,id),UNIQUE(org_id,geofence_id,version),
 FOREIGN KEY(org_id,geofence_id,previous_version_id) REFERENCES public.operation_geofence_versions(org_id,geofence_id,id) ON DELETE RESTRICT,
 CHECK((version=1 AND previous_version_id IS NULL AND event_kind='observed') OR (version>1 AND previous_version_id IS NOT NULL)),
 CHECK(extensions.ST_SRID(geom)=4326 AND extensions.ST_NDims(geom)=2 AND extensions.GeometryType(geom) IN ('POLYGON','MULTIPOLYGON') AND NOT extensions.ST_IsEmpty(geom) AND extensions.ST_IsValid(geom)),
 CHECK(octet_length(extensions.ST_AsEWKB(geom))<=1048576),
 CHECK(extensions.ST_XMin(geom::extensions.box3d)>=-180 AND extensions.ST_XMax(geom::extensions.box3d)<=180 AND extensions.ST_YMin(geom::extensions.box3d)>=-90 AND extensions.ST_YMax(geom::extensions.box3d)<=90)
);
ALTER TABLE public.operation_geofence_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_geofence_versions FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX operation_geofence_versions_observed_idx ON public.operation_geofence_versions(org_id,geofence_id,observed_at,id);
CREATE FUNCTION operation_coverage_history_private.prepare_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior public.operation_geofence_versions%ROWTYPE;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=NEW.org_id AND active IS DISTINCT FROM false AND NOT suspended) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF NEW.actor_id IS NOT NULL THEN
  PERFORM 1 FROM public.org_members WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND is_active AND role IN ('owner','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
  PERFORM 1 FROM public.memberships WHERE org_id=NEW.org_id AND user_id=NEW.actor_id AND revoked_at IS NULL AND role::text IN ('owner','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('geofence-version:'||NEW.org_id::text||':'||NEW.geofence_id::text,0));
 SELECT * INTO prior FROM public.operation_geofence_versions WHERE org_id=NEW.org_id AND geofence_id=NEW.geofence_id ORDER BY version DESC LIMIT 1;
 NEW.version:=coalesce(prior.version,0)+1;NEW.previous_version_id:=prior.id;NEW.observed_at:=pg_catalog.clock_timestamp();NEW.reason:=btrim(NEW.reason);
 NEW.geometry_sha256:=pg_catalog.encode(pg_catalog.sha256(extensions.ST_AsEWKB(NEW.geom)),'hex');
 NEW.content_sha256:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(jsonb_build_object('event_kind',NEW.event_kind,'name',NEW.name,'active',NEW.active,'geometry_sha256',NEW.geometry_sha256)::text,'UTF8')),'hex');
 IF prior.id IS NOT NULL AND prior.content_sha256=NEW.content_sha256 THEN RAISE EXCEPTION 'unchanged_geofence_version' USING ERRCODE='PT409';END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_coverage_history_private.immutable_version() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'geofence_version_immutable' USING ERRCODE='55000';END $$;
REVOKE ALL ON FUNCTION operation_coverage_history_private.prepare_version(),operation_coverage_history_private.immutable_version() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER operation_geofence_version_prepare BEFORE INSERT ON public.operation_geofence_versions FOR EACH ROW EXECUTE FUNCTION operation_coverage_history_private.prepare_version();
CREATE TRIGGER operation_geofence_version_no_change BEFORE UPDATE OR DELETE ON public.operation_geofence_versions FOR EACH ROW EXECUTE FUNCTION operation_coverage_history_private.immutable_version();
CREATE TRIGGER operation_geofence_version_no_truncate BEFORE TRUNCATE ON public.operation_geofence_versions FOR EACH STATEMENT EXECUTE FUNCTION operation_coverage_history_private.immutable_version();
COMMENT ON TABLE public.operation_geofence_versions IS 'Server-observed geofence geometry versions. First observation does not establish geometry before observed_at. No worked area or historical labor attribution. No live fence FK: retain tombstones after deletion.';
COMMIT;
