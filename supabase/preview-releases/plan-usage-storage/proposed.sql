-- Review only. No hosted installation authorized by this file.
-- Work-file metadata only: no downloads, signed URLs, uploads or deletion.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE FUNCTION public.read_organization_storage_usage(p_org uuid,p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path='' SET "TimeZone"='UTC'
SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE moment timestamptz:=statement_timestamp();objects_count bigint;missing_count bigint;total numeric;complete boolean;
BEGIN
 PERFORM operation_automation_private.require_recurrence_reader(p_org,p_actor);
 WITH sizes AS (
  SELECT o.metadata->>'size' AS size_text
  FROM storage.objects o
  WHERE o.bucket_id IN ('visit-evidence','incident-evidence','operations-evidence',
   'dynamic-form-evidence-preview','incident-form-evidence-preview','automation-artifacts-preview')
   AND o.name LIKE p_org::text||'/%' AND o.is_delete_marker IS FALSE
 ),valid AS (
  SELECT size_text,coalesce(size_text ~ '^(0|[1-9][0-9]{0,19})$',false) AS usable FROM sizes
 )
 SELECT count(*),count(*) FILTER(WHERE NOT usable),
  coalesce(sum(CASE WHEN usable THEN size_text::numeric END),0)
 INTO objects_count,missing_count,total FROM valid;
 complete:=missing_count=0 AND total<=99999999999999999999;
 RETURN jsonb_build_object('kind','storage_usage','org_id',p_org,'user_id',p_actor,
  'observed_at',moment,'scope','managed_work_files_v1','objects',objects_count::text,
  'missing_sizes',missing_count::text,'status',CASE WHEN complete THEN 'measured' ELSE 'not_measured' END,
  'bytes',CASE WHEN complete THEN total::text ELSE NULL END);
END $$;
REVOKE ALL ON FUNCTION public.read_organization_storage_usage(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_organization_storage_usage(uuid,uuid) TO service_role;
COMMIT;
