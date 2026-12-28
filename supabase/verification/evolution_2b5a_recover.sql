-- Reviewed recovery after API gate OFF, no in-flight writers and cause resolved.
-- Not a replay of any failed/unknown-outcome request. No data repair.
BEGIN;
GRANT EXECUTE ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb),public.read_geofence_write_contract() TO service_role;
DO $$ BEGIN IF (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'geofence_recovery_not_ready' USING ERRCODE='55000';END IF;END $$;
COMMIT;
