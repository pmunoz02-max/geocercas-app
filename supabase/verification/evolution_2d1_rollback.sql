-- Operational rollback: never restore the lossy bridge or unsafe privileges.
-- First keep the Preview API gate OFF. No business/history mutation or DROP.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='20s';
DO $$ BEGIN IF public.read_geofence_write_contract()->>'authority_revision' IS DISTINCT FROM 'evolution-2d1-v1' THEN RAISE EXCEPTION 'geofence_canonical_authority_required' USING ERRCODE='55000';END IF;END $$;
REVOKE ALL ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
DO $$ BEGIN IF (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM false THEN RAISE EXCEPTION 'geofence_stop_failed' USING ERRCODE='55000';END IF;END $$;
COMMIT;
