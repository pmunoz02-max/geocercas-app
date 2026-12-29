-- LOCAL PROPOSAL. API consumers must be removed first; no DROP CASCADE.
BEGIN;
SET LOCAL lock_timeout='2s';
DO $guard$ BEGIN
 IF current_setting('geofield.lifecycle_consumers_removed',true) IS DISTINCT FROM 'yes' THEN RAISE EXCEPTION 'consumer_removal_confirmation_required' USING ERRCODE='55000';END IF;
 IF EXISTS(SELECT 1 FROM gps_ingestion_private.policy_versions) OR EXISTS(SELECT 1 FROM gps_ingestion_private.archive_manifests)
 OR EXISTS(SELECT 1 FROM gps_ingestion_private.org_policy WHERE lifecycle_policy_id IS NOT NULL OR lifecycle_mode<>'disabled' OR lifecycle_revision<>1)
 THEN RAISE EXCEPTION 'lifecycle_evidence_must_be_preserved' USING ERRCODE='55000';END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname NOT IN('pg_catalog','information_schema')
 AND p.proname NOT IN('read_tracking_latest_preview','read_tracking_lifecycle_preview','preserve_lifecycle_policy','lifecycle_manager')
 AND (p.prosrc ~* 'read_tracking_(latest|lifecycle)_preview' OR p.prosrc ~* 'gps_ingestion_private[.]policy_versions|gps_ingestion_private[.]archive_manifests|lifecycle_policy_id'))
 THEN RAISE EXCEPTION 'indirect_lifecycle_consumer_detected' USING ERRCODE='55000';END IF;
 IF obj_description('public.evolution4_tracking_latest_idx'::regclass,'pg_class') IS DISTINCT FROM 'evolution_4b_owned_v1' THEN RAISE EXCEPTION 'index_ownership_mismatch' USING ERRCODE='55000';END IF;
END $guard$;
DROP FUNCTION public.read_tracking_latest_preview(uuid,uuid,integer,uuid) RESTRICT;
DROP FUNCTION public.read_tracking_lifecycle_preview(uuid,uuid) RESTRICT;
DROP FUNCTION gps_ingestion_private.lifecycle_manager(uuid,uuid) RESTRICT;
DROP TRIGGER preserve_lifecycle_policy ON gps_ingestion_private.policy_versions;
DROP FUNCTION gps_ingestion_private.preserve_lifecycle_policy() RESTRICT;
ALTER TABLE gps_ingestion_private.org_policy DROP CONSTRAINT lifecycle_preview_requires_policy,
 DROP COLUMN lifecycle_policy_id RESTRICT,DROP COLUMN lifecycle_mode RESTRICT,DROP COLUMN lifecycle_revision RESTRICT;
DROP TABLE gps_ingestion_private.archive_manifests RESTRICT;
DROP TABLE gps_ingestion_private.policy_versions RESTRICT;
DROP INDEX public.evolution4_tracking_latest_idx RESTRICT;
NOTIFY pgrst,'reload schema';
COMMIT;
