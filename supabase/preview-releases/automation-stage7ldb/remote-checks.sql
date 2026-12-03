-- Run only after exact SQL approval/application, exclusively Preview mujwsfhkocsuuahlrssn.
-- Temporary policy and empty delegated cycle only; entire transaction rolls back.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='25s';
SET LOCAL request.jwt.claims='{"role":"service_role"}';
DO $test$
DECLARE org uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9'; actor uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
 initop uuid:=gen_random_uuid(); acquireop uuid:=gen_random_uuid(); cmd jsonb; receipt jsonb; replay jsonb; detail jsonb;
 c jsonb; r text; t text; q text; denied integer:=0;
BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE org_id=org) THEN RAISE EXCEPTION 'policy already exists; do not overwrite'; END IF;
 receipt:=public.write_operation_automation_settings(org,actor,initop,'{"action":"initialize","reason":"Temporary reverted 7L-D-B verification"}');
 IF receipt<>public.write_operation_automation_settings(org,actor,initop,receipt->'command') OR receipt<>public.read_operation_automation_settings(org,actor,initop) THEN RAISE EXCEPTION 'settings replay/recovery mismatch'; END IF;
 cmd:=jsonb_build_object('action','configure','expected_version','1','reason','Temporary explicit delegation','delegated_actor_id',actor,
  'delegation_expires_at',to_char((clock_timestamp()+interval '1 hour') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'min_cycle_interval_seconds',300,'max_cycles_per_hour',1,'max_candidates_per_cycle',1,'max_materializations_per_utc_day',1);
 PERFORM public.write_operation_automation_settings(org,actor,gen_random_uuid(),cmd);
 PERFORM public.write_operation_automation_settings(org,actor,gen_random_uuid(),'{"action":"enable","expected_version":"2","reason":"Temporary policy flag; no trigger"}');
 receipt:=public.write_operation_automation_delegated_cycle(org,actor,acquireop,3,'{"action":"acquire"}'); c:=receipt->'receipt'->'cycle';
 IF receipt<>public.write_operation_automation_delegated_cycle(org,actor,acquireop,3,'{"action":"acquire"}') OR receipt<>public.read_operation_automation_delegated_cycle(org,actor,NULL,acquireop) THEN RAISE EXCEPTION 'delegated replay/recovery mismatch'; END IF;
 detail:=public.read_operation_automation_delegated_cycle(org,actor,(c->>'id')::uuid,NULL);
 IF jsonb_array_length(detail->'detail'->'items')<>0 THEN RAISE EXCEPTION 'nonempty plan; no remote effects authorized by this check'; END IF;
 BEGIN
  PERFORM public.write_operation_automation_delegated_cycle(org,actor,gen_random_uuid(),3,'{"action":"acquire"}');
  RAISE EXCEPTION 'hourly quota accepted';
 EXCEPTION WHEN SQLSTATE '54000' THEN NULL; END;
 PERFORM public.write_operation_automation_settings(org,actor,gen_random_uuid(),'{"action":"emergency_stop","expected_version":"3","reason":"Temporary cutoff"}');
 cmd:=jsonb_build_object('action','reclaim','cycle_id',c->'id','expected_version',c->'version','lease_token',c->'lease_token');
 BEGIN PERFORM public.write_operation_automation_delegated_cycle(org,actor,gen_random_uuid(),3,cmd); RAISE EXCEPTION 'cutoff bypass accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN PERFORM public.write_operation_automation_cycle(org,actor,gen_random_uuid(),cmd); RAISE EXCEPTION 'manual bypass accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 cmd:=cmd||'{"action":"complete"}'::jsonb;
 replay:=public.write_operation_automation_delegated_cycle(org,actor,gen_random_uuid(),3,cmd);
 IF replay->'receipt'->'cycle'->>'status'<>'completed' THEN RAISE EXCEPTION 'safe completion mismatch'; END IF;
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  FOREACH t IN ARRAY ARRAY['operation_automation_settings_operations','operation_automation_delegated_cycles'] LOOP
   FOREACH q IN ARRAY ARRAY[format('SELECT * FROM public.%I',t),format('INSERT INTO public.%I DEFAULT VALUES',t),format('UPDATE public.%I SET org_id=org_id',t),format('DELETE FROM public.%I',t),format('TRUNCATE public.%I',t)] LOOP
    BEGIN EXECUTE format('SET LOCAL ROLE %I',r); EXECUTE q; RESET ROLE; RAISE EXCEPTION 'direct access accepted';
    EXCEPTION WHEN insufficient_privilege THEN RESET ROLE; denied:=denied+1; END;
   END LOOP;
  END LOOP;
 END LOOP;
 IF denied<>30 THEN RAISE EXCEPTION 'denial count mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='operation_automation_private'::regnamespace AND proname IN
  ('settings_command','settings_document','settings_receipt','guard_settings_operation','assert_delegated_policy','guard_delegated_cycle','write_cycle_core','materialize_occurrence_core')
  AND (prosecdef OR has_function_privilege('anon',oid,'EXECUTE') OR has_function_privilege('authenticated',oid,'EXECUTE') OR has_function_privilege('service_role',oid,'EXECUTE'))) THEN RAISE EXCEPTION 'helper grants mismatch'; END IF;
 RAISE NOTICE 'settings/delegated replay, recovery, quota, cutoff, safe completion and 30 denials verified; rollback follows';
END $test$;
ROLLBACK;
