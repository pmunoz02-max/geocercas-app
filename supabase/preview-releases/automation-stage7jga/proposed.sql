-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Read-only occurrence history and current linked states. No mutation or execution.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE INDEX operation_automation_occurrences_rule_history_idx ON public.operation_automation_occurrences(org_id,recurrence_id,recorded_at DESC,id DESC);
CREATE FUNCTION operation_automation_private.occurrence_history_document(o public.operation_automation_occurrences) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
 SELECT jsonb_build_object('id',o.id,'org_id',o.org_id,'operation_id',o.operation_id,'actor_id',o.actor_id,'recurrence_id',o.recurrence_id,'recurrence_version',o.recurrence_version::text,
 'local_date',o.local_date::text,'time_zone',o.recurrence_snapshot->>'time_zone','local_time',o.recurrence_snapshot->>'local_time',
 'template_job_id',o.recurrence_snapshot->>'template_job_id','request_sha256',o.recurrence_snapshot->>'request_sha256',
 'due_at',to_char(o.due_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'expires_at',to_char(o.expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'recorded_at',to_char(o.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'schedule_id',o.schedule_id,
 'current_recurrence',jsonb_build_object('status',r.status,'version',r.version::text,'updated_at',to_char(r.updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')),
 'current_schedule',operation_automation_private.schedule_document(s))
 FROM public.operation_automation_recurrences r JOIN public.operation_automation_schedules s ON s.org_id=r.org_id AND s.id=o.schedule_id
 WHERE r.org_id=o.org_id AND r.id=o.recurrence_id
$$;
CREATE FUNCTION public.read_operation_automation_occurrences(p_org uuid,p_actor uuid,p_id uuid DEFAULT NULL,p_recurrence uuid DEFAULT NULL,p_before jsonb DEFAULT NULL,p_limit integer DEFAULT 25) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE cutoff timestamptz:=statement_timestamp(); before_at timestamptz; before_id uuid; key text; result jsonb; o public.operation_automation_occurrences%ROWTYPE;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 25 OR (p_id IS NOT NULL AND (p_recurrence IS NOT NULL OR p_before IS NOT NULL)) THEN RAISE EXCEPTION 'invalid_query' USING ERRCODE='22023'; END IF;
 IF p_id IS NOT NULL THEN
  SELECT * INTO o FROM public.operation_automation_occurrences WHERE org_id=p_org AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'occurrence_not_found' USING ERRCODE='P0002'; END IF;
  result:=jsonb_build_object('item',operation_automation_private.occurrence_history_document(o));
 ELSE
  IF p_recurrence IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.operation_automation_recurrences WHERE org_id=p_org AND id=p_recurrence) THEN RAISE EXCEPTION 'recurrence_not_found' USING ERRCODE='P0002'; END IF;
  IF p_before IS NOT NULL THEN
   IF jsonb_typeof(p_before) IS DISTINCT FROM 'object' OR octet_length(p_before::text)>1024 OR NOT p_before ?& ARRAY['history_cutoff','before_at','before_id','recurrence_id'] OR p_before-ARRAY['history_cutoff','before_at','before_id','recurrence_id']<>'{}'::jsonb
   OR jsonb_typeof(p_before->'before_id') IS DISTINCT FROM 'string' OR p_before->>'before_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   OR p_before->'recurrence_id' IS DISTINCT FROM coalesce(to_jsonb(p_recurrence),'null'::jsonb) THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
   FOREACH key IN ARRAY ARRAY['history_cutoff','before_at'] LOOP
    IF jsonb_typeof(p_before->key) IS DISTINCT FROM 'string' OR p_before->>key !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$' THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
   END LOOP;
   BEGIN cutoff:=(p_before->>'history_cutoff')::timestamptz; before_at:=(p_before->>'before_at')::timestamptz; before_id:=(p_before->>'before_id')::uuid;
   EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END;
   IF NOT isfinite(cutoff) OR NOT isfinite(before_at) OR before_at>cutoff OR cutoff>statement_timestamp() THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
  END IF;
  -- Keyset order is stable for immutable history; linked states are read at query time.
  WITH candidates AS MATERIALIZED (
   SELECT x.* FROM public.operation_automation_occurrences x WHERE x.org_id=p_org AND (p_recurrence IS NULL OR x.recurrence_id=p_recurrence)
    AND x.recorded_at<=cutoff AND (before_at IS NULL OR (x.recorded_at,x.id)<(before_at,before_id))
   ORDER BY x.recorded_at DESC,x.id DESC LIMIT p_limit+1
  ), page AS MATERIALIZED (SELECT * FROM candidates ORDER BY recorded_at DESC,id DESC LIMIT p_limit)
  SELECT jsonb_build_object('items',coalesce(jsonb_agg(operation_automation_private.occurrence_history_document(page::public.operation_automation_occurrences) ORDER BY page.recorded_at DESC,page.id DESC),'[]'::jsonb),
   'recurrence_id',p_recurrence,'history_cutoff',to_char(cutoff AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
   'has_more',(SELECT count(*)>p_limit FROM candidates),
   'next_cursor',CASE WHEN (SELECT count(*)>p_limit FROM candidates) THEN (SELECT jsonb_build_object('history_cutoff',to_char(cutoff AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'before_at',to_char(recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'before_id',id,'recurrence_id',p_recurrence) FROM page ORDER BY recorded_at,id LIMIT 1) ELSE NULL END)
  INTO result FROM page;
 END IF;
 RETURN jsonb_build_object('schema_version',1,'kind',CASE WHEN p_id IS NULL THEN 'automation_occurrence_history' ELSE 'automation_occurrence_detail' END,'org_id',p_org,'user_id',p_actor,
  'read_only',true,'execution_enabled',false,'linked_states_as_of_query',true,'queried_at',to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))||result;
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.occurrence_history_document(public.operation_automation_occurrences) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.read_operation_automation_occurrences(uuid,uuid,uuid,uuid,jsonb,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operation_automation_occurrences(uuid,uuid,uuid,uuid,jsonb,integer) TO service_role;
COMMENT ON FUNCTION public.read_operation_automation_occurrences(uuid,uuid,uuid,uuid,jsonb,integer) IS '7J-G-A read-only org manager history/detail. Stable creation cutoff is not a historical snapshot of linked rule/schedule states. No receipt access for another actor; no commands, files or private links returned.';
NOTIFY pgrst,'reload schema';
COMMIT;
