-- Preferred rollback. Keep hardened policies/guards and all business/history rows.
BEGIN;
REVOKE ALL ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb),public.read_geofence_write_contract() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
