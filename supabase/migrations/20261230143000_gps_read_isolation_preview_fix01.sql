-- Preview only. No rows or GPS writers changed. Install only after metadata preflight.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='30s';
DO $$ BEGIN
 IF current_user<>'postgres' OR current_setting('geofield.preview_project_ref',true) IS DISTINCT FROM 'mujwsfhkocsuuahlrssn' THEN RAISE EXCEPTION 'preview_operator_required';END IF;
 IF EXISTS(SELECT 1 FROM gps_ingestion_private.org_policy WHERE enabled OR lifecycle_mode<>'disabled') THEN RAISE EXCEPTION 'gps_lifecycle_must_remain_off';END IF;
 IF to_regnamespace('gps_read_private') IS NOT NULL THEN RAISE EXCEPTION 'gps_read_installation_not_clean';END IF;
END $$;
-- Fail closed if an exposed privileged reader could bypass table RLS.
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.prosecdef AND p.proname ~ '^(read_|get_|calculate_|hardware_latest|rpc_read)'
 AND (has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE'))
 AND p.prosrc ~* '(tracker_positions|tracker_latest|tracker_logs|tracker_locations|hardware_observations|FROM[[:space:]]+(public\.)?positions|(FROM|JOIN)[[:space:]]+(("[^"]+"|[[:alpha:]_][[:alnum:]_]*)[[:space:]]*\.[[:space:]]*)?"?v_track(ing|er)_[[:alnum:]_]+"?)'
 LOOP RAISE EXCEPTION 'privileged_reader_requires_review: %',f.signature;END LOOP;
END $$;
CREATE SCHEMA gps_read_private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA gps_read_private FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA gps_read_private TO authenticated;
CREATE FUNCTION gps_read_private.allowed(o uuid,u text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=auth.uid();subject uuid;
BEGIN
 IF a IS NULL OR o IS NULL THEN RETURN false;END IF;
 IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=o AND active IS TRUE AND suspended IS FALSE) THEN RETURN false;END IF;
 IF EXISTS(SELECT 1 FROM public.memberships m JOIN public.org_members om ON om.org_id=m.org_id AND om.user_id=m.user_id
 WHERE m.org_id=o AND m.user_id=a AND m.revoked_at IS NULL AND om.is_active IS TRUE AND m.role::text IN('owner','admin') AND lower(om.role) IN('owner','admin')) THEN RETURN true;END IF;
 BEGIN subject:=u::uuid;EXCEPTION WHEN invalid_text_representation THEN RETURN false;END;
 RETURN subject=a AND EXISTS(SELECT 1 FROM public.memberships m JOIN public.org_members om ON om.org_id=m.org_id AND om.user_id=m.user_id
 WHERE m.org_id=o AND m.user_id=a AND m.revoked_at IS NULL AND om.is_active IS TRUE AND m.role::text='tracker' AND lower(om.role)='tracker');
END $$;
CREATE FUNCTION gps_read_private.legacy_allowed(f uuid,u text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT gps_read_private.allowed(g.org_id,u) FROM public.geofences g WHERE g.id=f),false)
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA gps_read_private FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA gps_read_private TO authenticated;
-- Retain the old policies, but their OR combinations cannot exceed this AND barrier.
DO $install$
DECLARE t text;expr text;v record;
BEGIN
 FOREACH t IN ARRAY ARRAY['tracker_positions','positions','tracker_latest','tracker_logs','tracker_locations','tracker_positions_legacy','tracker_geofence_events','hardware_observations'] LOOP
  IF to_regclass('public.'||t) IS NULL THEN RAISE EXCEPTION 'gps_store_missing: %',t;END IF;
  IF t='tracker_positions_legacy' THEN
   IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.tracker_positions_legacy'::regclass AND contype='f' AND confrelid='public.geofences'::regclass AND pg_get_constraintdef(oid) LIKE 'FOREIGN KEY (geocerca_id)%') THEN RAISE EXCEPTION 'legacy_geofence_fk_unverified';END IF;
   expr:='gps_read_private.legacy_allowed(geocerca_id,user_id::text)';
  ELSIF t='hardware_observations' THEN expr:='gps_read_private.allowed(org_id,NULL)';
  ELSIF t='tracker_locations' THEN expr:='gps_read_private.allowed(org_id,tracker_id::text)';
  ELSIF t='tracker_logs' THEN expr:='gps_read_private.allowed(coalesce(org_id,tenant_id),user_id::text) AND (org_id IS NULL OR tenant_id IS NULL OR tenant_id=org_id)';
  ELSE expr:='gps_read_private.allowed(org_id,user_id::text)';END IF;
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY gps_read_scope_guard ON public.%I AS RESTRICTIVE FOR SELECT TO PUBLIC USING (%s)',t,expr);
  EXECUTE format('CREATE POLICY gps_read_authorized ON public.%I AS PERMISSIVE FOR SELECT TO authenticated USING (%s)',t,expr);
  EXECUTE format('REVOKE SELECT ON public.%I FROM PUBLIC,anon',t);
 END LOOP;
 -- PostgreSQL views otherwise execute SELECT with their owner's permissions.
 -- Walk actual view dependencies, including nested views; never change DEMO views.
 FOR v IN WITH RECURSIVE deps(oid) AS (
 SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN('tracker_positions','positions','tracker_latest','tracker_logs','tracker_locations','tracker_positions_legacy','tracker_geofence_events','hardware_observations')
 UNION SELECT rw.ev_class FROM deps p JOIN pg_depend d ON d.refobjid=p.oid AND d.refclassid='pg_class'::regclass JOIN pg_rewrite rw ON d.objid=rw.oid AND d.classid='pg_rewrite'::regclass
 ) SELECT c.oid,n.nspname,c.relname,c.relkind FROM deps JOIN pg_class c USING(oid) JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN('v','m') LOOP
  IF v.relname ILIKE '%demo%' THEN RAISE EXCEPTION 'demo_dependency_requires_separate_review';END IF;
  IF v.relkind='m' THEN RAISE EXCEPTION 'materialized_reader_requires_separate_review';END IF;
  EXECUTE format('ALTER VIEW %I.%I SET (security_invoker=true)',v.nspname,v.relname);
  EXECUTE format('REVOKE SELECT ON %I.%I FROM PUBLIC,anon',v.nspname,v.relname);
 END LOOP;
END $install$;
COMMENT ON SCHEMA gps_read_private IS 'gps_read_isolation_v1; no GPS data or credentials';
NOTIFY pgrst,'reload schema';
COMMIT;
