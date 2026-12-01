-- REVIEW ONLY: exclusively Preview mujwsfhkocsuuahlrssn; exact approval required.
-- Selection only. No schedule mutation, reservation, dispatch, worker or cron.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE FUNCTION public.read_operation_automation_dispatch_candidates(p_org uuid,p_actor uuid,p_limit integer DEFAULT 5) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE moment timestamptz:=statement_timestamp(); result jsonb;
BEGIN
 -- PostgREST STABLE calls are read-only: authorization must not take row locks.
 IF coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role','')<>'service_role'
 OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=p_org AND active IS TRUE AND suspended IS FALSE)
 OR NOT EXISTS(SELECT 1 FROM public.org_members WHERE org_id=p_org AND user_id=p_actor AND is_active IS TRUE AND role IN ('owner','admin'))
 OR NOT EXISTS(SELECT 1 FROM public.memberships WHERE org_id=p_org AND user_id=p_actor AND revoked_at IS NULL AND role IN ('owner','admin'))
 THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_limit IS NULL OR p_limit<1 OR p_limit>5 THEN RAISE EXCEPTION 'invalid_limit' USING ERRCODE='22023'; END IF;
 WITH pending AS MATERIALIZED (
  SELECT * FROM public.operation_automation_schedules WHERE org_id=p_org AND status='pending'
 ), due AS (
  SELECT * FROM pending WHERE due_at<=moment AND expires_at>moment
 ), limited AS (
  SELECT * FROM due ORDER BY due_at,id LIMIT p_limit
 )
 SELECT jsonb_build_object(
  'schema_version',1,'kind','automation_dispatch_candidates','org_id',p_org,'user_id',p_actor,
  'selection_only',true,'requires_revalidation',true,'execution_enabled',false,
  'snapshot_at',to_char(moment AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'limit',p_limit,'due_count',(SELECT count(*) FROM due),
  'expired_count',(SELECT count(*) FROM pending WHERE expires_at<=moment),
  'next_due_at',(SELECT to_char(min(due_at) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') FROM pending WHERE due_at>moment),
  'has_more',(SELECT count(*)>p_limit FROM due),
  'items',coalesce(jsonb_agg(
   operation_automation_private.schedule_document(s::public.operation_automation_schedules)
   || jsonb_build_object(
    'scheduled_actor_active',
     EXISTS(SELECT 1 FROM public.org_members m WHERE m.org_id=p_org AND m.user_id=s.scheduled_by AND m.is_active IS TRUE AND m.role IN ('owner','admin'))
     AND EXISTS(SELECT 1 FROM public.memberships m WHERE m.org_id=p_org AND m.user_id=s.scheduled_by AND m.revoked_at IS NULL AND m.role IN ('owner','admin')),
    'source_versions_current',
     (SELECT count(*) BETWEEN 1 AND 50 AND coalesce(bool_and(w.id IS NOT NULL AND w.version IS NOT DISTINCT FROM r.expected_version),false)
      FROM public.operation_automation_job_orders r LEFT JOIN public.work_orders w ON w.org_id=r.org_id AND w.id=r.work_order_id
      WHERE r.org_id=p_org AND r.job_id=s.template_job_id)
   ) ORDER BY s.due_at,s.id),'[]'::jsonb)
 ) INTO result FROM limited s;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.read_operation_automation_dispatch_candidates(uuid,uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operation_automation_dispatch_candidates(uuid,uuid,integer) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
