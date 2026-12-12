-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn.
-- Installation activates observed capture atomically. Requires exact approval after native concurrency checks.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
LOCK TABLE public.work_crews,public.work_crew_memberships,public.personal IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.operation_crew_membership_versions IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_crew_membership_versions) THEN RAISE EXCEPTION 'crew_history_not_empty';END IF;
 IF to_regclass('operation_crew_history_private.activation') IS NOT NULL THEN RAISE EXCEPTION 'crew_history_restart_not_supported';END IF;
 IF NOT coalesce(pg_get_functiondef(to_regprocedure('operation_assignment_history_private.guard_source()')) LIKE '%assignment-history-source-3gb%',false) THEN RAISE EXCEPTION 'crew_assignment_guard_mismatch';END IF;
 IF (SELECT count(*) FROM public.work_crew_memberships)>10000 THEN RAISE EXCEPTION 'crew_baseline_limit';END IF;
END $$;
CREATE TABLE operation_crew_history_private.activation(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 activated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp() CHECK(isfinite(activated_at)),
 baseline_count bigint NOT NULL CHECK(baseline_count BETWEEN 0 AND 10000),
 stopped_at timestamptz CHECK(stopped_at IS NULL OR (isfinite(stopped_at) AND stopped_at>=activated_at))
);
ALTER TABLE operation_crew_history_private.activation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON operation_crew_history_private.activation FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION operation_crew_history_private.source_payload(m public.work_crew_memberships) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
 SELECT jsonb_build_object('org_id',m.org_id,'membership_id',m.id,'crew_id',m.crew_id,'personal_id',m.personal_id,'joined_at',m.joined_at,'left_at',m.left_at,'source_created_by',m.created_by);
$$;
CREATE FUNCTION operation_crew_history_private.version_payload(v public.operation_crew_membership_versions) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
 SELECT to_jsonb(v)-ARRAY['id','version','previous_version_id','actor_id','reason','observed_at','content_sha256'];
$$;
CREATE FUNCTION operation_crew_history_private.snapshot(m public.work_crew_memberships) RETURNS public.operation_crew_membership_versions
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
DECLARE c public.work_crews%ROWTYPE;p public.personal%ROWTYPE;
BEGIN
 IF m.org_id IS NULL THEN RAISE EXCEPTION 'crew_history_org_missing' USING ERRCODE='22023';END IF;
 SELECT * INTO c FROM public.work_crews WHERE id=m.crew_id AND org_id=m.org_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'crew_history_crew_reference' USING ERRCODE='22023';END IF;
 SELECT * INTO p FROM public.personal WHERE id=m.personal_id AND org_id=m.org_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'crew_history_person_reference' USING ERRCODE='22023';END IF;
 RETURN pg_catalog.jsonb_populate_record(NULL::public.operation_crew_membership_versions,
 operation_crew_history_private.source_payload(m)||jsonb_build_object('event_kind','observed','personal_user_id',p.user_id,'crew_name',c.name,'crew_active',c.active,'crew_source_version',c.version));
END $$;
CREATE FUNCTION operation_crew_history_private.actor() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE r text:=auth.jwt()->>'role';u uuid;
BEGIN
 IF r='authenticated' THEN u:=auth.uid();IF u IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;RETURN u;
 ELSIF r='service_role' THEN RETURN NULL;
 ELSIF r IS NULL AND session_user IN ('postgres','supabase_admin') AND coalesce(pg_catalog.current_setting('role',true),'none') IN ('none','postgres','supabase_admin') THEN RETURN NULL;
 ELSE RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
END $$;
CREATE FUNCTION operation_crew_history_private.write_snapshot(s public.operation_crew_membership_versions,actor uuid,why text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior public.operation_crew_membership_versions%ROWTYPE;
BEGIN
 SELECT * INTO prior FROM public.operation_crew_membership_versions WHERE org_id=s.org_id AND membership_id=s.membership_id ORDER BY version DESC LIMIT 1;
 IF prior.id IS NOT NULL AND operation_crew_history_private.version_payload(prior)=operation_crew_history_private.version_payload(s) THEN RETURN;END IF;
 s.id:=pg_catalog.gen_random_uuid();s.actor_id:=actor;s.reason:=why;
 INSERT INTO public.operation_crew_membership_versions SELECT (s).*;
END $$;
CREATE FUNCTION operation_crew_history_private.guard_source() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='2s' AS $$
BEGIN
 IF TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME NOT IN ('work_crews','work_crew_memberships','personal') OR TG_WHEN<>'BEFORE' OR TG_LEVEL<>'STATEMENT' THEN RAISE EXCEPTION 'invalid_crew_history_trigger' USING ERRCODE='42501';END IF;
 IF TG_OP='TRUNCATE' THEN RAISE EXCEPTION 'crew_history_requires_row_deletions' USING ERRCODE='55000';END IF;
 IF pg_catalog.current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'crew_history_requires_read_committed' USING ERRCODE='PT409';END IF;
 -- Existing personal/assignment guard takes this lock first. Preserve that order on all new sources.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('assignment-history-source-3gb',0));
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('crew-history-source-3kb',0));
 IF NOT EXISTS(SELECT 1 FROM operation_crew_history_private.activation WHERE singleton AND stopped_at IS NULL) THEN RAISE EXCEPTION 'crew_history_inactive' USING ERRCODE='55000';END IF;
 RETURN NULL;
