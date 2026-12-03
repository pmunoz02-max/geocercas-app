-- REVIEW ONLY: refuse rollback once any rotation history exists. Never erase audit.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
LOCK TABLE public.operation_automation_page_turns,public.operation_automation_page_positions IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.operation_automation_page_turns) OR EXISTS(SELECT 1 FROM public.operation_automation_page_positions) THEN
  RAISE EXCEPTION 'page_rotation_history_exists' USING ERRCODE='55000';
 END IF;
END $$;
CREATE OR REPLACE FUNCTION operation_automation_private.write_cycle_core(p_org uuid,p_actor uuid,p_operation uuid,p_command jsonb,p_policy_version bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' SET datestyle='ISO,YMD' SET lock_timeout='2s' SET statement_timeout='15s' AS $$
DECLARE cmd jsonb; prior public.operation_automation_cycle_operations%ROWTYPE; c public.operation_automation_cycles%ROWTYPE;
 plan jsonb; item jsonb; child public.operation_automation_cycle_items%ROWTYPE; effect jsonb; receipt jsonb; ordinal integer:=0; occurrence uuid; policy public.operation_automation_settings%ROWTYPE; candidate_limit integer:=5;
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
  IF p_policy_version IS NOT NULL THEN
   SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=p_org;
   PERFORM operation_automation_private.assert_delegated_policy(policy,p_actor,p_policy_version);
   INSERT INTO public.operation_automation_delegated_cycles VALUES(p_org,c.id,p_policy_version,p_actor,c.created_at);
   candidate_limit:=policy.max_candidates_per_cycle;
  END IF;
  plan:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,candidate_limit);
  IF jsonb_array_length(plan->'items')>candidate_limit THEN RAISE EXCEPTION 'automation_candidate_limit' USING ERRCODE='54000'; END IF;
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
   IF p_policy_version IS NULL THEN
    effect:=public.materialize_operation_automation_occurrence(p_org,p_actor,p_operation,child.command);
   ELSE
    effect:=operation_automation_private.materialize_occurrence_core(p_org,p_actor,p_operation,child.command);
   END IF;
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
DROP FUNCTION operation_automation_private.record_delegated_page(uuid,uuid,bigint);
DROP FUNCTION operation_automation_private.delegated_candidates_page(uuid,uuid,integer);
DROP TABLE public.operation_automation_page_positions;
DROP TABLE public.operation_automation_page_turns;
DROP FUNCTION operation_automation_private.guard_page_position();
DROP FUNCTION operation_automation_private.guard_page_turn();
NOTIFY pgrst,'reload schema';
COMMIT;
