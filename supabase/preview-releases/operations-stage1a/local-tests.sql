-- Stage 1A tests for an isolated local database, not remote fixtures.
BEGIN;
DO $$
DECLARE t text; r text; p text;
BEGIN
 FOREACH t IN ARRAY ARRAY['org_operations_settings','operation_units','work_orders','work_order_participants'] LOOP
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid=('public.'||t)::regclass) THEN RAISE EXCEPTION 'RLS missing: %',t; END IF;
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
   FOREACH p IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
    IF has_table_privilege(r,'public.'||t,p) THEN RAISE EXCEPTION 'Unexpected privilege: % % %',r,t,p; END IF;
   END LOOP;
  END LOOP;
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.org_operations_settings) THEN RAISE EXCEPTION 'Installation enabled/configured an organization'; END IF;
END $$;
INSERT INTO auth.users VALUES('00000000-0000-4000-8000-000000000001');
INSERT INTO public.organizations VALUES('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
INSERT INTO public.activities VALUES('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001');
INSERT INTO public.personal VALUES('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001');
INSERT INTO public.asignaciones VALUES('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001');
INSERT INTO public.planning_items VALUES('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001');
INSERT INTO public.geofences VALUES('60000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001');
INSERT INTO public.activities VALUES('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
INSERT INTO public.personal VALUES('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
INSERT INTO public.asignaciones VALUES('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
INSERT INTO public.planning_items VALUES('50000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
INSERT INTO public.geofences VALUES('60000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
INSERT INTO public.operation_units(id,org_id,code,label,symbol,dimension,created_by) VALUES('70000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','equipment','Equipment','eq','count','00000000-0000-4000-8000-000000000001');
INSERT INTO public.operation_units(id,org_id,code,label,symbol,dimension,created_by) VALUES('70000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','equipment','Equipment','eq','count','00000000-0000-4000-8000-000000000001');
INSERT INTO public.work_orders(id,org_id,activity_id,geofence_id,planning_item_id,unit_id,title,target_quantity,created_by) VALUES('80000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','Inspect equipment',80,'00000000-0000-4000-8000-000000000001');
INSERT INTO public.work_orders(id,org_id,activity_id,unit_id,title,target_quantity,created_by) VALUES('80000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','70000000-0000-4000-8000-000000000002','Other organization',80,'00000000-0000-4000-8000-000000000001');
INSERT INTO public.work_order_participants(id,org_id,work_order_id,personal_id,assignment_id,created_by) VALUES('90000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001');
DO $$
DECLARE tab text; col text; bad uuid; n integer:=0;
BEGIN
 -- Each optional and required reference must reject another organization.
 FOREACH col IN ARRAY ARRAY['activity_id','geofence_id','planning_item_id','unit_id'] LOOP
  BEGIN
   bad:=CASE col WHEN 'activity_id' THEN '20000000-0000-4000-8000-000000000002' WHEN 'geofence_id' THEN '60000000-0000-4000-8000-000000000002' WHEN 'planning_item_id' THEN '50000000-0000-4000-8000-000000000002' ELSE '70000000-0000-4000-8000-000000000002' END;
   EXECUTE format('UPDATE public.work_orders SET %I=$1 WHERE id=$2',col) USING bad,'80000000-0000-4000-8000-000000000001'::uuid;
   RAISE EXCEPTION 'Cross-organization order accepted';
  EXCEPTION WHEN foreign_key_violation THEN n:=n+1; END;
 END LOOP;
 FOREACH col IN ARRAY ARRAY['work_order_id','personal_id','assignment_id'] LOOP
  BEGIN
   bad:=CASE col WHEN 'work_order_id' THEN '80000000-0000-4000-8000-000000000002' WHEN 'personal_id' THEN '30000000-0000-4000-8000-000000000002' ELSE '40000000-0000-4000-8000-000000000002' END;
   EXECUTE format('UPDATE public.work_order_participants SET %I=$1',col) USING bad;
   RAISE EXCEPTION 'Cross-org participant accepted';
  EXCEPTION WHEN foreign_key_violation THEN n:=n+1; END;
 END LOOP;
 FOREACH tab IN ARRAY ARRAY['activities','personal','asignaciones','planning_items','geofences'] LOOP
  BEGIN EXECUTE format('UPDATE public.%I SET org_id=$1',tab) USING '10000000-0000-4000-8000-000000000002'::uuid; RAISE EXCEPTION 'Historical organization move accepted: %',tab; EXCEPTION WHEN foreign_key_violation THEN n:=n+1; END;
 END LOOP;
 BEGIN UPDATE public.work_orders SET target_quantity=0; RAISE EXCEPTION 'Zero accepted'; EXCEPTION WHEN check_violation THEN n:=n+1; END;
 BEGIN UPDATE public.work_orders SET target_quantity='NaN'; RAISE EXCEPTION 'NaN accepted'; EXCEPTION WHEN check_violation THEN n:=n+1; END;
 BEGIN UPDATE public.work_orders SET status='archived'; RAISE EXCEPTION 'Archive without date accepted'; EXCEPTION WHEN check_violation THEN n:=n+1; END;
 BEGIN UPDATE public.work_orders SET scheduled_start='2026-11-28T00:00:00Z',scheduled_end='2026-11-27T00:00:00Z'; RAISE EXCEPTION 'Reversed dates accepted'; EXCEPTION WHEN check_violation THEN n:=n+1; END;
 BEGIN UPDATE public.operation_units SET decimal_places=7; RAISE EXCEPTION 'Invalid decimals accepted'; EXCEPTION WHEN check_violation THEN n:=n+1; END;
 BEGIN INSERT INTO public.work_order_participants SELECT '90000000-0000-4000-8000-000000000002'::uuid,org_id,work_order_id,personal_id,assignment_id,active,created_by,created_at FROM public.work_order_participants; RAISE EXCEPTION 'Duplicate participant accepted'; EXCEPTION WHEN unique_violation THEN n:=n+1; END;
 IF n<>18 THEN RAISE EXCEPTION 'Unexpected assertion count %',n; END IF;
 RAISE NOTICE 'Foundation checks passed; fixture writes will roll back';
END $$;
ROLLBACK;
