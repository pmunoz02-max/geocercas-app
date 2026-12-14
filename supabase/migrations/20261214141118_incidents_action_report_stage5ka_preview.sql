-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. Additive service-only reader; no business writes.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_incident_action_report(p_org uuid,p_actor uuid,p_filters jsonb DEFAULT '{}'::jsonb,p_after uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE cut timestamptz:=statement_timestamp(); filt jsonb; iid uuid; rid uuid; state text; unassigned boolean; scope_value text; result jsonb; total_count integer;
BEGIN
 PERFORM incident_triage_private.authorize_manager(p_org,p_actor,false);
 IF jsonb_typeof(p_filters) IS DISTINCT FROM 'object' OR p_filters-ARRAY['incident_id','responsible_id','status','unassigned_only','due_scope']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 filt:=jsonb_build_object('incident_id',null,'responsible_id',null,'status',null,'unassigned_only',false,'due_scope','all')||p_filters;
 IF (filt->'incident_id'<>'null'::jsonb AND (jsonb_typeof(filt->'incident_id')<>'string' OR NOT(filt->>'incident_id'~'^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'))) OR
 (filt->'responsible_id'<>'null'::jsonb AND (jsonb_typeof(filt->'responsible_id')<>'string' OR NOT(filt->>'responsible_id'~'^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'))) OR
 (filt->'status'<>'null'::jsonb AND (jsonb_typeof(filt->'status')<>'string' OR filt->>'status' NOT IN ('pending','in_progress','completed','cancelled'))) OR
 jsonb_typeof(filt->'unassigned_only')<>'boolean' OR jsonb_typeof(filt->'due_scope')<>'string' OR filt->>'due_scope' NOT IN ('all','open_overdue','open_without_due','completed_late') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 iid:=(filt->>'incident_id')::uuid;rid:=(filt->>'responsible_id')::uuid;state:=filt->>'status';unassigned:=(filt->>'unassigned_only')::boolean;scope_value:=filt->>'due_scope';
 IF unassigned AND rid IS NOT NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023';END IF;
 WITH matched AS MATERIALIZED (
  SELECT a.id,a.incident_id,i.title AS incident_title,i.status::text AS incident_status,i.version::text AS incident_version,a.title AS action_title,a.status::text AS status,a.responsible_id,a.responsible_snapshot,a.version::text AS version,a.due_at,a.due_timezone,a.finished_at,a.created_at,a.updated_at
  FROM public.incident_corrective_actions a JOIN public.incidents i ON i.org_id=a.org_id AND i.id=a.incident_id
  WHERE a.org_id=p_org AND (iid IS NULL OR a.incident_id=iid) AND (rid IS NULL OR a.responsible_id=rid) AND (NOT unassigned OR a.responsible_id IS NULL) AND (state IS NULL OR a.status::text=state)
  AND (scope_value='all' OR scope_value='open_overdue' AND a.status IN ('pending','in_progress') AND a.due_at<cut OR scope_value='open_without_due' AND a.status IN ('pending','in_progress') AND a.due_at IS NULL OR scope_value='completed_late' AND a.status='completed' AND a.finished_at>a.due_at)
  ORDER BY a.id LIMIT 10001
 ), counts AS (
  SELECT count(*)::integer total,count(*) FILTER(WHERE status='pending')::integer pending,count(*) FILTER(WHERE status='in_progress')::integer in_progress,count(*) FILTER(WHERE status='completed')::integer completed,count(*) FILTER(WHERE status='cancelled')::integer cancelled,
  count(*) FILTER(WHERE status IN ('pending','in_progress'))::integer open,
  count(*) FILTER(WHERE status IN ('pending','in_progress') AND due_at<cut)::integer open_overdue,
  count(*) FILTER(WHERE status IN ('pending','in_progress') AND due_at>=cut)::integer open_not_overdue,
  count(*) FILTER(WHERE status IN ('pending','in_progress') AND due_at IS NULL)::integer open_without_due,
  count(*) FILTER(WHERE status='completed' AND finished_at<=due_at)::integer completed_on_time,
  count(*) FILTER(WHERE status='completed' AND finished_at>due_at)::integer completed_late,
  count(*) FILTER(WHERE status='completed' AND due_at IS NULL)::integer completed_without_due,
  count(*) FILTER(WHERE responsible_id IS NULL)::integer without_responsible FROM matched
 ), page AS (SELECT *,row_number() OVER(ORDER BY id) AS n FROM matched WHERE p_after IS NULL OR id>p_after ORDER BY id LIMIT 101)
 SELECT c.total,jsonb_build_object('schema_version',1,'kind','incident_action_report','org_id',p_org,'user_id',p_actor,'manager',true,'as_of',to_char(cut,'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'time_basis','server_statement_time','filters',filt,
  'summary',to_jsonb(c)||jsonb_build_object('completion_denominator',c.total-c.cancelled,'completion_percent',round(100.0*c.completed/nullif(c.total-c.cancelled,0),2)),
  'items',(SELECT coalesce(jsonb_agg(to_jsonb(page)-'n' ORDER BY id) FILTER(WHERE n<=100),'[]'::jsonb) FROM page),
  'has_more',(SELECT count(*)>100 FROM page),'next_id',(SELECT CASE WHEN count(*)>100 THEN (array_agg(id ORDER BY id))[100] END FROM page)) INTO total_count,result FROM counts c;
 IF total_count>10000 THEN RAISE EXCEPTION 'report_limit' USING ERRCODE='54000';END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_incident_action_report(uuid,uuid,jsonb,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_incident_action_report(uuid,uuid,jsonb,uuid) TO service_role;
COMMIT;
