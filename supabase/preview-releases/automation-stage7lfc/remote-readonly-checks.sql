-- After exact-file application, read-only metadata verification. No run_tick or settings writes.
BEGIN READ ONLY;SET LOCAL statement_timeout='15s';
DO $$ DECLARE f regprocedure;r text;BEGIN
 f:='public.read_operation_automation_trigger(uuid,uuid,text,uuid,timestamptz,timestamptz,integer)'::regprocedure;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=f AND prosecdef AND proconfig @> ARRAY['search_path=""']) THEN RAISE EXCEPTION 'trigger_read_rpc_not_hardened'; END IF;
 IF NOT has_function_privilege('service_role',f,'EXECUTE') OR has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('authenticated',f,'EXECUTE')
 OR EXISTS(SELECT 1 FROM pg_proc p,LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid=f AND a.grantee=0 AND a.privilege_type='EXECUTE') THEN RAISE EXCEPTION 'trigger_read_rpc_grants'; END IF;
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF has_schema_privilege(r,'operation_automation_trigger_private','USAGE')
   OR has_function_privilege(r,'operation_automation_trigger_private.scheduler_state()','EXECUTE')
   OR has_function_privilege(r,'operation_automation_trigger_private.tick_document(operation_automation_trigger_private.ticks)','EXECUTE') THEN RAISE EXCEPTION 'trigger_private_read_exposed'; END IF;
 END LOOP;
 IF position('scheduler_state' in pg_get_functiondef('public.read_operation_automation_settings(uuid,uuid,uuid)'::regprocedure))=0
 OR position('scheduler_state' in pg_get_functiondef('operation_automation_private.settings_receipt(uuid,uuid,jsonb,public.operation_automation_settings)'::regprocedure))=0 THEN RAISE EXCEPTION 'trigger_legacy_flag_not_updated'; END IF;
END $$;
SELECT operation_automation_trigger_private.scheduler_state() AS scheduler,
 (SELECT count(*) FROM operation_automation_trigger_private.control) AS control,
 (SELECT count(*) FROM operation_automation_trigger_private.organizations) AS organizations,
 (SELECT count(*) FROM operation_automation_trigger_private.ticks) AS ticks;
ROLLBACK;
