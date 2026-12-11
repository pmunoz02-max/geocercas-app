-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn. No reader or map change.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.activities,public.asignaciones,public.personal IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.operation_assignment_versions IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_assignment_versions) THEN RAISE EXCEPTION 'assignment_history_not_empty';END IF;
 IF (SELECT count(*) FROM public.asignaciones)>10000 THEN RAISE EXCEPTION 'assignment_baseline_limit';END IF;
END $$;
CREATE TABLE operation_assignment_history_private.activation(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 activated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
 baseline_count bigint NOT NULL CHECK(baseline_count>=0),
 stopped_at timestamptz CHECK(stopped_at IS NULL OR stopped_at>=activated_at)
);
ALTER TABLE operation_assignment_history_private.activation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON operation_assignment_history_private.activation FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_assignment_history_private.source_payload(a public.asignaciones) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET TimeZone='UTC' SET DateStyle='ISO, YMD' AS $$
 SELECT jsonb_build_object('org_id',a.org_id,'assignment_id',a.id,'personal_id',a.personal_id,'user_id',a.user_id,
 'org_people_id',a.org_people_id,'activity_id',a.activity_id,'geofence_id',a.geofence_id,'geocerca_id',a.geocerca_id,
 'start_date',a.start_date,'end_date',a.end_date,'source_period',a.period,'start_time',a.start_time,'end_time',a.end_time,
 'source_estado',a.estado,'source_status',a.status,'is_deleted',a.is_deleted,'deleted_at',a.deleted_at);
$$;
CREATE FUNCTION operation_assignment_history_private.version_payload(v public.operation_assignment_versions) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET TimeZone='UTC' SET DateStyle='ISO, YMD' AS $$
 SELECT to_jsonb(v)-ARRAY['id','version','previous_version_id','actor_id','reason','observed_at','content_sha256'];
$$;
CREATE FUNCTION operation_assignment_history_private.snapshot(a public.asignaciones) RETURNS public.operation_assignment_versions
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path='' SET TimeZone='UTC' SET DateStyle='ISO, YMD' AS $$
DECLARE act public.activities%ROWTYPE;pe public.personal%ROWTYPE;
BEGIN
 IF a.org_id IS NULL THEN RAISE EXCEPTION 'assignment_history_org_missing' USING ERRCODE='22023';END IF;
 IF a.activity_id IS NOT NULL THEN
  SELECT * INTO act FROM public.activities WHERE id=a.activity_id AND org_id=a.org_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'assignment_history_activity_reference' USING ERRCODE='22023';END IF;
 END IF;
 IF a.personal_id IS NOT NULL THEN
  SELECT * INTO pe FROM public.personal WHERE id=a.personal_id AND org_id=a.org_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'assignment_history_person_reference' USING ERRCODE='22023';END IF;
 END IF;
 IF a.geofence_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.geofences WHERE id=a.geofence_id AND org_id=a.org_id) THEN RAISE EXCEPTION 'assignment_history_geofence_reference' USING ERRCODE='22023';END IF;
 IF a.geocerca_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.geocercas WHERE id=a.geocerca_id AND org_id=a.org_id) THEN RAISE EXCEPTION 'assignment_history_geocerca_reference' USING ERRCODE='22023';END IF;
 IF a.org_people_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.org_people WHERE id=a.org_people_id AND org_id=a.org_id) THEN RAISE EXCEPTION 'assignment_history_org_people_reference' USING ERRCODE='22023';END IF;
 RETURN pg_catalog.jsonb_populate_record(NULL::public.operation_assignment_versions,
 operation_assignment_history_private.source_payload(a)||jsonb_build_object('event_kind','observed',
 'personal_user_id',pe.user_id,'activity_name',act.name,'activity_active',act.active));
END $$;
CREATE FUNCTION operation_assignment_history_private.actor() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE r text:=auth.jwt()->>'role';u uuid;
BEGIN
 IF r='authenticated' THEN u:=auth.uid();IF u IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;RETURN u;
 ELSIF r='service_role' THEN RETURN NULL;
 ELSIF r IS NULL AND session_user IN ('postgres','supabase_admin') AND coalesce(pg_catalog.current_setting('role',true),'none') IN ('none','postgres','supabase_admin') THEN RETURN NULL;
 ELSE RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
