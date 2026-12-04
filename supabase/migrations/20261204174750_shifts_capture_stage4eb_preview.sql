-- REVIEW ONLY: Preview mujwsfhkocsuuahlrssn. Exact authorization required.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION operation_shifts_private.capture_authorize(p_org uuid,p_actor uuid,p_runtime_hash text,p_write boolean) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r text;
BEGIN
 IF coalesce(current_setting('request.jwt.claims',true),'{}')::jsonb->>'role' IS DISTINCT FROM 'service_role'
 OR p_org IS NULL OR p_actor IS NULL OR p_write IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT role INTO r FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE FOR SHARE;
 IF NOT FOUND OR r NOT IN ('owner','admin','tracker') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role::text=r FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_runtime_hash IS NOT NULL THEN
  IF r<>'tracker' OR p_runtime_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM public.tracker_runtime_sessions WHERE access_token_hash=p_runtime_hash AND org_id=p_org AND tracker_user_id=p_actor
   AND active IS TRUE AND revoked_at IS NULL AND expires_at>clock_timestamp() FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 IF p_write THEN
  PERFORM 1 FROM public.org_operations_settings WHERE org_id=p_org AND enabled IS TRUE FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN r;
END $$;

CREATE FUNCTION operation_shifts_private.capture_receipt(c public.operation_shift_captures) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','declared_shift_capture_only','org_id',c.org_id,'actor_id',c.actor_id,
  'capture',to_jsonb(c)-'payload_sha256');
$$;

CREATE FUNCTION public.save_shift_capture(p_org uuid,p_actor uuid,p_operation uuid,p_data jsonb,p_runtime_hash text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE s public.operation_shift_plans%ROWTYPE; pe public.personal%ROWTYPE; c public.operation_shift_captures%ROWTYPE;
 h text; shift_id uuid; person_id uuid; declared timestamptz; kind text; loc text; lat numeric; lng numeric; acc numeric; expected bigint;
BEGIN
 PERFORM operation_shifts_private.capture_authorize(p_org,p_actor,p_runtime_hash,true);
 IF p_operation IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>8192
 OR p_data-ARRAY['shift_plan_id','expected_plan_version','capture_kind','declared_at','location_status','latitude','longitude','accuracy_m']<>'{}'::jsonb
 OR (SELECT count(*) FROM jsonb_object_keys(p_data))<>8
 OR EXISTS(SELECT FROM unnest(ARRAY['shift_plan_id','capture_kind','declared_at','location_status']) k WHERE jsonb_typeof(p_data->k) IS DISTINCT FROM 'string')
 OR jsonb_typeof(p_data->'expected_plan_version') IS DISTINCT FROM 'number' OR (p_data->>'expected_plan_version') !~ '^[1-9][0-9]{0,14}$'
 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 shift_id:=(p_data->>'shift_plan_id')::uuid; expected:=(p_data->>'expected_plan_version')::bigint;
 kind:=p_data->>'capture_kind';loc:=p_data->>'location_status';
 IF kind NOT IN ('check_in','check_out') OR loc NOT IN ('reported','unavailable') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_data->>'declared_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$' THEN RAISE EXCEPTION 'invalid_capture_time' USING ERRCODE='22023'; END IF;
 declared:=(p_data->>'declared_at')::timestamptz;
 IF NOT isfinite(declared) OR to_char(declared AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')<>p_data->>'declared_at' THEN RAISE EXCEPTION 'invalid_capture_time' USING ERRCODE='22023'; END IF;
 IF loc='unavailable' THEN
  IF p_data->'latitude'<>'null'::jsonb OR p_data->'longitude'<>'null'::jsonb OR p_data->'accuracy_m'<>'null'::jsonb THEN RAISE EXCEPTION 'invalid_capture_location' USING ERRCODE='22023'; END IF;
 ELSE
  IF EXISTS(SELECT FROM unnest(ARRAY['latitude','longitude','accuracy_m']) k WHERE jsonb_typeof(p_data->k) IS DISTINCT FROM 'number') THEN RAISE EXCEPTION 'invalid_capture_location' USING ERRCODE='22023'; END IF;
  lat:=(p_data->>'latitude')::numeric;lng:=(p_data->>'longitude')::numeric;acc:=(p_data->>'accuracy_m')::numeric;
  IF lat NOT BETWEEN -90 AND 90 OR lng NOT BETWEEN -180 AND 180 OR acc NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'invalid_capture_location' USING ERRCODE='22023'; END IF;
 END IF;
 -- Same lock used by plan writers; serialize identity/plan changes and two capture UUIDs.
 SELECT personal_id INTO person_id FROM public.operation_shift_plans WHERE org_id=p_org AND id=shift_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('shift-person:'||p_org::text||':'||person_id::text,0));
 SELECT * INTO s FROM public.operation_shift_plans WHERE org_id=p_org AND id=shift_id FOR SHARE;
 SELECT * INTO pe FROM public.personal WHERE org_id=p_org AND id=s.personal_id AND user_id=p_actor AND vigente IS TRUE AND is_deleted IS FALSE FOR SHARE;
 IF NOT FOUND OR s.published_context->>'capture_user_id' IS DISTINCT FROM p_actor::text THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF (pe.fecha_inicio IS NOT NULL AND pe.fecha_inicio>(s.planned_start AT TIME ZONE s.time_zone)::date)
 OR (pe.fecha_fin IS NOT NULL AND pe.fecha_fin<((s.planned_end-interval '1 microsecond') AT TIME ZONE s.time_zone)::date) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('shift-capture-operation:'||p_org::text||':'||p_actor::text||':'||p_operation::text,0));
 PERFORM operation_shifts_private.capture_authorize(p_org,p_actor,p_runtime_hash,true);
 h:=encode(sha256(convert_to(jsonb_build_object('org',p_org,'actor',p_actor,'data',p_data)::text,'UTF8')),'hex');
 SELECT * INTO c FROM public.operation_shift_captures WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF c.payload_sha256<>h THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN operation_shifts_private.capture_receipt(c);
 END IF;
 IF s.status<>'published' THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='PT409'; END IF;
 IF s.version<>expected THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
 IF s.work_order_id IS NOT NULL THEN
  PERFORM 1 FROM public.work_orders WHERE org_id=p_org AND id=s.work_order_id AND status IN ('ready','in_progress','paused') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='PT409'; END IF;
  PERFORM 1 FROM public.work_order_participants WHERE org_id=p_org AND work_order_id=s.work_order_id AND personal_id=s.personal_id AND active IS TRUE FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 IF declared>clock_timestamp()+interval '5 minutes' THEN RAISE EXCEPTION 'invalid_capture_time' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT FROM public.operation_shift_captures WHERE org_id=p_org AND shift_plan_id=shift_id AND capture_kind=kind) THEN RAISE EXCEPTION 'capture_conflict' USING ERRCODE='PT409'; END IF;
 IF EXISTS(SELECT FROM public.operation_shift_captures WHERE org_id=p_org AND shift_plan_id=shift_id AND
  ((kind='check_in' AND declared>=declared_at) OR (kind='check_out' AND declared<=declared_at))) THEN RAISE EXCEPTION 'capture_sequence_conflict' USING ERRCODE='PT409'; END IF;
 INSERT INTO public.operation_shift_captures(org_id,shift_plan_id,personal_id,actor_id,operation_id,payload_sha256,capture_kind,declared_at,location_status,latitude,longitude,accuracy_m)
 VALUES(p_org,shift_id,s.personal_id,p_actor,p_operation,h,kind,declared,loc,lat,lng,acc) RETURNING * INTO c;
 RETURN operation_shifts_private.capture_receipt(c);
