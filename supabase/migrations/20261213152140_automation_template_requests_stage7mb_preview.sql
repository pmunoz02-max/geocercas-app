-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn. No execution or delivery.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION operation_automation_templates_private.receipt(o public.operation_automation_template_origins) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','template_automation_receipt','org_id',o.org_id,'actor_id',o.actor_id,'execution_enabled',false,
 'origin',to_jsonb(o)||jsonb_build_object('template_version',o.template_version::text,'linked_at',to_char(o.linked_at,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')),
 'template_version',operation_report_templates_private.version_json(v),'request_receipt',operation_automation_private.request_document(j,o.actor_id))
 FROM public.operation_report_template_versions v JOIN public.operation_automation_jobs j ON j.org_id=o.org_id AND j.id=o.job_id
 WHERE v.org_id=o.org_id AND v.id=o.template_version_id
$$;
CREATE FUNCTION public.request_template_operation_automation(p_org uuid,p_actor uuid,p_operation uuid,p_plan jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE t jsonb;canonical jsonb;k text;v public.operation_report_template_versions%ROWTYPE;o public.operation_automation_template_origins%ROWTYPE;j public.operation_automation_jobs%ROWTYPE;
BEGIN
 -- Shared ordering with template writers: organization, memberships, operation, source rows.
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,true);
 IF p_operation IS NULL OR jsonb_typeof(p_plan) IS DISTINCT FROM 'object' OR octet_length(p_plan::text)>24000 OR NOT p_plan ?& ARRAY['schema_version','kind','org_id','actor_id','template','request'] OR p_plan-ARRAY['schema_version','kind','org_id','actor_id','template','request']<>'{}'::jsonb OR p_plan->'schema_version' IS DISTINCT FROM '1'::jsonb OR p_plan->>'kind' IS DISTINCT FROM 'shared_template_export_plan' OR p_plan->>'org_id' IS DISTINCT FROM p_org::text OR p_plan->>'actor_id' IS DISTINCT FROM p_actor::text THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 t:=p_plan->'template';
 IF jsonb_typeof(t) IS DISTINCT FROM 'object' OR NOT t ?& ARRAY['id','version_id','version','definition_sha256'] OR t-ARRAY['id','version_id','version','definition_sha256']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 FOREACH k IN ARRAY ARRAY['id','version_id'] LOOP
  IF jsonb_typeof(t->k) IS DISTINCT FROM 'string' OR t->>k !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 END LOOP;
 IF jsonb_typeof(t->'version') IS DISTINCT FROM 'string' OR t->>'version' !~ '^[1-9][0-9]{0,17}$' OR jsonb_typeof(t->'definition_sha256') IS DISTINCT FROM 'string' OR t->>'definition_sha256' !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 canonical:=operation_automation_private.canonical_request(p_plan->'request');
 IF canonical IS DISTINCT FROM p_plan->'request' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 -- Same advisory key as legacy request API; never adopt an existing unbound job.
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_operation::text,71002));
 SELECT * INTO j FROM public.operation_automation_jobs WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  SELECT * INTO o FROM public.operation_automation_template_origins WHERE org_id=p_org AND job_id=j.id;
  IF NOT FOUND OR j.requested_by<>p_actor OR o.actor_id<>p_actor OR o.template_id<>(t->>'id')::uuid OR o.template_version_id<>(t->>'version_id')::uuid OR o.template_version<>(t->>'version')::bigint OR o.definition_sha256<>t->>'definition_sha256' OR j.request IS DISTINCT FROM canonical THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
  RETURN operation_automation_templates_private.receipt(o);
 END IF;
 SELECT * INTO v FROM public.operation_report_template_versions WHERE org_id=p_org AND id=(t->>'version_id')::uuid;
 IF NOT FOUND THEN RAISE EXCEPTION 'template_not_found' USING ERRCODE='P0002';END IF;
 IF v.template_id<>(t->>'id')::uuid OR v.version<>(t->>'version')::bigint OR v.definition_sha256<>t->>'definition_sha256' THEN RAISE EXCEPTION 'template_version_conflict' USING ERRCODE='PT409';END IF;
 -- Existing job validation and audit remain unchanged. Any origin error aborts all inserts.
 PERFORM public.request_operation_automation(p_org,p_actor,p_operation,canonical);
 SELECT * INTO STRICT j FROM public.operation_automation_jobs WHERE org_id=p_org AND operation_id=p_operation;
 INSERT INTO public.operation_automation_template_origins(org_id,job_id,actor_id,template_version_id)
 VALUES(p_org,j.id,p_actor,v.id) RETURNING * INTO o;
 RETURN operation_automation_templates_private.receipt(o);
END $$;
CREATE FUNCTION public.recover_template_operation_automation(p_org uuid,p_actor uuid,p_operation uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE o public.operation_automation_template_origins%ROWTYPE;
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,false);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 SELECT * INTO o FROM public.operation_automation_template_origins WHERE org_id=p_org AND operation_id=p_operation AND actor_id=p_actor;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
 RETURN operation_automation_templates_private.receipt(o);
END $$;
REVOKE ALL ON FUNCTION operation_automation_templates_private.receipt(public.operation_automation_template_origins) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.request_template_operation_automation(uuid,uuid,uuid,jsonb),public.recover_template_operation_automation(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.request_template_operation_automation(uuid,uuid,uuid,jsonb),public.recover_template_operation_automation(uuid,uuid,uuid) TO service_role;
COMMENT ON FUNCTION public.request_template_operation_automation(uuid,uuid,uuid,jsonb) IS '7M-B service-only manager atomic request+origin; exact replay before live revisions. No execution.';
COMMENT ON FUNCTION public.recover_template_operation_automation(uuid,uuid,uuid) IS '7M-B current manager recovers own immutable template request receipt by operation.';
NOTIFY pgrst,'reload schema';
COMMIT;
