-- Preview mujwsfhkocsuuahlrssn only. Read-only compatibility fix; no table or write RPC changes.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE OR REPLACE FUNCTION public.read_operation_automation_schedule(p_org uuid,p_actor uuid,p_mode text,p_id uuid DEFAULT NULL,p_cursor jsonb DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE s public.operation_automation_schedules%ROWTYPE; op public.operation_automation_schedule_operations%ROWTYPE; snap timestamptz:=statement_timestamp(); after_at timestamptz; after_id uuid; key text; result jsonb;
BEGIN
 -- STABLE RPCs run in read-only PostgREST transactions. Keep authorization
 -- in this statement's snapshot without the write guard's FOR SHARE locks.
 IF coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role'
 OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role IN ('owner','admin'))
 THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_mode IS NULL OR p_mode NOT IN ('schedules','schedule','operation') OR (p_mode='schedules' AND p_id IS NOT NULL) OR (p_mode<>'schedules' AND (p_id IS NULL OR p_cursor IS NOT NULL)) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 IF p_mode='operation' THEN
  SELECT * INTO op FROM public.operation_automation_schedule_operations WHERE org_id=p_org AND operation_id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'schedule_operation_not_found' USING ERRCODE='P0002'; END IF;
  IF op.actor_id<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  RETURN op.receipt;
 ELSIF p_mode='schedule' THEN
  SELECT * INTO s FROM public.operation_automation_schedules WHERE org_id=p_org AND id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'schedule_not_found' USING ERRCODE='P0002'; END IF;
  SELECT jsonb_build_object('schema_version',1,'kind','automation_schedule','org_id',p_org,'user_id',p_actor,'execution_enabled',false,'schedule',operation_automation_private.schedule_document(s),
   'events',coalesce(jsonb_agg(jsonb_build_object('version',e.version::text,'status',e.status,'actor_id',e.actor_id,'recorded_at',to_char(e.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'request_sha256',e.request_sha256,'dispatched_job_id',e.dispatched_job_id) ORDER BY e.version),'[]'::jsonb)) INTO result
   FROM public.operation_automation_schedule_events e WHERE e.org_id=p_org AND e.schedule_id=s.id;
  RETURN result;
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
 WITH candidates AS (SELECT * FROM public.operation_automation_schedules q WHERE q.org_id=p_org AND q.created_at<=snap AND (p_cursor IS NULL OR (q.created_at,q.id)<(after_at,after_id)) ORDER BY q.created_at DESC,q.id DESC LIMIT 51),
 limited AS (SELECT * FROM candidates ORDER BY created_at DESC,id DESC LIMIT 50),last_row AS (SELECT * FROM limited ORDER BY created_at,id LIMIT 1)
 SELECT jsonb_build_object('schema_version',1,'kind','automation_schedule_list','org_id',p_org,'user_id',p_actor,'execution_enabled',false,'snapshot_at',to_char(snap AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'items',coalesce(jsonb_agg(operation_automation_private.schedule_document(l::public.operation_automation_schedules) ORDER BY l.created_at DESC,l.id DESC),'[]'::jsonb),'has_more',(SELECT count(*)>50 FROM candidates),
 'next_cursor',CASE WHEN (SELECT count(*)>50 FROM candidates) THEN (SELECT jsonb_build_object('snapshot_at',to_char(snap AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'after_at',to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'after_id',id) FROM last_row) ELSE NULL END)
 INTO result FROM limited l;
 RETURN result;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
