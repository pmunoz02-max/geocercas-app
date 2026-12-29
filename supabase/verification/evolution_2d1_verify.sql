-- Read-only verification; requires the trusted local/install operator.
BEGIN READ ONLY;
DO $$ DECLARE v jsonb;BEGIN
 v:=public.read_geofence_write_contract();
 IF v->>'authority_revision'<>'evolution-2d1-v1' OR (v->>'ready')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'geofence_canonical_authority_not_ready' USING ERRCODE='55000';END IF;
 IF EXISTS(SELECT 1 FROM geofence_write_private.write_scope) OR EXISTS(SELECT 1 FROM geofence_write_private.canonical_scope) THEN RAISE EXCEPTION 'geofence_capability_leak' USING ERRCODE='55000';END IF;
END $$;
SELECT public.read_geofence_write_contract();
ROLLBACK;
