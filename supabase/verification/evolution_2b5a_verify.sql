BEGIN READ ONLY;
DO $$ BEGIN
 IF has_function_privilege('anon','public.read_geofence_write_contract()','EXECUTE') OR has_function_privilege('authenticated','public.read_geofence_write_contract()','EXECUTE') THEN RAISE EXCEPTION 'geofence_readiness_exposed';END IF;
 IF (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'geofence_contract_not_ready';END IF;
END $$;
SELECT public.read_geofence_write_contract();
ROLLBACK;