END $$;
CREATE FUNCTION operation_assignment_history_private.write_snapshot(s public.operation_assignment_versions,actor uuid,why text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior public.operation_assignment_versions%ROWTYPE;
BEGIN
 SELECT * INTO prior FROM public.operation_assignment_versions WHERE org_id=s.org_id AND assignment_id=s.assignment_id ORDER BY version DESC LIMIT 1;
 IF prior.id IS NOT NULL AND operation_assignment_history_private.version_payload(prior)=operation_assignment_history_private.version_payload(s) THEN RETURN;END IF;
 s.id:=pg_catalog.gen_random_uuid();s.actor_id:=actor;s.reason:=why;
 INSERT INTO public.operation_assignment_versions SELECT (s).*;
END $$;
CREATE FUNCTION operation_assignment_history_private.guard_source() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='2s' AS $$
BEGIN
 IF TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME NOT IN ('asignaciones','activities','personal') OR TG_WHEN<>'BEFORE' OR TG_LEVEL<>'STATEMENT' THEN RAISE EXCEPTION 'invalid_assignment_history_trigger' USING ERRCODE='42501';END IF;
 IF TG_OP='TRUNCATE' THEN RAISE EXCEPTION 'assignment_history_requires_row_deletions' USING ERRCODE='55000';END IF;
 IF pg_catalog.current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'assignment_history_requires_read_committed' USING ERRCODE='PT409';END IF;
 -- Common lock before source row locks, including FK-generated statements.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('assignment-history-source-3gb',0));
 IF NOT EXISTS(SELECT 1 FROM operation_assignment_history_private.activation WHERE singleton AND stopped_at IS NULL) THEN RAISE EXCEPTION 'assignment_history_inactive' USING ERRCODE='55000';END IF;
 RETURN NULL;
END $$;
CREATE FUNCTION operation_assignment_history_private.capture_assignment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prior public.operation_assignment_versions%ROWTYPE;s public.operation_assignment_versions%ROWTYPE;a public.asignaciones%ROWTYPE;
BEGIN
 IF TG_RELID<>'public.asignaciones'::regclass OR TG_WHEN<>'AFTER' OR TG_LEVEL<>'ROW' THEN RAISE EXCEPTION 'invalid_assignment_history_trigger' USING ERRCODE='42501';END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.org_id IS DISTINCT FROM OLD.org_id THEN RAISE EXCEPTION 'assignment_identity_immutable' USING ERRCODE='22023';END IF;
  IF operation_assignment_history_private.source_payload(OLD)=operation_assignment_history_private.source_payload(NEW) THEN RETURN NULL;END IF;
 END IF;
 IF TG_OP IN ('UPDATE','DELETE') THEN
  SELECT * INTO prior FROM public.operation_assignment_versions WHERE org_id=OLD.org_id AND assignment_id=OLD.id ORDER BY version DESC LIMIT 1;
  IF prior.id IS NULL OR prior.event_kind<>'observed' OR
   (operation_assignment_history_private.version_payload(prior)-ARRAY['event_kind','personal_user_id','activity_name','activity_active']) IS DISTINCT FROM operation_assignment_history_private.source_payload(OLD)
  THEN RAISE EXCEPTION 'assignment_history_source_conflict' USING ERRCODE='PT409';END IF;
 ELSE
  SELECT * INTO prior FROM public.operation_assignment_versions WHERE org_id=NEW.org_id AND assignment_id=NEW.id ORDER BY version DESC LIMIT 1;
  IF prior.id IS NOT NULL AND prior.event_kind<>'deleted' THEN RAISE EXCEPTION 'assignment_history_source_conflict' USING ERRCODE='PT409';END IF;
 END IF;
 IF TG_OP='DELETE' THEN s:=prior;s.event_kind:='deleted';
 ELSE a:=NEW;s:=operation_assignment_history_private.snapshot(a);END IF;
 PERFORM operation_assignment_history_private.write_snapshot(s,operation_assignment_history_private.actor(),'3G-B assignment '||TG_OP);
 RETURN NULL;
