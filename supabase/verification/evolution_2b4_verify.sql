-- READ ONLY metadata verification; no writer is invoked.
BEGIN READ ONLY;
DO $$
DECLARE t text;r text;f record;
BEGIN
 FOR t IN SELECT unnest(ARRAY['geofences','geocercas','geocerca_geofence_map']) LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid=to_regclass('public.'||t) AND relrowsecurity AND relforcerowsecurity) THEN RAISE EXCEPTION 'geofence_rls_missing';END IF;
  IF (SELECT count(*) FROM pg_policy WHERE polrelid=to_regclass('public.'||t))<>1 OR EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=to_regclass('public.'||t) AND polcmd<>'r') THEN RAISE EXCEPTION 'geofence_policy_mismatch';END IF;
  IF EXISTS(SELECT 1 FROM (VALUES('zzzz_evolution_geofence_write_guard'),('aaa_evolution_geofence_truncate_guard'),('zzzz_evolution_geofence_final_guard')) n(name) WHERE NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.'||t) AND tgname=n.name AND tgenabled='O')) THEN RAISE EXCEPTION 'geofence_guard_missing';END IF;
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
   IF has_table_privilege(r,'public.'||t,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES') OR has_any_column_privilege(r,'public.'||t,'INSERT,UPDATE,REFERENCES') THEN RAISE EXCEPTION 'geofence_write_acl_exposed';END IF;
  END LOOP;
 END LOOP;
 IF EXISTS(SELECT 1 FROM geofence_write_private.write_scope) THEN RAISE EXCEPTION 'geofence_scope_leaked';END IF;
 IF has_function_privilege('authenticated','geofence_write_private.require_writer(uuid,uuid)','EXECUTE') OR has_function_privilege('service_role','geofence_write_private.require_writer(uuid,uuid)','EXECUTE') OR has_table_privilege('service_role','geofence_write_private.write_scope','INSERT,UPDATE,DELETE,SELECT') THEN RAISE EXCEPTION 'geofence_scope_exposed';END IF;
 FOR f IN SELECT p.oid FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname=ANY(ARRAY['sync_geocerca_to_geofence','ensure_default_geofence_for_org','ensure_geofence_for_geocerca','create_geocerca_safe','create_geocerca_safe_for_org','rpc_crear_geocerca','load_demo_preview_dataset']) LOOP
  IF has_function_privilege('anon',f.oid,'EXECUTE') OR has_function_privilege('authenticated',f.oid,'EXECUTE') OR has_function_privilege('service_role',f.oid,'EXECUTE') THEN RAISE EXCEPTION 'geofence_helper_exposed';END IF;
 END LOOP;
END $$;
SELECT current_setting('transaction_read_only') AS read_only,'evolution_2b4_verified' AS result;
ROLLBACK;
