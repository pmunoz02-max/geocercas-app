-- Only after exact-file approval/application, Preview mujwsfhkocsuuahlrssn.
-- No delegation, settings mutation, acquisition or effects in this verification.
BEGIN READ ONLY;
SET LOCAL statement_timeout='15s';
DO $$ DECLARE t text; r text; helper text; BEGIN
 FOREACH t IN ARRAY ARRAY['operation_automation_page_positions','operation_automation_page_turns'] LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid=('public.'||t)::regclass AND relrowsecurity)
   OR EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=('public.'||t)::regclass) THEN RAISE EXCEPTION 'page_rls_not_closed'; END IF;
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
   IF has_table_privilege(r,'public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN RAISE EXCEPTION 'page_table_grant_detected'; END IF;
  END LOOP;
 END LOOP;
 FOREACH helper IN ARRAY ARRAY['delegated_candidates_page(uuid,uuid,integer)','record_delegated_page(uuid,uuid,bigint)','guard_page_turn()','guard_page_position()'] LOOP
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
   IF has_function_privilege(r,'operation_automation_private.'||helper,'EXECUTE') THEN RAISE EXCEPTION 'page_helper_grant_detected'; END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_proc WHERE oid=('operation_automation_private.'||helper)::regprocedure AND prosecdef) THEN RAISE EXCEPTION 'page_helper_definer_detected'; END IF;
 END LOOP;
 IF position('record_delegated_page' in pg_get_functiondef('operation_automation_private.write_cycle_core(uuid,uuid,uuid,jsonb,bigint)'::regprocedure))=0 THEN RAISE EXCEPTION 'fair_core_not_installed'; END IF;
END $$;
SELECT (SELECT count(*) FROM public.operation_automation_page_positions) AS positions,
 (SELECT count(*) FROM public.operation_automation_page_turns) AS turns,
 (SELECT count(*) FROM public.operation_automation_jobs) AS jobs,
 (SELECT count(*) FROM public.operation_automation_executions) AS executions;
ROLLBACK;
