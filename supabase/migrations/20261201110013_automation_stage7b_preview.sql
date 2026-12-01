-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Service-only request/read RPCs. No worker, schedules, Storage or external delivery.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE FUNCTION operation_automation_private.canonical_request(p_request jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE r jsonb:=p_request; item jsonb; normalized jsonb:='[]'::jsonb; ids uuid[]:='{}'::uuid[];
 key text; oid uuid; ver bigint; start_at timestamptz; end_at timestamptz;
BEGIN

 IF r IS NULL OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR octet_length(r::text)>65536 THEN
  RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END IF;
 IF NOT r ?& ARRAY['schema_version','format','group_by','language','time_zone','from','to','orders'] OR
    r-ARRAY['schema_version','format','group_by','language','time_zone','from','to','orders']<>'{}'::jsonb OR
    r->'schema_version' IS DISTINCT FROM '1'::jsonb THEN
  RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END IF;
 FOREACH key IN ARRAY ARRAY['format','group_by','language','time_zone'] LOOP
  IF jsonb_typeof(r->key) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 END LOOP;
 IF r->>'format' NOT IN ('csv','xlsx') OR r->>'group_by' NOT IN ('order','person','crew','activity','geofence') OR
    r->>'language' NOT IN ('es','en','fr') OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=r->>'time_zone') THEN
  RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';
 END IF;
 IF (r->'from'='null'::jsonb)<>(r->'to'='null'::jsonb) THEN RAISE EXCEPTION 'invalid_period' USING ERRCODE='22023'; END IF;
 IF r->'from'<>'null'::jsonb THEN
  FOREACH key IN ARRAY ARRAY['from','to'] LOOP
   IF jsonb_typeof(r->key) IS DISTINCT FROM 'string' OR length(r->>key)>40 OR
      r->>key !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' THEN
    RAISE EXCEPTION 'invalid_period' USING ERRCODE='22023';
   END IF;
  END LOOP;
  start_at:=(r->>'from')::timestamptz;end_at:=(r->>'to')::timestamptz;
  IF NOT isfinite(start_at) OR NOT isfinite(end_at) OR start_at>=end_at THEN RAISE EXCEPTION 'invalid_period' USING ERRCODE='22023'; END IF;
  r:=jsonb_set(jsonb_set(r,'{from}',to_jsonb(to_char(start_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))),'{to}',to_jsonb(to_char(end_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 END IF;
 IF jsonb_typeof(r->'orders') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'invalid_orders' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(r->'orders') NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'invalid_orders' USING ERRCODE='22023'; END IF;
 -- Validate all references before canonical sorting and row locks.
 FOR item IN SELECT value FROM jsonb_array_elements(r->'orders') LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item ?& ARRAY['id','version'] OR item-ARRAY['id','version']<>'{}'::jsonb OR
     jsonb_typeof(item->'id') IS DISTINCT FROM 'string' OR jsonb_typeof(item->'version') IS DISTINCT FROM 'string' OR
     item->>'id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR
     item->>'version' !~ '^[1-9][0-9]{0,18}$' THEN RAISE EXCEPTION 'invalid_orders' USING ERRCODE='22023'; END IF;
  oid:=(item->>'id')::uuid;ver:=(item->>'version')::bigint;
  IF oid=ANY(ids) THEN RAISE EXCEPTION 'duplicate_order' USING ERRCODE='22023'; END IF;
  ids:=array_append(ids,oid);normalized:=normalized||jsonb_build_array(jsonb_build_object('id',oid,'version',ver::text));
 END LOOP;
 SELECT jsonb_agg(value ORDER BY value->>'id') INTO normalized FROM jsonb_array_elements(normalized);
 r:=jsonb_set(r,'{orders}',normalized); RETURN r;
END $$;
CREATE FUNCTION operation_automation_private.require_actor(p_org uuid,p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE AND role IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role IN ('owner','admin') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
END $$;
CREATE FUNCTION operation_automation_private.request_document(j public.operation_automation_jobs,p_actor uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
 SELECT jsonb_build_object('schema_version',1,'kind','automation_request','org_id',j.org_id,'user_id',p_actor,'execution_enabled',false,
  'job',jsonb_build_object('id',j.id,'org_id',j.org_id,'operation_id',j.operation_id,'requested_by',j.requested_by,'kind',j.kind,'status','requested','request',j.request,'request_sha256',j.request_sha256,'requested_at',to_char(j.requested_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')),
  'orders',(SELECT coalesce(jsonb_agg(jsonb_build_object('work_order_id',s.work_order_id,'expected_version',s.expected_version::text) ORDER BY s.work_order_id),'[]'::jsonb) FROM public.operation_automation_job_orders s WHERE s.org_id=j.org_id AND s.job_id=j.id),
  'events',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id,'version',e.event_version,'type',e.event_type,'actor_id',e.actor_id,'recorded_at',to_char(e.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'request_sha256',e.request_sha256) ORDER BY e.event_version),'[]'::jsonb) FROM public.operation_automation_events e WHERE e.org_id=j.org_id AND e.job_id=j.id))
$$;
CREATE FUNCTION public.request_operation_automation(p_org uuid,p_actor uuid,p_operation uuid,p_request jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE canonical jsonb; job public.operation_automation_jobs%ROWTYPE;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 canonical:=operation_automation_private.canonical_request(p_request);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_operation::text,71002));
 SELECT * INTO job FROM public.operation_automation_jobs WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF job.requested_by IS DISTINCT FROM p_actor OR job.kind<>'productivity_export' OR job.request IS DISTINCT FROM canonical THEN
   RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409';
  END IF;
  -- Replay precedes live source validation. Never create a new request or audit event here.
  RETURN operation_automation_private.request_document(job,p_actor);
 END IF;
 INSERT INTO public.operation_automation_jobs(org_id,operation_id,requested_by,kind,request)
 VALUES(p_org,p_operation,p_actor,'productivity_export',canonical) RETURNING * INTO job;
 RETURN operation_automation_private.request_document(job,p_actor);
END $$;
CREATE FUNCTION public.read_operation_automation(p_org uuid,p_actor uuid,p_mode text,p_id uuid DEFAULT NULL,p_cursor jsonb DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE job public.operation_automation_jobs%ROWTYPE; snap timestamptz:=statement_timestamp(); after_at timestamptz; after_id uuid; result jsonb; key text;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_mode IS NULL OR p_mode NOT IN ('requests','request','operation') OR (p_mode='requests' AND p_id IS NOT NULL) OR (p_mode<>'requests' AND (p_id IS NULL OR p_cursor IS NOT NULL)) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_mode<>'requests' THEN
  SELECT * INTO job FROM public.operation_automation_jobs WHERE org_id=p_org AND (CASE WHEN p_mode='request' THEN id=p_id ELSE operation_id=p_id END);
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  RETURN operation_automation_private.request_document(job,p_actor);
 END IF;
 IF p_cursor IS NOT NULL THEN
  IF jsonb_typeof(p_cursor) IS DISTINCT FROM 'object' OR NOT p_cursor ?& ARRAY['snapshot_at','after_at','after_id'] OR p_cursor-ARRAY['snapshot_at','after_at','after_id']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
  FOREACH key IN ARRAY ARRAY['snapshot_at','after_at'] LOOP
   IF jsonb_typeof(p_cursor->key) IS DISTINCT FROM 'string' OR p_cursor->>key !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$' THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
  END LOOP;
  IF jsonb_typeof(p_cursor->'after_id') IS DISTINCT FROM 'string' OR p_cursor->>'after_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
  snap:=(p_cursor->>'snapshot_at')::timestamptz;after_at:=(p_cursor->>'after_at')::timestamptz;after_id:=(p_cursor->>'after_id')::uuid;
  IF NOT isfinite(snap) OR NOT isfinite(after_at) OR after_at>snap OR snap>statement_timestamp() THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
 END IF;
 WITH candidates AS (
  SELECT * FROM public.operation_automation_jobs j WHERE j.org_id=p_org AND j.requested_at<=snap AND (p_cursor IS NULL OR (j.requested_at,j.id)<(after_at,after_id)) ORDER BY j.requested_at DESC,j.id DESC LIMIT 51
 ),limited AS (SELECT * FROM candidates ORDER BY requested_at DESC,id DESC LIMIT 50),last_row AS (SELECT * FROM limited ORDER BY requested_at,id LIMIT 1)
 SELECT jsonb_build_object('schema_version',1,'kind','automation_request_list','org_id',p_org,'user_id',p_actor,'execution_enabled',false,
  'snapshot_at',to_char(snap AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'items',coalesce(jsonb_agg(jsonb_build_object('id',l.id,'org_id',l.org_id,'operation_id',l.operation_id,'requested_by',l.requested_by,'kind',l.kind,'status','requested','requested_at',to_char(l.requested_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'request_sha256',l.request_sha256,'format',l.request->>'format','group_by',l.request->>'group_by','language',l.request->>'language','time_zone',l.request->>'time_zone','order_count',jsonb_array_length(l.request->'orders')) ORDER BY l.requested_at DESC,l.id DESC),'[]'::jsonb),
  'has_more',(SELECT count(*)>50 FROM candidates),
  'next_cursor',CASE WHEN (SELECT count(*)>50 FROM candidates) THEN (SELECT jsonb_build_object('snapshot_at',to_char(snap AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'after_at',to_char(requested_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'after_id',id) FROM last_row) ELSE NULL END) INTO result FROM limited l;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.canonical_request(jsonb),operation_automation_private.require_actor(uuid,uuid),operation_automation_private.request_document(public.operation_automation_jobs,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.request_operation_automation(uuid,uuid,uuid,jsonb),public.read_operation_automation(uuid,uuid,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.request_operation_automation(uuid,uuid,uuid,jsonb),public.read_operation_automation(uuid,uuid,text,uuid,jsonb) TO service_role;
COMMENT ON FUNCTION public.request_operation_automation(uuid,uuid,uuid,jsonb) IS 'Preview7B: service-only manager request/replay. Does not execute or deliver exports.';
COMMENT ON FUNCTION public.read_operation_automation(uuid,uuid,text,uuid,jsonb) IS 'Preview7B: scoped immutable request history with bounded keyset pagination.';
NOTIFY pgrst,'reload schema';
COMMIT;
