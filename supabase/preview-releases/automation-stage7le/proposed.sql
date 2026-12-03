-- REVIEW ONLY: Preview mujwsfhkocsuuahlrssn. Apply only after exact-file approval.
-- Durable per-organization page rotation for delegated acquisitions only. No trigger/worker.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s';
CREATE TABLE public.operation_automation_page_turns (
 org_id uuid NOT NULL, cycle_id uuid NOT NULL, revision bigint NOT NULL CHECK(revision>0),
 settings_version bigint NOT NULL CHECK(settings_version>0),
 previous_after_id uuid, next_after_id uuid,
 examined_rule_ids uuid[] NOT NULL CHECK(cardinality(examined_rule_ids) BETWEEN 0 AND 5 AND array_position(examined_rule_ids,NULL) IS NULL),
 recorded_at timestamptz NOT NULL CHECK(isfinite(recorded_at)),
 PRIMARY KEY(org_id,cycle_id), UNIQUE(org_id,revision),
 FOREIGN KEY(org_id,cycle_id) REFERENCES public.operation_automation_delegated_cycles(org_id,cycle_id) ON DELETE RESTRICT
);
CREATE TABLE public.operation_automation_page_positions (
 org_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE RESTRICT,
 revision bigint NOT NULL CHECK(revision>0), after_id uuid, last_cycle_id uuid NOT NULL,
 FOREIGN KEY(org_id,last_cycle_id) REFERENCES public.operation_automation_page_turns(org_id,cycle_id) ON DELETE RESTRICT
);
ALTER TABLE public.operation_automation_page_turns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_automation_page_positions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_automation_page_turns,public.operation_automation_page_positions FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION operation_automation_private.delegated_candidates_page(p_org uuid,p_actor uuid,p_limit integer) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE pos uuid; cursor_value jsonb; result jsonb;
BEGIN
 -- Outer delegated writer holds the policy advisory/row locks through the entire transaction.
 -- Fresh horizon for each acquisition; this is not the browser's expiring navigation cursor.
 SELECT after_id INTO pos FROM public.operation_automation_page_positions WHERE org_id=p_org;
 IF pos IS NOT NULL THEN
  cursor_value:=jsonb_build_object('org_id',p_org,'user_id',p_actor,'after_id',pos,'limit',p_limit,
   'from',to_char((statement_timestamp()+interval '2 minutes') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
 END IF;
 result:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,cursor_value,p_limit);
 -- If all remaining higher IDs were paused/retired, wrap once, without unbounded scanning.
 IF pos IS NOT NULL AND jsonb_array_length(result->'rules')=0 THEN
  result:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,p_limit);
 END IF;
 RETURN result;
END $$;

CREATE FUNCTION operation_automation_private.guard_page_turn() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE plan jsonb; ids uuid[]; pos public.operation_automation_page_positions%ROWTYPE;
 binding public.operation_automation_delegated_cycles%ROWTYPE; policy public.operation_automation_settings%ROWTYPE;
BEGIN
 SELECT * INTO binding FROM public.operation_automation_delegated_cycles WHERE org_id=NEW.org_id AND cycle_id=NEW.cycle_id;
 SELECT * INTO policy FROM public.operation_automation_settings WHERE org_id=NEW.org_id;
 PERFORM operation_automation_private.require_actor(NEW.org_id,binding.delegated_actor_id);
 PERFORM operation_automation_private.assert_delegated_policy(policy,binding.delegated_actor_id,NEW.settings_version);
 IF binding.settings_version IS DISTINCT FROM NEW.settings_version OR NOT EXISTS(
  SELECT 1 FROM public.operation_automation_cycles c JOIN public.operation_automation_cycle_operations o ON o.org_id=c.org_id AND o.cycle_id=c.id AND o.operation_id=c.operation_id
  WHERE c.org_id=NEW.org_id AND c.id=NEW.cycle_id AND c.created_by=binding.delegated_actor_id AND c.version=1 AND c.status='running'
   AND o.command='{"action":"acquire"}'::jsonb AND c.lease_until>clock_timestamp()) THEN
  RAISE EXCEPTION 'invalid_page_turn' USING ERRCODE='55000';
 END IF;
 SELECT selection INTO plan FROM public.operation_automation_cycle_plans WHERE org_id=NEW.org_id AND cycle_id=NEW.cycle_id;
 SELECT coalesce(array_agg((value->>'id')::uuid ORDER BY ordinal),'{}'::uuid[]) INTO ids FROM jsonb_array_elements(plan->'rules') WITH ORDINALITY AS t(value,ordinal);
 SELECT * INTO pos FROM public.operation_automation_page_positions WHERE org_id=NEW.org_id FOR UPDATE;
 IF NEW.revision<>coalesce(pos.revision,0)+1 OR NEW.previous_after_id IS DISTINCT FROM pos.after_id
  OR NEW.examined_rule_ids IS DISTINCT FROM ids
  OR NEW.next_after_id IS DISTINCT FROM (CASE WHEN (plan->>'has_more')::boolean THEN ids[cardinality(ids)] ELSE NULL END)
  OR cardinality(ids)>policy.max_candidates_per_cycle OR plan->'limit' IS DISTINCT FROM to_jsonb(policy.max_candidates_per_cycle::integer) THEN
  RAISE EXCEPTION 'invalid_page_turn' USING ERRCODE='55000';
 END IF;
 NEW.recorded_at:=clock_timestamp();
 RETURN NEW;