END $$;
CREATE FUNCTION operation_assignment_history_private.capture_dependency() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.asignaciones%ROWTYPE;oldid uuid;newid uuid;n integer:=0;
BEGIN
 IF TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME NOT IN ('activities','personal') OR TG_WHEN<>'AFTER' OR TG_LEVEL<>'ROW' THEN RAISE EXCEPTION 'invalid_assignment_history_trigger' USING ERRCODE='42501';END IF;
 IF TG_OP='UPDATE' THEN
  IF TG_TABLE_NAME='activities' AND (to_jsonb(OLD)->'id') IS NOT DISTINCT FROM (to_jsonb(NEW)->'id') AND (to_jsonb(OLD)->'org_id') IS NOT DISTINCT FROM (to_jsonb(NEW)->'org_id') AND (to_jsonb(OLD)->'name') IS NOT DISTINCT FROM (to_jsonb(NEW)->'name') AND (to_jsonb(OLD)->'active') IS NOT DISTINCT FROM (to_jsonb(NEW)->'active') THEN RETURN NULL;END IF;
  IF TG_TABLE_NAME='personal' AND (to_jsonb(OLD)->'id') IS NOT DISTINCT FROM (to_jsonb(NEW)->'id') AND (to_jsonb(OLD)->'org_id') IS NOT DISTINCT FROM (to_jsonb(NEW)->'org_id') AND (to_jsonb(OLD)->'user_id') IS NOT DISTINCT FROM (to_jsonb(NEW)->'user_id') THEN RETURN NULL;END IF;
 END IF;
 IF TG_OP<>'INSERT' THEN oldid:=OLD.id;END IF;IF TG_OP<>'DELETE' THEN newid:=NEW.id;END IF;
 FOR a IN SELECT * FROM public.asignaciones WHERE
  (TG_TABLE_NAME='activities' AND (activity_id=oldid OR activity_id=newid)) OR
  (TG_TABLE_NAME='personal' AND (personal_id=oldid OR personal_id=newid)) ORDER BY org_id,id
 LOOP
  n:=n+1;IF n>2000 THEN RAISE EXCEPTION 'assignment_dependency_fanout_limit' USING ERRCODE='54000';END IF;
  PERFORM operation_assignment_history_private.write_snapshot(operation_assignment_history_private.snapshot(a),operation_assignment_history_private.actor(),'3G-B dependency '||TG_TABLE_NAME||' '||TG_OP);
 END LOOP;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION operation_assignment_history_private.source_payload(public.asignaciones),operation_assignment_history_private.version_payload(public.operation_assignment_versions),operation_assignment_history_private.snapshot(public.asignaciones),operation_assignment_history_private.actor(),operation_assignment_history_private.write_snapshot(public.operation_assignment_versions,uuid,text),operation_assignment_history_private.guard_source(),operation_assignment_history_private.capture_assignment(),operation_assignment_history_private.capture_dependency() FROM PUBLIC,anon,authenticated,service_role;

INSERT INTO operation_assignment_history_private.activation(singleton,baseline_count) SELECT true,count(*) FROM public.asignaciones;
DO $$ DECLARE a public.asignaciones%ROWTYPE;BEGIN
 FOR a IN SELECT * FROM public.asignaciones ORDER BY org_id,id LOOP
  PERFORM operation_assignment_history_private.write_snapshot(operation_assignment_history_private.snapshot(a),NULL,'3G-B baseline observed; earlier assignment unknown');
 END LOOP;
END $$;
CREATE TRIGGER aa_operation_assignment_history_guard BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.asignaciones FOR EACH STATEMENT EXECUTE FUNCTION operation_assignment_history_private.guard_source();
CREATE TRIGGER aa_operation_assignment_history_guard BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.activities FOR EACH STATEMENT EXECUTE FUNCTION operation_assignment_history_private.guard_source();
CREATE TRIGGER aa_operation_assignment_history_guard BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.personal FOR EACH STATEMENT EXECUTE FUNCTION operation_assignment_history_private.guard_source();
CREATE TRIGGER zz_operation_assignment_history_capture AFTER INSERT OR UPDATE OR DELETE ON public.asignaciones FOR EACH ROW EXECUTE FUNCTION operation_assignment_history_private.capture_assignment();
CREATE TRIGGER zz_operation_assignment_history_dependency AFTER INSERT OR UPDATE OR DELETE ON public.activities FOR EACH ROW EXECUTE FUNCTION operation_assignment_history_private.capture_dependency();
CREATE TRIGGER zz_operation_assignment_history_dependency AFTER INSERT OR UPDATE OR DELETE ON public.personal FOR EACH ROW EXECUTE FUNCTION operation_assignment_history_private.capture_dependency();
COMMENT ON TABLE operation_assignment_history_private.activation IS '3G-B server observation boundary; first baseline is not reconstruction. Stop preserves snapshots but ends continuity. Source writes serialize under common transaction lock, read committed only. No implicit restart.';
COMMIT;
