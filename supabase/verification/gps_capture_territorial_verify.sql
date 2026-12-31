-- Metadata-only post-install verification proposal. No real captures or remote execution here.
BEGIN READ ONLY;
SELECT current_database(),current_user,current_setting('server_version'),extensions.postgis_full_version();
SELECT p.oid::regprocedure,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) AS owner,
 encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex') AS definition_sha256
FROM pg_proc p WHERE p.oid='public.authorize_tracker_capture_preview(text,jsonb)'::regprocedure;
SELECT role,has_function_privilege(role,'public.authorize_tracker_capture_preview(text,jsonb)','EXECUTE') AS executable
FROM unnest(ARRAY['anon','authenticated','service_role','postgres']) AS role;
SELECT count(*) FILTER(WHERE enabled) AS enabled_3b,
 count(*) FILTER(WHERE lifecycle_mode<>'disabled') AS lifecycle_not_disabled FROM gps_ingestion_private.org_policy;
-- Test RPC behavior only with separately approved synthetic sample and real runtime context.
-- This report is never a persistence acknowledgement and does not authorize replay of historical rows.
COMMIT;
