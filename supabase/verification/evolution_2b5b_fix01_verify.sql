BEGIN READ ONLY;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid='public.read_geofence_organization_role(uuid)'::regprocedure AND NOT prosecdef AND provolatile='s' AND proowner='postgres'::regrole AND 'search_path=""'=ANY(proconfig) AND btrim(prosrc)='SELECT geofence_write_private.reader_role(p_org)')
 OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid='geofence_write_private.reader_role(uuid)'::regprocedure AND prosecdef AND proowner='postgres'::regrole AND 'search_path=""'=ANY(proconfig) AND md5(replace(prosrc,chr(13),''))='861d9c056ca9f0c1a9d36ffecf900779')
 OR NOT has_function_privilege('authenticated','public.read_geofence_organization_role(uuid)','EXECUTE')
 OR NOT has_function_privilege('authenticated','geofence_write_private.reader_role(uuid)','EXECUTE')
 OR has_function_privilege('anon','public.read_geofence_organization_role(uuid)','EXECUTE')
 OR has_function_privilege('service_role','public.read_geofence_organization_role(uuid)','EXECUTE')
 THEN RAISE EXCEPTION 'geofence_organization_contract_mismatch' USING ERRCODE='55000';END IF;
END $$;
ROLLBACK;