END $$;
CREATE FUNCTION operation_crew_history_private.capture_membership() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prior public.operation_crew_membership_versions%ROWTYPE;s public.operation_crew_membership_versions%ROWTYPE;m public.work_crew_memberships%ROWTYPE;
BEGIN
 IF TG_RELID<>'public.work_crew_memberships'::regclass OR TG_WHEN<>'AFTER' OR TG_LEVEL<>'ROW' THEN RAISE EXCEPTION 'invalid_crew_history_trigger' USING ERRCODE='42501';END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.org_id IS DISTINCT FROM OLD.org_id THEN RAISE EXCEPTION 'crew_membership_identity_immutable' USING ERRCODE='22023';END IF;
  IF operation_crew_history_private.source_payload(OLD)=operation_crew_history_private.source_payload(NEW) THEN RETURN NULL;END IF;
 END IF;
 IF TG_OP IN ('UPDATE','DELETE') THEN
  SELECT * INTO prior FROM public.operation_crew_membership_versions WHERE org_id=OLD.org_id AND membership_id=OLD.id ORDER BY version DESC LIMIT 1;
  IF prior.id IS NULL OR prior.event_kind<>'observed' OR
   (operation_crew_history_private.version_payload(prior)-ARRAY['event_kind','personal_user_id','crew_name','crew_active','crew_source_version']) IS DISTINCT FROM operation_crew_history_private.source_payload(OLD)
  THEN RAISE EXCEPTION 'crew_history_source_conflict' USING ERRCODE='PT409';END IF;
 ELSE
  SELECT * INTO prior FROM public.operation_crew_membership_versions WHERE org_id=NEW.org_id AND membership_id=NEW.id ORDER BY version DESC LIMIT 1;
  IF prior.id IS NOT NULL AND prior.event_kind<>'deleted' THEN RAISE EXCEPTION 'crew_history_source_conflict' USING ERRCODE='PT409';END IF;
 END IF;
 IF TG_OP='DELETE' THEN s:=prior;s.event_kind:='deleted';ELSE m:=NEW;s:=operation_crew_history_private.snapshot(m);END IF;
 PERFORM operation_crew_history_private.write_snapshot(s,operation_crew_history_private.actor(),'3K-B membership '||TG_OP);
 RETURN NULL;