END $$;
CREATE FUNCTION operation_automation_private.guard_page_position() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE turn public.operation_automation_page_turns%ROWTYPE;
BEGIN
 SELECT * INTO turn FROM public.operation_automation_page_turns WHERE org_id=NEW.org_id AND cycle_id=NEW.last_cycle_id;
 IF turn.cycle_id IS NULL OR NEW.revision<>turn.revision OR NEW.after_id IS DISTINCT FROM turn.next_after_id
  OR (TG_OP='INSERT' AND (NEW.revision<>1 OR turn.previous_after_id IS NOT NULL)) THEN
  RAISE EXCEPTION 'invalid_page_position' USING ERRCODE='55000';
 END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.org_id<>OLD.org_id OR NEW.revision<>OLD.revision+1 OR OLD.after_id IS DISTINCT FROM turn.previous_after_id THEN
   RAISE EXCEPTION 'invalid_page_position' USING ERRCODE='55000';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER page_turn_guard BEFORE INSERT ON public.operation_automation_page_turns FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_page_turn();
CREATE TRIGGER record_frozen BEFORE UPDATE OR DELETE ON public.operation_automation_page_turns FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER truncate_frozen BEFORE TRUNCATE ON public.operation_automation_page_turns FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER page_position_guard BEFORE INSERT OR UPDATE ON public.operation_automation_page_positions FOR EACH ROW EXECUTE FUNCTION operation_automation_private.guard_page_position();
CREATE TRIGGER record_frozen BEFORE DELETE ON public.operation_automation_page_positions FOR EACH ROW EXECUTE FUNCTION operation_automation_private.freeze_record();
CREATE TRIGGER truncate_frozen BEFORE TRUNCATE ON public.operation_automation_page_positions FOR EACH STATEMENT EXECUTE FUNCTION operation_automation_private.freeze_record();

CREATE FUNCTION operation_automation_private.record_delegated_page(p_org uuid,p_cycle uuid,p_version bigint) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE plan jsonb; ids uuid[]; pos public.operation_automation_page_positions%ROWTYPE; next_id uuid; next_revision bigint;
BEGIN
 SELECT selection INTO plan FROM public.operation_automation_cycle_plans WHERE org_id=p_org AND cycle_id=p_cycle;
 SELECT coalesce(array_agg((value->>'id')::uuid ORDER BY ordinal),'{}'::uuid[]) INTO ids FROM jsonb_array_elements(plan->'rules') WITH ORDINALITY AS t(value,ordinal);
 SELECT * INTO pos FROM public.operation_automation_page_positions WHERE org_id=p_org FOR UPDATE;
 next_revision:=coalesce(pos.revision,0)+1;
 next_id:=CASE WHEN (plan->>'has_more')::boolean THEN ids[cardinality(ids)] ELSE NULL END;
 INSERT INTO public.operation_automation_page_turns(org_id,cycle_id,revision,settings_version,previous_after_id,next_after_id,examined_rule_ids,recorded_at)
 VALUES(p_org,p_cycle,next_revision,p_version,pos.after_id,next_id,ids,clock_timestamp());
 IF pos.org_id IS NULL THEN
  INSERT INTO public.operation_automation_page_positions VALUES(p_org,next_revision,next_id,p_cycle);
 ELSE
  UPDATE public.operation_automation_page_positions SET revision=next_revision,after_id=next_id,last_cycle_id=p_cycle WHERE org_id=p_org;
 END IF;
END $$;
REVOKE ALL ON FUNCTION operation_automation_private.delegated_candidates_page(uuid,uuid,integer),operation_automation_private.guard_page_turn(),
 operation_automation_private.guard_page_position(),operation_automation_private.record_delegated_page(uuid,uuid,bigint) FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON TABLE public.operation_automation_page_positions IS '7L-E delegated page rotation by organization, not by actor or policy generation. Only a committed acquisition advances; not a retry/checkpoint for pending materialization.';
COMMENT ON TABLE public.operation_automation_page_turns IS '7L-E immutable page visit evidence. Empty pages count as visits; no global due-time order or guarantee of materializing every future slot. No periodic trigger installed.';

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
  IF p_policy_version IS NULL THEN
   plan:=public.read_operation_automation_occurrence_candidates(p_org,p_actor,NULL,candidate_limit);
  ELSE
   plan:=operation_automation_private.delegated_candidates_page(p_org,p_actor,candidate_limit);
  END IF;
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
 IF cmd->>'action'='acquire' AND p_policy_version IS NOT NULL THEN
  PERFORM operation_automation_private.record_delegated_page(p_org,c.id,p_policy_version);
 END IF;
 -- Include page journaling in the same lease/deadline boundary as acquisition.
 IF cmd->>'action'<>'stop' AND (c.lease_until<=clock_timestamp() OR c.deadline_at<=clock_timestamp()) THEN RAISE EXCEPTION 'cycle_lease_conflict' USING ERRCODE='PT409'; END IF;
 RETURN receipt;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
