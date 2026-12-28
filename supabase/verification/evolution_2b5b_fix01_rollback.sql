-- Logical safe stop; keep gate OFF, functions and data intact, including indirect consumers.
BEGIN;
REVOKE EXECUTE ON FUNCTION public.read_geofence_organization_role(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION geofence_write_private.reader_role(uuid) FROM authenticated;
COMMIT;
