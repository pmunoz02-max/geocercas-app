-- Read-only post-install verification; execute only on the reviewed target.
BEGIN READ ONLY;
DO $$
DECLARE f oid:=to_regprocedure('public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)');
BEGIN
 IF f IS NULL OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=f AND prosecdef AND proowner='postgres'::regrole AND 'search_path=""'=ANY(proconfig)) THEN RAISE EXCEPTION 'invalid_geofence_contract';END IF;
 IF has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('authenticated',f,'EXECUTE') OR NOT has_function_privilege('service_role',f,'EXECUTE') THEN RAISE EXCEPTION 'invalid_geofence_contract_acl';END IF;
 IF has_schema_privilege('service_role','geofence_write_private','USAGE') OR has_function_privilege('service_role','geofence_write_private.require_writer(uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'private_guard_exposed';END IF;
 IF EXISTS(SELECT 1 FROM (VALUES ('zz_operation_geofence_history_capture'),('zz_operation_geofence_reference_capture')) v(name) WHERE NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.geofences'::regclass AND tgname=v.name AND tgenabled='O')) THEN RAISE EXCEPTION 'history_trigger_missing';END IF;
END $$;
SELECT current_setting('transaction_read_only') AS read_only, 'evolution_2b3_contract_verified' AS result;
ROLLBACK;
