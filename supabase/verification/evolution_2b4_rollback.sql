-- Safe logical rollback: STOP writes; retain hardened RLS, guards, history and data.
-- Do not restore the former permissive policies or remove the capability guards.
BEGIN;
SET LOCAL lock_timeout='2s';
REVOKE ALL ON FUNCTION public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
-- Physical rollback is intentionally unsupported without a reviewed replacement
-- security contract and complete consumer inventory. No DROP CASCADE.
