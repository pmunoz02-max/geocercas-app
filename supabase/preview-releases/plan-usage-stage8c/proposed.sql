-- Local review artifact. No hosted installation authorized by its existence.
-- Informational reads only. No billing, quotas, captures, cron or worker changes.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_organization_plan_usage(p_org uuid,p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path='' SET "TimeZone"='UTC'
SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE moment timestamptz:=statement_timestamp();start_at timestamptz;reset_at timestamptz;
 components jsonb;records_total numeric;active_geofences bigint;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 start_at:=date_trunc('month',moment);
 reset_at:=start_at+interval '1 month';
 SELECT jsonb_build_object(
  'forms',(SELECT count(*)::text FROM public.dynamic_form_responses WHERE org_id=p_org AND received_at>=start_at AND received_at<moment),
  'incidents',(SELECT count(*)::text FROM public.incidents WHERE org_id=p_org AND received_at>=start_at AND received_at<moment),
  'actions',(SELECT count(*)::text FROM public.incident_corrective_actions WHERE org_id=p_org AND created_at>=start_at AND created_at<moment),
  'visits',(SELECT count(*)::text FROM public.field_visits WHERE org_id=p_org AND created_at>=start_at AND created_at<moment),
  'progress',(SELECT count(*)::text FROM public.work_progress_entries WHERE org_id=p_org AND recorded_at>=start_at AND recorded_at<moment),
  'captures',(SELECT count(*)::text FROM public.operation_shift_captures WHERE org_id=p_org AND received_at>=start_at AND received_at<moment)
 ) INTO components;
 SELECT sum(value::numeric) INTO records_total FROM jsonb_each_text(components);
 SELECT count(*) INTO active_geofences FROM public.geofences WHERE org_id=p_org AND active IS TRUE;
 RETURN jsonb_build_object('schema_version',1,'kind','plan_usage','org_id',p_org,'user_id',p_actor,
  'queried_at',moment,'from',start_at,'reset_at',reset_at,'components',components,
  'metrics',jsonb_build_object(
   'records',jsonb_build_object('status','measured','value',records_total::text),
   'geofences',jsonb_build_object('status','measured','value',active_geofences::text),
   'trackers',jsonb_build_object('status','not_measured','value',NULL),
   'gpsPoints',jsonb_build_object('status','not_measured','value',NULL),
   'storageBytes',jsonb_build_object('status','not_measured','value',NULL),
   'transferBytes',jsonb_build_object('status','not_measured','value',NULL),
   'generatedReports',jsonb_build_object('status','not_measured','value',NULL)),
  'enforcement_enabled',false,'billing_changed',false);
END $$;
REVOKE ALL ON FUNCTION public.read_organization_plan_usage(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_organization_plan_usage(uuid,uuid) TO service_role;
COMMIT;
