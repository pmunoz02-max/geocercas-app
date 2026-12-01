-- REVIEW ONLY: Preview mujwsfhkocsuuahlrssn. Exact approval required before remote use.
-- Informational bounded selection; no reservation, materialization, dispatch or cron.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE FUNCTION operation_automation_private.occurrence_candidates_page(p_org uuid,p_actor uuid,p_from timestamptz,p_after uuid,p_limit integer) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' AS $$
DECLARE r public.operation_automation_recurrences%ROWTYPE; doc jsonb; projection jsonb; slot jsonb;
 rules jsonb:='[]'; items jsonb:='[]'; last_id uuid; more boolean; excluded integer; eligible boolean; slots integer;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 5 OR p_from IS NULL OR NOT isfinite(p_from)
 OR p_from<timestamptz '2000-01-02Z' OR p_from>=timestamptz '2100-12-20Z' THEN RAISE EXCEPTION 'invalid_selection' USING ERRCODE='22023'; END IF;
 FOR r IN SELECT * FROM public.operation_automation_recurrences WHERE org_id=p_org AND status='active' AND (p_after IS NULL OR id>p_after) ORDER BY id LIMIT p_limit LOOP
  last_id:=r.id; doc:=operation_automation_private.recurrence_document(r);
  eligible:=(doc->>'creator_active')::boolean AND (doc->>'source_versions_current')::boolean;
  excluded:=0; slots:=NULL;
  IF eligible THEN
   projection:=public.resolve_operation_automation_recurrence(p_org,p_actor,r.id,p_from,1,10);
   -- Never silently discard slots if a future timezone policy exceeds the resolver limit.
   IF (projection->>'has_more')::boolean THEN RAISE EXCEPTION 'selection_resolution_overflow' USING ERRCODE='54000'; END IF;
   slots:=(projection->>'count')::integer;
   FOR slot IN SELECT value FROM jsonb_array_elements(projection->'slots') LOOP
    IF EXISTS(SELECT 1 FROM public.operation_automation_occurrences WHERE org_id=p_org AND recurrence_id=r.id AND local_date=(slot->>'local_date')::date) THEN excluded:=excluded+1;
    ELSE
     items:=items||jsonb_build_array(slot||jsonb_build_object('org_id',p_org,'recurrence_id',r.id,'recurrence_version',r.version::text,
      'time_zone',r.time_zone,'template_job_id',r.template_job_id,'request_sha256',r.request_sha256,
      'creator_active',true,'source_versions_current',true));
    END IF;
   END LOOP;
  END IF;
  rules:=rules||jsonb_build_array(jsonb_build_object('id',r.id,'version',r.version::text,'creator_active',doc->'creator_active',
   'source_versions_current',doc->'source_versions_current','eligible',eligible,'resolved_count',slots,'already_materialized_count',excluded));
 END LOOP;
 SELECT coalesce(jsonb_agg(value ORDER BY value->>'due_at',value->>'recurrence_id',value->>'local_date'),'[]'::jsonb) INTO items FROM jsonb_array_elements(items);
 more:=last_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.operation_automation_recurrences WHERE org_id=p_org AND status='active' AND id>last_id);
 RETURN jsonb_build_object('rules',rules,'items',items,'examined_count',jsonb_array_length(rules),'candidate_count',jsonb_array_length(items),
  'has_more',more,'last_id',CASE WHEN more THEN last_id ELSE NULL END);
END $$;
CREATE FUNCTION public.read_operation_automation_occurrence_candidates(p_org uuid,p_actor uuid,p_cursor jsonb DEFAULT NULL,p_limit integer DEFAULT 5) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE origin timestamptz:=statement_timestamp()+interval '2 minutes'; after_id uuid; result jsonb;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'invalid_selection' USING ERRCODE='22023'; END IF;
 IF p_cursor IS NOT NULL THEN
  IF jsonb_typeof(p_cursor) IS DISTINCT FROM 'object' OR octet_length(p_cursor::text)>1024
   OR NOT p_cursor ?& ARRAY['org_id','user_id','from','after_id','limit'] OR p_cursor-ARRAY['org_id','user_id','from','after_id','limit']<>'{}'::jsonb
   OR p_cursor->'org_id' IS DISTINCT FROM to_jsonb(p_org) OR p_cursor->'user_id' IS DISTINCT FROM to_jsonb(p_actor)
   OR p_cursor->'limit' IS DISTINCT FROM to_jsonb(p_limit)
   OR jsonb_typeof(p_cursor->'after_id') IS DISTINCT FROM 'string' OR p_cursor->>'after_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   OR jsonb_typeof(p_cursor->'from') IS DISTINCT FROM 'string' OR p_cursor->>'from' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$'
  THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END IF;
  BEGIN origin:=(p_cursor->>'from')::timestamptz; after_id:=(p_cursor->>'after_id')::uuid;
  EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RAISE EXCEPTION 'invalid_cursor' USING ERRCODE='22023'; END;
  -- Unsigned navigation data, never authority. Expired review must start again.
  IF NOT isfinite(origin) OR origin>statement_timestamp()+interval '2 minutes' OR origin<statement_timestamp()-interval '28 minutes'
  THEN RAISE EXCEPTION 'selection_expired' USING ERRCODE='22023'; END IF;
 END IF;
 result:=operation_automation_private.occurrence_candidates_page(p_org,p_actor,origin,after_id,p_limit);
 RETURN jsonb_build_object('schema_version',1,'kind','automation_occurrence_candidates','org_id',p_org,'user_id',p_actor,
  'selection_only',true,'execution_enabled',false,'requires_revalidation',true,'states_as_of_query',true,'ordering_scope','page',
  'snapshot_at',to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'from',to_char(origin AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'until',to_char((origin+interval '24 hours') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'limit',p_limit,
  'next_cursor',CASE WHEN (result->>'has_more')::boolean THEN jsonb_build_object('org_id',p_org,'user_id',p_actor,'from',to_char(origin AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'after_id',result->'last_id','limit',p_limit) ELSE NULL END)
  ||(result-'last_id');
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.occurrence_candidates_page(uuid,uuid,timestamptz,uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.read_operation_automation_occurrence_candidates(uuid,uuid,jsonb,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operation_automation_occurrence_candidates(uuid,uuid,jsonb,integer) TO service_role;
COMMENT ON FUNCTION public.read_operation_automation_occurrence_candidates(uuid,uuid,jsonb,integer) IS '7K-A read-only bounded active-rule page. Unsigned cursor retains 24h horizon for at most30min; current states are not a snapshot across pages. No reservations or execution; revalidate through materializer.';
NOTIFY pgrst,'reload schema';
COMMIT;
