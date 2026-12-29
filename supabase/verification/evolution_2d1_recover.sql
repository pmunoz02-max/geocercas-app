-- Explicit recovery only, never part of automatic retry.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='20s';
GRANT EXECUTE ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) TO service_role;
DO $$ BEGIN IF public.read_geofence_write_contract()->>'authority_revision' IS DISTINCT FROM 'evolution-2d1-v1' OR (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'geofence_recovery_blocked' USING ERRCODE='55000';END IF;END $$;
COMMIT;
