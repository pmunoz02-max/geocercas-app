-- Only after exact-file authorization/application. No writes or scheduler changes.
BEGIN READ ONLY;
SET LOCAL statement_timeout='15s';
DO $$ DECLARE t text;r text;populated boolean;BEGIN
 FOREACH t IN ARRAY ARRAY['control','organizations','events','ticks','position'] LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid=('operation_automation_trigger_private.'||t)::regclass AND relrowsecurity)
   OR EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=('operation_automation_trigger_private.'||t)::regclass) THEN
   RAISE EXCEPTION 'trigger_table_not_closed'; END IF;
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
   IF has_schema_privilege(r,'operation_automation_trigger_private','USAGE')
    OR has_table_privilege(r,'operation_automation_trigger_private.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN
    RAISE EXCEPTION 'trigger_grant_detected'; END IF;
  END LOOP;
  EXECUTE format('SELECT EXISTS(SELECT 1 FROM operation_automation_trigger_private.%I)',t) INTO STRICT populated;
  IF populated THEN RAISE EXCEPTION 'trigger_foundation_not_empty'; END IF;
 END LOOP;
 IF (SELECT count(*) FROM pg_proc WHERE pronamespace='operation_automation_trigger_private'::regnamespace)<>6 THEN RAISE EXCEPTION 'trigger_helper_count'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='operation_automation_trigger_private'::regnamespace AND (prosecdef
 OR has_function_privilege('anon',oid,'EXECUTE') OR has_function_privilege('authenticated',oid,'EXECUTE') OR has_function_privilege('service_role',oid,'EXECUTE'))) THEN
 RAISE EXCEPTION 'trigger_helper_not_closed'; END IF;
END $$;
SELECT version,periodic_enabled,delegated_actor_id,delegation_expires_at FROM public.operation_automation_settings WHERE org_id='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
SELECT count(*) AS running_cycles FROM public.operation_automation_cycles WHERE status='running';
ROLLBACK;
