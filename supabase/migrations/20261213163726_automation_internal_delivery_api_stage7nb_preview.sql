-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn. Metadata assignment/declared acknowledgement; no external sending.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION operation_report_delivery_private.delivery_json(d public.operation_report_deliveries) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT to_jsonb(d)||jsonb_build_object('artifact_verified_at',to_char(d.artifact_verified_at,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'assigned_at',to_char(d.assigned_at,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
$$;
CREATE FUNCTION operation_report_delivery_private.acknowledgement_json(a public.operation_report_delivery_acknowledgements) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT to_jsonb(a)||jsonb_build_object('acknowledged_at',to_char(a.acknowledged_at,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
$$;
CREATE FUNCTION operation_report_delivery_private.delivery_receipt(d public.operation_report_deliveries) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','internal_report_delivery_receipt','org_id',d.org_id,'actor_id',d.sender_id,'delivery',operation_report_delivery_private.delivery_json(d))
$$;
CREATE FUNCTION operation_report_delivery_private.acknowledgement_receipt(a public.operation_report_delivery_acknowledgements) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','internal_report_acknowledgement_receipt','org_id',a.org_id,'actor_id',a.recipient_id,'delivery',operation_report_delivery_private.delivery_json(d),'acknowledgement',operation_report_delivery_private.acknowledgement_json(a)) FROM public.operation_report_deliveries d WHERE d.org_id=a.org_id AND d.id=a.delivery_id
$$;
CREATE FUNCTION public.assign_internal_report_delivery(p_org uuid,p_actor uuid,p_operation uuid,p_plan jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE d public.operation_report_deliveries%ROWTYPE;a public.operation_automation_artifacts%ROWTYPE;k text;
BEGIN
 -- Organization lock serializes operation IDs across assignment and acknowledgement, before any source row.
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,true);
 IF p_operation IS NULL OR jsonb_typeof(p_plan) IS DISTINCT FROM 'object' OR octet_length(p_plan::text)>2000 OR NOT p_plan ?& ARRAY['schema_version','kind','org_id','sender_id','channel','job_id','artifact_id','recipient_id','artifact_sha256'] OR p_plan-ARRAY['schema_version','kind','org_id','sender_id','channel','job_id','artifact_id','recipient_id','artifact_sha256']<>'{}'::jsonb OR p_plan->'schema_version' IS DISTINCT FROM '1'::jsonb OR p_plan->>'kind' IS DISTINCT FROM 'internal_report_delivery' OR p_plan->>'org_id' IS DISTINCT FROM p_org::text OR p_plan->>'sender_id' IS DISTINCT FROM p_actor::text OR p_plan->>'channel' IS DISTINCT FROM 'in_app' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 FOREACH k IN ARRAY ARRAY['job_id','artifact_id','recipient_id'] LOOP
  IF jsonb_typeof(p_plan->k) IS DISTINCT FROM 'string' OR p_plan->>k !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 END LOOP;
 IF jsonb_typeof(p_plan->'artifact_sha256') IS DISTINCT FROM 'string' OR p_plan->>'artifact_sha256' !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF EXISTS(SELECT 1 FROM public.operation_report_delivery_acknowledgements WHERE org_id=p_org AND operation_id=p_operation) THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
 SELECT * INTO d FROM public.operation_report_deliveries WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF d.sender_id<>p_actor OR d.job_id<>(p_plan->>'job_id')::uuid OR d.artifact_id<>(p_plan->>'artifact_id')::uuid OR d.recipient_id<>(p_plan->>'recipient_id')::uuid OR d.sha256<>p_plan->>'artifact_sha256' THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
  RETURN operation_report_delivery_private.delivery_receipt(d);
 END IF;
 IF EXISTS(SELECT 1 FROM public.operation_report_deliveries WHERE org_id=p_org AND job_id=(p_plan->>'job_id')::uuid AND recipient_id=(p_plan->>'recipient_id')::uuid) THEN RAISE EXCEPTION 'delivery_already_assigned' USING ERRCODE='PT409';END IF;
 SELECT * INTO a FROM public.operation_automation_artifacts WHERE org_id=p_org AND job_id=(p_plan->>'job_id')::uuid AND id=(p_plan->>'artifact_id')::uuid;
 IF NOT FOUND THEN RAISE EXCEPTION 'artifact_not_found' USING ERRCODE='P0002';END IF;
 IF a.sha256<>p_plan->>'artifact_sha256' THEN RAISE EXCEPTION 'artifact_conflict' USING ERRCODE='PT409';END IF;
 INSERT INTO public.operation_report_deliveries(org_id,operation_id,job_id,artifact_id,sender_id,recipient_id)
 VALUES(p_org,p_operation,a.job_id,a.id,p_actor,(p_plan->>'recipient_id')::uuid) RETURNING * INTO d;
 RETURN operation_report_delivery_private.delivery_receipt(d);
END $$;
CREATE FUNCTION public.acknowledge_internal_report_delivery(p_org uuid,p_actor uuid,p_operation uuid,p_plan jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE a public.operation_report_delivery_acknowledgements%ROWTYPE;d public.operation_report_deliveries%ROWTYPE;
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,true);
 IF p_operation IS NULL OR jsonb_typeof(p_plan) IS DISTINCT FROM 'object' OR octet_length(p_plan::text)>1000 OR NOT p_plan ?& ARRAY['schema_version','kind','org_id','recipient_id','delivery_id'] OR p_plan-ARRAY['schema_version','kind','org_id','recipient_id','delivery_id']<>'{}'::jsonb OR p_plan->'schema_version' IS DISTINCT FROM '1'::jsonb OR p_plan->>'kind' IS DISTINCT FROM 'internal_report_acknowledgement' OR p_plan->>'org_id' IS DISTINCT FROM p_org::text OR p_plan->>'recipient_id' IS DISTINCT FROM p_actor::text OR jsonb_typeof(p_plan->'delivery_id') IS DISTINCT FROM 'string' OR p_plan->>'delivery_id' !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF EXISTS(SELECT 1 FROM public.operation_report_deliveries WHERE org_id=p_org AND operation_id=p_operation) THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
 SELECT * INTO a FROM public.operation_report_delivery_acknowledgements WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF a.recipient_id<>p_actor OR a.delivery_id<>(p_plan->>'delivery_id')::uuid THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';END IF;
  RETURN operation_report_delivery_private.acknowledgement_receipt(a);
 END IF;
 SELECT * INTO d FROM public.operation_report_deliveries WHERE org_id=p_org AND id=(p_plan->>'delivery_id')::uuid;
 IF NOT FOUND THEN RAISE EXCEPTION 'delivery_not_found' USING ERRCODE='P0002';END IF;
 IF d.recipient_id<>p_actor THEN RAISE EXCEPTION 'recipient_required' USING ERRCODE='42501';END IF;
 IF EXISTS(SELECT 1 FROM public.operation_report_delivery_acknowledgements WHERE org_id=p_org AND delivery_id=d.id) THEN RAISE EXCEPTION 'acknowledgement_already_recorded' USING ERRCODE='PT409';END IF;
 INSERT INTO public.operation_report_delivery_acknowledgements(org_id,operation_id,delivery_id,recipient_id) VALUES(p_org,p_operation,d.id,p_actor) RETURNING * INTO a;
 RETURN operation_report_delivery_private.acknowledgement_receipt(a);
END $$;
CREATE FUNCTION public.recover_internal_report_delivery(p_org uuid,p_actor uuid,p_kind text,p_operation uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE d public.operation_report_deliveries%ROWTYPE;a public.operation_report_delivery_acknowledgements%ROWTYPE;
BEGIN
 PERFORM operation_report_templates_private.authorize(p_org,p_actor,false);
 IF p_operation IS NULL OR p_kind IS NULL OR p_kind NOT IN ('delivery','acknowledgement') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 IF p_kind='delivery' THEN
  SELECT * INTO d FROM public.operation_report_deliveries WHERE org_id=p_org AND operation_id=p_operation AND sender_id=p_actor;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
  RETURN operation_report_delivery_private.delivery_receipt(d);
 END IF;
 SELECT * INTO a FROM public.operation_report_delivery_acknowledgements WHERE org_id=p_org AND operation_id=p_operation AND recipient_id=p_actor;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002';END IF;
 RETURN operation_report_delivery_private.acknowledgement_receipt(a);
END $$;
REVOKE ALL ON FUNCTION operation_report_delivery_private.delivery_json(public.operation_report_deliveries),operation_report_delivery_private.acknowledgement_json(public.operation_report_delivery_acknowledgements),operation_report_delivery_private.delivery_receipt(public.operation_report_deliveries),operation_report_delivery_private.acknowledgement_receipt(public.operation_report_delivery_acknowledgements) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.assign_internal_report_delivery(uuid,uuid,uuid,jsonb),public.acknowledge_internal_report_delivery(uuid,uuid,uuid,jsonb),public.recover_internal_report_delivery(uuid,uuid,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.assign_internal_report_delivery(uuid,uuid,uuid,jsonb),public.acknowledge_internal_report_delivery(uuid,uuid,uuid,jsonb),public.recover_internal_report_delivery(uuid,uuid,text,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
