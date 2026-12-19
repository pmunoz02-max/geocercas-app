-- Review only. No hosted installation authorized by this file.
-- Counts existing confirmation receipts; never generates or downloads a report.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_organization_report_usage(p_org uuid,p_actor uuid,p_as_of timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path='' SET "TimeZone"='UTC'
SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE moment timestamptz:=statement_timestamp();start_at timestamptz;total bigint;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 IF p_as_of IS NULL OR NOT isfinite(p_as_of) OR p_as_of>moment OR p_as_of<moment-interval '1 minute' THEN
  RAISE EXCEPTION 'invalid_usage_snapshot' USING ERRCODE='22023';
 END IF;
 start_at:=date_trunc('month',p_as_of);
 -- Immutable receipt; UNIQUE(org_id,job_id) counts one confirmed artifact per job.
 SELECT count(*) INTO total FROM public.operation_automation_artifacts
 WHERE org_id=p_org AND verified_at>=start_at AND verified_at<p_as_of;
 RETURN jsonb_build_object('kind','report_usage','org_id',p_org,'user_id',p_actor,
   'as_of',p_as_of,'from',start_at,'count',total::text);
END $$;
REVOKE ALL ON FUNCTION public.read_organization_report_usage(uuid,uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_organization_report_usage(uuid,uuid,timestamptz) TO service_role;
COMMIT;
