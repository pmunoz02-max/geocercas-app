BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='25s';
SET LOCAL request.jwt.claims='{"role":"service_role"}';
DO $test$
DECLARE org uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9'; actor uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
 template uuid:='42a0dfd8-455b-45d3-a17b-04dfdb6b8a41'; rule uuid; due timestamp; receipt jsonb; current_doc jsonb; cmd jsonb;
 acquire_op uuid:=gen_random_uuid(); effect_op uuid; close_op uuid:=gen_random_uuid(); cid uuid; c jsonb; effect jsonb; closed jsonb;
 r text; t text; stmt text; denials integer:=0;
BEGIN
 due:=date_trunc('second',clock_timestamp() AT TIME ZONE 'UTC'+interval '2 hours');
 receipt:=public.write_operation_automation_recurrence(org,actor,gen_random_uuid(),jsonb_build_object('action','create','template_job_id',template,
 'cadence','daily','iso_weekday',NULL,'time_zone','UTC','local_time',to_char(due,'HH24:MI:SS'),'starts_on',due::date::text,'ends_on',due::date::text,
 'window_minutes',60,'dst_policy','skip_gap_once_earlier','missed_policy','skip'));
 rule:=(receipt->'recurrence'->>'id')::uuid;
 PERFORM public.write_operation_automation_recurrence(org,actor,gen_random_uuid(),jsonb_build_object('action','activate','recurrence_id',rule,'expected_version','1'));
 receipt:=public.write_operation_automation_cycle(org,actor,acquire_op,'{"action":"acquire"}');
 cid:=(receipt->'cycle'->>'id')::uuid;c:=receipt->'cycle';
 IF public.write_operation_automation_cycle(org,actor,acquire_op,'{"action":"acquire"}')<>receipt
 OR public.read_operation_automation_cycle(org,actor,NULL,acquire_op)<>receipt THEN RAISE EXCEPTION 'acquire replay/recovery mismatch'; END IF;
 current_doc:=public.read_operation_automation_cycle(org,actor,cid,NULL);
 IF jsonb_array_length(current_doc->'items')<>1 OR current_doc->'items'->0->'command'->>'recurrence_id'<>rule::text THEN RAISE EXCEPTION 'durable plan mismatch'; END IF;
 effect_op:=(current_doc->'items'->0->>'operation_id')::uuid;
 cmd:=jsonb_build_object('action','complete','cycle_id',cid,'expected_version',c->>'version','lease_token',c->>'lease_token');
 BEGIN PERFORM public.write_operation_automation_cycle(org,actor,gen_random_uuid(),cmd); RAISE EXCEPTION 'pending completion accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN PERFORM public.write_operation_automation_cycle(org,actor,gen_random_uuid(),'{"action":"acquire"}'); RAISE EXCEPTION 'parallel open cycle accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN PERFORM public.write_operation_automation_cycle(org,actor,gen_random_uuid(),jsonb_build_object('action','reclaim','cycle_id',cid,'expected_version',c->>'version','lease_token',c->>'lease_token')); RAISE EXCEPTION 'early reclaim accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN PERFORM public.write_operation_automation_cycle(org,actor,gen_random_uuid(),jsonb_build_object('action','materialize','cycle_id',cid,'expected_version',c->>'version','lease_token',gen_random_uuid())); RAISE EXCEPTION 'wrong token accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN
  closed:=public.write_operation_automation_cycle(org,actor,gen_random_uuid(),jsonb_build_object('action','stop','cycle_id',cid,'expected_version',c->>'version','lease_token',c->>'lease_token','reason','operator_stop'));
  IF closed->'cycle'->>'status'<>'stopped' THEN RAISE EXCEPTION 'stop mismatch'; END IF;
  RAISE EXCEPTION 'rollback stop branch' USING ERRCODE='Z0001';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL; END;
 cmd:=jsonb_build_object('action','materialize','cycle_id',cid,'expected_version',c->>'version','lease_token',c->>'lease_token');
 effect:=public.write_operation_automation_cycle(org,actor,effect_op,cmd);
 IF public.write_operation_automation_cycle(org,actor,effect_op,cmd)<>effect
 OR public.read_operation_automation_cycle(org,actor,NULL,effect_op)<>effect THEN RAISE EXCEPTION 'materialization replay/recovery mismatch'; END IF;
 IF (SELECT count(*) FROM public.operation_automation_occurrences WHERE org_id=org AND operation_id=effect_op)<>1
 OR NOT EXISTS(SELECT 1 FROM public.operation_automation_schedules WHERE id=(effect->'occurrence_receipt'->'occurrence'->>'schedule_id')::uuid AND status='pending' AND dispatched_job_id IS NULL) THEN RAISE EXCEPTION 'effect mismatch'; END IF;
 closed:=public.write_operation_automation_cycle(org,actor,close_op,jsonb_build_object('action','complete','cycle_id',cid,'expected_version',c->>'version','lease_token',c->>'lease_token'));
 IF closed->'cycle'->>'status'<>'completed' OR public.write_operation_automation_cycle(org,actor,effect_op,cmd)<>effect THEN RAISE EXCEPTION 'close/history mismatch'; END IF;
 IF public.read_operation_automation_cycle(org,actor,NULL,acquire_op)->'cycle'->>'status'<>'running'
 OR public.read_operation_automation_cycle(org,actor,cid,NULL)->'cycle'->>'status'<>'completed' THEN RAISE EXCEPTION 'historical versus current mismatch'; END IF;
 BEGIN PERFORM public.write_operation_automation_cycle(org,actor,effect_op,jsonb_set(cmd,'{lease_token}',to_jsonb(gen_random_uuid()))); RAISE EXCEPTION 'changed replay accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN DELETE FROM public.operation_automation_cycle_operations WHERE org_id=org AND cycle_id=cid; RAISE EXCEPTION 'history deletion accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  FOREACH t IN ARRAY ARRAY['operation_automation_cycle_plans','operation_automation_cycle_items','operation_automation_cycle_operations'] LOOP
   FOREACH stmt IN ARRAY ARRAY['SELECT * FROM public.'||t,'INSERT INTO public.'||t||' DEFAULT VALUES','UPDATE public.'||t||' SET org_id=org_id','DELETE FROM public.'||t,'TRUNCATE public.'||t] LOOP
    BEGIN EXECUTE format('SET LOCAL ROLE %I',r);EXECUTE stmt;RAISE EXCEPTION 'direct access allowed % %',r,stmt;
    EXCEPTION WHEN insufficient_privilege THEN denials:=denials+1; END;
   END LOOP;
  END LOOP;
 END LOOP;
 IF denials<>45 THEN RAISE EXCEPTION 'denial count %',denials; END IF;
 FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
  BEGIN EXECUTE format('SET LOCAL ROLE %I',r);PERFORM public.read_operation_automation_cycle(org,actor,cid,NULL);RAISE EXCEPTION 'read RPC exposed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN EXECUTE format('SET LOCAL ROLE %I',r);PERFORM public.write_operation_automation_cycle(org,actor,gen_random_uuid(),'{"action":"acquire"}');RAISE EXCEPTION 'write RPC exposed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='operation_automation_private'::regnamespace AND proname IN ('cycle_command','cycle_document','cycle_receipt','guard_cycle_plan','guard_cycle_item','guard_cycle_operation')
 AND (prosecdef OR has_function_privilege('anon',oid,'EXECUTE') OR has_function_privilege('authenticated',oid,'EXECUTE') OR has_function_privilege('service_role',oid,'EXECUTE'))) THEN RAISE EXCEPTION 'helper exposure'; END IF;
END $test$;
SELECT 'positive candidate, stable operation IDs, acquire/materialize replay, receipt recovery, pending close rejection, token and lease conflicts, stop, complete, historical/current distinction, 45 direct denials and 4 RPC denials passed; all reverted' result;
ROLLBACK;
