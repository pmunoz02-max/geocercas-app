-- REVIEW ONLY. Restore original manual RPCs; never discard policy/delegated history.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_settings_operations,public.operation_automation_delegated_cycles IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_settings_operations) OR EXISTS(SELECT 1 FROM public.operation_automation_delegated_cycles) THEN
  RAISE EXCEPTION 'delegated_policy_history_exists' USING ERRCODE='55000';
 END IF;
END $$;
DROP FUNCTION public.write_operation_automation_settings(uuid,uuid,uuid,jsonb);
DROP FUNCTION public.read_operation_automation_settings(uuid,uuid,uuid);
DROP FUNCTION public.write_operation_automation_delegated_cycle(uuid,uuid,uuid,bigint,jsonb);
DROP FUNCTION public.read_operation_automation_delegated_cycle(uuid,uuid,uuid,uuid);
CREATE OR REPLACE FUNCTION public.materialize_operation_automation_occurrence(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE c jsonb; r public.operation_automation_recurrences%ROWTYPE; o public.operation_automation_occurrences%ROWTYPE; due timestamptz; moment timestamptz;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 c:=operation_automation_private.occurrence_command(p_command);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':occurrence-operation:'||p_operation::text,71022));
 SELECT * INTO o FROM public.operation_automation_occurrences WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF o.actor_id<>p_actor OR o.command<>c THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN o.receipt;
 END IF;
 SELECT * INTO r FROM public.operation_automation_recurrences WHERE org_id=p_org AND id=(c->>'recurrence_id')::uuid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'recurrence_not_found' USING ERRCODE='P0002'; END IF;
 IF r.status<>'active' OR r.version<>(c->>'expected_version')::bigint THEN RAISE EXCEPTION 'recurrence_version_conflict' USING ERRCODE='PT409'; END IF;
 PERFORM operation_automation_private.require_actor(r.org_id,r.created_by);
 IF NOT operation_automation_private.sources_current(r.org_id,r.template_job_id) THEN RAISE EXCEPTION 'source_version_conflict' USING ERRCODE='40001'; END IF;
 o.local_date:=(c->>'local_date')::date;
 IF o.local_date NOT BETWEEN r.starts_on AND r.ends_on OR (r.cadence='weekly' AND extract(isodow FROM o.local_date)<>r.iso_weekday) THEN RAISE EXCEPTION 'invalid_occurrence_date' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM public.operation_automation_occurrences WHERE org_id=p_org AND recurrence_id=r.id AND local_date=o.local_date) THEN RAISE EXCEPTION 'occurrence_already_materialized' USING ERRCODE='PT409'; END IF;
 due:=operation_automation_private.recurrence_local_instant(o.local_date+r.local_time,r.time_zone);
 IF due IS NULL OR due IS DISTINCT FROM (c->>'expected_due_at')::timestamptz THEN RAISE EXCEPTION 'occurrence_resolution_conflict' USING ERRCODE='PT409'; END IF;
 moment:=clock_timestamp();
 -- Future only; revalidation in guard occurs after schedule insertion as well.
 IF due<moment+interval '1 minute' OR due>moment+interval '7 days' THEN RAISE EXCEPTION 'occurrence_window_conflict' USING ERRCODE='PT409'; END IF;
 o.id:=gen_random_uuid();o.org_id:=p_org;o.operation_id:=p_operation;o.actor_id:=p_actor;o.recurrence_id:=r.id;o.recurrence_version:=r.version;
 o.due_at:=due;o.expires_at:=due+r.window_minutes*interval '1 minute';o.command:=c;o.command_sha256:=encode(sha256(convert_to(c::text,'UTF8')),'hex');o.recurrence_snapshot:=to_jsonb(r);
 -- The internal schedule operation uses the new occurrence UUID, never a client schedule id.
 o.schedule_receipt:=public.write_operation_automation_schedule(p_org,p_actor,o.id,jsonb_build_object('action','create','template_job_id',r.template_job_id,'due_at',c->>'expected_due_at','expires_at',to_char(o.expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 o.schedule_id:=(o.schedule_receipt->'schedule'->>'id')::uuid;o.recorded_at:=clock_timestamp();o.receipt:=operation_automation_private.occurrence_receipt(o);
 INSERT INTO public.operation_automation_occurrences SELECT (o).*;
 RETURN o.receipt;
END $$;
CREATE OR REPLACE FUNCTION public.write_operation_automation_cycle(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE cmd jsonb; prior public.operation_automation_cycle_operations%ROWTYPE; c public.operation_automation_cycles%ROWTYPE;
 plan jsonb; item jsonb; child public.operation_automation_cycle_items%ROWTYPE; effect jsonb; receipt jsonb; ordinal integer:=0; occurrence uuid;
BEGIN
 PERFORM operation_automation_private.require_actor(p_org,p_actor);
 IF p_operation IS NULL THEN RAISE EXCEPTION 'invalid_operation' USING ERRCODE='22023'; END IF;
 cmd:=operation_automation_private.cycle_command(p_command);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':cycle-operation:'||p_operation::text,71030));
 SELECT * INTO prior FROM public.operation_automation_cycle_operations WHERE org_id=p_org AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.actor_id<>p_actor OR prior.command<>cmd THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.receipt;
 END IF;
 IF cmd->>'action'='acquire' THEN
  -- Serialize acquisition only; the unique partial index also protects all other writers.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_org::text||':cycle-acquire',71031));
  IF EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE org_id=p_org AND status='running') THEN RAISE EXCEPTION 'cycle_busy' USING ERRCODE='PT409'; END IF;
  IF EXISTS(SELECT 1 FROM public.operation_automation_cycles WHERE org_id=p_org AND slot_at=date_trunc('minute',clock_timestamp())) THEN RAISE EXCEPTION 'cycle_slot_conflict' USING ERRCODE='PT409'; END IF;
  IF EXISTS(SELECT 1 FROM public.operation_automation_cycle_items WHERE org_id=p_org AND operation_id=p_operation) THEN RAISE EXCEPTION 'reserved_item_operation' USING ERRCODE='PT409'; END IF;
  INSERT INTO public.operation_automation_cycles(org_id,operation_id,created_by,last_actor_id,kind,status,version,attempt)
  VALUES(p_org,p_operation,p_actor,p_actor,'materialize_only','running',1,1) RETURNING * INTO c;
  plan:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,5);
  INSERT INTO public.operation_automation_cycle_plans VALUES(p_org,c.id,plan);
  FOR item IN SELECT value FROM jsonb_array_elements(plan->'items') LOOP
   ordinal:=ordinal+1;
   INSERT INTO public.operation_automation_cycle_items(org_id,cycle_id,operation_id,ordinal,command)
   VALUES(p_org,c.id,gen_random_uuid(),ordinal,operation_automation_private.occurrence_command(jsonb_build_object('action','materialize','recurrence_id',item->'recurrence_id',
    'expected_version',item->'recurrence_version','local_date',item->'local_date','expected_due_at',item->'due_at')));
  END LOOP;
 ELSE
  SELECT * INTO c FROM public.operation_automation_cycles WHERE org_id=p_org AND id=(cmd->>'cycle_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'cycle_not_found' USING ERRCODE='P0002'; END IF;
  IF c.version<>(cmd->>'expected_version')::bigint OR c.lease_token<>(cmd->>'lease_token')::uuid OR c.status<>'running' THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
  IF cmd->>'action'<>'stop' AND c.created_by<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF cmd->>'action'<>'materialize' AND EXISTS(SELECT 1 FROM public.operation_automation_cycle_items WHERE org_id=p_org AND operation_id=p_operation) THEN RAISE EXCEPTION 'reserved_item_operation' USING ERRCODE='PT409'; END IF;
  IF cmd->>'action'='reclaim' THEN
   UPDATE public.operation_automation_cycles SET version=version+1,attempt=attempt+1,lease_token=gen_random_uuid(),last_actor_id=p_actor WHERE org_id=p_org AND id=c.id RETURNING * INTO c;
  ELSIF cmd->>'action'='stop' THEN
   UPDATE public.operation_automation_cycles SET version=version+1,status='stopped',stop_reason=cmd->>'reason',last_actor_id=p_actor WHERE org_id=p_org AND id=c.id RETURNING * INTO c;
  ELSIF cmd->>'action'='complete' THEN
   IF EXISTS(SELECT 1 FROM public.operation_automation_cycle_items i WHERE i.org_id=p_org AND i.cycle_id=c.id
    AND NOT EXISTS(SELECT 1 FROM public.operation_automation_cycle_operations o WHERE o.org_id=i.org_id AND o.cycle_id=i.cycle_id AND o.operation_id=i.operation_id AND o.occurrence_id IS NOT NULL)) THEN RAISE EXCEPTION 'cycle_items_pending' USING ERRCODE='PT409'; END IF;
   UPDATE public.operation_automation_cycles SET version=version+1,status='completed',last_actor_id=p_actor WHERE org_id=p_org AND id=c.id RETURNING * INTO c;
  ELSIF cmd->>'action'='materialize' THEN
   IF c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp() THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
   SELECT * INTO child FROM public.operation_automation_cycle_items WHERE org_id=p_org AND cycle_id=c.id AND operation_id=p_operation;
   IF NOT FOUND THEN RAISE EXCEPTION 'cycle_item_not_found' USING ERRCODE='P0002'; END IF;
   -- Same row lock, version and token protect the entire effect, including slow dependency locks.
   effect:=public.materialize_operation_automation_occurrence(p_org,p_actor,p_operation,child.command);
   IF c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp() THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
   occurrence:=(effect->'occurrence'->>'id')::uuid;
  END IF;
 END IF;
 IF cmd->>'action'<>'stop' AND (c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp()) THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
 receipt:=operation_automation_private.cycle_receipt(p_actor,p_operation,cmd,c,effect);
 INSERT INTO public.operation_automation_cycle_operations(org_id,operation_id,cycle_id,actor_id,event_version,command,command_sha256,occurrence_id,recorded_at,receipt)
 VALUES(p_org,p_operation,c.id,p_actor,c.version,cmd,encode(sha256(convert_to(cmd::text,'UTF8')),'hex'),occurrence,clock_timestamp(),receipt);
 IF cmd->>'action'<>'stop' AND (c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp()) THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
 RETURN receipt;
END $$;
DROP FUNCTION operation_automation_private.write_cycle_core(uuid,uuid,uuid,jsonb,bigint);
DROP FUNCTION operation_automation_private.materialize_occurrence_core(uuid,uuid,uuid,jsonb);
DROP TABLE public.operation_automation_settings_operations;
DROP TABLE public.operation_automation_delegated_cycles;
DROP INDEX public.operation_automation_cycle_operations_budget;
DROP FUNCTION operation_automation_private.guard_settings_operation();
DROP FUNCTION operation_automation_private.guard_delegated_cycle();
DROP FUNCTION operation_automation_private.assert_delegated_policy(public.operation_automation_settings,uuid,bigint);
DROP FUNCTION operation_automation_private.settings_receipt(uuid,uuid,jsonb,public.operation_automation_settings);
DROP FUNCTION operation_automation_private.settings_document(public.operation_automation_settings);
DROP FUNCTION operation_automation_private.settings_command(jsonb);
NOTIFY pgrst,'reload schema';
COMMIT;
