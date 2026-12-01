BEGIN READ ONLY;
SET LOCAL request.jwt.claims='{"role":"service_role"}';
DO $test$
DECLARE o uuid:='5500b0ab-fa37-4232-89ae-31d70ccc56a9'; a uuid:='e0075bde-e518-4898-aabe-c34ecc3deb29';
 v jsonb; c jsonb; n integer:=0; item record; got text; r text;
BEGIN
 v:=public.read_operation_automation_occurrence_candidates(o,a);
 IF v->>'kind'<>'automation_occurrence_candidates' OR v->'items'<>'[]'::jsonb OR v->'rules'<>'[]'::jsonb OR (v->>'execution_enabled')::boolean OR NOT (v->>'requires_revalidation')::boolean OR (v->>'has_more')::boolean OR v->'next_cursor'<>'null'::jsonb THEN RAISE EXCEPTION 'invalid_empty_contract'; END IF;
 IF (v->>'from')::timestamptz<>(v->>'snapshot_at')::timestamptz+interval '2 minutes' OR (v->>'until')::timestamptz<>(v->>'from')::timestamptz+interval '24 hours' THEN RAISE EXCEPTION 'invalid_clock_horizon'; END IF;
 c:=jsonb_build_object('org_id',o,'user_id',a,'from',v->>'from','after_id','26a6005f-bb49-4dde-a959-88761ec625ab','limit',5);
 IF public.read_operation_automation_occurrence_candidates(o,a,c)->>'from'<>v->>'from' THEN RAISE EXCEPTION 'cursor_changed_origin'; END IF;
 FOR item IN SELECT * FROM (VALUES
 ('limit0',format('select public.read_operation_automation_occurrence_candidates(%L,%L,null,0)',o,a),'22023'),
 ('limit6',format('select public.read_operation_automation_occurrence_candidates(%L,%L,null,6)',o,a),'22023'),
 ('limitnull',format('select public.read_operation_automation_occurrence_candidates(%L,%L,null,null)',o,a),'22023'),
 ('array',format('select public.read_operation_automation_occurrence_candidates(%L,%L,%L)',o,a,'[]'),'22023'),
 ('extra',format('select public.read_operation_automation_occurrence_candidates(%L,%L,%L)',o,a,(c||'{"extra":1}'::jsonb)::text),'22023'),
 ('scope',format('select public.read_operation_automation_occurrence_candidates(%L,%L,%L)',o,a,(c||'{"user_id":"00000000-0000-0000-0000-000000000001"}'::jsonb)::text),'22023'),
 ('expired',format('select public.read_operation_automation_occurrence_candidates(%L,%L,%L)',o,a,(c||'{"from":"2000-01-02T00:00:00.000000Z"}'::jsonb)::text),'22023'),
 ('tracker',format('select public.read_operation_automation_occurrence_candidates(%L,%L)',o,'49715346-0f7b-4f81-9286-c27000263c0b'),'42501'),
 ('foreign',format('select public.read_operation_automation_occurrence_candidates(%L,%L)','00000000-0000-0000-0000-000000000001',a),'42501')
 ) s(label,query,expected) LOOP
  got:=NULL;
  BEGIN EXECUTE item.query; EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS got=RETURNED_SQLSTATE; END;
  IF got IS DISTINCT FROM item.expected THEN RAISE EXCEPTION 'check % expected % got %',item.label,item.expected,got; END IF;
  n:=n+1;
 END LOOP;
 PERFORM set_config('request.jwt.claims','{}',true);
 got:=NULL;
 BEGIN PERFORM public.read_operation_automation_occurrence_candidates(o,a); EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS got=RETURNED_SQLSTATE; END;
 IF got IS DISTINCT FROM '42501' THEN RAISE EXCEPTION 'missing service JWT accepted'; END IF;
 PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
 FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
  EXECUTE format('SET LOCAL ROLE %I',r); got:=NULL;
  BEGIN PERFORM public.read_operation_automation_occurrence_candidates(o,a); EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS got=RETURNED_SQLSTATE; END;
  RESET ROLE;
  IF got IS DISTINCT FROM '42501' THEN RAISE EXCEPTION 'role % RPC allowed',r; END IF;
 END LOOP;
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  EXECUTE format('SET LOCAL ROLE %I',r); got:=NULL;
  BEGIN PERFORM operation_automation_private.occurrence_candidates_page(o,a,statement_timestamp(),NULL,5); EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS got=RETURNED_SQLSTATE; END;
  RESET ROLE;
  IF got IS DISTINCT FROM '42501' THEN RAISE EXCEPTION 'role % helper allowed',r; END IF;
 END LOOP;
END $test$;
SELECT 18 AS passed,0 AS failed,'READ ONLY; no fixtures or commands executed' AS scope;
ROLLBACK;
