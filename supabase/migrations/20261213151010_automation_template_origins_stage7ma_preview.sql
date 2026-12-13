-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn. No API/worker/cron activated.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE SCHEMA operation_automation_templates_private;
REVOKE ALL ON SCHEMA operation_automation_templates_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.operation_automation_template_origins (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL,
 job_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 template_id uuid NOT NULL,
 template_version_id uuid NOT NULL,
 template_version bigint NOT NULL CHECK(template_version>0),
 definition_sha256 text NOT NULL CHECK(definition_sha256 ~ '^[0-9a-f]{64}$'),
 request_sha256 text NOT NULL CHECK(request_sha256 ~ '^[0-9a-f]{64}$'),
 binding_sha256 text NOT NULL CHECK(binding_sha256 ~ '^[0-9a-f]{64}$'),
 linked_at timestamptz NOT NULL CHECK(isfinite(linked_at)),
 UNIQUE(org_id,id),UNIQUE(org_id,job_id),UNIQUE(org_id,operation_id),
 FOREIGN KEY(org_id,job_id) REFERENCES public.operation_automation_jobs(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,template_id,template_version_id) REFERENCES public.operation_report_template_versions(org_id,template_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,actor_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
ALTER TABLE public.operation_automation_template_origins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_template_origins FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX operation_automation_template_origin_version_idx ON public.operation_automation_template_origins(org_id,template_id,template_version_id);
CREATE INDEX operation_automation_template_origin_actor_idx ON public.operation_automation_template_origins(org_id,actor_id);
CREATE INDEX operation_automation_template_origin_time_idx ON public.operation_automation_template_origins(org_id,linked_at,id);
CREATE FUNCTION operation_automation_templates_private.prepare_origin() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE v public.operation_report_template_versions%ROWTYPE;j public.operation_automation_jobs%ROWTYPE;
 latest uuid;request_ids jsonb;item jsonb;current_version bigint;
BEGIN
 -- Future transaction must acquire this organization lock BEFORE creating a job.
 PERFORM operation_report_templates_private.authorize(NEW.org_id,NEW.actor_id,true);
 SELECT * INTO v FROM public.operation_report_template_versions WHERE org_id=NEW.org_id AND id=NEW.template_version_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'template_not_found' USING ERRCODE='23503';END IF;
 SELECT id INTO latest FROM public.operation_report_template_versions WHERE org_id=NEW.org_id AND template_id=v.template_id ORDER BY version DESC LIMIT 1;
 IF v.status<>'active' OR v.id<>latest THEN RAISE EXCEPTION 'template_version_conflict' USING ERRCODE='PT409';END IF;
 IF v.definition->>'kind'<>'summary' OR v.definition->'output'->>'format' NOT IN ('csv','xlsx') THEN RAISE EXCEPTION 'template_export_unsupported' USING ERRCODE='22023';END IF;
 SELECT * INTO j FROM public.operation_automation_jobs WHERE org_id=NEW.org_id AND id=NEW.job_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'job_not_found' USING ERRCODE='23503';END IF;
 IF j.requested_by<>NEW.actor_id OR j.kind<>'productivity_export' THEN RAISE EXCEPTION 'origin_actor_conflict' USING ERRCODE='42501';END IF;
 IF j.request->>'format' IS DISTINCT FROM v.definition->'output'->>'format' OR j.request->>'language' IS DISTINCT FROM v.definition->'output'->>'language' OR j.request->>'time_zone' IS DISTINCT FROM v.definition->'output'->>'time_zone' OR j.request->>'group_by' IS DISTINCT FROM v.definition->'query'->>'group_by' OR j.request->'from' IS DISTINCT FROM coalesce(v.definition#>'{query,period,from}','null'::jsonb) OR j.request->'to' IS DISTINCT FROM coalesce(v.definition#>'{query,period,to}','null'::jsonb) THEN RAISE EXCEPTION 'origin_definition_conflict' USING ERRCODE='PT409';END IF;
 SELECT jsonb_agg(x->'id' ORDER BY x->>'id') INTO request_ids FROM jsonb_array_elements(j.request->'orders') x;
 IF request_ids IS DISTINCT FROM v.definition->'query'->'order_ids' THEN RAISE EXCEPTION 'origin_selection_conflict' USING ERRCODE='PT409';END IF;
 FOR item IN SELECT x FROM jsonb_array_elements(j.request->'orders') x ORDER BY x->>'id' LOOP
  SELECT version INTO current_version FROM public.work_orders WHERE org_id=NEW.org_id AND id=(item->>'id')::uuid FOR SHARE;
  IF NOT FOUND OR current_version<>(item->>'version')::bigint THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001';END IF;
 END LOOP;
 NEW.operation_id:=j.operation_id;NEW.template_id:=v.template_id;NEW.template_version:=v.version;
 NEW.definition_sha256:=v.definition_sha256;NEW.request_sha256:=j.request_sha256;NEW.linked_at:=pg_catalog.clock_timestamp();
 IF NEW.linked_at<v.received_at OR NEW.linked_at<j.requested_at THEN RAISE EXCEPTION 'origin_clock_conflict' USING ERRCODE='PT409';END IF;
 NEW.binding_sha256:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(jsonb_build_object('schema_version',1,'org_id',NEW.org_id,'actor_id',NEW.actor_id,'job_id',NEW.job_id,'operation_id',NEW.operation_id,'template_id',NEW.template_id,'template_version_id',v.id,'template_version',v.version::text,'definition_sha256',NEW.definition_sha256,'request_sha256',NEW.request_sha256)::text,'UTF8')),'hex');
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_templates_private.immutable_origin() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'automation_template_origin_immutable' USING ERRCODE='55000';END $$;
CREATE TRIGGER operation_automation_template_origin_prepare BEFORE INSERT ON public.operation_automation_template_origins FOR EACH ROW EXECUTE FUNCTION operation_automation_templates_private.prepare_origin();
CREATE TRIGGER operation_automation_template_origin_no_change BEFORE UPDATE OR DELETE ON public.operation_automation_template_origins FOR EACH ROW EXECUTE FUNCTION operation_automation_templates_private.immutable_origin();
CREATE TRIGGER operation_automation_template_origin_no_truncate BEFORE TRUNCATE ON public.operation_automation_template_origins FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_templates_private.immutable_origin();
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_automation_templates_private FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON TABLE public.operation_automation_template_origins IS '7M-A closed immutable provenance only. No backfill, public writer or execution. Future API must insert job and origin atomically with replay/conflict recovery.';
COMMIT;