END $$;
CREATE FUNCTION operation_crew_history_private.capture_dependency() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.work_crew_memberships%ROWTYPE;prior public.operation_crew_membership_versions%ROWTYPE;oldid uuid;newid uuid;oldorg uuid;neworg uuid;n integer:=0;
BEGIN
 IF TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME NOT IN ('work_crews','personal') OR TG_WHEN<>'AFTER' OR TG_LEVEL<>'ROW' THEN RAISE EXCEPTION 'invalid_crew_history_trigger' USING ERRCODE='42501';END IF;
 IF TG_OP='UPDATE' THEN
  IF TG_TABLE_NAME='work_crews' AND NEW.id IS NOT DISTINCT FROM OLD.id AND NEW.org_id IS NOT DISTINCT FROM OLD.org_id AND (to_jsonb(OLD)->'name') IS NOT DISTINCT FROM (to_jsonb(NEW)->'name') AND (to_jsonb(OLD)->'active') IS NOT DISTINCT FROM (to_jsonb(NEW)->'active') AND (to_jsonb(OLD)->'version') IS NOT DISTINCT FROM (to_jsonb(NEW)->'version') THEN RETURN NULL;END IF;
  IF TG_TABLE_NAME='personal' AND NEW.id IS NOT DISTINCT FROM OLD.id AND NEW.org_id IS NOT DISTINCT FROM OLD.org_id AND (to_jsonb(OLD)->'user_id') IS NOT DISTINCT FROM (to_jsonb(NEW)->'user_id') THEN RETURN NULL;END IF;
 END IF;
 IF TG_OP<>'INSERT' THEN oldid:=OLD.id;oldorg:=OLD.org_id;END IF;IF TG_OP<>'DELETE' THEN newid:=NEW.id;neworg:=NEW.org_id;END IF;
 FOR m IN SELECT * FROM public.work_crew_memberships WHERE
  (TG_TABLE_NAME='work_crews' AND ((org_id=oldorg AND crew_id=oldid) OR (org_id=neworg AND crew_id=newid))) OR
  (TG_TABLE_NAME='personal' AND ((org_id=oldorg AND personal_id=oldid) OR (org_id=neworg AND personal_id=newid))) ORDER BY org_id,id
 LOOP
  n:=n+1;IF n>2000 THEN RAISE EXCEPTION 'crew_dependency_fanout_limit' USING ERRCODE='54000';END IF;
  SELECT * INTO prior FROM public.operation_crew_membership_versions WHERE org_id=m.org_id AND membership_id=m.id ORDER BY version DESC LIMIT 1;
  IF prior.id IS NULL OR prior.event_kind<>'observed' OR
   (operation_crew_history_private.version_payload(prior)-ARRAY['event_kind','personal_user_id','crew_name','crew_active','crew_source_version']) IS DISTINCT FROM operation_crew_history_private.source_payload(m)
  THEN RAISE EXCEPTION 'crew_history_source_conflict' USING ERRCODE='PT409';END IF;
  PERFORM operation_crew_history_private.write_snapshot(operation_crew_history_private.snapshot(m),operation_crew_history_private.actor(),'3K-B dependency '||TG_TABLE_NAME||' '||TG_OP);
 END LOOP;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION operation_crew_history_private.source_payload(public.work_crew_memberships),operation_crew_history_private.version_payload(public.operation_crew_membership_versions),operation_crew_history_private.snapshot(public.work_crew_memberships),operation_crew_history_private.actor(),operation_crew_history_private.write_snapshot(public.operation_crew_membership_versions,uuid,text),operation_crew_history_private.guard_source(),operation_crew_history_private.capture_membership(),operation_crew_history_private.capture_dependency() FROM PUBLIC,anon,authenticated,service_role;
INSERT INTO operation_crew_history_private.activation(singleton,baseline_count) SELECT true,count(*) FROM public.work_crew_memberships;
DO $$ DECLARE m public.work_crew_memberships%ROWTYPE;BEGIN
 FOR m IN SELECT * FROM public.work_crew_memberships ORDER BY org_id,id LOOP
  PERFORM operation_crew_history_private.write_snapshot(operation_crew_history_private.snapshot(m),NULL,'3K-B baseline observed; earlier membership unknown');
 END LOOP;
END $$;
CREATE TRIGGER aa_operation_crew_history_guard BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.work_crews FOR EACH STATEMENT EXECUTE FUNCTION operation_crew_history_private.guard_source();
CREATE TRIGGER aa_operation_crew_history_guard BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.work_crew_memberships FOR EACH STATEMENT EXECUTE FUNCTION operation_crew_history_private.guard_source();
CREATE TRIGGER aa_operation_crew_history_guard BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.personal FOR EACH STATEMENT EXECUTE FUNCTION operation_crew_history_private.guard_source();
CREATE TRIGGER zz_operation_crew_history_capture AFTER INSERT OR UPDATE OR DELETE ON public.work_crew_memberships FOR EACH ROW EXECUTE FUNCTION operation_crew_history_private.capture_membership();
CREATE TRIGGER zz_operation_crew_history_dependency AFTER INSERT OR UPDATE OR DELETE ON public.work_crews FOR EACH ROW EXECUTE FUNCTION operation_crew_history_private.capture_dependency();
CREATE TRIGGER zz_operation_crew_history_dependency AFTER INSERT OR UPDATE OR DELETE ON public.personal FOR EACH ROW EXECUTE FUNCTION operation_crew_history_private.capture_dependency();
COMMENT ON TABLE operation_crew_history_private.activation IS 'Observed capture boundary, not retroactive membership. Source writes use READ COMMITTED and acquire existing assignment-history lock before crew-history lock. Stop preserves snapshots and ends continuity; no implicit restart.';
COMMIT;
