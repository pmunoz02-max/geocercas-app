-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. Requires exact approval.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION operation_shifts_private.review_source(p_org uuid,p_shift uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE p public.operation_shift_plans%ROWTYPE; captures jsonb; n integer;
BEGIN
 SELECT * INTO p FROM public.operation_shift_plans WHERE org_id=p_org AND id=p_shift;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 IF p.status NOT IN ('published','cancelled') OR p.published_context IS NULL THEN RAISE EXCEPTION 'invalid_review_plan' USING ERRCODE='22023'; END IF;
 SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('id',c.id,'operation_id',c.operation_id,'personal_id',c.personal_id,'actor_id',c.actor_id,'payload_sha256',c.payload_sha256,'capture_kind',c.capture_kind,'declared_at',c.declared_at,'received_at',c.received_at,'plan_version',c.plan_version,'plan_time_zone',c.plan_time_zone,'planned_start',c.planned_start,'planned_end',c.planned_end,'location_status',c.location_status) ORDER BY c.id),'[]'::jsonb) INTO n,captures FROM public.operation_shift_captures c WHERE c.org_id=p_org AND c.shift_plan_id=p_shift;
 IF n>2 OR EXISTS(SELECT 1 FROM public.operation_shift_captures c WHERE c.org_id=p_org AND c.shift_plan_id=p_shift AND (c.personal_id<>p.personal_id OR c.actor_id::text IS DISTINCT FROM p.published_context->>'capture_user_id')) THEN RAISE EXCEPTION 'invalid_review_source' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','declaration_review_only','plan',jsonb_build_object('id',p.id,'org_id',p.org_id,'personal_id',p.personal_id,'version',p.version,'status',p.status,'title',p.title,'published_context',p.published_context),'captures',captures);
END $$;
REVOKE ALL ON FUNCTION operation_shifts_private.review_source(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.save_shift_review(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE s public.operation_shift_plans%ROWTYPE;r public.operation_shift_reviews%ROWTYPE;shift_id uuid;expected bigint;latest bigint;src jsonb;source_hash text;decision_value text;reason_value text;
BEGIN
 IF coalesce(current_setting('request.jwt.claims',true),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM operation_shifts_private.authorize(p_org,p_actor,true);
 IF p_operation IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' OR octet_length(p_data::text)>8192 OR (p_data-ARRAY['shift_plan_id','expected_revision','expected_source_sha256','decision','reason'])<>'{}'::jsonb OR (SELECT count(*) FROM jsonb_object_keys(p_data))<>5 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(p_data->'shift_plan_id') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'expected_revision') IS DISTINCT FROM 'number' OR (p_data->>'expected_revision')!~ '^(0|[1-9][0-9]{0,14})$' OR jsonb_typeof(p_data->'expected_source_sha256') IS DISTINCT FROM 'string' OR (p_data->>'expected_source_sha256')!~ '^[0-9a-f]{64}$' OR jsonb_typeof(p_data->'decision') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'reason') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 shift_id:=(p_data->>'shift_plan_id')::uuid;expected:=(p_data->>'expected_revision')::bigint;decision_value:=p_data->>'decision';reason_value:=btrim(p_data->>'reason');
 IF decision_value NOT IN ('accepted_declaration','needs_clarification','not_accepted','reopened') OR length(reason_value) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('shift-review-operation:'||p_org::text||':'||p_operation::text,0));
 SELECT * INTO r FROM public.operation_shift_reviews WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF r.actor_id<>p_actor OR r.shift_plan_id<>shift_id OR r.revision-1<>expected OR r.source_sha256<>p_data->>'expected_source_sha256' OR r.decision<>decision_value OR r.reason<>reason_value THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN jsonb_build_object('schema_version',1,'kind','declaration_review_only','org_id',p_org,'actor_id',p_actor,'review',to_jsonb(r));
 END IF;
 SELECT * INTO s FROM public.operation_shift_plans WHERE org_id=p_org AND id=shift_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 SELECT coalesce(max(revision),0) INTO latest FROM public.operation_shift_reviews WHERE org_id=p_org AND shift_plan_id=shift_id;
 IF latest<>expected THEN RAISE EXCEPTION 'review_conflict' USING ERRCODE='PT409'; END IF;
 src:=operation_shifts_private.review_source(p_org,shift_id);source_hash:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(src::text,'UTF8')),'hex');
 IF source_hash<>p_data->>'expected_source_sha256' THEN RAISE EXCEPTION 'source_conflict' USING ERRCODE='PT409'; END IF;
 INSERT INTO public.operation_shift_reviews(org_id,shift_plan_id,personal_id,actor_id,operation_id,decision,reason) VALUES(p_org,shift_id,s.personal_id,p_actor,p_operation,decision_value,reason_value) RETURNING * INTO r;
 IF r.revision<>expected+1 OR r.source_sha256<>source_hash THEN RAISE EXCEPTION 'source_conflict' USING ERRCODE='PT409'; END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','declaration_review_only','org_id',p_org,'actor_id',p_actor,'review',to_jsonb(r));
