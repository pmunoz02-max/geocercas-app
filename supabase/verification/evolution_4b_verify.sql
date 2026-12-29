BEGIN READ ONLY;
SELECT p.oid::regprocedure::text,p.prosecdef,p.proconfig,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 has_function_privilege('service_role',p.oid,'EXECUTE') AS service_execute
FROM pg_proc p WHERE p.oid IN('public.read_tracking_latest_preview(uuid,uuid,integer,uuid)'::regprocedure,'public.read_tracking_lifecycle_preview(uuid,uuid)'::regprocedure);
SELECT count(*) AS enabled_gps_orgs FROM gps_ingestion_private.org_policy WHERE enabled;
SELECT count(*) AS policies FROM gps_ingestion_private.policy_versions;
SELECT count(*) AS manifests FROM gps_ingestion_private.archive_manifests;
ROLLBACK;
