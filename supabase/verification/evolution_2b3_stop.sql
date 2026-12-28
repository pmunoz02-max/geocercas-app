-- Preferred recovery: stop entrypoint access. Does not reopen old permissions.
BEGIN;
REVOKE EXECUTE ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
