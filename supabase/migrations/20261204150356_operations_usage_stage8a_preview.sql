-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. Usage counts, no billing changes.
BEGIN;SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_operations_usage(p_org uuid,p_actor uuid,p_days integer DEFAULT 30) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' SET timezone='UTC' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE moment timestamptz:=statement_timestamp();from_at timestamptz;result jsonb;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_days IS NULL OR p_days NOT IN(7,30,90) THEN RAISE EXCEPTION 'invalid_usage_period' USING ERRCODE='22023'; END IF;
 from_at:=moment-make_interval(days=>p_days);
 WITH progress AS (
  SELECT e.review_status,s.actor_id FROM public.work_progress_entries e
  JOIN public.work_execution_sessions s ON s.org_id=e.org_id AND s.id=e.session_id
  WHERE e.org_id=p_org AND e.recorded_at>=from_at AND e.recorded_at<moment
 ),forms AS (SELECT actor_id FROM public.dynamic_form_responses WHERE org_id=p_org AND received_at>=from_at AND received_at<moment),
 incidents AS (SELECT author_id FROM public.incidents WHERE org_id=p_org AND received_at>=from_at AND received_at<moment),
 photos AS (SELECT byte_size FROM public.work_progress_photos WHERE org_id=p_org AND received_at>=from_at AND received_at<moment),
 contributors AS (SELECT actor_id AS id FROM progress UNION SELECT actor_id FROM forms UNION SELECT author_id FROM incidents)
 SELECT jsonb_build_object(
  'orders_created',(SELECT count(*)::text FROM public.work_orders WHERE org_id=p_org AND created_at>=from_at AND created_at<moment),
  'progress_recorded',(SELECT count(*)::text FROM progress),
  'progress_pending',(SELECT count(*)::text FROM progress WHERE review_status='pending'),
  'progress_approved',(SELECT count(*)::text FROM progress WHERE review_status='approved'),
  'progress_rejected',(SELECT count(*)::text FROM progress WHERE review_status='rejected'),
  'forms_received',(SELECT count(*)::text FROM forms),'incidents_received',(SELECT count(*)::text FROM incidents),
  'photo_references_received',(SELECT count(*)::text FROM photos),'photo_declared_bytes',(SELECT coalesce(sum(byte_size),0)::text FROM photos),
  'active_contributors',(SELECT count(*)::text FROM contributors WHERE id IS NOT NULL)) INTO result;
 RETURN jsonb_build_object('schema_version',1,'kind','operations_usage','org_id',p_org,'user_id',p_actor,
  'queried_at',moment,'from',from_at,'to',moment,'days',p_days,'counts',result,
  'cost_amount',NULL,'currency',NULL,'cost_status','not_measured','billing_changed',false);
END $$;
REVOKE ALL ON FUNCTION public.read_operations_usage(uuid,uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operations_usage(uuid,uuid,integer) TO service_role;
NOTIFY pgrst,'reload schema';COMMIT;
