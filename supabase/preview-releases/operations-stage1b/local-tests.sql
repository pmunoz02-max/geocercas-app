-- Local-only fixtures; never run against hosted databases. All mutations roll back.
BEGIN;
CREATE FUNCTION pg_temp.assert_true(ok boolean,label text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Assertion failed: %',label; END IF; END $$;
CREATE FUNCTION pg_temp.expect_error(stmt text,code text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE actual text;
BEGIN
 BEGIN EXECUTE stmt; EXCEPTION WHEN OTHERS THEN actual:=SQLSTATE; END;
 IF actual IS DISTINCT FROM code THEN RAISE EXCEPTION 'Expected %, got % for %',code,actual,stmt; END IF;
END $$;
CREATE FUNCTION pg_temp.save(action text,data jsonb,op uuid DEFAULT gen_random_uuid()) RETURNS jsonb LANGUAGE sql AS $$ SELECT public.save_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001',op,action,data) $$;
CREATE FUNCTION pg_temp.order_data(id uuid DEFAULT '80000000-0000-4000-8000-000000000001') RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('id',id,'activity_id','20000000-0000-4000-8000-000000000001','unit_id','70000000-0000-4000-8000-000000000001','geofence_id','60000000-0000-4000-8000-000000000001','title','Inspect equipment','target_quantity',80,'scheduled_start','2026-11-28T08:00:00Z','scheduled_end','2026-11-28T16:00:00Z') $$;

-- Missing/inactive/wrong-org actors and role boundaries.
SELECT pg_temp.expect_error($q$SELECT public.save_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003',gen_random_uuid(),'configure','{"enabled":true,"timezone":"UTC"}')$q$,'42501');
SELECT pg_temp.expect_error($q$SELECT public.save_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',gen_random_uuid(),'configure','{"enabled":true,"timezone":"UTC"}')$q$,'42501');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('create_unit','{"id":"70000000-0000-4000-8000-000000000001"}')$q$,'42501');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('configure','{"enabled":true,"timezone":"Fiction/Nowhere"}')$q$,'22023');
SELECT pg_temp.save('configure','{"enabled":true,"timezone":"America/Guayaquil"}','a0000000-0000-4000-8000-000000000001');
SELECT pg_temp.save('configure','{"enabled":true,"timezone":"America/Guayaquil"}','a0000000-0000-4000-8000-000000000001');
SELECT pg_temp.assert_true((SELECT count(*)=1 FROM public.operations_requests),'idempotent configure');
SELECT pg_temp.assert_true((SELECT count(*)=1 FROM public.operations_events),'idempotent audit');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('configure','{"enabled":false,"timezone":"UTC"}','a0000000-0000-4000-8000-000000000001')$q$,'40001');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('configure','{"enabled":true,"timezone":"UTC","user_id":"spoof"}')$q$,'22023');
SELECT pg_temp.save('create_unit','{"id":"70000000-0000-4000-8000-000000000001","code":"equipment","label":"Equipment","symbol":"eq","dimension":"count","decimal_places":0}');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('save_order',pg_temp.order_data()||'{"activity_id":"20000000-0000-4000-8000-000000000002"}')$q$,'22023');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('save_order',pg_temp.order_data()||'{"target_quantity":1.5}')$q$,'22023');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('save_order',pg_temp.order_data()||'{"target_quantity":0}')$q$,'22023');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('save_order',pg_temp.order_data()||'{"target_quantity":"80"}')$q$,'22023');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('save_order',pg_temp.order_data()||'{"scheduled_end":"2026-11-27T00:00:00Z"}')$q$,'23514');
SELECT pg_temp.save('save_order',pg_temp.order_data(),'a0000000-0000-4000-8000-000000000002');
SELECT pg_temp.save('save_order',pg_temp.order_data(),'a0000000-0000-4000-8000-000000000002');
SELECT pg_temp.assert_true((SELECT count(*)=1 FROM public.work_orders),'idempotent creation');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('save_order',pg_temp.order_data())$q$,'40001');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('publish','{"id":"80000000-0000-4000-8000-000000000001","expected_version":1}')$q$,'22023');
SELECT pg_temp.save('save_order',pg_temp.order_data()||'{"expected_version":1,"title":"Updated draft"}');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('save_order',pg_temp.order_data()||'{"expected_version":1}')$q$,'40001');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('set_participant','{"id":"80000000-0000-4000-8000-000000000001","expected_version":2,"participant_id":"90000000-0000-4000-8000-000000000001","personal_id":"30000000-0000-4000-8000-000000000002","active":true}')$q$,'22023');
SELECT pg_temp.save('set_participant','{"id":"80000000-0000-4000-8000-000000000001","expected_version":2,"participant_id":"90000000-0000-4000-8000-000000000001","personal_id":"30000000-0000-4000-8000-000000000001","assignment_id":"40000000-0000-4000-8000-000000000001","active":true}');
SELECT pg_temp.assert_true(jsonb_array_length(public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',true)->'items')=0,'draft hidden from tracker');
UPDATE public.asignaciones SET status='inactive';
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('publish','{"id":"80000000-0000-4000-8000-000000000001","expected_version":3}')$q$,'22023');
UPDATE public.asignaciones SET status='active';
UPDATE public.activities SET active=false WHERE org_id='10000000-0000-4000-8000-000000000001';
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('publish','{"id":"80000000-0000-4000-8000-000000000001","expected_version":3}')$q$,'22023');
UPDATE public.activities SET active=true;
SELECT pg_temp.save('publish','{"id":"80000000-0000-4000-8000-000000000001","expected_version":3}');
SELECT pg_temp.assert_true(jsonb_array_length(public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',true)->'items')=1,'assigned tracker sees published order');
SELECT pg_temp.assert_true(jsonb_array_length(public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004',true)->'items')=0,'unassigned tracker cannot list order');
SELECT pg_temp.expect_error($q$SELECT public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004',true,'order','80000000-0000-4000-8000-000000000001')$q$,'P0002');
SELECT pg_temp.expect_error($q$SELECT public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',true,'units')$q$,'42501');
SELECT pg_temp.assert_true((public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',true,'order','80000000-0000-4000-8000-000000000001')->'unit'->>'symbol')='eq','detail unit available without catalog');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('save_order',pg_temp.order_data()||'{"expected_version":4}')$q$,'22023');
SELECT pg_temp.save('cancel','{"id":"80000000-0000-4000-8000-000000000001","expected_version":4}');
SELECT pg_temp.save('archive','{"id":"80000000-0000-4000-8000-000000000001","expected_version":5}');
SELECT pg_temp.assert_true(jsonb_array_length(public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',true)->'items')=0,'archive hidden from tracker');
SELECT pg_temp.assert_true(jsonb_array_length(public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001',false,'events','80000000-0000-4000-8000-000000000001')->'items')=6,'complete order audit');
-- Revocation takes precedence over idempotent replay.
UPDATE public.org_members SET is_active=false WHERE user_id='00000000-0000-4000-8000-000000000001';
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('configure','{"enabled":true,"timezone":"America/Guayaquil"}','a0000000-0000-4000-8000-000000000001')$q$,'42501');
UPDATE public.org_members SET is_active=true;
SELECT pg_temp.save('configure','{"enabled":false,"timezone":"America/Guayaquil"}');
SELECT pg_temp.expect_error($q$SELECT pg_temp.save('save_order',pg_temp.order_data('80000000-0000-4000-8000-000000000002'))$q$,'42501');
SELECT pg_temp.assert_true(jsonb_array_length(public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001')->'items')=1,'history remains visible when disabled');

-- RPC access is service-only; underlying tables remain closed even to service_role.
DO $$ DECLARE r text;t text;f text;p text; BEGIN
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  FOREACH t IN ARRAY ARRAY['org_operations_settings','operation_units','work_orders','work_order_participants','operations_requests','operations_events'] LOOP
   FOREACH p IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
    PERFORM pg_temp.assert_true(NOT has_table_privilege(r,'public.'||t,p),'no direct access '||r||t||p);
   END LOOP;
  END LOOP;
 END LOOP;
 FOREACH f IN ARRAY ARRAY['public.save_operations_core(uuid,uuid,uuid,text,jsonb)','public.read_operations_core(uuid,uuid,boolean,text,uuid,uuid)'] LOOP
  PERFORM pg_temp.assert_true(has_function_privilege('service_role',f,'EXECUTE'),'service RPC allowed');
  PERFORM pg_temp.assert_true(NOT has_function_privilege('anon',f,'EXECUTE'),'anon denied RPC');
  PERFORM pg_temp.assert_true(NOT has_function_privilege('authenticated',f,'EXECUTE'),'authenticated denied RPC');
 END LOOP;
 PERFORM pg_temp.assert_true(NOT has_function_privilege('service_role','public.operations_actor_role(uuid,uuid)','EXECUTE'),'helper private');
 PERFORM pg_temp.assert_true(NOT has_function_privilege('service_role','public.operations_check_participant(uuid,uuid,uuid,public.work_orders)','EXECUTE'),'participant helper private');
END $$;
-- Stable pagination: all records reachable, no row-number implementation field.
INSERT INTO public.work_orders(id,org_id,activity_id,unit_id,title,target_quantity,created_by)
 SELECT gen_random_uuid(),'10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','Page '||i,1,'00000000-0000-4000-8000-000000000001' FROM generate_series(1,102) i;
DO $$ DECLARE first_page jsonb;second_page jsonb; BEGIN
 first_page:=public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001');
 PERFORM pg_temp.assert_true(jsonb_array_length(first_page->'items')=100,'first page capped');
 PERFORM pg_temp.assert_true(NOT(first_page->'items'->0?'n'),'no row-number leak');
 second_page:=public.read_operations_core('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001',false,'orders',NULL,(first_page->>'next_cursor')::uuid);
 PERFORM pg_temp.assert_true(jsonb_array_length(second_page->'items')=3,'last page complete');
 PERFORM pg_temp.assert_true(second_page->>'next_cursor' IS NULL,'last page has no cursor');
 PERFORM pg_temp.assert_true(NOT EXISTS(SELECT 1 FROM jsonb_array_elements(first_page->'items') a JOIN jsonb_array_elements(second_page->'items') b ON a->>'id'=b->>'id'),'pages disjoint');
END $$;
ROLLBACK;
