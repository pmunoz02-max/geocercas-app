-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn. Read metadata, never execute work.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_template_operation_origin(p_org uuid,p_actor uuid,p_job uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE o public.operation_automation_template_origins%ROWTYPE;value jsonb;
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,false);
 IF p_job IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM public.operation_automation_jobs WHERE org_id=p_org AND id=p_job;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
 SELECT * INTO o FROM public.operation_automation_template_origins WHERE org_id=p_org AND job_id=p_job;
 IF FOUND THEN value:=operation_automation_templates_private.receipt(o);END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','template_automation_origin','org_id',p_org,'user_id',p_actor,'job_id',p_job,'receipt',value);
END $$;
REVOKE ALL ON FUNCTION public.read_template_operation_origin(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_template_operation_origin(uuid,uuid,uuid) TO service_role;
COMMENT ON FUNCTION public.read_template_operation_origin(uuid,uuid,uuid) IS '7M-D service-only current manager reads original template receipt by scoped job; null means no recorded binding. No writes or execution.';
NOTIFY pgrst,'reload schema';
COMMIT;