END $$;

CREATE FUNCTION public.read_shift_captures(p_org uuid,p_actor uuid,p_shift uuid DEFAULT NULL,p_operation uuid DEFAULT NULL,p_runtime_hash text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE r text;s public.operation_shift_plans%ROWTYPE;c public.operation_shift_captures%ROWTYPE;items jsonb;
BEGIN
 r:=operation_shifts_private.capture_authorize(p_org,p_actor,p_runtime_hash,false);
 IF (p_shift IS NULL)=(p_operation IS NULL) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_operation IS NOT NULL THEN
  SELECT * INTO c FROM public.operation_shift_captures WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  p_shift:=c.shift_plan_id;
 END IF;
 SELECT * INTO s FROM public.operation_shift_plans WHERE org_id=p_org AND id=p_shift FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 IF p_operation IS NOT NULL OR r='tracker' THEN
  PERFORM 1 FROM public.personal WHERE org_id=p_org AND id=s.personal_id AND user_id=p_actor AND vigente IS TRUE AND is_deleted IS FALSE FOR SHARE;
  IF NOT FOUND OR s.published_context->>'capture_user_id' IS DISTINCT FROM p_actor::text THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 PERFORM operation_shifts_private.capture_authorize(p_org,p_actor,p_runtime_hash,false);
 IF p_operation IS NOT NULL THEN RETURN operation_shifts_private.capture_receipt(c); END IF;
 SELECT jsonb_agg(doc ORDER BY dt,id) INTO items FROM (SELECT (to_jsonb(e)-'payload_sha256') doc,e.declared_at dt,e.id FROM public.operation_shift_captures e WHERE e.org_id=p_org AND e.shift_plan_id=p_shift ORDER BY e.declared_at,e.id LIMIT 3) q;
 IF jsonb_array_length(coalesce(items,'[]'::jsonb))>2 THEN RAISE EXCEPTION 'invalid_source'; END IF;
 RETURN jsonb_build_object('schema_version',1,'kind','declared_shift_capture_only','org_id',p_org,'actor_id',p_actor,'shift_plan_id',p_shift,'items',coalesce(items,'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION operation_shifts_private.capture_authorize(uuid,uuid,text,boolean),operation_shifts_private.capture_receipt(public.operation_shift_captures) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.save_shift_capture(uuid,uuid,uuid,jsonb,text),public.read_shift_captures(uuid,uuid,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_shift_capture(uuid,uuid,uuid,jsonb,text),public.read_shift_captures(uuid,uuid,uuid,uuid,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
