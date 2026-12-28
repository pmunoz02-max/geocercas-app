-- Preview candidate only. Requires audited 2B.4; no rows, policies, table grants or writer activation.
BEGIN;
SET LOCAL lock_timeout='2s'; SET LOCAL statement_timeout='10s';
DO $$ BEGIN
 IF to_regprocedure('public.read_geofence_organization_role(uuid)') IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('geofence_write_private.reader_role(uuid)') AND prosecdef AND proowner='postgres'::regrole AND proconfig=ARRAY['search_path=""']::text[] AND md5(replace(prosrc,chr(13),''))='861d9c056ca9f0c1a9d36ffecf900779')
 THEN RAISE EXCEPTION 'geofence_reader_prerequisite_mismatch' USING ERRCODE='55000';END IF;
END $$;
-- Existing self-only 2B.4 predicate already checks SQL caller, JWT, auth.uid,
-- org active/suspended and both coherent memberships. Never accepts an actor.
GRANT EXECUTE ON FUNCTION geofence_write_private.reader_role(uuid) TO authenticated;
CREATE FUNCTION public.read_geofence_organization_role(p_org uuid) RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $$ SELECT geofence_write_private.reader_role(p_org) $$;
ALTER FUNCTION public.read_geofence_organization_role(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.read_geofence_organization_role(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_geofence_organization_role(uuid) TO authenticated;
COMMIT;
