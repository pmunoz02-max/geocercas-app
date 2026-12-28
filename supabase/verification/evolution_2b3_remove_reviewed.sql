-- API must remain blocked. Abort on consumers; never CASCADE or reopen old ACLs.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='20s';
DO $$
DECLARE entry oid:=to_regprocedure('public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)');guard oid:=to_regprocedure('geofence_write_private.require_writer(uuid,uuid)');
BEGIN
 IF current_setting('geofield.rollback_inventory_verified',true) IS DISTINCT FROM 'yes' THEN RAISE EXCEPTION 'rollback_inventory_required';END IF;
 IF entry IS NULL OR guard IS NULL THEN RAISE EXCEPTION 'rollback_contract_missing';END IF;
 IF EXISTS(SELECT 1 FROM pg_depend WHERE refclassid='pg_proc'::regclass AND refobjid=entry AND deptype NOT IN ('i','e')) THEN RAISE EXCEPTION 'rollback_consumers_present';END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid NOT IN(entry,guard) AND p.prokind IN ('f','p') AND (p.prosrc ILIKE '%write_geofence_authorized%' OR p.prosrc ILIKE '%geofence_write_private%')) THEN RAISE EXCEPTION 'rollback_consumers_present';END IF;
 -- Only the reviewed guard belongs in this namespace. Unknown objects block removal.
 IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='geofence_write_private'::regnamespace AND oid<>guard) OR EXISTS(SELECT 1 FROM pg_class WHERE relnamespace='geofence_write_private'::regnamespace) THEN RAISE EXCEPTION 'rollback_unreviewed_objects';END IF;
END $$;
DROP FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) RESTRICT;
DROP FUNCTION geofence_write_private.require_writer(uuid,uuid) RESTRICT;
DROP SCHEMA geofence_write_private RESTRICT;
COMMIT;
-- pg_depend + source inspection cannot prove absence of constructed SQL names,
-- external HTTP/SQL clients or a consumer created concurrently after preflight.
-- If that inventory is unknown, use stop.sql and do not run this removal script.
