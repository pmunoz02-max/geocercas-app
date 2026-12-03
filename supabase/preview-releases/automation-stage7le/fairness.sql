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