END $$;
CREATE FUNCTION public.read_shift_reviews(p_org uuid,p_actor uuid,p_shift uuid DEFAULT NULL,p_operation uuid DEFAULT NULL,p_cursor bigint DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE r public.operation_shift_reviews%ROWTYPE;src jsonb;source_hash text;latest jsonb;page jsonb;items jsonb;n integer;next_revision bigint;
BEGIN
 IF coalesce(current_setting('request.jwt.claims',true),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM operation_shifts_private.authorize(p_org,p_actor,false);
 IF (p_shift IS NULL)=(p_operation IS NULL) OR p_cursor IS NOT NULL AND (p_operation IS NOT NULL OR p_cursor NOT BETWEEN 1 AND 999999999999999) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_operation IS NOT NULL THEN
  SELECT * INTO r FROM public.operation_shift_reviews WHERE org_id=p_org AND operation_id=p_operation AND actor_id=p_actor;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  RETURN jsonb_build_object('schema_version',1,'kind','declaration_review_only','org_id',p_org,'actor_id',p_actor,'review',to_jsonb(r));
 END IF;
 PERFORM 1 FROM public.operation_shift_plans WHERE org_id=p_org AND id=p_shift FOR SHARE;
 src:=operation_shifts_private.review_source(p_org,p_shift);source_hash:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(src::text,'UTF8')),'hex');
 SELECT to_jsonb(v) INTO latest FROM public.operation_shift_reviews v WHERE org_id=p_org AND shift_plan_id=p_shift ORDER BY revision DESC LIMIT 1;
 SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY revision DESC),'[]'::jsonb) INTO page FROM (SELECT * FROM public.operation_shift_reviews WHERE org_id=p_org AND shift_plan_id=p_shift AND (p_cursor IS NULL OR revision<p_cursor) ORDER BY revision DESC LIMIT 11) v;
 n:=jsonb_array_length(page);SELECT coalesce(jsonb_agg(value ORDER BY ord),'[]'::jsonb) INTO items FROM jsonb_array_elements(page) WITH ORDINALITY a(value,ord) WHERE ord<=10;
 IF n>10 THEN next_revision:=(items->9->>'revision')::bigint;END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','declaration_review_only','org_id',p_org,'actor_id',p_actor,'shift_plan_id',p_shift,'source_snapshot',src,'source_sha256',source_hash,'latest_review',latest,'review_stale',latest IS NOT NULL AND latest->>'source_sha256'<>source_hash,'items',items,'has_more',n>10,'next_cursor',next_revision);
END $$;
REVOKE ALL ON FUNCTION public.save_shift_review(uuid,uuid,uuid,jsonb),public.read_shift_reviews(uuid,uuid,uuid,uuid,bigint) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_shift_review(uuid,uuid,uuid,jsonb),public.read_shift_reviews(uuid,uuid,uuid,uuid,bigint) TO service_role;
COMMIT;
