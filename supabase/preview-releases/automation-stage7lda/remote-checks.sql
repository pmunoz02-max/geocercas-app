-- Only after exact 7L-D-A approval/application, Preview mujwsfhkocsuuahlrssn.
-- Temporary policy exercise reverted in full. No delegated execution or existing data effects.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='20s';
SET LOCAL request.jwt.claims='{"role":"service_role"}';
DO $test$
DECLARE org uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9';
 actor uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29'; s public.operation_automation_settings%ROWTYPE;
 r text; t text; q text; denials integer:=0;
BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_settings WHERE org_id=org) THEN RAISE EXCEPTION 'policy already exists; do not overwrite'; END IF;
 IF (SELECT count(*) FROM pg_class WHERE oid IN ('public.operation_automation_settings'::regclass,'public.operation_automation_settings_events'::regclass) AND relrowsecurity)<>2
 OR EXISTS(SELECT 1 FROM pg_policy WHERE polrelid IN ('public.operation_automation_settings'::regclass,'public.operation_automation_settings_events'::regclass)) THEN RAISE EXCEPTION 'RLS mismatch'; END IF;
 INSERT INTO public.operation_automation_settings(org_id,version,created_by,last_actor_id,change_reason)
 VALUES(org,1,actor,actor,'Temporary reverted 7L-D-A verification') RETURNING * INTO s;
 IF s.periodic_enabled OR s.emergency_stop OR s.delegated_actor_id IS NOT NULL OR s.created_at<>s.updated_at
 OR NOT EXISTS(SELECT 1 FROM public.operation_automation_settings_events WHERE org_id=org AND version=1 AND snapshot=to_jsonb(s)) THEN RAISE EXCEPTION 'defaults/audit mismatch'; END IF;
 UPDATE public.operation_automation_settings SET delegated_actor_id=actor,delegation_expires_at=clock_timestamp()+interval '1 hour',version=2,change_reason='Temporary delegation' WHERE org_id=org;
 UPDATE public.operation_automation_settings SET periodic_enabled=true,version=3,change_reason='Temporary policy flag only; no worker' WHERE org_id=org;
 UPDATE public.operation_automation_settings SET periodic_enabled=false,emergency_stop=true,version=4,change_reason='Temporary latch' WHERE org_id=org;
 BEGIN
  UPDATE public.operation_automation_settings SET periodic_enabled=true,emergency_stop=false,version=5 WHERE org_id=org;
  RAISE EXCEPTION 'combined clear and enable accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 UPDATE public.operation_automation_settings SET emergency_stop=false,version=5,change_reason='Temporary separate clear' WHERE org_id=org RETURNING * INTO s;
 IF s.periodic_enabled OR s.version<>5 OR (SELECT count(*) FROM public.operation_automation_settings_events WHERE org_id=org)<>5 THEN RAISE EXCEPTION 'clear/audit mismatch'; END IF;
 BEGIN UPDATE public.operation_automation_settings SET version=5,max_candidates_per_cycle=1 WHERE org_id=org; RAISE EXCEPTION 'stale version accepted';
 EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
 BEGIN UPDATE public.operation_automation_settings SET version=6,max_candidates_per_cycle=6 WHERE org_id=org; RAISE EXCEPTION 'limit accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  FOREACH t IN ARRAY ARRAY['operation_automation_settings','operation_automation_settings_events'] LOOP
   FOREACH q IN ARRAY ARRAY[format('SELECT * FROM public.%I',t),format('INSERT INTO public.%I DEFAULT VALUES',t),format('UPDATE public.%I SET org_id=org_id',t),format('DELETE FROM public.%I',t),format('TRUNCATE public.%I',t)] LOOP
    BEGIN
     EXECUTE format('SET LOCAL ROLE %I',r); EXECUTE q; RESET ROLE;
     RAISE EXCEPTION 'unexpected direct grant: % %',r,q;
    EXCEPTION WHEN insufficient_privilege THEN RESET ROLE; denials:=denials+1; END;
   END LOOP;
  END LOOP;
 END LOOP;
 IF denials<>30 THEN RAISE EXCEPTION 'denial count mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='operation_automation_private'::regnamespace
  AND proname IN ('require_automation_settings_owner','guard_automation_settings','guard_automation_settings_event','seed_automation_settings_event')
  AND (prosecdef OR has_function_privilege('anon',oid,'EXECUTE') OR has_function_privilege('authenticated',oid,'EXECUTE') OR has_function_privilege('service_role',oid,'EXECUTE'))) THEN RAISE EXCEPTION 'helper privileges mismatch'; END IF;
 RAISE NOTICE '7L-D-A temporary defaults, delegation flags, latch, version, limits, audit and 30 denials verified; rollback follows';
END $test$;
ROLLBACK;
