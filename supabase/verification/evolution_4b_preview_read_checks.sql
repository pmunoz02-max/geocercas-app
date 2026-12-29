BEGIN;
SET LOCAL statement_timeout='20s';
CREATE TEMP TABLE lifecycle_checks(name text,passed boolean,code text) ON COMMIT DROP;
DO $test$
DECLARE o uuid:='ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a';a uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';u uuid:='49715346-0f7b-4f81-9286-c27000263c0b';r jsonb;b boolean;
BEGIN
 SET LOCAL ROLE service_role;
 r:=public.read_tracking_latest_preview(o,a,1,NULL);
 RESET ROLE;
 INSERT INTO lifecycle_checks VALUES('authorized_latest_page',r->>'kind'='tracking_latest_page' AND(r->>'org_id')::uuid=o AND(r->>'actor_id')::uuid=a AND jsonb_array_length(r->'items')<=1,NULL);
 SET LOCAL ROLE service_role;
 r:=public.read_tracking_lifecycle_preview(o,a);
 RESET ROLE;
 INSERT INTO lifecycle_checks VALUES('retention_archive_execution_off',r->'configured'='false'::jsonb AND r->'execution_enabled'='false'::jsonb AND r->'delete_enabled'='false'::jsonb AND r->'policy'='null'::jsonb,NULL);
 b:=false;
 BEGIN
 SET LOCAL ROLE service_role;
 PERFORM public.read_tracking_latest_preview(o,u,1,NULL);
 EXCEPTION WHEN insufficient_privilege THEN b:=true;
 END;
 RESET ROLE;
 INSERT INTO lifecycle_checks VALUES('tracker_cannot_read_as_admin',b,'42501');
 b:=false;
 BEGIN
 SET LOCAL ROLE service_role;
 PERFORM public.read_tracking_latest_preview('00000000-0000-4000-8000-000000000001',a,1,NULL);
 EXCEPTION WHEN insufficient_privilege THEN b:=true;
 END;
 RESET ROLE;
 INSERT INTO lifecycle_checks VALUES('other_organization_rejected',b,'42501');
 b:=false;
 BEGIN
 SET LOCAL ROLE authenticated;
 PERFORM public.read_tracking_latest_preview(o,a,1,NULL);
 EXCEPTION WHEN insufficient_privilege THEN b:=true;
 END;
 RESET ROLE;
 INSERT INTO lifecycle_checks VALUES('direct_client_rpc_denied',b,'42501');
 INSERT INTO lifecycle_checks VALUES('no_policy_or_archive_created',NOT EXISTS(SELECT 1 FROM gps_ingestion_private.policy_versions) AND NOT EXISTS(SELECT 1 FROM gps_ingestion_private.archive_manifests),NULL);
 INSERT INTO lifecycle_checks VALUES('all_lifecycle_modes_disabled',NOT EXISTS(SELECT 1 FROM gps_ingestion_private.org_policy WHERE lifecycle_mode<>'disabled' OR enabled),NULL);
 INSERT INTO lifecycle_checks VALUES('gps_guard_remains_active',(SELECT NOT block_all FROM gps_privacy_private.installation_state) AND NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname IN('gps_privacy_store','gps_privacy_receipt') AND tgenabled<>'A'),NULL);
 IF EXISTS(SELECT 1 FROM lifecycle_checks WHERE passed IS DISTINCT FROM true) THEN RAISE EXCEPTION 'lifecycle_verification_failed';END IF;
END $test$;
SELECT jsonb_build_object('checks',jsonb_agg(to_jsonb(t)),'passed',count(*) FILTER(WHERE passed),'writes',0) FROM lifecycle_checks t;
ROLLBACK;