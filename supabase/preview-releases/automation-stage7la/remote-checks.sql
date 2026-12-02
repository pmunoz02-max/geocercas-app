BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='20s';
SET LOCAL request.jwt.claims='{"role":"service_role"}';
DO $test$
DECLARE org uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
 actor uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29'; c public.operation_automation_cycles%ROWTYPE;
 r text; t text; cmd text; denials integer:=0;
BEGIN
 IF (SELECT count(*) FROM pg_class WHERE oid IN ('public.operation_automation_cycles'::regclass,'public.operation_automation_cycle_events'::regclass) AND relrowsecurity)<>2
 OR EXISTS(SELECT 1 FROM pg_policy WHERE polrelid IN ('public.operation_automation_cycles'::regclass,'public.operation_automation_cycle_events'::regclass)) THEN RAISE EXCEPTION 'RLS mismatch'; END IF;
 INSERT INTO public.operation_automation_cycles(org_id,operation_id,created_by,last_actor_id,kind,status,version,attempt)
 VALUES(org,gen_random_uuid(),actor,actor,'materialize_only','running',1,1) RETURNING * INTO c;
 IF c.slot_at<>date_trunc('minute',c.created_at) OR c.lease_until-c.created_at<>interval '60 seconds'
 OR c.deadline_at-c.created_at<>interval '10 minutes'
 OR NOT EXISTS(SELECT 1 FROM public.operation_automation_cycle_events WHERE cycle_id=c.id AND version=1 AND snapshot=to_jsonb(c)) THEN RAISE EXCEPTION 'server clock/audit mismatch'; END IF;
 BEGIN
  INSERT INTO public.operation_automation_cycles(org_id,operation_id,created_by,last_actor_id,kind,status,version,attempt)
  VALUES(org,gen_random_uuid(),actor,actor,'materialize_only','running',1,1);
  RAISE EXCEPTION 'duplicate cycle accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN UPDATE public.operation_automation_cycles SET status='completed',version=1 WHERE id=c.id; RAISE EXCEPTION 'stale version accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN UPDATE public.operation_automation_cycles SET status='completed',version=2,lease_token=gen_random_uuid() WHERE id=c.id; RAISE EXCEPTION 'stale token accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN UPDATE public.operation_automation_cycles SET version=2,attempt=2,lease_token=gen_random_uuid() WHERE id=c.id; RAISE EXCEPTION 'early reclaim accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN UPDATE public.operation_automation_cycles SET deadline_at=deadline_at+interval '1 minute',version=2 WHERE id=c.id; RAISE EXCEPTION 'immutable field accepted';
 EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;
 BEGIN UPDATE public.operation_automation_cycles SET status='stopped',stop_reason='lease_expired',version=2 WHERE id=c.id; RAISE EXCEPTION 'early expiry stop accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN
  UPDATE public.operation_automation_cycles SET status='stopped',stop_reason='operator_stop',version=2 WHERE id=c.id;
  IF NOT EXISTS(SELECT 1 FROM public.operation_automation_cycle_events WHERE cycle_id=c.id AND version=2 AND snapshot->>'status'='stopped') THEN RAISE EXCEPTION 'stop audit missing'; END IF;
  RAISE EXCEPTION 'rollback stop branch' USING ERRCODE='Z0001';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL; END;
 UPDATE public.operation_automation_cycles SET status='completed',version=2 WHERE id=c.id;
 IF (SELECT count(*) FROM public.operation_automation_cycle_events WHERE cycle_id=c.id)<>2 THEN RAISE EXCEPTION 'audit count'; END IF;
 BEGIN UPDATE public.operation_automation_cycles SET status='running',version=3,attempt=2,lease_token=gen_random_uuid() WHERE id=c.id; RAISE EXCEPTION 'terminal changed';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN DELETE FROM public.operation_automation_cycles WHERE id=c.id; RAISE EXCEPTION 'history delete accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN UPDATE public.operation_automation_cycle_events SET snapshot='{}'::jsonb WHERE cycle_id=c.id; RAISE EXCEPTION 'event changed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  INSERT INTO public.operation_automation_cycle_events(org_id,cycle_id,version,actor_id,recorded_at,snapshot)
  VALUES(org,c.id,99,actor,clock_timestamp(),'{}');
  RAISE EXCEPTION 'forged event accepted';
 EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  FOREACH t IN ARRAY ARRAY['operation_automation_cycles','operation_automation_cycle_events'] LOOP
   FOREACH cmd IN ARRAY ARRAY['SELECT * FROM public.'||t,'INSERT INTO public.'||t||' DEFAULT VALUES','UPDATE public.'||t||' SET id=id','DELETE FROM public.'||t,'TRUNCATE public.'||t] LOOP
    BEGIN
     EXECUTE format('SET LOCAL ROLE %I',r); EXECUTE cmd; RAISE EXCEPTION 'direct access allowed: % %',r,cmd;
    EXCEPTION WHEN insufficient_privilege THEN denials:=denials+1; END;
   END LOOP;
  END LOOP;
 END LOOP;
 IF denials<>30 THEN RAISE EXCEPTION 'denial count %',denials; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p WHERE p.pronamespace='operation_automation_private'::regnamespace AND p.proname IN ('guard_cycle','guard_cycle_event','seed_cycle_event')
 AND (p.prosecdef OR has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('service_role',p.oid,'EXECUTE'))) THEN RAISE EXCEPTION 'helper access'; END IF;
END $test$;
SELECT 'creation, server clock, audit, duplicate, stale version/token, early reclaim, immutable definition, stop and completion, terminal, history protection, 30 direct denials and private helpers passed; all reverted' result;
ROLLBACK;
