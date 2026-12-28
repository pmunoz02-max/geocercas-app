-- Evolution 2B.5A: read-only readiness, no data repair. Preview installation candidate.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='20s';
DO $$ BEGIN IF to_regprocedure('public.read_geofence_write_contract()') IS NOT NULL THEN RAISE EXCEPTION 'geofence_readiness_already_present' USING ERRCODE='55000';END IF;END $$;
CREATE FUNCTION public.read_geofence_write_contract() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $ready$
DECLARE ready boolean:=true;t text;r text;f record;entry oid:=to_regprocedure('public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)');
BEGIN
 IF NOT coalesce(((current_setting('role',true)='service_role' AND auth.jwt()->>'role'='service_role') OR (session_user IN ('postgres','supabase_admin') AND current_setting('role',true) IN ('none','postgres','supabase_admin'))),false) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';END IF;
 IF entry IS NULL OR to_regclass('geofence_write_private.write_scope') IS NULL THEN ready:=false;
 ELSE
  IF NOT has_function_privilege('service_role',entry,'EXECUTE') OR has_function_privilege('anon',entry,'EXECUTE') OR has_function_privilege('authenticated',entry,'EXECUTE') THEN ready:=false;END IF;
  FOR f IN SELECT * FROM (VALUES
('public.write_geofence_authorized(uuid,uuid,text,text,uuid,jsonb)','5921d81156d455029c7a56d6126430e9',true),
('geofence_write_private.require_writer(uuid,uuid)','77060cd7d69a389e6c733c2aab227c5c',false),
('geofence_write_private.require_scope(uuid)','f6bbdb5fc54fbeb4cdbfd1947b784e7f',true),
('geofence_write_private.guard_source()','f7e149ae7e810e91b056236ab85cbd0c',true),
('geofence_write_private.deny_truncate()','6bdcbfab3c995b6975175b618d86e637',true),
('geofence_write_private.reader_role(uuid)','861d9c056ca9f0c1a9d36ffecf900779',true),
('geofence_write_private.can_read_geofence(uuid,uuid)','c1c15be0e892f40e7e41ecd5f2b8fbbc',true),
('geofence_write_private.can_read_legacy(uuid,uuid)','bda714900b5f57dbce73b8346a4d48c9',true),
('geofence_write_private.can_read_map(uuid,uuid,uuid)','8bbdcb2a45ed9c484e7addd99140cc60',true)
  ) x(signature,body_hash,definer) LOOP
   IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure(f.signature) AND proowner='postgres'::regrole AND prosecdef=f.definer AND 'search_path=""'=ANY(proconfig) AND md5(replace(prosrc,chr(13),''))=f.body_hash) THEN ready:=false;END IF;
  END LOOP;
  IF has_schema_privilege('service_role','geofence_write_private','USAGE') OR has_table_privilege('service_role','geofence_write_private.write_scope','INSERT,UPDATE,DELETE,SELECT') OR has_table_privilege('authenticated','geofence_write_private.write_scope','INSERT,UPDATE,DELETE,SELECT') THEN ready:=false;END IF;
  FOR t IN SELECT unnest(ARRAY['geofences','geocercas','geocerca_geofence_map']) LOOP
   IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid=to_regclass('public.'||t) AND relrowsecurity AND relforcerowsecurity) THEN ready:=false;END IF;
   IF (SELECT count(*) FROM pg_policy WHERE polrelid=to_regclass('public.'||t))<>1 OR NOT EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=to_regclass('public.'||t) AND polcmd='r' AND polroles=ARRAY['authenticated'::regrole::oid]) THEN ready:=false;END IF;
   IF EXISTS(SELECT 1 FROM (VALUES('zzzz_evolution_geofence_write_guard','geofence_write_private.guard_source()'),('zzzz_evolution_geofence_final_guard','geofence_write_private.guard_source()'),('aaa_evolution_geofence_truncate_guard','geofence_write_private.deny_truncate()')) n(name,func) WHERE NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.'||t) AND tgname=n.name AND tgenabled='O' AND tgfoid=to_regprocedure(n.func))) THEN ready:=false;END IF;
   FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF has_table_privilege(r,'public.'||t,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES') OR has_any_column_privilege(r,'public.'||t,'INSERT,UPDATE,REFERENCES') THEN ready:=false;END IF;
   END LOOP;
  END LOOP;
  IF EXISTS(SELECT 1 FROM (VALUES('geofences','zz_operation_geofence_history_capture'),('geofences','zz_operation_geofence_reference_capture'),('geocercas','geocercas_after_sync'),('geocercas','geocercas_set_tenant_id'),('geofences','geofences_after_ensure_default'),('geofences','trg_enforce_geofence_limit__geofences'),('geocercas','trg_enforce_geofence_limit__geocercas'),('geocercas','trg_saas_enforce_geocercas_abuse_guard')) n(tbl,name) WHERE NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.'||n.tbl) AND tgname=n.name AND tgenabled='O')) THEN ready:=false;END IF;
  FOR f IN SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=ANY(ARRAY['sync_geocerca_to_geofence','ensure_default_geofence_for_org','ensure_tenant_id_for_org','create_geocerca_safe','create_geocerca_safe_for_org','rpc_crear_geocerca','load_demo_preview_dataset']) LOOP
   FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP IF has_function_privilege(r,f.oid,'EXECUTE') THEN ready:=false;END IF;END LOOP;
  END LOOP;
 END IF;
 RETURN jsonb_build_object('contract_version',1,'kind','geofence_write_contract','revision','evolution-2b5a-v1','ready',ready);
END $ready$;
ALTER FUNCTION public.read_geofence_write_contract() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.read_geofence_write_contract() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_geofence_write_contract() TO service_role;
DO $$ BEGIN IF (public.read_geofence_write_contract()->>'ready')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'geofence_contract_not_ready' USING ERRCODE='55000';END IF;END $$;
COMMIT;
